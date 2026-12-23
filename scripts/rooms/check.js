// Can the homes be used? Measures doors, toilets, basins, closets and balcony doors on the plan itself, for every home.
//   npm run check-rooms          all of them
//   npm run check-rooms -- 1K#0  one template
import { readFileSync } from "node:fs";
import { createPlan, modelOf } from "../../src/domain/plans/index.ts";

const read = (f) => JSON.parse(readFileSync(new URL(`../../data/${f}.json`, import.meta.url), "utf8"));
const L = read("listings"),
  rooms = read("rooms"),
  only = process.argv[2],
  stat = {};
const note = (t, k, v, id) => {
  const s = ((stat[t] ??= {})[k] ??= { n: 0, v: [], id });
  s.n++;
  s.v.push(v);
};
const hit = (a, b, p = 0) => a[0] < b[2] - p && a[2] > b[0] + p && a[1] < b[3] - p && a[3] > b[1] + p;
const TH = (w) => (w.kind === 2 ? 0.1 : 0.055);
let clean = 0;
for (const l of L) {
  const [T] = rooms[l.id];
  if (only && T !== only) continue;
  const m = modelOf(createPlan(l, rooms[l.id]));
  let ok = true;
  const bad = (k, v) => {
    ok = false;
    note(T, k, v, l.id);
  };
  for (const f of m.floors) {
    const walls = f.walls.map((w) => (w.vertical ? [w.pos - TH(w), w.from - 0.05, w.pos + TH(w), w.to + 0.05] : [w.from - 0.05, w.pos - TH(w), w.to + 0.05, w.pos + TH(w)])),
      fx = f.fix.map((q) => {
        const r = [q.r[0], q.r[1], q.r[0] + q.r[2], q.r[1] + q.r[3]];
        for (const w of walls)
          if (hit(r, w)) {
            const a = r[2] - w[0],
              b = w[2] - r[0],
              c = r[3] - w[1],
              e = w[3] - r[1],
              k = Math.min(a, b, c, e);
            if (k > 0.16) continue;
            if (k === a) {
              r[0] -= a;
              r[2] -= a;
            } else if (k === b) {
              r[0] += b;
              r[2] += b;
            } else if (k === c) {
              r[1] -= c;
              r[3] -= c;
            } else {
              r[1] += e;
              r[3] += e;
            }
          }
        return { k: q.k, r, back: q.back, room: f.at((r[0] + r[2]) / 2, (r[1] + r[3]) / 2) };
      });
    const tall = fx.filter((q) => q.k !== "table" || 1),
      room = (x, z) => f.at(x, z),
      ty = (i) => (i < 0 ? "" : f.rooms[i].type);
    // widest free stretch across an opening, looking a little way into the room
    const free = (o, sg, deep, need) => {
      const nx = -o.dir[1] * sg,
        nz = o.dir[0] * sg;
      let best = 0,
        run = 0;
      const N = Math.round(o.len / 0.02);
      for (let i = 0; i < N; i++) {
        const u = ((i + 0.5) * o.len) / N;
        let clear = true;
        for (let q = 0.12; q <= deep; q += 0.06) {
          const X = o.x + o.dir[0] * u + nx * q,
            Z = o.z + o.dir[1] * u + nz * q;
          if (fx.some((p) => X > p.r[0] && X < p.r[2] && Z > p.r[1] && Z < p.r[3])) {
            clear = false;
            break;
          }
        }
        run = clear ? run + o.len / N : 0;
        best = Math.max(best, run);
      }
      return best;
    };
    for (const o of f.open) {
      const nx = -o.dir[1],
        nz = o.dir[0],
        mx = o.x + (o.dir[0] * o.len) / 2,
        mz = o.z + (o.dir[1] * o.len) / 2,
        a = room(mx + nx * 0.15, mz + nz * 0.15),
        b = room(mx - nx * 0.15, mz - nz * 0.15);
      if ("dsom".includes(o.k))
        for (const [i, sg] of [
          [a, 1],
          [b, -1],
        ]) {
          if (i < 0 || "csz".includes(ty(i))) continue;
          const v = free(o, sg, ty(i) === "o" ? 0.34 : 0.5);
          const min = ty(i) === "k" ? 0.42 : Math.min(0.5, o.len - 0.1) - 0.06;
          if (v < min) bad(`doorway ${o.k} into ${ty(i)}`, v);
        }
      if (o.k === "d") {
        const w = o.len - 0.06;
        const worst = 90;
        for (let g = 6; g <= 84; g += 6) {
          const c = Math.cos((g * Math.PI) / 180),
            s = Math.sin((g * Math.PI) / 180);
          let h = null;
          for (let u = 0.1; u <= w; u += 0.05) {
            const X = o.x + (o.dir[0] * c + o.swing[0] * s) * u,
              Z = o.z + (o.dir[1] * c + o.swing[1] * s) * u;
            h =
              fx.find((p) => p.k !== "tub" && X > p.r[0] + 0.01 && X < p.r[2] - 0.01 && Z > p.r[1] + 0.01 && Z < p.r[3] - 0.01) ??
              fx.find((p) => p.k === "tub" && X > p.r[0] + 0.01 && X < p.r[2] - 0.01 && Z > p.r[1] + 0.01 && Z < p.r[3] - 0.01);
            if (h) break;
          }
          if (h) {
            bad(`door ${ty(a)}|${ty(b)} hits ${h.k}`, g);
            break;
          }
        }
      }
      if (o.k === "f") {
        const i = "cs".includes(ty(a) || "-") ? -1 : 1;
        let cov = 0;
        const N = 40;
        for (let k = 0; k < N; k++) {
          const u = ((k + 0.5) * o.len) / N;
          if (
            [0.15, 0.3, 0.4].some((q) => {
              const X = o.x + o.dir[0] * u + nx * i * q,
                Z = o.z + o.dir[1] * u + nz * i * q;
              return fx.some((p) => X > p.r[0] && X < p.r[2] && Z > p.r[1] && Z < p.r[3]);
            })
          )
            cov++;
        }
        if (cov / N > 0.4) bad("closet blocked", cov / N);
      }
      if (o.full) {
        const v = free(o, a >= 0 ? 1 : -1, 0.45);
        if (v < 0.5) bad("balcony door blocked", v);
      }
    }
    for (const q of fx)
      if (["wc", "basin", "wm", "kit", "desk"].includes(q.k)) {
        const n = [-q.back[0], -q.back[1]],
          r = q.r,
          D = { wc: 0.4, basin: 0.45, wm: 0.35, kit: 0.52, desk: 0.45 }[q.k];
        let dmin = 9;
        const cx = (r[0] + r[2]) / 2,
          cz = (r[1] + r[3]) / 2,
          hw = ((n[0] ? r[3] - r[1] : r[2] - r[0]) / 2) * 0.7;
        for (const e of [-1, 0, 1]) {
          const ox = n[0] ? 0 : e * hw,
            oz = n[0] ? e * hw : 0;
          for (let u = 0.02; u < 1.2; u += 0.02) {
            const X = (n[0] > 0 ? r[2] : n[0] < 0 ? r[0] : cx) + n[0] * u + ox,
              Z = (n[1] > 0 ? r[3] : n[1] < 0 ? r[1] : cz) + n[1] * u + oz;
            if (
              walls.some((w) => X > w[0] && X < w[2] && Z > w[1] && Z < w[3]) ||
              fx.some((p) => p !== q && !(q.k === "desk" && p.k === "x") && X > p.r[0] && X < p.r[2] && Z > p.r[1] && Z < p.r[3])
            ) {
              dmin = Math.min(dmin, u);
              break;
            }
          }
        }
        if (dmin < D - 0.05) bad(`front of ${q.k} in ${ty(q.room)}`, dmin);
      }
    for (let i = 0; i < fx.length; i++)
      for (let j = i + 1; j < fx.length; j++) if (hit(fx[i].r, fx[j].r, [fx[i].k, fx[j].k].sort().join() === "basin,tub" ? 0.115 : 0.03)) bad(`overlap ${fx[i].k}-${fx[j].k}`, 0);
  }
  if (ok) clean++;
}
const med = (v) => v.sort((a, b) => a - b)[v.length >> 1];
console.log("clean homes", clean, "of", L.length);
for (const [t, s] of Object.entries(stat).sort())
  console.log(
    t.padEnd(9),
    Object.entries(s)
      .map(([k, v]) => `${k} x${v.n} (${med(v.v).toFixed(2)})`)
      .join("; "),
  );
