// The search map. MapLibre draws it on the graphics card, so zooming is continuous; the ground comes from the
// packed files in map/, turned into vector tiles right here in the page.
import * as GL from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { onThemeChange, themeNow } from "../../ui/theme.ts";
import { clusters } from "./clusters.ts";
import { toDegrees, toWorld, WORLD } from "./geometry.ts";
import { loadGround } from "./ground.ts";
import { LOOK } from "./look.ts";
import { collection, fixedOverlays, placeShapes, pointAt, reachOf } from "./overlays.ts";
import { FONT, IDEOGRAPHS, mapStyle, namedStations, priceTints, travelTint } from "./style.js";

const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches,
  TOUCH = matchMedia("(hover: none)").matches;
/** The drawn ground, from south-west to north-east. Beyond it the sea just stops. */
const GROUND = [
  [137.95, 34.45],
  [141.55, 36.85],
];
let look = LOOK[themeNow()];

export async function createMap(root, { data, engine, opt, esc, lang, mini, placeless, on }) {
  const { names } = lang;
  let { map: words, format } = lang.words;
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

  // ---- the style ----
  const bands = () => {
    const m = S.args.max_commute_minutes;
    return m && m > 20 ? [m - 20, m - 10, m] : m ? [m / 2, m] : [20, 40, 60];
  };
  const reach = () => (shade === "travel" && S.dest ? reachOf(engine, data, S.dest, bands()) : collection([]));
  const shapes = () => placeShapes(S.args, trail);
  let trail = null,
    guard = collection([]);
  const style = () => mapStyle({ look, shade, bands: bands().length, dest: S.dest, data: { ...fixed, reach: reach(), shapes: shapes(), guard } });

  const fonts = Promise.all(["500", "600", "700"].map((w) => document.fonts.load(`${w} 24px "${FONT}"`)));
  const [ground] = await Promise.all([loadGround(), Promise.race([fonts, new Promise((r) => setTimeout(r, 4000))])]);
  GL.addProtocol("ground", async ({ url }) => ({ data: await ground.tile(url) }));
  const fixed = fixedOverlays(ground, data, opt, lang);
  look = LOOK[themeNow()]; // it may have changed while the ground was loading

  let map;
  try {
    map = new GL.Map({
      container: $("#m-map"),
      style: style(),
      center: [139.72, 35.62],
      zoom: 9,
      minZoom: 7,
      maxZoom: 16.4,
      maxBounds: GROUND,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      maxPitch: 0,
      fadeDuration: 180,
      localIdeographFontFamily: IDEOGRAPHS,
      locale: { "Map.Title": words.button, "Popup.Close": words.closeStation },
      renderWorldCopies: false,
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
  } catch (cause) {
    throw Object.assign(new Error("This browser can't draw the map", { cause }), { unable: true });
  }
  const put = (id, d) => {
    if (live) map.getSource(id)?.setData(d);
  };
  map.once("load", () => {
    live = true;
    put("reach", reach());
    put("shapes", shapes());
    put("guard", guard);
    map.setFilter("stations", namedStations(S.dest));
    root.classList.add("ready");
  });

  // ---- price pins, gathered into counts when they would overlap ----
  const pins = new Map();
  let memo = {},
    step = 0;
  const level = () => Math.floor(map.getZoom() + 0.4); // counts regroup as you pass each level, not only when you stop
  const gather = (z) => (memo[z] ??= clusters(S.hits, z));
  const pinText = (c) => (c.one ? (c.homes.length > 1 ? words.pins(c.homes.length) : format.pin(engine.monthly(c.homes[0]))) : String(c.homes.length));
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
          label = n === 1 ? words.pinLabel(names.building(c.homes[0].building), low) : words.pinsLabel(n, low);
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
        p.e.setAttribute("aria-label", cls.includes("star") ? words.recommended(p.e.title) : p.e.title);
        p.e.style.zIndex = cls.includes("hot") ? 30 : cls.includes("star") ? 20 : c.one ? 5 : 10;
      }
    }
    if (z !== step || guard.of !== memo) {
      step = z;
      guard = collection(gather(z).map((c) => pointAt(c, { t: c.one ? words.widest.price : words.widest.many, size: c.homes.length < 200 ? 18 : 36 })));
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
      const [ux, uy] = toWorld(ll),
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
      // Without a label of its own, MapLibre calls it "Map marker", in English.
      e.setAttribute("role", "img");
      e.setAttribute("aria-label", t);
      const m = new GL.Marker({ element: e, subpixelPositioning: true }).setLngLat([p.lng, p.lat]).addTo(map);
      e.style.zIndex = 2;
      flags.push({ m, e, ll: p, w: e.firstChild.offsetWidth });
    };
    if (a.near) flag(a.near, a.near.place ?? words.here);
    if (S.dest) flag(at.get(S.dest), names.stop(S.dest));
    put("shapes", shapes());
    if (live) {
      map.setFilter("stations", namedStations(S.dest));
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
          ? `<b>${esc(words.to(names.stop(S.dest)))}</b>${bands()
              .map((b, i, v) => sw(travelTint(look, i, v.length), words.minutes(b)))
              .join("")}`
          : `<b>${words.whereTo}</b><button class="link" data-act="choose">${words.choose}</button>`
        : shade === "price"
          ? `<b>${words.rent}</b><div class="ramp">${priceTints(look)
              .map((tint) => `<i style="background:${tint}"></i>`)
              .join("")}</div><div class="ends">${words.rentEnds.map((t) => `<span>${t}</span>`).join("")}</div>`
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
  /** A box in world units, and how many pixels one of them is at a zoom. */
  const world = ([[w, s], [e, n]]) => [...toWorld({ lng: w, lat: n }), ...toWorld({ lng: e, lat: s })];
  const scaleAt = (zoom) => (512 * 2 ** zoom) / WORLD;
  /** The furthest the map zooms out: it never shows anything beyond the ground, so on a tall phone that is soon. */
  const furthest = () => {
    const [w, n, e, s] = world(GROUND);
    return Math.max(map.getMinZoom(), Math.log2((Math.max(size().x / (e - w), size().y / (s - n)) * WORLD) / 512));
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
    const padding = full ? pad(28) : room(),
      duration = animate && !CALM ? 800 : 0,
      zoom = furthest(),
      px = scaleAt(zoom),
      [w, n, e, s] = world(b.toArray());
    // Too wide even so: line the homes up beside the buttons, which are on the right. The 7 leaves the pins as much room on either side.
    if ((e - w) * px > size().x - padding.left - padding.right)
      map.easeTo({ center: toDegrees(e - (size().x / 2 - room().right - 7) / px, (n + s) / 2 - (padding.top - padding.bottom) / 2 / px), zoom, duration });
    else map.fitBounds(b, { padding, maxZoom: 14, duration });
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
      b.textContent = n ? words.showArea(n) : words.noneInArea;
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
        ? `${here.length === S.hits.length ? S.total : words.inView(here.length, S.hits.length, S.allGood)}${S.best ? `<i>${S.best}</i>` : ""}`
        : words.nothing + (S.loosen?.length ? words.dropOne : "")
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
            (full && rest > 0 ? `<button class="mini drop" data-list><div><b>${words.more(rest)}</b><span>${words.moreHow}</span></div></button>` : "");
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
    if (v) $("#m-hint").textContent = words.drawHint;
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
        $("#m-hint").textContent = words.drawAgain;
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
        `<h4><b>${esc(names.station(s.name))}</b> ${lang.locale === "ja" ? `<span lang="en">${esc(s.name)}</span>` : `<span lang="ja">${esc(s.jp)}</span>`}</h4><p>${esc(s.lines.map(names.line).join(lang.locale === "ja" ? "、" : ", "))}</p><div><button data-act="commute" data-s="${esc(s.name)}">${words.commuteHere}</button>${n ? `<button data-act="only" data-s="${esc(s.name)}">${words.seeHomes(n)}</button>` : `<p>${words.noneAtStation}</p>`}</div>`,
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
  onThemeChange(() => {
    look = LOOK[themeNow()];
    restyle();
  });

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
    /** The words again, with every amount in another currency. The language stays, as a page in the other one is loaded afresh. */
    say(next) {
      if (next.words.format === format) return;
      ({ map: words, format } = next.words);
      for (const p of pins.values()) p.m.remove();
      pins.clear();
      guard.of = null;
      stripIds = "";
      key();
      after();
    },
    setShade,
    setFull,
    isFull: () => full,
    engine: map,
  };
}
