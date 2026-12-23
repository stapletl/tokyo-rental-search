// The search map. MapLibre draws it on the graphics card, so zooming is continuous; the ground comes from the
// packed files in map/, turned into vector tiles right here in the page.
import * as GL from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches,
  TOUCH = matchMedia("(hover: none)").matches;
const isDark = () => {
  const t = document.documentElement.dataset.theme;
  return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
};
const FONT = "DM Sans Variable";
const LOOK = {
  light: {
    water: "#bfd9e7",
    land: "#f4f2ed",
    far: "#e0d9ca",
    p: "#e6e2d6",
    d: "#ffffff",
    c: "#ffffff",
    b: "#ffffff",
    a: "#ffe6ba",
    m: "#f5cd94",
    casing: "#dbd5c8",
    border: "#ddd7ca",
    ink: "#14181d",
    soft: "#666c75",
    halo: "#ffffff",
    dot: "#ffffff",
    travel: "#5b3fb0",
    price: "#0b7a5c",
  },
  dark: {
    water: "#0d1a25",
    land: "#1c2126",
    far: "#39424c",
    p: "#252b31",
    d: "#2d343b",
    c: "#323a42",
    b: "#3c4650",
    a: "#544a33",
    m: "#6b5732",
    casing: "#14181c",
    border: "#333b44",
    ink: "#f1f3f5",
    soft: "#a0a8b2",
    halo: "#13171b",
    dot: "#13171b",
    travel: "#a48cf0",
    price: "#4fcfa4",
  },
};
let look = LOOK[isDark() ? "dark" : "light"];
const groupBy = (list, f) => {
  const m = new Map();
  for (const x of list) {
    const k = f(x);
    (m.get(k) ?? m.set(k, []).get(k)).push(x);
  }
  return m;
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const blend = (a, b, f) =>
  `rgb(${rgb(a)
    .map((v, i) => Math.round(v * f + rgb(b)[i] * (1 - f)))
    .join(",")})`;

// ---- the packed lines: whole steps in world units (2^24 around the globe, about 2 m here), 5 bits a letter ----
const WORLD = 2 ** 24,
  SQUARE = 8192,
  STREET = 1024;
const IX = new Uint8Array(128);
[..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"].forEach((c, i) => (IX[c.charCodeAt(0)] = i));
function unpack(s, ox, oy) {
  const out = [];
  let x = ox,
    y = oy,
    i = 0,
    l = [];
  const step = () => {
    let v = 0,
      k = 0,
      d;
    do {
      d = IX[s.charCodeAt(i++)];
      v |= (d & 31) << k;
      k += 5;
    } while (d & 32);
    return v & 1 ? -(v + 1) / 2 : v / 2;
  };
  while (i < s.length) {
    if (s.charCodeAt(i) === 32) {
      out.push(l);
      l = [];
      i++;
    } else {
      x += step();
      y += step();
      l.push(x, y);
    }
  }
  out.push(l);
  return out; // each line is [x, y, x, y, ...]
}
const unit = ({ lng, lat }) => [((lng + 180) / 360) * WORLD, ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * WORLD];
const degrees = (x, y) => [(x / WORLD) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / WORLD))) * 180) / Math.PI];
const pairs = (l) => {
  const o = [];
  for (let i = 0; i < l.length; i += 2) o.push(degrees(l[i], l[i + 1]));
  return o;
};
// Keep only the parts of a line inside a box.
function clip(l, x0, y0, x1, y1) {
  const out = [];
  let cur = null;
  for (let i = 2; i < l.length; i += 2) {
    const ax = l[i - 2],
      ay = l[i - 1],
      dx = l[i] - ax,
      dy = l[i + 1] - ay;
    let a = 0,
      b = 1,
      ok = true;
    for (const [p, q] of [
      [-dx, ax - x0],
      [dx, x1 - ax],
      [-dy, ay - y0],
      [dy, y1 - ay],
    ]) {
      if (p === 0) {
        if (q < 0) ok = false;
      } else {
        const r = q / p;
        if (p < 0) a = Math.max(a, r);
        else b = Math.min(b, r);
      }
    }
    if (!ok || a > b) {
      cur = null;
      continue;
    }
    if (!cur || a > 0) out.push((cur = [Math.round(ax + a * dx), Math.round(ay + a * dy)]));
    cur.push(Math.round(ax + b * dx), Math.round(ay + b * dy));
    if (b < 1) cur = null;
  }
  return out;
}

// ---- a small vector tile writer (the Mapbox Vector Tile format) ----
class Bytes {
  constructor(n = 1024) {
    this.b = new Uint8Array(n);
    this.n = 0;
  }
  room(k) {
    if (this.n + k > this.b.length) {
      const b = new Uint8Array(Math.max(this.b.length * 2, this.n + k));
      b.set(this.b.subarray(0, this.n));
      this.b = b;
    }
  }
  num(v) {
    this.room(5);
    while (v > 127) {
      this.b[this.n++] = (v & 127) | 128;
      v >>>= 7;
    }
    this.b[this.n++] = v;
  }
  part(tag, o) {
    this.num((tag << 3) | 2);
    this.num(o.n ?? o.length);
    this.room(o.n ?? o.length);
    this.b.set(o.n === undefined ? o : o.b.subarray(0, o.n), this.n);
    this.n += o.n ?? o.length;
  }
}
const text = new TextEncoder(),
  zig = (v) => (v << 1) ^ (v >> 31);
// layers: { name: [{ lines, area, w }] }, lines in world units; (x, y) is the tile's corner and size its side.
function tile(layers, x, y, size) {
  const out = new Bytes(65536);
  for (const [name, feats] of Object.entries(layers)) {
    if (!feats.length) continue;
    const layer = new Bytes(32768),
      widths = [...new Set(feats.map((f) => f.w).filter(Boolean))];
    layer.num((15 << 3) | 0);
    layer.num(2);
    layer.part(1, text.encode(name));
    for (const f of feats) {
      const g = new Bytes(16384);
      let px = 0,
        py = 0;
      for (const l of f.lines) {
        const n = l.length / 2;
        if (n < 2 || (f.area && n < 3)) continue;
        for (let i = 0; i < l.length; i += 2) {
          const a = l[i] - x,
            b = l[i + 1] - y;
          if (i === 0) g.num(9);
          else if (i === 2) g.num(((n - 1) << 3) | 2);
          g.num(zig(a - px));
          g.num(zig(b - py));
          px = a;
          py = b;
        }
        if (f.area) g.num(15);
      }
      if (!g.n) continue;
      const e = new Bytes(g.n + 32);
      if (f.w) {
        const t = new Bytes(8);
        t.num(0);
        t.num(widths.indexOf(f.w));
        e.part(2, t);
      }
      e.num((3 << 3) | 0);
      e.num(f.area ? 3 : 2);
      e.part(4, g);
      layer.part(2, e);
    }
    if (widths.length) {
      layer.part(3, text.encode("w"));
      for (const w of widths) {
        const v = new Bytes(8);
        v.num((5 << 3) | 0);
        v.num(w);
        layer.part(4, v);
      }
    }
    layer.num((5 << 3) | 0);
    layer.num(size);
    out.part(3, layer);
  }
  return out.b.slice(0, out.n).buffer;
}

// Line widths in pixels at zoom 8 to 16 (screen zoom, where one tile is 512 pixels).
const WIDE = {
  p: [0, 0, 0, 0, 0, 0, 0.6, 1.2, 2.4],
  d: [0, 0, 0, 0, 0, 0.7, 1.6, 3.4, 7],
  c: [0, 0, 0, 0, 0, 1.3, 2.8, 5.2, 10],
  b: [0.2, 0.4, 0.6, 0.9, 1.4, 2.4, 4.4, 7.6, 14],
  a: [0.6, 0.8, 1.1, 1.6, 2.2, 3.4, 5.6, 9.6, 17],
  m: [0.9, 1.1, 1.5, 2, 2.8, 4, 6.4, 10, 17],
  rail: [1, 1.2, 1.5, 1.9, 2.2, 2.5, 2.9, 3.4, 4],
};
const byZoom = (v, add = 0) => ["interpolate", ["linear"], ["zoom"], ...v.flatMap((w, i) => [i + 8, w ? w + add : 0])];
const MPP = 78271.517 * Math.cos((35.68 * Math.PI) / 180); // metres per pixel at zoom 0
const metres = (m, least = 0) => {
  const at = (z) => {
    const v = ["/", m, MPP / 2 ** z];
    return least ? ["max", least, v] : v;
  };
  return ["interpolate", ["exponential", 2], ["zoom"], ...[8, 10, 12, 14, 16, 18].flatMap((z) => [z, at(z)])];
};
const FEATURES = (features) => ({ type: "FeatureCollection", features });
const STEPS = [2000, 2500, 3000, 3500, 4000],
  SHADES = [0.08, 0.2, 0.34, 0.48, 0.62, 0.78],
  BANDS = [0.5, 0.29, 0.13];

export async function createMap(root, { data, engine, opt, esc, yen, plural, mini, placeless, on }) {
  const $ = (q) => root.querySelector(q),
    at = new Map(data.stations.map((s) => [s.name, s])),
    homeOf = new Map(data.listings.map((l) => [l.id, l]));
  let S = { hits: [], args: {}, dest: null, picks: [], pinned: [] },
    full = false,
    split = false,
    moved = false,
    touched = 0,
    chosen = [],
    shade = "none",
    drawing = false,
    live = false;

  // ---- the ground, as tiles made on request ----
  let base = null,
    have = new Set();
  const ready = fetch("/map/base.json")
    .then((r) => {
      if (!r.ok) throw new Error("map");
      return r.json();
    })
    .then((b) => {
      base = b;
      have = new Set(b.streets);
      b.at = new Map(b.squares.map((q) => [`${q.x}/${q.y}`, q]));
      return b;
    });
  const files = new Map(),
    streets = new Map();
  const loadStreets = (key) =>
    files.get(key) ??
    files
      .set(
        key,
        fetch(`/map/s-${key}.json`)
          .then((r) => r.json())
          .then((rows) => {
            for (const r of rows) streets.set(`${r.x}/${r.y}`, r);
          })
          .catch(() => {
            files.delete(key);
          }),
      )
      .get(key);
  function groundTile(z, x, y) {
    const n = 2 ** (11 - z),
      L = { sea: [], rivers: [], borders: [], a: [], b: [], m: [] };
    for (let i = x * n; i < (x + 1) * n; i++)
      for (let j = y * n; j < (y + 1) * n; j++) {
        const q = base.at.get(`${i}/${j}`);
        if (!q) continue;
        const u = (s) => unpack(s, i * SQUARE, j * SQUARE);
        if (q.sea) for (const poly of split2(u(q.sea))) L.sea.push({ lines: poly, area: true });
        if (q.borders) L.borders.push({ lines: u(q.borders) });
        for (const r of q.rivers ?? []) L.rivers.push({ lines: u(r.m), w: r.w });
        for (const k of "abm") if (q[k]) L[k].push({ lines: u(q[k]) });
      }
    return tile(L, x * n * SQUARE, y * n * SQUARE, n * SQUARE);
  }
  // Rings facing the first ring's way start a new polygon; the rest are holes in it.
  const turn = (l) => {
    let a = 0;
    for (let i = 0; i < l.length; i += 2) {
      const j = (i + 2) % l.length;
      a += l[i] * l[j + 1] - l[j] * l[i + 1];
    }
    return a;
  };
  const split2 = (rings) => {
    const out = [];
    for (const r of rings) turn(r) > 0 ? out.push([r]) : out.at(-1)?.push(r);
    return out;
  };
  async function streetTile(z, x, y) {
    const n = 2 ** (14 - z),
      L = { p: [], d: [], c: [], b: [], a: [], m: [], w: [] },
      want = [];
    for (let i = x * n; i < (x + 1) * n; i++) for (let j = y * n; j < (y + 1) * n; j++) want.push([i, j]);
    await Promise.all([...new Set(want.map(([i, j]) => `${i >> 2}-${j >> 2}`))].filter((k) => have.has(k)).map(loadStreets));
    for (const [i, j] of want) {
      const r = streets.get(`${i}/${j}`);
      if (r) {
        for (const k in L) if (r[k]) L[k].push({ lines: unpack(r[k], i * STREET, j * STREET) });
        continue;
      }
      // Outside the area with homes there are only main roads.
      const q = base.at.get(`${i >> 3}/${j >> 3}`);
      if (q)
        for (const k of "abm")
          if (q[k]) {
            const lines = unpack(q[k], q.x * SQUARE, q.y * SQUARE).flatMap((l) => clip(l, i * STREET - 20, j * STREET - 20, (i + 1) * STREET + 20, (j + 1) * STREET + 20));
            if (lines.length) L[k].push({ lines });
          }
    }
    return tile(L, x * n * STREET, y * n * STREET, n * STREET);
  }
  GL.addProtocol("ground", async ({ url }) => {
    await ready;
    const [kind, z, x, y] = url.slice(9).split("/");
    return { data: kind === "base" ? groundTile(+z, +x, +y) : await streetTile(+z, +x, +y) };
  });

  // ---- the style ----
  const bands = () => {
    const m = S.args.max_commute_minutes;
    return m && m > 20 ? [m - 20, m - 10, m] : m ? [m / 2, m] : [20, 40, 60];
  };
  const bandLook = (i, n) => BANDS[i + (n === 2 ? 1 : 0)];
  const tint = (f, k = shade) => blend(look[k === "none" ? "travel" : k], look.land, f);
  const priceOf = new Map(
      Object.values(opt.regions)
        .flat()
        .map((x) => [x.area, x.median_yen_per_m2]),
    ),
    stepOf = (v) => STEPS.filter((s) => v >= s).length;
  const CITY = {
    Tokyo: "Tokyo",
    Yokohama: "Yokohama",
    Kawasaki: "Kawasaki",
    Omiya: "Saitama",
    Chiba: "Chiba",
    Hachioji: "Hachioji",
    Machida: "Machida",
    Kashiwa: "Kashiwa",
    Kawagoe: "Kawagoe",
    Tachikawa: "Tachikawa",
    Funabashi: "Funabashi",
    Kasukabe: "Kasukabe",
  };
  const point = (p, properties) => ({ type: "Feature", properties, geometry: { type: "Point", coordinates: [p.lng, p.lat] } });
  const fixed = {}; // sources that never change once loaded
  function reach() {
    // how far you can still walk from each station in the time left
    if (shade !== "travel" || !S.dest) return FEATURES([]);
    const t = engine.reach(S.dest),
      bs = bands();
    return FEATURES(
      bs.flatMap((b, i) =>
        data.stations
          .map((s, j) => {
            const left = Math.min(b - (s.name === S.dest ? 0 : t[j]), 20);
            return left < 2 ? null : point(s, { r: left * 63, i, k: -i });
          })
          .filter(Boolean),
      ),
    );
  }
  function shapes() {
    const a = S.args,
      poly = (c, dash) => ({ type: "Feature", properties: { dash: !!dash }, geometry: { type: "Polygon", coordinates: [c] } }),
      out = [];
    if (a.map_shape) out.push(poly([...a.map_shape, a.map_shape[0]]));
    if (a.map_area) {
      const [w, s, e, n] = a.map_area;
      out.push(
        poly(
          [
            [w, s],
            [e, s],
            [e, n],
            [w, n],
            [w, s],
          ],
          true,
        ),
      );
    }
    if (a.near) {
      const km = a.near.km ?? 1,
        k = 1 / Math.cos((a.near.lat * Math.PI) / 180);
      out.push(
        poly(
          Array.from({ length: 73 }, (_, i) => {
            const t = (i / 36) * Math.PI;
            return [a.near.lng + (km / 111.2) * k * Math.cos(t), a.near.lat + (km / 111.2) * Math.sin(t)];
          }),
        ),
      );
    }
    if (trail?.length > 1) out.push(poly([...trail, trail[0]]));
    return FEATURES(out);
  }
  const named = () => ["all", [">=", ["get", "n"], ["step", ["zoom"], 4, 12, 2, 13, 1]], ["!=", ["get", "name"], S.dest ?? ""]];
  let trail = null,
    guard = FEATURES([]);
  function style() {
    const line = (id, source, layer, color, width, more = {}) => ({
      id,
      source,
      "source-layer": layer,
      type: "line",
      layout: { "line-cap": "round", "line-join": "round" },
      ...more,
      paint: { "line-color": color, "line-width": width, ...more.paint },
    });
    const words = (id, source, more) => ({
      id,
      source,
      type: "symbol",
      ...more,
      layout: { "text-font": ["semibold", FONT], "text-size": 13, "text-padding": 3, "text-max-width": 30, ...more.layout },
      paint: { "text-color": look.ink, "text-halo-color": look.halo, "text-halo-width": 1.7, ...more.paint },
    });
    return {
      version: 8,
      transition: { duration: 0, delay: 0 },
      sources: {
        base: { type: "vector", tiles: ["ground://base/{z}/{x}/{y}"], minzoom: 7, maxzoom: 11 },
        streets: { type: "vector", tiles: ["ground://streets/{z}/{x}/{y}"], minzoom: 13, maxzoom: 14 },
        wards: { type: "geojson", data: fixed.wards, tolerance: 0.2 },
        rail: { type: "geojson", data: fixed.rail, tolerance: 0.2 },
        names: { type: "geojson", data: fixed.names },
        towns: { type: "geojson", data: fixed.towns },
        reach: { type: "geojson", data: reach(), maxzoom: 10, buffer: 512 },
        shapes: { type: "geojson", data: shapes() },
        guard: { type: "geojson", data: guard, maxzoom: 14 },
      },
      layers: [
        { id: "land", type: "background", paint: { "background-color": look.land } },
        {
          id: "price",
          type: "fill",
          source: "wards",
          layout: { visibility: shade === "price" ? "visible" : "none" },
          paint: { "fill-color": ["match", ["get", "step"], ...SHADES.slice(0, -1).flatMap((s, i) => [i, tint(s, "price")]), tint(SHADES.at(-1), "price")] },
        },
        {
          id: "travel",
          type: "circle",
          source: "reach",
          layout: { "circle-sort-key": ["get", "k"] },
          paint: {
            "circle-radius": metres(["get", "r"]),
            "circle-color": ["match", ["get", "i"], 0, tint(bandLook(0, bands().length), "travel"), 1, tint(bandLook(1, bands().length), "travel"), tint(BANDS[2], "travel")],
          },
        },
        { id: "sea", type: "fill", source: "base", "source-layer": "sea", paint: { "fill-color": look.water } },
        line("borders", "base", "borders", look.border, 1, { maxzoom: 14, paint: { "line-opacity": ["interpolate", ["linear"], ["zoom"], 7.5, 0.15, 9.6, 1] } }),
        line("rivers", "base", "rivers", look.water, metres(["get", "w"], 0.9), { filter: ["any", [">", ["get", "w"], 20], [">=", ["zoom"], 10]] }),
        line("streams", "streets", "w", look.water, byZoom([0, 0, 0, 0, 0, 0.8, 1.2, 2.5, 3])),
        ...[..."bam"].map((k) =>
          line("main-" + k, "base", k, k === "b" ? look.far : look[k], byZoom(WIDE[k]), {
            maxzoom: 13,
            paint: { "line-opacity": ["interpolate", ["linear"], ["zoom"], 7.5, k === "b" ? 0 : 0.35, 9.6, 1] },
          }),
        ),
        ...[..."dcbam"].map((k) => line("edge-" + k, "streets", k, look.casing, byZoom(WIDE[k], 1.6), { minzoom: 13 })),
        ...[..."pdcbam"].map((k) =>
          line("road-" + k, "streets", k, "dcb".includes(k) ? ["interpolate", ["linear"], ["zoom"], 13, look.casing, 13.8, look[k]] : look[k], byZoom(WIDE[k]), { minzoom: 13 }),
        ),
        {
          id: "rail-edge",
          type: "line",
          source: "rail",
          minzoom: 11,
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": look.land, "line-width": byZoom(WIDE.rail, 1.8), "line-opacity": ["interpolate", ["linear"], ["zoom"], 11, 0, 12, 1] },
        },
        {
          id: "rail",
          type: "line",
          source: "rail",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": ["get", "color"], "line-width": byZoom(WIDE.rail), "line-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0.42, 11, 0.55, 13, 0.74] },
        },
        { id: "shape-fill", type: "fill", source: "shapes", filter: ["!", ["get", "dash"]], paint: { "fill-color": "#ff5c0a", "fill-opacity": 0.08 } },
        {
          id: "shape-line",
          type: "line",
          source: "shapes",
          filter: ["!", ["get", "dash"]],
          layout: { "line-join": "round" },
          paint: { "line-color": "#ff5c0a", "line-width": 2.5 },
        },
        { id: "shape-dash", type: "line", source: "shapes", filter: ["get", "dash"], paint: { "line-color": "#ff5c0a", "line-width": 2.5, "line-dasharray": [2.5, 2] } },
        {
          id: "dots",
          type: "circle",
          source: "names",
          minzoom: 10.6,
          filter: [">=", ["get", "n"], ["step", ["zoom"], 2, 12, 1]],
          paint: {
            "circle-color": look.dot,
            "circle-stroke-color": look.ink,
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, ["+", 1.4, ["*", 0.35, ["min", 5, ["get", "n"]]]], 14, ["+", 3, ["*", 0.7, ["min", 5, ["get", "n"]]]]],
            "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 11, 1.1, 14, 1.9],
            "circle-opacity": ["interpolate", ["linear"], ["zoom"], 10.6, 0, 11, 1],
            "circle-stroke-opacity": ["interpolate", ["linear"], ["zoom"], 10.6, 0, 11, 1],
          },
        },
        words("wards", "towns", {
          minzoom: 9.7,
          maxzoom: 13,
          filter: ["==", ["get", "kind"], "ward"],
          layout: {
            "text-field": ["get", "name"],
            "text-font": ["medium", FONT],
            "text-variable-anchor": ["center", "top", "bottom"],
            "text-radial-offset": 1.3,
            "text-justify": "auto",
          },
          paint: { "text-color": look.soft },
        }),
        words("stations", "names", {
          minzoom: 11,
          filter: named(),
          layout: {
            "text-field": ["get", "name"],
            "text-variable-anchor": ["left", "right", "top", "bottom"],
            "text-radial-offset": 0.75,
            "text-justify": "auto",
            "symbol-sort-key": ["-", 0, ["get", "n"]],
          },
        }),
        words("cities", "towns", {
          maxzoom: 11,
          filter: ["==", ["get", "kind"], "city"],
          layout: {
            "text-field": ["get", "name"],
            "text-font": ["bold", FONT],
            "text-size": ["match", ["get", "name"], "Tokyo", 17, 14],
            "text-variable-anchor": ["center", "top", "bottom"],
            "text-radial-offset": 1.5,
            "text-justify": "auto",
            "symbol-sort-key": ["match", ["get", "name"], "Tokyo", 0, 1],
          },
        }),
        // Unseen words the size of each pin, so that names keep clear of the pins.
        words("guard", "guard", { layout: { "text-field": ["get", "t"], "text-size": 18, "text-allow-overlap": true, "text-padding": 4 }, paint: { "text-opacity": 0 } }),
      ],
    };
  }

  let map;
  try {
    await Promise.race([Promise.all([ready, ...["500", "600", "700"].map((w) => document.fonts.load(`${w} 24px "${FONT}"`))]), new Promise((r) => setTimeout(r, 4000))]);
    await ready;
    const wardsAt = [
        ...groupBy(
          data.stations.filter((s) => s.ward),
          (s) => s.ward,
        ),
      ].map(([n, ss]) => ({ name: n.split(" ").at(-1), whole: n, lat: ss.reduce((a, s) => a + s.lat, 0) / ss.length, lng: ss.reduce((a, s) => a + s.lng, 0) / ss.length })),
      [OX, OY] = base.origin;
    fixed.rail = FEATURES(
      base.rail.map((r) => ({ type: "Feature", properties: { color: r.color }, geometry: { type: "MultiLineString", coordinates: unpack(r.m, OX, OY).map(pairs) } })),
    );
    fixed.wards = FEATURES(
      base.areas
        .filter((a) => priceOf.has(a.name))
        .map((a) => ({
          type: "Feature",
          properties: { step: stepOf(priceOf.get(a.name)) },
          geometry: { type: "MultiPolygon", coordinates: unpack(a.m, OX, OY).map((r) => [pairs(r)]) },
        })),
    );
    fixed.names = FEATURES(data.stations.map((s) => point(s, { name: s.name, n: s.lines.length })));
    fixed.towns = FEATURES([...Object.entries(CITY).map(([k, n]) => point(at.get(k), { name: n, kind: "city" })), ...wardsAt.map((w) => point(w, { name: w.name, kind: "ward" }))]);
    map = new GL.Map({
      container: $("#m-map"),
      style: style(),
      center: [139.72, 35.62],
      zoom: 9,
      minZoom: TOUCH ? 7.2 : 8,
      maxZoom: 16.4,
      maxBounds: [
        [138.1, 34.6],
        [141.4, 36.75],
      ],
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      maxPitch: 0,
      fadeDuration: 180,
      renderWorldCopies: false,
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
  } catch (e) {
    $("#m-hint").hidden = false;
    $("#m-hint").textContent = base
      ? "This browser can't draw the map. The list and filters work as usual."
      : "The map didn't load. Reload the page to try again. The list and filters work as usual.";
    root.classList.add("nomap");
    return { update() {}, show() {}, hover() {}, view: () => null, setShade() {}, setFull() {}, isFull: () => false };
  }
  const put = (id, d) => {
    if (live) map.getSource(id)?.setData(d);
  };
  map.once("load", () => {
    live = true;
    put("reach", reach());
    put("shapes", shapes());
    put("guard", guard);
    map.setFilter("stations", named());
    root.classList.add("ready");
  });

  // ---- price pins, gathered into counts when they would overlap ----
  const pins = new Map();
  let memo = {},
    step = 0;
  const level = () => Math.floor(map.getZoom() + 0.4); // counts regroup as you pass each level, not only when you stop
  function gather(z) {
    if (memo[z]) return memo[z];
    const spots = groupBy(S.hits, (l) => `${l.lat},${l.lng}`),
      out = [],
      grid = new Map(),
      X = 64,
      Y = 37,
      k = (512 * 2 ** z) / WORLD;
    for (const homes of spots.values()) {
      const [ux, uy] = unit(homes[0]),
        x = ux * k,
        y = uy * k,
        c0 = { x, y, homes: [...homes], one: true, lng: homes[0].lng, lat: homes[0].lat };
      const cx = Math.floor(x / X),
        cy = Math.floor(y / Y);
      let best = null,
        d = 1;
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          for (const c of grid.get(`${cx + i},${cy + j}`) ?? []) {
            const e = Math.max(Math.abs(c.x - x) / X, Math.abs(c.y - y) / Y);
            if (e < d) {
              d = e;
              best = c;
            }
          }
      if (best) {
        best.homes.push(...homes);
        best.one = false;
      } else {
        out.push(c0);
        const q = `${cx},${cy}`;
        (grid.get(q) ?? grid.set(q, []).get(q)).push(c0);
      }
    }
    return (memo[z] = out);
  }
  const short = (n) => `¥${Math.round(n / 1000)}k`;
  const pinText = (c) => (c.one ? (c.homes.length > 1 ? `${c.homes.length} homes` : short(engine.monthly(c.homes[0]))) : String(c.homes.length));
  function drawPins() {
    const z = level(),
      b = map.getBounds(),
      pw = (b.getEast() - b.getWest()) * 0.2,
      ph = (b.getNorth() - b.getSouth()) * 0.2,
      want = new Map(),
      mark = new Set(chosen),
      star = new Set(S.picks.map((p) => p.id)),
      pinned = new Set(S.pinned);
    for (const c of gather(z)) {
      if (c.lng < b.getWest() - pw || c.lng > b.getEast() + pw || c.lat < b.getSouth() - ph || c.lat > b.getNorth() + ph) continue;
      const ids = c.homes.map((l) => l.id),
        cls = `${c.one ? "price" : "many"}${ids.some((i) => mark.has(i)) ? " hot" : ""}${ids.some((i) => star.has(i)) ? " star" : ""}${ids.some((i) => pinned.has(i)) ? " kept" : ""}`;
      want.set(`${ids[0]}|${ids.length}|${c.one}`, { c, ids, cls }); // the same pin stays put from one level to the next
    }
    for (const [key, p] of pins)
      if (!want.has(key)) {
        p.m.remove();
        pins.delete(key);
      }
    for (const [key, { c, ids, cls }] of want) {
      let p = pins.get(key);
      if (!p) {
        const n = ids.length,
          d = n < 10 ? 34 : n < 50 ? 40 : n < 200 ? 48 : 56,
          low = Math.min(...c.homes.map(engine.monthly)),
          e = document.createElement("div"),
          label = n === 1 ? `${c.homes[0].building}, ${yen(low)} a month` : `${n} homes from ${yen(low)} a month`;
        e.innerHTML = `<span${c.one ? "" : ` style="width:${d}px;height:${d}px"`}>${pinText(c)}</span>`;
        e.title = label;
        e.tabIndex = 0;
        const go = (ev) => {
          ev.stopPropagation();
          if (drawing) return;
          const now = pins.get(key)?.c ?? c;
          if (now.one || map.getZoom() >= 16) return choose(ids, true);
          touch();
          const bs = new GL.LngLatBounds();
          for (const l of now.homes) bs.extend([l.lng, l.lat]);
          map.fitBounds(bs, { padding: pad(56), maxZoom: 16, duration: 650 });
        };
        e.addEventListener("click", go);
        e.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            const now = pins.get(key)?.c ?? c;
            go(ev);
            if (now.one || map.getZoom() >= 16) $(`#m-cards [data-home="${now.homes[0].id}"]`)?.focus({ preventScroll: true });
          }
        });
        e.addEventListener("dblclick", (ev) => ev.stopPropagation());
        p = { e, m: new GL.Marker({ element: e, subpixelPositioning: true }).setLngLat([c.lng, c.lat]).addTo(map), cls: "" };
        e.setAttribute("role", "button");
        e.setAttribute("aria-label", label);
        pins.set(key, p);
      }
      p.c = c;
      if (p.cls !== cls) {
        for (const x of p.cls.split(" ")) x && p.e.classList.remove(x);
        p.e.classList.add("pin", ...cls.split(" "));
        p.cls = cls;
        p.e.setAttribute("aria-label", p.e.title + (cls.includes("star") ? ", includes a recommended home" : ""));
        p.e.style.zIndex = cls.includes("hot") ? 30 : cls.includes("star") ? 20 : c.one ? 5 : 10;
      }
    }
    if (z !== step || guard.of !== memo) {
      step = z;
      guard = FEATURES(gather(z).map((c) => point(c, { t: c.one ? "¥000k" : "00" })));
      guard.of = memo;
      put("guard", guard);
      turnFlags();
    }
  }

  // ---- what the filters look like on the map ----
  // A place label goes above its point, or wherever around it no pin is in the way.
  const SIDES = [
    ["", 0, -22],
    ["below", 0, 22],
    ["right", 1, 0],
    ["left", -1, 0],
  ];
  let flags = [];
  function turnFlags() {
    const z = level(),
      k = (512 * 2 ** z) / WORLD,
      cs = gather(z),
      wide = size().x;
    for (const { m, ll, w, e } of flags) {
      const [ux, uy] = unit(ll),
        x = ux * k,
        y = uy * k,
        at = map.project([ll.lng, ll.lat]).x,
        off = (sx) => {
          const c = at + sx * (w / 2 + 14);
          return Math.max(0, w / 2 + 6 - c, c + w / 2 + 6 - wide + (full || !TOUCH ? 58 : 0)) * 14;
        },
        hit = ([, sx, dy]) =>
          off(sx) +
          cs.reduce(
            (a, c) =>
              a + Math.max(0, Math.min(w, w / 2 + (c.one ? 30 : 20) - Math.abs(c.x - (x + sx * (w / 2 + 14))))) * Math.max(0, 13 + (c.one ? 14 : 20) - Math.abs(c.y - (y + dy))),
            0,
          ),
        best = SIDES.reduce((a, b) => (hit(b) < hit(a) ? b : a));
      e.classList.remove("below", "right", "left");
      if (best[0]) e.classList.add(best[0]);
    }
  }
  function drawMarks() {
    for (const f of flags) f.m.remove();
    flags = [];
    const a = S.args;
    const flag = (p, t) => {
      const e = document.createElement("div");
      e.className = "flag";
      e.innerHTML = `<span>${esc(t)}</span>`;
      const m = new GL.Marker({ element: e, subpixelPositioning: true }).setLngLat([p.lng, p.lat]).addTo(map);
      e.style.zIndex = 2;
      flags.push({ m, e, ll: p, w: e.firstChild.offsetWidth });
    };
    if (a.near) flag(a.near, a.near.place ?? "Here");
    if (S.dest) flag(at.get(S.dest), S.dest === "Tokyo" ? "Tokyo Station" : S.dest);
    put("shapes", shapes());
    if (live) {
      map.setFilter("stations", named());
      map.setFilter("cities", ["all", ["==", ["get", "kind"], "city"], ["!=", ["get", "name"], S.dest ?? ""]]);
    }
    turnFlags();
  }
  function key() {
    const e = $("#m-key"),
      sw = (c, t) => `<span><i style="background:${c}"></i>${t}</span>`;
    e.innerHTML =
      shade === "travel"
        ? S.dest
          ? `<b>To ${esc(S.dest === "Tokyo" ? "Tokyo Station" : S.dest)}</b>${bands()
              .map((b, i, v) => sw(tint(bandLook(i, v.length)), `${b} min`))
              .join("")}`
          : `<b>Travel time to where?</b><button class="link" data-act="choose">Choose a station</button>`
        : shade === "price"
          ? `<b>Rent per m² a month</b><div class="ramp">${SHADES.map((s) => `<i style="background:${tint(s)}"></i>`).join("")}</div><div class="ends"><span>under ¥2,000</span><span>¥4,000+</span></div>`
          : "";
    e.hidden = shade === "none";
    $("#m-shade").value = shade;
  }
  function restyle() {
    map.setStyle(style(), { diff: true });
    key();
  }
  function setShade(v) {
    shade = v;
    if (live) {
      map.setLayoutProperty("price", "visibility", v === "price" ? "visible" : "none");
      put("reach", reach());
    }
    key();
    on.shade?.(v);
  }

  // ---- the part of the map not covered by controls ----
  const size = () => {
    const e = $("#m-map");
    return { x: e.clientWidth, y: e.clientHeight };
  };
  const room = () =>
    full
      ? {
          top: Math.min(
            Math.max($(".m-top").offsetHeight, $("#m-reply").hidden ? 0 : $("#m-reply").getBoundingClientRect().bottom - area.getBoundingClientRect().top) + 24,
            size().y * 0.48,
          ),
          bottom: Math.min($("#m-strip").offsetHeight + 52, size().y * 0.42),
          left: size().x < 700 ? 44 : 60,
          right: size().x < 700 ? 76 : 110,
        }
      : TOUCH
        ? size().y < 140
          ? { top: 28, bottom: 24, left: 40, right: 150 }
          : { top: 32, bottom: 62, left: 44, right: 44 }
        : { top: 66, bottom: 44, left: 48, right: 106 };
  const pad = (n) => {
    const r = room();
    return { top: r.top + n / 2, bottom: r.bottom + n / 2, left: r.left + n / 2, right: r.right + n / 2 };
  };
  const visible = () => {
    const s = size(),
      r = full ? { t: Math.min(68, $(".m-top").offsetHeight), b: $("#m-cards").offsetHeight + 28 } : { t: 0, b: 0 },
      a = map.unproject([0, s.y - r.b]),
      b = map.unproject([s.x, r.t]);
    return { w: a.lng, s: a.lat, e: b.lng, n: b.lat, has: (l) => l.lng >= a.lng && l.lng <= b.lng && l.lat >= a.lat && l.lat <= b.lat };
  };
  const boxOf = (v) => [v.w, v.s, v.e, v.n].map((x) => +x.toFixed(5));
  let fitted = false; // the view is one that fit() chose, so a turned screen gets it again
  function fit(animate) {
    const a = S.args,
      b = new GL.LngLatBounds();
    if (a.map_shape) a.map_shape.forEach((p) => b.extend(p));
    else if (a.near) {
      const k = (a.near.km ?? 1) / 100;
      b.extend([a.near.lng - k * 1.22, a.near.lat - k]).extend([a.near.lng + k * 1.22, a.near.lat + k]);
    } else if (S.hits.length) {
      S.hits.forEach((l) => b.extend([l.lng, l.lat]));
      if (S.dest) b.extend([at.get(S.dest).lng, at.get(S.dest).lat]);
    } else if (a.map_area) b.extend([a.map_area[0], a.map_area[1]]).extend([a.map_area[2], a.map_area[3]]);
    else b.extend([139.45, 35.4]).extend([140, 35.9]);
    moved = false;
    fitted = true;
    touched = 0;
    map.fitBounds(b, { padding: full ? pad(28) : room(), maxZoom: 14, duration: animate && !CALM ? 800 : 0 });
  }

  // ---- “search here” and the strip of homes ----
  let stripIds = "",
    hold = 0;
  const usable = () => full || !TOUCH;
  let clearSince = 0;
  function after() {
    if (!full && chosen.length) {
      const v = visible();
      if (!chosen.some((i) => v.has(homeOf.get(i)))) chosen = [];
    }
    drawPins();
    turnFlags();
    const c = $("#m-clear"),
      off = drawing || !(S.args.map_shape || S.args.map_area || S.args.near);
    if (c.hidden && !off) clearSince = Date.now();
    c.hidden = off;
    const b = $("#m-here");
    b.hidden = !moved || !usable() || drawing || !!root.querySelector(".maplibregl-popup");
    if (!b.hidden) {
      let n = 0;
      try {
        n = engine.match({ ...placeless(S.args), map_area: boxOf(visible()) }).hits.length;
      } catch {}
      b.disabled = !n;
      b.textContent = n ? `Show ${plural(n, "home")} in this area` : "No matching homes in this area";
    }
    strip();
  }
  function strip() {
    const e = $("#m-strip"),
      here = full ? S.hits.filter(visible().has) : [];
    let ids = chosen;
    if (full) {
      ids = here.slice(0, 30).map((l) => l.id);
      ids = [...chosen.filter((i) => !ids.includes(i)), ...ids];
    }
    e.hidden = !ids.length && !full;
    $("#m-count").innerHTML = full
      ? S.hits.length
        ? `${here.length === S.hits.length ? S.total : `${here.length.toLocaleString("en-US")} of ${plural(S.hits.length, S.noun ?? "home")} in view`}${S.best ? `<i>${S.best}</i>` : ""}`
        : `Nothing matches all of that.${S.loosen?.length ? " Drop one to see more:" : ""}`
      : "";
    $("#m-star").hidden = !S.best;
    $("#m-star").textContent = S.best;
    const rest = here.length - 30,
      now = ids.join() + S.dest + rest + (S.hits.length ? "" : JSON.stringify(S.loosen));
    if (now !== stripIds) {
      stripIds = now;
      $("#m-cards").innerHTML =
        full && !S.hits.length
          ? (S.loosen ?? []).map(([k, t, n]) => `<button class="mini drop" data-drop="${esc(k)}"><div><b>${esc(t)}</b><span>${n}</span></div></button>`).join("")
          : ids.map((i) => mini(homeOf.get(i))).join("") +
            (full && rest > 0 ? `<button class="mini drop" data-list><div><b>${rest.toLocaleString("en-US")} more</b><span>Zoom in, or see the list</span></div></button>` : "");
      const c = chosen.length && $(`#m-cards [data-home="${chosen[0]}"]`);
      hold = Date.now() + 700;
      $("#m-cards").scrollLeft = c ? c.offsetLeft - 14 : 0;
    }
    for (const c of $("#m-cards").children) c.classList.toggle("hot", chosen.includes(c.dataset.home));
  }
  function choose(ids, scroll) {
    chosen = ids;
    drawPins();
    strip();
    if (scroll && ids.length) {
      hold = Date.now() + 700;
      const c = $(`#m-cards [data-home="${ids[0]}"]`);
      if (c) $("#m-cards").scrollTo({ left: c.offsetLeft - 14, behavior: CALM ? "auto" : "smooth" });
    }
  }
  let wait;
  $("#m-cards").addEventListener(
    "scroll",
    () => {
      clearTimeout(wait);
      wait = setTimeout(() => {
        if (!full || Date.now() < hold) return;
        const box = $("#m-cards"),
          c = [...box.querySelectorAll("[data-home]")].find((q) => q.offsetLeft + q.offsetWidth / 2 > box.scrollLeft);
        if (c && !chosen.includes(c.dataset.home)) {
          chosen = [c.dataset.home];
          drawPins();
          for (const q of box.children) q.classList.toggle("hot", q === c);
        }
      }, 130);
    },
    { passive: true },
  );
  $("#m-x").onclick = () => choose([]);
  // With a mouse, the wheel moves the strip sideways.
  $("#m-cards").addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      $("#m-cards").scrollBy({ left: e.deltaY * (e.deltaMode ? 30 : 1.6), behavior: "auto" });
    },
    { passive: false },
  );
  $("#m-cards").addEventListener("click", (e) => {
    const c = e.target.closest("[data-home],[data-drop],[data-list]");
    if (c) c.dataset.home ? on.open(c.dataset.home) : c.dataset.drop ? on.drop(c.dataset.drop) : setFull(false);
  });

  // ---- drawing a shape ----
  function setDrawing(v) {
    drawing = v;
    root.classList.toggle("drawing", v);
    $("#m-draw").setAttribute("aria-pressed", v);
    $("#m-hint").hidden = !v;
    if (v) $("#m-hint").textContent = "Draw around the area you want";
    if (!v && trail) {
      trail = null;
      put("shapes", shapes());
    }
    handlers();
    after();
  }
  const area = $("#m-map"),
    spot = (e) => {
      const r = area.getBoundingClientRect();
      return map.unproject([e.clientX - r.left, e.clientY - r.top]).toArray();
    },
    stop = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
  let path = [];
  area.addEventListener(
    "pointerdown",
    (e) => {
      if (!drawing || !e.isPrimary) return;
      stop(e);
      area.setPointerCapture(e.pointerId);
      trail = [spot(e)];
      path = [[e.clientX, e.clientY]];
    },
    true,
  );
  area.addEventListener(
    "pointermove",
    (e) => {
      if (!trail || !e.isPrimary) return;
      stop(e);
      const q = path.at(-1);
      if (Math.hypot(e.clientX - q[0], e.clientY - q[1]) < 5) return;
      path.push([e.clientX, e.clientY]);
      trail.push(spot(e));
      put("shapes", shapes());
    },
    true,
  );
  area.addEventListener(
    "pointerup",
    (e) => {
      if (!trail || !e.isPrimary) return;
      e.stopPropagation();
      const xs = path.map((p) => p[0]),
        ys = path.map((p) => p[1]),
        every = Math.ceil(trail.length / 60),
        p = trail.filter((_, i) => i % every === 0).map((q) => q.map((v) => +v.toFixed(5))),
        big = p.length > 2 && Math.max(...xs) - Math.min(...xs) > 24 && Math.max(...ys) - Math.min(...ys) > 24;
      const flat =
        Math.abs(
          path.reduce((s, q, i) => {
            const n = path[(i + 1) % path.length];
            return s + q[0] * n[1] - n[0] * q[1];
          }, 0),
        ) /
          2 <
        0.12 * (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
      if (!big || flat) {
        trail = null;
        put("shapes", shapes());
        $("#m-hint").textContent = "Draw a loop around the area";
        return;
      }
      setDrawing(false);
      setTimeout(() => on.shape(p)); // after this press has been counted as a touch of the map
    },
    true,
  );
  area.addEventListener("pointercancel", () => trail && setDrawing(false), true);

  // ---- tapping a station ----
  let popup = null;
  map.on("click", (e) => {
    if (drawing || !usable()) return;
    if (chosen.length && !full) choose([]);
    if (map.getZoom() < 10.8) return;
    const best = data.stations
      .map((s) => {
        const p = map.project([s.lng, s.lat]);
        return [Math.hypot(p.x - e.point.x, p.y - e.point.y), s];
      })
      .sort((a, b) => a[0] - b[0])[0];
    if (best[0] > (TOUCH ? 24 : 14)) return;
    const s = best[1],
      n = engine.match({ ...placeless(S.args), stations: [s.name] }).hits.length;
    touched = 0;
    $("#m-here").hidden = true;
    popup?.remove();
    popup = new GL.Popup({ offset: 12, maxWidth: "270px", padding: full ? room() : { top: 8, bottom: 8, left: 8, right: 60 } })
      .setLngLat([s.lng, s.lat])
      .setHTML(
        `<h4><b>${esc(s.name)}</b> <span lang="ja">${esc(s.jp)}</span></h4><p>${esc(s.lines.join(", "))}</p><div><button data-act="commute" data-s="${esc(s.name)}">Commute to here</button>${n ? `<button data-act="only" data-s="${esc(s.name)}">See ${plural(n, "home")}</button>` : `<p>No matching homes at this station.</p>`}</div>`,
      )
      .addTo(map);
    popup.on("close", () => setTimeout(after, 50));
    // Move the map if a control would cover the window that has just opened.
    if (full) {
      const q = popup.getElement().getBoundingClientRect(),
        r = room(),
        z = size(),
        dx = Math.min(0, q.left - 10) || Math.max(0, q.right - (z.x - r.right + 40)),
        dy = Math.min(0, q.top - r.top + 14) || Math.max(0, q.bottom - (z.y - r.bottom + 20));
      if (dx || dy) map.panBy([dx, dy], { duration: CALM ? 0 : 250 });
    }
  });
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "choose") return on.chooseStation();
    popup?.remove();
    if (b.dataset.act === "commute") {
      shade = "travel";
      on.commute(b.dataset.s);
      setShade("travel");
    } else on.station(b.dataset.s);
  });

  // ---- moving, opening and closing ----
  function touch() {
    touched = Date.now();
  }
  for (const e of ["pointerdown", "pointerup", "wheel", "touchmove", "touchend", "keydown", "dblclick"]) area.addEventListener(e, touch, { passive: true, capture: true });
  // The scale: the longest round distance that fits in 90 pixels.
  function scale() {
    const c = map.getCenter(),
      px = (40075016.7 * Math.cos((c.lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom()),
      most = 90 * px,
      ten = 10 ** Math.floor(Math.log10(most)),
      m = [5, 2, 1].find((k) => k * ten <= most) * ten;
    $("#m-scale i").style.width = `${Math.round(m / px)}px`;
    $("#m-scale span").textContent = m < 1000 ? `${m} m` : `${m / 1000} km`;
  }
  let tick = 0;
  map.on("move", scale);
  scale();
  map.on("move", () => {
    const now = performance.now();
    if (level() !== step || now - tick > 140) {
      tick = now;
      drawPins();
    }
  });
  map.on("moveend", () => {
    if (Date.now() - touched < 1800) {
      moved = true;
      fitted = false;
    }
    after();
  });
  let turned;
  new ResizeObserver(() => {
    clearTimeout(turned);
    turned = setTimeout(() => {
      if (fitted && live) fit(false);
    }, 160);
  }).observe($("#m-map"));
  function handlers() {
    const v = usable() && !drawing ? "enable" : "disable";
    for (const h of ["dragPan", "touchZoomRotate", "doubleClickZoom", "keyboard"]) map[h][v]();
    map.touchZoomRotate.disableRotation();
    map.scrollZoom[(full || split) && !drawing ? "enable" : "disable"]();
  }
  area.addEventListener("pointerdown", () => usable() && !drawing && map.scrollZoom.enable());
  root.addEventListener("mouseleave", () => full || split || map.scrollZoom.disable());
  let left = null;
  function setFull(v) {
    if (v === full) return;
    const args = JSON.stringify(S.args);
    if (!v) left = moved ? { args, center: map.getCenter(), zoom: map.getZoom() } : null;
    full = v;
    chosen = [];
    stripIds = "";
    if (drawing) setDrawing(false);
    popup?.remove();
    root.classList.toggle("full", v);
    document.documentElement.classList.toggle("mapped", v);
    for (let e = root; e !== document.body; e = e.parentElement)
      for (const s of e.parentElement.children) if (s !== e && !["DIALOG", "SCRIPT", "STYLE"].includes(s.tagName)) s.inert = v;
    v ? $(".m-top").append($("#m-mid")) : $(".m-top").after($("#m-mid"));
    v ? $("#m-chips").before($("#m-shade")) : $(".m-left").prepend($("#m-shade"));
    on.full(v);
    handlers();
    map.resize();
    fit(false);
    if (v && left?.args === args) {
      map.jumpTo(left);
      fitted = false;
      moved = true;
    }
    after();
    (v ? $("#m-close") : $("#m-open")).focus({ preventScroll: true });
  }
  new ResizeObserver(() => {
    const v = getComputedStyle(root).getPropertyValue("--split").trim() === "1";
    if (v !== split) {
      split = v;
      handlers();
    }
  }).observe(area);
  handlers();
  $("#m-open").onclick = $("#m-tap").onclick = () => setFull(true);
  $("#m-close").onclick = () => setFull(false);
  $("#m-in").onclick = () => {
    touch();
    map.zoomTo(map.getZoom() + 1, { duration: 350 });
  };
  $("#m-out").onclick = () => {
    touch();
    map.zoomTo(map.getZoom() - 1, { duration: 350 });
  };
  $("#m-fit").onclick = () => fit(true);
  $("#m-draw").onclick = () => setDrawing(!drawing);
  $("#m-shade").onchange = (e) => setShade(e.target.value);
  $("#m-here").onclick = () => {
    moved = false;
    touched = 0;
    on.area(boxOf(visible()));
  };
  // It takes the place of the button above it, so a double click there must not undo what was just set.
  $("#m-clear").onclick = (e) => {
    if (Date.now() - clearSince < 500) return;
    moved = false;
    touched = 0;
    on.clear();
    if (!e.detail) $("#m-draw").focus({ preventScroll: true });
  };
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
    if (drawing) setDrawing(false);
    else if (popup?.isOpen()) popup.remove();
    else if (full) setFull(false);
  });
  const theme = () => {
    const now = LOOK[isDark() ? "dark" : "light"];
    if (now !== look) {
      look = now;
      restyle();
    }
  };
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", theme);
  new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  let first = true;
  return {
    update(next, move, stay) {
      if (move && stay && moved && next.hits.some(visible().has)) move = false;
      const was = `${S.dest}${bands()}`;
      S = next;
      memo = {};
      chosen = move && full ? S.picks.slice(0, 1).map((p) => p.id) : move ? [] : chosen.filter((i) => S.hits.some((l) => l.id === i));
      drawMarks();
      if (shade === "travel" && was !== `${S.dest}${bands()}`) {
        put("reach", reach());
        if (live && bands().length !== 3) restyle();
      }
      key();
      if (move) fit(!first);
      first = false;
      after();
    },
    show(id) {
      const l = homeOf.get(id);
      if (TOUCH || !split) setFull(true);
      moved = fitted = false;
      touched = 0;
      choose([id], true);
      const r = room();
      map.easeTo({ center: [l.lng, l.lat], zoom: 15, offset: [(r.left - r.right) / 2, (r.top - r.bottom) / 2], duration: 0 });
      after();
    },
    hover(id) {
      for (const p of pins.values()) p.e.classList.toggle("peek", !!id && !full && p.c.homes.some((l) => l.id === id));
    },
    view: () => (usable() ? boxOf(visible()) : null),
    setShade,
    setFull,
    isFull: () => full,
    engine: map,
  };
}
