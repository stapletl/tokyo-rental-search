import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import vt from "@mapbox/vector-tile";
import Pbf from "pbf";

export const here = (path) => fileURLToPath(new URL(path, import.meta.url));
/** The street and river tiles, boundaries and rail lines as they were downloaded, about 650 MB. They are not in this repository, so
 *  build.js and spots.js are here to show how the files were made. Both stop here without them, before anything is overwritten. */
export const RAW = here("./raw/");
if (!existsSync(`${RAW}rd.ok`)) {
  console.error(`The raw downloads are not included. They belong in ${RAW}, and their sources are in docs/data-license.md.`);
  process.exit(1);
}

// World units: zoom 14 tiles cut in 1024, about 1.9 m in Tokyo.
export const WORLD = 2 ** 24;
export const toXY = (lng, lat) => [((lng + 180) / 360) * WORLD, ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * WORLD];
export const toLL = (x, y) => [(x / WORLD) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / WORLD))) * 180) / Math.PI];
export function readTile(file, z, x, y) {
  let b = readFileSync(file);
  if (b[0] === 31) b = gunzipSync(b);
  const t = new vt.VectorTile(new Pbf(b)),
    out = [],
    k = 2 ** (24 - z);
  for (const l of Object.values(t.layers))
    for (let i = 0; i < l.length; i++) {
      const f = l.feature(i);
      for (const g of f.loadGeometry()) out.push({ p: f.properties, line: g.map((q) => [(x + q.x / l.extent) * k, (y + q.y / l.extent) * k]) });
    }
  return out;
}
const key = (p) => `${Math.round(p[0])},${Math.round(p[1])}`;
// Join segments that meet end to end, so shared points are stored once.
export function join(lines) {
  const ends = new Map(),
    used = new Uint8Array(lines.length),
    out = [];
  const add = (k, i) => (ends.get(k) ?? ends.set(k, []).get(k)).push(i);
  lines.forEach((l, i) => {
    add(key(l[0]), i);
    add(key(l.at(-1)), i);
  });
  const next = (k) => (ends.get(k) ?? []).find((i) => !used[i]);
  for (let i = 0; i < lines.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    let l = lines[i].slice();
    for (let j; (j = next(key(l.at(-1)))) !== undefined; ) {
      used[j] = 1;
      const m = key(lines[j][0]) === key(l.at(-1)) ? lines[j] : lines[j].slice().reverse();
      for (let q = 1; q < m.length; q++) l.push(m[q]);
    }
    for (let j; (j = next(key(l[0]))) !== undefined; ) {
      used[j] = 1;
      const m = key(lines[j].at(-1)) === key(l[0]) ? lines[j] : lines[j].slice().reverse();
      l = m.slice(0, -1).concat(l);
    }
    out.push(l);
  }
  return out;
}
// Douglas-Peucker: drop points that sit within `tol` units of the line.
export function thin(l, tol) {
  if (l.length < 3) return l;
  const keep = new Uint8Array(l.length);
  keep[0] = keep[l.length - 1] = 1;
  const st = [[0, l.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    let m = 0,
      k = -1;
    const [ax, ay] = l[a],
      dx = l[b][0] - ax,
      dy = l[b][1] - ay,
      d2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const px = l[i][0] - ax,
        py = l[i][1] - ay,
        t = d2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / d2)) : 0,
        e = Math.hypot(px - t * dx, py - t * dy);
      if (e > m) {
        m = e;
        k = i;
      }
    }
    if (m > tol) {
      keep[k] = 1;
      st.push([a, k], [k, b]);
    }
  }
  return l.filter((_, i) => keep[i]);
}
// Text encoding: whole-unit steps from the last point, 5 bits a letter, lines split by spaces.
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const num = (v) => {
  let n = v < 0 ? -2 * v - 1 : 2 * v,
    s = "";
  do {
    const d = n & 31;
    n >>= 5;
    s += ABC[n ? d | 32 : d];
  } while (n);
  return s;
};
export function pack(lines, ox, oy, close) {
  let x = 0,
    y = 0;
  const out = [];
  for (const l of lines) {
    let s = "",
      n = 0;
    const px = x,
      py = y;
    for (const p of l) {
      const a = Math.round(p[0] - ox),
        b = Math.round(p[1] - oy);
      if (n && a === x && b === y) continue;
      s += num(a - x) + num(b - y);
      x = a;
      y = b;
      n++;
    }
    if (n > 1) out.push(s);
    else {
      x = px;
      y = py;
    }
  }
  return out.join(" ");
}
// ---- roads, by how much they matter ----
export function road(p) {
  if (p.state === "トンネル" || p.type === "徒歩道") return null;
  if (p.type === "庭園路") return "p";
  if (p.rdCtg === "高速自動車国道等" || p.motorway === 1 || p.motorway === "1") return "m";
  if (p.rdCtg === "国道") return "a";
  const w = p.rnkWidth;
  if (p.rdCtg === "都道府県道" || /^(19|13m)/.test(w)) return "b";
  return w === "5.5m-13m未満" ? "c" : w === "3m-5.5m未満" ? "d" : null;
}
// Real widths of the main rivers in metres, roughly, by river code (the source only has centre lines).
export const WIDTH = {
  30202001166: (y) => (y < 35.8 ? 260 : 80),
  30202010595: 130,
  30202011912: (y, x) => (x > 139.72 ? 320 : x > 139.6 ? 150 : 70),
  30202003020: 130,
  30202006483: 150,
  30202010212: 110,
  30202013499: (y) => (y < 35.77 ? 110 : 50),
  30202001125: 45,
  30202001793: 120,
  30202013124: 260,
  30202007717: 70,
  30202008537: 150,
  30202012526: (y, x) => (x > 139.62 ? 90 : 35),
  30202015356: 70,
  30202011909: 200,
  30202006512: 260,
};
