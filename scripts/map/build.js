// Turns the raw downloads (see lib.js) into the page's map files: public/map/base.json and one street file per zoom 12 tile.
// It empties that folder first, so run preview.mts afterwards to draw preview.svg again.
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import pc from "polygon-clipping";
import { AREAS } from "../listings/data/areas.js";
import { LINES } from "../listings/data/rail.js";
import { here, join, pack, RAW, readTile, road, thin, toLL, toXY, WIDTH } from "./lib.js";

const out = here("../../public/map/");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const J = (f) => JSON.parse(readFileSync(f, "utf8")),
  list = (f) =>
    readFileSync(f, "utf8")
      .trim()
      .split("\n")
      .map((s) => [s, ...s.replace(".mvt", "").split("/").map(Number)]);
const [OX, OY] = toXY(138.95, 36.15).map(Math.floor);

const group = (feats, cls) => {
  const g = {};
  for (const f of feats) {
    const k = cls(f.p);
    if (k) (g[k] ??= []).push(f.line);
  }
  return g;
};
const line = (o) => JSON.stringify(o);

// ---- street files ----
const streams = new Map(); // small rivers by zoom 14 tile, for the street files
const big = {};
for (const [f, z, x, y] of list(RAW + "rv.ok"))
  for (const { p, line: l } of readTile(RAW + "rvrcl/" + f, z, x, y)) {
    if (/地下/.test(p.type)) continue;
    if (p.rivCode in WIDTH || p.rivCtg) {
      const [lng, lat] = toLL(...l[l.length >> 1]),
        w = WIDTH[p.rivCode],
        v = typeof w === "function" ? w(lat, lng) : (w ?? 16);
      (big[v] ??= []).push(l);
    } else {
      const k = `${Math.floor(l[0][0] / 1024)}/${Math.floor(l[0][1] / 1024)}`;
      (streams.get(k) ?? streams.set(k, []).get(k)).push(l);
    }
  }
const files = new Map();
let verts = 0;
for (const [f, z, x, y] of list(RAW + "rd.ok").filter((t) => t[1] === 14)) {
  const g = group(readTile(RAW + "rdcl/" + f, z, x, y), road),
    rec = { x, y };
  for (const k of "mabcdp")
    if (g[k]) {
      const ls = join(g[k]).map((l) => thin(l, k === "p" ? 2 : 1.1));
      verts += ls.reduce((a, l) => a + l.length, 0);
      const s = pack(ls, x * 1024, y * 1024);
      if (s) rec[k] = s;
    }
  const w = streams.get(`${x}/${y}`);
  if (w)
    rec.w = pack(
      join(w).map((l) => thin(l, 1.5)),
      x * 1024,
      y * 1024,
    );
  const key = `${x >> 2}-${y >> 2}`;
  (files.get(key) ?? files.set(key, []).get(key)).push(rec);
}
for (const [k, recs] of files) writeFileSync(`${out}s-${k}.json`, "[\n" + recs.map(line).join(",\n") + "\n]\n");

// ---- the overview ----
const buckets = new Map();
for (const [f, z, x, y] of list(RAW + "rd.ok").filter((t) => t[1] === 12)) {
  const g = group(readTile(RAW + "rdcl/" + f, z, x, y), (p) => {
    const k = road(p);
    return "mab".includes(k) && p.rdCtg !== "市区町村道等" ? k : null;
  });
  const key = `${x >> 1}/${y >> 1}`,
    b = buckets.get(key) ?? buckets.set(key, { x: x >> 1, y: y >> 1, m: [], a: [], b: [] }).get(key);
  for (const k in g) b[k].push(...g[k]);
}
const bucket = (x, y) => buckets.get(`${x}/${y}`) ?? buckets.set(`${x}/${y}`, { x, y, m: [], a: [], b: [] }).get(`${x}/${y}`),
  B = 8192;
// Cut long lines so each square holds only what crosses it.
function cut(lines, put) {
  for (const l of lines) {
    const open = new Map();
    for (let i = 1; i < l.length; i++) {
      const [p, q] = [l[i - 1], l[i]],
        now = new Set();
      for (let x = Math.floor((Math.min(p[0], q[0]) - 60) / B); x <= Math.floor((Math.max(p[0], q[0]) + 60) / B); x++)
        for (let y = Math.floor((Math.min(p[1], q[1]) - 60) / B); y <= Math.floor((Math.max(p[1], q[1]) + 60) / B); y++) {
          const k = `${x}/${y}`;
          now.add(k);
          if (open.has(k)) open.get(k).push(q);
          else {
            const n = [p, q];
            open.set(k, n);
            put(bucket(x, y), n);
          }
        }
      for (const k of [...open.keys()]) if (!now.has(k)) open.delete(k);
    }
  }
}
// Clip a closed ring to a square, one side at a time.
function clip(ring, x0, y0, x1, y1) {
  for (const [ax, lim, keep] of [
    [0, x0, 1],
    [0, x1, -1],
    [1, y0, 1],
    [1, y1, -1],
  ]) {
    const out = [],
      ok = (p) => (p[ax] - lim) * keep >= 0;
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i],
        q = ring[(i + 1) % ring.length],
        a = ok(p),
        b = ok(q);
      if (a) out.push(p);
      if (a !== b) {
        const t = (lim - p[ax]) / (q[ax] - p[ax]);
        out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    }
    ring = out;
    if (ring.length < 3) return null;
  }
  return ring;
}
const rings = (g) =>
  !g
    ? []
    : (g.type === "Polygon" ? [g.coordinates] : g.coordinates)
        .flat()
        .map((r) => r.map((p) => toXY(...p)))
        .filter(
          (r) =>
            Math.abs(
              r.reduce((a, p, i) => {
                const q = r[(i + 1) % r.length];
                return a + p[0] * q[1] - q[0] * p[1];
              }, 0),
            ) /
              2 >
            1500,
        ); // no specks under about 5,000 m2
const seaFile = J(RAW + "sea.json"),
  sea = (seaFile.geometries ?? seaFile.features.map((f) => f.geometry))
    .flatMap((g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates))
    .map((p) => p.map((r) => r.slice(0, -1).map((q) => toXY(...q))));
const inner = J(RAW + "inner.json"),
  lines2 = (inner.geometries ?? inner.features.map((f) => f.geometry))
    .flatMap((g) => (g.type === "LineString" ? [g.coordinates] : g.coordinates))
    .map((l) => l.map((p) => toXY(...p)));
// The sea, not the land, is what gets filled: land is the page colour underneath, so no seams show.
const turn = (ring) =>
  ring.reduce((a, p, i) => {
    const q = ring[(i + 1) % ring.length];
    return a + p[0] * q[1] - q[0] * p[1];
  }, 0);
const facing = (ring, sign) => (Math.sign(turn(ring)) === sign ? ring : ring.slice().reverse());
for (const [outer, ...holes] of sea) {
  const xs = outer.map((p) => p[0]),
    ys = outer.map((p) => p[1]);
  for (let x = Math.floor(Math.min(...xs) / B); x <= Math.max(...xs) / B; x++)
    for (let y = Math.floor(Math.min(...ys) / B); y <= Math.max(...ys) / B; y++) {
      const box = [x * B - 24, y * B - 24, (x + 1) * B + 24, (y + 1) * B + 24],
        c = clip(outer, ...box);
      if (!c) continue;
      // Clipping one side at a time leaves zero-width bridges along the box; the union dissolves them, or they would show as hairlines on land.
      const clean = pc.difference(
        [c],
        ...holes
          .map((h) => clip(h, ...box))
          .filter(Boolean)
          .map((h) => [h]),
      );
      for (const poly of clean) (bucket(x, y).sea ??= []).push(...poly.map((r, i) => facing(r.slice(0, -1), i ? -1 : 1)));
    }
}
cut(join(lines2), (b, l) => (b.borders ??= []).push(l));
// ---- the surroundings, as far as the map can be moved: main roads, main rivers and boundaries only ----
const near = new Set(
  list(RAW + "rd.ok")
    .filter((t) => t[1] === 12)
    .map(([, , x, y]) => `${x}/${y}`),
); // zoom 12 tiles already covered in detail
const outside = (l) => {
  const runs = [];
  let run = null;
  for (let i = 1; i < l.length; i++) {
    const mx = (l[i][0] + l[i - 1][0]) / 2,
      my = (l[i][1] + l[i - 1][1]) / 2;
    if (near.has(`${Math.floor(mx / 4096)}/${Math.floor(my / 4096)}`)) {
      run = null;
      continue;
    }
    if (!run) runs.push((run = [l[i - 1]]));
    run.push(l[i]);
  }
  return runs;
};
const farRoads = { m: [], a: [], b: [] };
for (const [f, z, x, y] of list(RAW + "far10.ok"))
  for (const { p, line: l } of readTile(RAW + "rdcl/" + f, z, x, y)) {
    const k = road(p);
    if (farRoads[k] && p.rdCtg !== "市区町村道等") farRoads[k].push(...outside(l));
  }
for (const k in farRoads)
  cut(
    join(farRoads[k])
      .map((l) => thin(l, k === "b" ? 26 : 18))
      .filter((l) => l.length > 2 || Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) > 60),
    (b, l) => b[k].push(l),
  );
const farRivers = {};
for (const [f, z, x, y] of list(RAW + "farrv.ok"))
  for (const { p, line: l } of readTile(RAW + "rvrcl/" + f, z, x, y))
    if (!/地下/.test(p.type) && (p.rivCode in WIDTH || p.rivCtg === "一級河川")) {
      const [lng, lat] = toLL(...l[l.length >> 1]),
        w = WIDTH[p.rivCode],
        v = typeof w === "function" ? w(lat, lng) : (w ?? 16);
      (farRivers[v] ??= []).push(...outside(l));
    }
for (const [w, ls] of Object.entries(farRivers))
  cut(
    join(ls)
      .map((l) => thin(l, 26))
      .filter((l) => l.length > 2 || Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) > 120),
    (b, l) => ((b.rivers ??= {})[w] ??= []).push(l),
  );
const fl = J(RAW + "farlines.json");
cut(
  join(
    (fl.geometries ?? fl.features.map((f) => f.geometry))
      .filter(Boolean)
      .flatMap((g) => (g.type === "LineString" ? [g.coordinates] : g.coordinates))
      .map((l) => l.map((p) => toXY(...p))),
  ),
  (b, l) => (b.borders ??= []).push(l),
);
for (const [w, ls] of Object.entries(big))
  cut(
    join(ls).map((x) => thin(x, 4)),
    (b, l) => ((b.rivers ??= {})[w] ??= []).push(l),
  );
const SAITAMA = {
  西区: "Nishi",
  北区: "Kita",
  大宮区: "Omiya",
  見沼区: "Minuma",
  中央区: "Chuo",
  桜区: "Sakura",
  浦和区: "Urawa",
  南区: "Minami",
  緑区: "Midori",
  岩槻区: "Iwatsuki",
};
const areas = J(RAW + "muni2.json")
  .features.filter((f) => f.geometry)
  .map((f) => {
    const j = f.properties.j;
    const s = j.match(/^さいたま市(.+)$/);
    const pref = f.properties.N03_001;
    const a = AREAS.find((a) => a.jp === j && !(pref !== "東京都" && /^(中央|北|港)区$/.test(j)));
    return { name: s ? `Saitama ${SAITAMA[s[1]]}` : a?.name, jp: j, m: rings(f.geometry) };
  })
  .filter((a) => a.name);
const color = new Map(J(RAW + "line.json").map((l) => [l.code, l.color]));
const rail = Object.entries(LINES).map(([code, name]) => {
  const d = J(`${RAW}poly/${code}.json`);
  return {
    name,
    color: color.get(+code) ?? "#888888",
    m: pack(
      join(d.features.map((f) => f.geometry.coordinates.map((p) => toXY(...p)))).map((l) => thin(l, 1.5)),
      OX,
      OY,
    ),
  };
});
const roads = [...buckets.values()].map((b) => {
  const r = { x: b.x, y: b.y };
  for (const k of "mab") {
    const s = pack(
      join(b[k])
        .map((l) => thin(l, k === "b" ? 8 : 6))
        .filter((l) => l.length > 2 || Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) > 25),
      b.x * 8192,
      b.y * 8192,
    );
    if (s) r[k] = s;
  }
  if (b.sea) r.sea = pack(b.sea, b.x * B, b.y * B);
  if (b.borders) r.borders = pack(b.borders, b.x * B, b.y * B);
  if (b.rivers) r.rivers = Object.entries(b.rivers).map(([w, l]) => ({ w: +w, m: pack(l, b.x * B, b.y * B) }));
  return r;
});
const rows = (a) => "[\n" + a.map(line).join(",\n") + "\n]";
writeFileSync(
  out + "base.json",
  `{"origin":[${OX},${OY}],\n"rail":${rows(rail)},\n"areas":${rows(areas.map((a) => ({ name: a.name, jp: a.jp, m: pack(a.m, OX, OY) })))},\n"squares":${rows(roads)}}\n`,
);
const kb = readdirSync(out)
  .map((f) => [f, statSync(out + f).size / 1024])
  .sort((a, b) => b[1] - a[1]);
console.log(
  kb.length,
  "files",
  Math.round((kb.reduce((a, b) => a + b[1], 0) / 1024) * 10) / 10,
  "MB; street points",
  verts,
  "biggest",
  kb
    .slice(0, 5)
    .map((x) => `${x[0]} ${Math.round(x[1])}KB`)
    .join(", "),
  "areas",
  areas.length,
);
const b = J(out + "base.json");
console.log(Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.round(JSON.stringify(v).length / 1024) + "KB"])));
