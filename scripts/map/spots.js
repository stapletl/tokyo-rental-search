// Picks believable spots for homes: beside a real street, on foot from the station, in the station's own ward, off rivers.
// Needs the raw downloads (see lib.js). Writes scripts/listings/data/spots.json, { station: [[walk minutes, longitude, latitude], ...] }.
import { readFileSync, writeFileSync } from "node:fs";
import { here, RAW, readTile, road, toLL, toXY } from "./lib.js";

const J = (f) => JSON.parse(readFileSync(f, "utf8")),
  list = (f) =>
    readFileSync(f, "utf8")
      .trim()
      .split("\n")
      .map((s) => [s, ...s.replace(".mvt", "").split("/").map(Number)]);
const { stations } = J(here("../../data/region.json")),
  M = 1.94; // metres per unit
const base = J(here("../../public/map/base.json")),
  [OX, OY] = base.origin;
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",
  IX = Object.fromEntries([...ABC].map((c, i) => [c, i]));
function unpack(s, ox, oy) {
  const out = [];
  let x = 0,
    y = 0;
  for (const w of s.split(" ")) {
    const l = [];
    let i = 0;
    const n = () => {
      let v = 0,
        k = 0,
        d;
      do {
        d = IX[w[i++]];
        v |= (d & 31) << k;
        k += 5;
      } while (d & 32);
      return v & 1 ? -(v + 1) / 2 : v / 2;
    };
    while (i < w.length) {
      x += n();
      y += n();
      l.push([x + ox, y + oy]);
    }
    out.push(l);
  }
  return out;
}
const wards = new Map(base.areas.map((a) => [a.name, unpack(a.m, OX, OY)]));
const inside = (rs, x, y) => {
  let c = false;
  for (const r of rs)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
const cell = 256,
  grid = (items) => {
    const g = new Map();
    for (const it of items) {
      const k = `${Math.floor(it[0] / cell)},${Math.floor(it[1] / cell)}`;
      (g.get(k) ?? g.set(k, []).get(k)).push(it);
    }
    return (x, y, r) => {
      const out = [];
      for (let a = Math.floor((x - r) / cell); a <= Math.floor((x + r) / cell); a++)
        for (let b = Math.floor((y - r) / cell); b <= Math.floor((y + r) / cell); b++) out.push(...(g.get(`${a},${b}`) ?? []));
      return out;
    };
  };
const water = [];
for (const q of base.squares)
  for (const { w, m } of q.rivers ?? [])
    if (w > 20)
      for (const l of unpack(m, q.x * 8192, q.y * 8192))
        for (let i = 1; i < l.length; i++) {
          const n = Math.ceil(Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) / 12);
          for (let k = 0; k <= n; k++) water.push([l[i - 1][0] + ((l[i][0] - l[i - 1][0]) * k) / n, l[i - 1][1] + ((l[i][1] - l[i - 1][1]) * k) / n, w / 2 / M + 12]);
        }
const wet = grid(water),
  P = stations.map((s) => toXY(s.lng, s.lat));
let seed = 7;
const rnd = () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};
// Every street segment gives points on both sides, 11 m off the centre line.
const pts = [];
for (const [f, z, x, y] of list(RAW + "rd.ok").filter((t) => t[1] === 14))
  for (const { p, line: l } of readTile(RAW + "rdcl/" + f, z, x, y))
    if (["c", "d"].includes(road(p)))
      for (let i = 1; i < l.length; i++) {
        const dx = l[i][0] - l[i - 1][0],
          dy = l[i][1] - l[i - 1][1],
          L = Math.hypot(dx, dy);
        if (L < 12) continue;
        for (let k = 0; k < Math.ceil(L / 60); k++) {
          const t = 0.15 + 0.7 * rnd(),
            s = ((rnd() < 0.5 ? 1 : -1) * 11) / M;
          pts.push([l[i - 1][0] + dx * t - (dy / L) * s, l[i - 1][1] + dy * t + (dx / L) * s]);
        }
      }
const near = grid(pts),
  out = {};
let thinSpots = 0,
  total = 0,
  off = [];
stations.forEach((s, i) => {
  if (!s.ward) return;
  const [X, Y] = P[i],
    ring = wards.get(s.ward),
    by = new Map();
  const others = P.map((p, j) => [j, Math.hypot(p[0] - X, p[1] - Y)])
    .filter((q) => q[0] !== i && q[1] * M < 4500)
    .map((q) => P[q[0]]);
  const c = near(X, Y, 1700 / M)
    .map(([x, y]) => {
      const d = Math.hypot(x - X, y - Y) * M,
        o = Math.min(1e9, ...others.map((p) => Math.hypot(p[0] - x, p[1] - y) * M));
      return { x, y, min: Math.max(1, Math.round((d * 1.27) / 80)), bad: Math.max(0, d / o - 1) };
    })
    .filter((q) => q.min <= 24);
  for (const q of c) (by.get(q.min) ?? by.set(q.min, []).get(q.min)).push(q);
  const picks = [];
  for (const [min, qs] of [...by].sort((a, b) => a[0] - b[0])) {
    // Nearest to this station if possible; otherwise as little out of the way as we can.
    qs.forEach((q) => (q.r = q.bad + rnd() * 0.05));
    qs.sort((a, b) => a.r - b.r);
    let n = 0;
    const best = qs[0].bad;
    for (const q of qs) {
      if (n >= 4 || q.bad > best + 0.25) break;
      if (picks.some((p) => Math.hypot(p.x - q.x, p.y - q.y) * M < 28)) continue;
      if (!inside(ring, q.x, q.y) || wet(q.x, q.y, 260).some((w) => Math.hypot(w[0] - q.x, w[1] - q.y) < w[2])) continue;
      picks.push(q);
      n++;
    }
  }
  total += picks.length;
  if (picks.length < 12) {
    thinSpots++;
    off.push(`${s.name} ${picks.length}`);
  }
  out[s.name] = picks.map((q) => [q.min, ...toLL(q.x, q.y).map((v) => +v.toFixed(5))]);
});
writeFileSync(
  here("../listings/data/spots.json"),
  "{\n" +
    Object.entries(out)
      .map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`)
      .join(",\n") +
    "\n}\n",
);
console.log(Object.keys(out).length, "stations", total, "spots; under 12:", thinSpots, off.slice(0, 25).join(", "));
