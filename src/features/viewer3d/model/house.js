// Turns a floor plan into a furnished doll-house model: slabs, walls with doors and windows cut in, stairs, balcony and furniture.
// Plain geometry only; stage.js draws it. Metres, y up, x and z as on the plan.
import * as F from "./furniture.js";
import { Mesh, mix, S } from "./mesh.js";
export const WALL = 2.4,
  STOREY = 2.72;
const EXT = 0.1,
  INT = 0.055,
  HEAD = 2.02,
  SLAB = 0.24,
  SILL = 0.86;
const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const uniq = (a) => [...new Set(a.map((v) => +v.toFixed(3)))].sort((x, y) => x - y);
const hit = (a, b, pad = 0) => a[0] < b[2] + pad && a[2] > b[0] - pad && a[1] < b[3] + pad && a[3] > b[1] - pad;

/** `onPart` hears where in a floor's triangles each part of it starts. The About page's pictures use it to show the house without its furniture. */
export function buildHome(m, onPart) {
  const st = F.STYLES[(m.seed >>> 7) % F.STYLES.length];
  return { id: m.id, north: m.north, house: m.house, style: st.name, floors: m.floors.map((f, i) => floorOf(m, f, i, st, onPart)) };
}

function floorOf(m, f, level, st, onPart) {
  const B = new Mesh(),
    G = new Mesh(),
    P = new Mesh(),
    R = rng(m.seed + level * 977),
    rooms = f.rooms,
    segs = [],
    blocks = [],
    occ = [],
    solid = [],
    zones = [],
    swings = [],
    notes = [];
  const typeAt = (i) => (i < 0 ? "" : rooms[i].type),
    LEVEL = { e: -0.07, b: -0.03, g: -0.2 },
    levelOf = (i) => LEVEL[typeAt(i)] ?? 0;
  const at = (x, z) => f.at(x, z);

  // ---- walls: every straight stretch between one pair of rooms is a wall of its own ----
  const runs = f.walls.map((w) => ({ ...w }));
  const cut = f.cut;
  if (cut && Math.abs(cut.q[0] - cut.c[0]) > 0.01) [cut.p, cut.q] = [cut.q, cut.p]; // q shares the corner's x, p its z, whichever way the plan is turned
  if (cut)
    for (const w of runs) {
      const c = w.vertical ? [cut.c[0], cut.c[1], cut.q[1]] : [cut.c[1], cut.c[0], cut.p[0]];
      if (w.kind !== 2 || Math.abs(w.pos - c[0]) > 0.01) continue;
      if (Math.abs(w.from - c[1]) < 0.01 && c[2] > w.from) {
        w.from = c[2];
        w.trim = 1;
      } else if (Math.abs(w.to - c[1]) < 0.01 && c[2] < w.to) {
        w.to = c[2];
        w.trim = 2;
      }
    }
  for (const w of runs) {
    if (w.to - w.from < 0.02) continue;
    const edges = uniq([w.from, w.to, ...rooms.flatMap((r) => r.rects.flatMap(([x, z, a, b]) => (w.vertical ? [z, z + b] : [x, x + a])))]).filter(
      (v) => v >= w.from - 0.001 && v <= w.to + 0.001,
    );
    let last = null;
    for (let i = 0; i + 1 < edges.length; i++) {
      const q = (edges[i] + edges[i + 1]) / 2,
        a = w.vertical ? at(w.pos - 0.02, q) : at(q, w.pos - 0.02),
        b = w.vertical ? at(w.pos + 0.02, q) : at(q, w.pos + 0.02);
      if (last && last.a === a && last.b === b) {
        last.to = edges[i + 1];
        continue;
      }
      last = { a, b, from: edges[i], to: edges[i + 1] };
      segs.push(last);
      last.w = w;
    }
  }
  for (const s of segs) {
    const { w } = s,
      ext = w.kind === 2;
    s.ext = ext;
    s.th = ext ? EXT : INT;
    s.len = s.to - s.from;
    s.e0 = Math.abs(s.from - w.from) < 0.002 && w.trim !== 1 ? s.th - 0.001 : 0;
    s.e1 = Math.abs(s.to - w.to) < 0.002 && w.trim !== 2 ? s.th - 0.001 : 0;
    if (w.vertical) Object.assign(s, { x: w.pos, z: s.from, fx: -1, fz: 0, right: s.a, left: s.b });
    else Object.assign(s, { x: s.from, z: w.pos, fx: 0, fz: 1, right: s.b, left: s.a });
  }
  if (cut) {
    const [p, q] = [cut.p, cut.q],
      L = Math.hypot(q[0] - p[0], q[1] - p[1]),
      dx = (q[0] - p[0]) / L,
      dz = (q[1] - p[1]) / L,
      fx = -dz,
      fz = dx,
      mx = (p[0] + q[0]) / 2,
      mz = (p[1] + q[1]) / 2,
      out = (cut.c[0] - mx) * fx + (cut.c[1] - mz) * fz > 0,
      room = at(mx + (out ? -1 : 1) * fx * 0.2, mz + (out ? -1 : 1) * fz * 0.2);
    segs.push({ x: p[0], z: p[1], fx, fz, len: L, ext: true, th: EXT, e0: 0.04, e1: 0.04, right: out ? -1 : room, left: out ? room : -1, diag: true });
  }
  segs.forEach((s, i) => {
    s.id = i + 1;
    s.open = [];
    s.dx = s.fz;
    s.dz = -s.fx;
  });
  const along = (s, x, z) => (x - s.x) * s.dx + (z - s.z) * s.dz,
    off = (s, x, z) => (x - s.x) * s.fx + (z - s.z) * s.fz;
  for (const o of f.open) {
    const mx = o.x + (o.dir[0] * o.len) / 2,
      mz = o.z + (o.dir[1] * o.len) / 2,
      s = segs.find(
        (s) => !s.diag && Math.abs(off(s, mx, mz)) < 0.04 && Math.abs(o.dir[0] * s.dx + o.dir[1] * s.dz) > 0.9 && along(s, mx, mz) > -0.02 && along(s, mx, mz) < s.len + 0.02,
      );
    if (!s) {
      notes.push(`no wall for ${o.k}`);
      continue;
    }
    const a = along(s, o.x, o.z),
      sg = o.dir[0] * s.dx + o.dir[1] * s.dz > 0 ? 1 : -1;
    s.open.push({ ...o, seg: s, a, sg, s0: Math.max(0, Math.min(a, a + sg * o.len)), s1: Math.min(s.len, Math.max(a, a + sg * o.len)) });
  }
  const dg = segs.find((s) => s.diag);
  if (dg) dg.open.push({ k: "w", seg: dg, s0: dg.len * 0.16, s1: dg.len * 0.84, sg: 1, a: 0, len: dg.len * 0.68 });
  for (const s of segs) s.open.sort((a, b) => a.s0 - b.s0);

  // One wall in the bedrooms and the living room gets the accent colour: the one behind the bed or the sofa.
  const accent = new Map();
  for (const q of f.fix)
    if (q.k === "bed" || q.k === "sofa") {
      const cx = q.r[0] + q.r[2] / 2,
        cz = q.r[1] + q.r[3] / 2,
        i = at(cx, cz);
      if (i < 0 || accent.has(i)) continue;
      let best = null,
        bd = 9;
      for (const s of segs) {
        const side = s.right === i ? 1 : s.left === i ? -1 : 0;
        if (!side || s.diag || -side * (s.fx * q.back[0] + s.fz * q.back[1]) < 0.9) continue;
        const u = along(s, cx, cz),
          d = Math.abs(off(s, cx, cz));
        if (u > -0.1 && u < s.len + 0.1 && d < bd) {
          bd = d;
          best = s;
        }
      }
      if (best) accent.set(i, best);
    }
  const TILED = { b: 1, u: 1 },
    faceOf = (s, i) => {
      const t = typeAt(i);
      if (i < 0) return [st.ext, m.house || m.wood ? S.paint : S.paint, 0.85];
      if (TILED[t]) return [st.bath, S.walltile, 0.22];
      if (t === "o") return [mix(st.accent, "#ffffff", 0.45), S.paint, 0.85];
      if (t === "w") return [mix(st.tile, "#ffffff", 0.45), S.paint, 0.7];
      if (t === "t") return ["#e2d8bd", S.paint, 0.95];
      if (t === "g") return ["#cfccc5", S.concrete, 0.9];
      const a = accent.get(i);
      return a && a.w === s.w && a.fx === s.fx && a.w ? [st.accent, S.paint, 0.85] : [st.wall, S.paint, 0.85];
    };
  const CAP = "#3b3f44",
    leaves = [];
  const piece = (s, s0, s1, y0, y1) => {
    if (s1 - s0 < 0.002 || y1 - y0 < 0.002) return;
    const t = s.th;
    B.low(y0);
    const F4 = (pts, n, uv) => {
      const i = B.n;
      pts.forEach((p, k) => B.v(...p, ...n, ...uv[k]));
      B.quad(i, i + 1, i + 2, i + 3);
    };
    const uv = [
      [s0, y0],
      [s1, y0],
      [s1, y1],
      [s0, y1],
    ];
    let [c, id, ro] = faceOf(s, s.right);
    B.paint(c, id, ro);
    F4(
      [
        [s0, y0, t],
        [s1, y0, t],
        [s1, y1, t],
        [s0, y1, t],
      ],
      [0, 0, 1],
      uv,
    );
    [c, id, ro] = faceOf(s, s.left);
    B.paint(c, id, ro);
    F4(
      [
        [s1, y0, -t],
        [s0, y0, -t],
        [s0, y1, -t],
        [s1, y1, -t],
      ],
      [0, 0, -1],
      [uv[1], uv[0], uv[3], uv[2]],
    );
    B.paint(CAP, S.cap, 0.8);
    F4(
      [
        [s0, y1, t],
        [s1, y1, t],
        [s1, y1, -t],
        [s0, y1, -t],
      ],
      [0, 1, 0],
      uv,
    );
    B.paint(s.ext ? st.ext : st.wall, S.paint, 0.85);
    if (y0 > 0.1)
      F4(
        [
          [s0, y0, -t],
          [s1, y0, -t],
          [s1, y0, t],
          [s0, y0, t],
        ],
        [0, -1, 0],
        uv,
      );
    F4(
      [
        [s0, y0, -t],
        [s0, y0, t],
        [s0, y1, t],
        [s0, y1, -t],
      ],
      [-1, 0, 0],
      uv,
    );
    F4(
      [
        [s1, y0, t],
        [s1, y0, -t],
        [s1, y1, -t],
        [s1, y1, t],
      ],
      [1, 0, 0],
      uv,
    );
  };
  const wbox = (s, a, b) => {
    const p = [s.x + s.dx * a, s.z + s.dz * a],
      q = [s.x + s.dx * b, s.z + s.dz * b],
      ex = Math.abs(s.fx) * s.th,
      ez = Math.abs(s.fz) * s.th;
    return [Math.min(p[0], q[0]) - ex, Math.min(p[1], q[1]) - ez, Math.max(p[0], q[0]) + ex, Math.max(p[1], q[1]) + ez];
  };
  const VOID = (o) =>
    ({ d: [0, HEAD], m: [0, 2.1], s: [0, HEAD], f: [0, 2.1], o: o.s1 - o.s0 > 1.05 ? [0, WALL] : [0, 2.12], G: [0, 2.16] })[o.k] ?? (o.full ? [0, 2.08] : [SILL, 2.08]);
  const skirt = (s, a, b) => {
    if (b - a < 0.04) return;
    for (const [i, sg] of [
      [s.right, 1],
      [s.left, -1],
    ])
      if ("rlhkeowcsz".includes(typeAt(i) || "-")) {
        B.paint(st.trim, 0, 0.5);
        const y = levelOf(i);
        B.box(a, y, sg > 0 ? s.th : -s.th - 0.011, b - a, 0.065, 0.011);
      }
  };
  for (const s of segs) {
    B.to(s.x, 0, s.z, s.fx, s.fz);
    B.wall = s.id;
    const foot = s.ext ? -SLAB : -0.1;
    let p = -s.e0;
    const ends = [...s.open, { s0: s.len + s.e1, s1: s.len + s.e1, k: "" }];
    for (const o of ends) {
      if (o.s0 > p + 0.002) {
        piece(s, p, o.s0, foot, WALL);
        skirt(s, Math.max(p, 0) + (p <= 0 ? 0 : 0), Math.min(o.s0, s.len));
        const w = wbox(s, Math.max(0, p), Math.min(s.len, o.s0));
        if (!s.diag) blocks.push([...w, 1.25, 1]);
        else
          for (let i = 0; i < 6; i++) {
            const c = p + ((o.s0 - p) * (i + 0.5)) / 6,
              X = s.x + s.dx * c,
              Z = s.z + s.dz * c;
            blocks.push([X - 0.1, Z - 0.1, X + 0.1, Z + 0.1, 1.25, 1]);
          }
      }
      if (!o.k) break;
      const [lo, hi] = VOID(o),
        a = Math.max(p, o.s0),
        e = o.s1 > s.len - 0.002 ? s.len + (o.k === "o" ? 0 : s.e1) : o.s1;
      o.lo = lo;
      o.hi = hi;
      piece(s, a, o.s1, foot, lo > 0 ? lo : -0.001 + (s.ext ? 0 : -0.0));
      if (lo > 0) {
        skirt(s, a, o.s1);
        if (!s.diag) blocks.push([...wbox(s, a, o.s1), lo, 1]);
        else
          for (let i = 0; i < 12; i++) {
            const c = a + ((o.s1 - a) * (i + 0.5)) / 12,
              X = s.x + s.dx * c,
              Z = s.z + s.dz * c;
            blocks.push([X - 0.09, Z - 0.09, X + 0.09, Z + 0.09, lo, 1]);
          }
      }
      if (hi < WALL) piece(s, a, o.s1, hi, WALL);
      p = o.s1;
      if (e > o.s1 && o.s1 >= s.len - 0.002) p = o.s1;
    }
  }
  // Furniture keeps out of walls, and out of the way of doors.
  for (const s of segs) {
    if (s.diag) {
      solid.push([Math.min(cut.p[0], cut.q[0]), Math.min(cut.p[1], cut.q[1]), Math.max(cut.p[0], cut.q[0]), Math.max(cut.p[1], cut.q[1])]);
      continue;
    }
    const whole = s.open.some((o) => o.k === "o" && o.s1 - o.s0 > s.len - 0.1);
    if (!whole) solid.push(wbox(s, 0, s.len));
    for (const o of s.open) {
      const zone = (sg, d) => {
        if (d <= 0) return;
        const p = [s.x + s.dx * o.s0, s.z + s.dz * o.s0],
          q = [s.x + s.dx * o.s1 + sg * s.fx * d, s.z + s.dz * o.s1 + sg * s.fz * d];
        zones.push([Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]);
      };
      const sw = o.swing ? (o.swing[0] * s.fx + o.swing[1] * s.fz > 0 ? 1 : -1) : 0;
      if (o.k === "d" || o.k === "m") {
        zone(sw, o.k === "m" ? 0 : o.len);
        if (o.k === "d") swings.push(zones.at(-1));
        zone(-sw, 0.6);
      } else if (o.k === "s" || o.k === "o") {
        zone(1, 0.6);
        zone(-1, 0.6);
      } else if (o.k === "f") {
        const c = "cs".includes(typeAt(s.right) || "-") ? -1 : 1;
        zone(c, 0.42);
      } else if (o.full) zone(typeAt(s.right) ? 1 : -1, 0.3);
    }
  }

  // ---- doors, windows and curtains ----
  const lever = (x, y, dir) => {
    B.paint("#b9bdbf", 0, 0.25, 0.85);
    for (const z of [-1, 1]) {
      B.push().move(x, y, z * 0.03);
      B.cbox(0, -0.02, 0, 0.035, 0.04, 0.02, 0.008);
      B.cbox(-dir * 0.045, -0.007, z * 0.012, 0.11, 0.014, 0.014, 0.006);
      B.pop();
    }
  };
  const casing = (s, o, col, h) => {
    const D = s.th + 0.012;
    B.paint(col, 0, 0.5);
    B.box(o.s0, 0, -D, 0.03, h, 2 * D, 0.004);
    B.box(o.s1 - 0.03, 0, -D, 0.03, h, 2 * D, 0.004);
    B.box(o.s0, h - 0.03, -D, o.s1 - o.s0, 0.03, 2 * D, 0.004);
  };
  const shoji = (x, w, h, z) => {
    B.paint("#a88556", S.wood, 0.6);
    for (const a of [x, x + w - 0.035]) B.box(a, 0.01, z - 0.014, 0.035, h, 0.028, 0.003);
    for (const y of [0.01, 0.3, h - 0.03]) B.box(x, y, z - 0.014, w, 0.035, 0.028, 0.003);
    B.box(x + 0.03, 0.04, z - 0.006, w - 0.06, 0.27, 0.012);
    const n = Math.max(2, Math.round(w / 0.26));
    for (let i = 1; i < n; i++) B.box(x + (i * w) / n - 0.005, 0.33, z - 0.008, 0.01, h - 0.36, 0.016);
    for (let i = 1; i < 6; i++) B.box(x + 0.03, 0.33 + (i * (h - 0.36)) / 6 - 0.005, z - 0.008, w - 0.06, 0.01, 0.016);
    B.paint("#fbf7ea", S.paper, 0.9);
    B.box(x + 0.03, 0.33, z - 0.002, w - 0.06, h - 0.36, 0.004);
  };
  const ctx = (k, wall) => ({
    st,
    k,
    r: R,
    wall,
    flip: false,
    plain: false,
    chairs: [1, 1, 1, 1],
    small: m.floors.length === 1 && rooms.reduce((a, r) => a + r.area, 0) < 34,
    block(x0, z0, x1, z1, h, shade = h) {
      const ps = [
          [x0, z0],
          [x1, z0],
          [x0, z1],
          [x1, z1],
        ].map(([x, z]) => B.world(x, z)),
        r = [Math.min(...ps.map((p) => p[0])), Math.min(...ps.map((p) => p[1])), Math.max(...ps.map((p) => p[0])), Math.max(...ps.map((p) => p[1]))];
      if (h > 0) {
        blocks.push([...r, shade + B.oy, 0]);
        occ.push(r);
      }
    },
    water(ring) {
      Object.assign(G, { ox: B.ox, oy: B.oy, oz: B.oz, sn: B.sn, cs: B.cs, wall: 0 });
      G.paint("#8fc7d4", 0, 0.05);
      G.low(0);
      G.lid(ring, 1);
    },
  });
  let serial = m.seed >>> 3;
  const next = () => (serial = (Math.imul(serial, 1103515245) + 12345) >>> 1) >>> 8;
  for (const s of segs)
    for (const o of s.open) {
      B.to(s.x, 0, s.z, s.fx, s.fz);
      B.wall = s.id;
      const L = o.s1 - o.s0,
        { k } = o;
      if (k === "d") {
        casing(s, o, st.trim, HEAD);
        const sw = o.swing[0] * s.fx + o.swing[1] * s.fz > 0 ? 1 : -1,
          a = 1.45,
          hx = o.a + o.sg * 0.035,
          lx = o.sg * Math.cos(a),
          lz = sw * Math.sin(a),
          [X, Z] = B.world(hx, sw * (s.th - 0.02)),
          wx = s.dx * lx + s.fx * lz,
          wz = s.dz * lx + s.fz * lz,
          w = L - 0.07;
        leaves.push({
          x: X + (wx * w) / 2,
          z: Z + (wz * w) / 2,
          gx: X + (wx * w) / 2,
          gz: Z + (wz * w) / 2,
          nx: -wz,
          nz: wx,
          len: w,
          ext: false,
          right: 0,
          left: 0,
          follow: s.id - 1,
        });
        B.wall = segs.length + leaves.length;
        B.push().to(X, 0, Z, -wz, wx);
        B.paint(st.door, S.wood, 0.5, 0, 1);
        B.box(0, 0.012, -0.018, w, HEAD - 0.05, 0.036, 0.004);
        B.paint(mix(st.door, "#000000", 0.16), S.wood, 0.6);
        for (const z of [-0.0186, 0.0176])
          for (const [x0, y0, a1, b1] of [
            [0.09, 0.16, w - 0.18, 0.012],
            [0.09, HEAD - 0.2, w - 0.18, 0.012],
            [0.09, 0.16, 0.01, HEAD - 0.36],
            [w - 0.1, 0.16, 0.01, HEAD - 0.36],
          ])
            B.box(x0, y0, z, a1, b1, 0.001);
        lever(w - 0.06, 1, 1);
        B.pop();
        B.wall = s.id;
      }
      if (k === "m") {
        casing(s, o, st.frame, 2.1);
        B.paint(st.front, S.wood, 0.45, 0, 2);
        B.box(o.s0 + 0.03, 0.0, -0.025, L - 0.06, 2.07, 0.05, 0.004);
        B.paint(mix(st.front, "#000000", 0.3), 0, 0.6);
        for (let i = 1; i < 5; i++) for (const z of [-0.0258, 0.0248]) B.box(o.s0 + 0.03 + (i * (L - 0.06)) / 5 - 0.003, 0.02, z, 0.006, 2.03, 0.001);
        B.paint("#c9cdcf", 0, 0.22, 0.9);
        const hx = o.sg > 0 ? o.s1 - 0.13 : o.s0 + 0.13;
        for (const z of [-0.06, 0.06]) {
          B.tube(
            [
              [hx, 0.75, z],
              [hx, 1.3, z],
            ],
            0.011,
            8,
          );
          for (const y of [0.8, 1.25])
            B.tube(
              [
                [hx, y, z],
                [hx, y, 0],
              ],
              0.007,
              6,
            );
        }
      }
      if (k === "s") {
        const two = L >= 1.35,
          tat = typeAt(s.left) === "t" || typeAt(s.right) === "t";
        casing(s, o, tat ? "#a88556" : st.trim, HEAD);
        const h = HEAD - 0.045,
          w = two ? L * 0.5 : L * 0.54;
        for (const [x, z] of two
          ? [
              [o.s0 + 0.03, -0.02],
              [o.s0 + 0.03 + L * 0.14, 0.02],
            ]
          : [[o.s0 + 0.03, 0]]) {
          if (tat) {
            shoji(x, w, h, z);
            continue;
          }
          B.paint(st.door, S.wood, 0.5, 0, 1);
          B.box(x, 0.012, z - 0.016, w, h, 0.032, 0.004);
          B.paint(mix(st.door, "#000000", 0.35), 0, 0.5);
          for (const q of [-1, 1]) B.cbox(x + w - 0.06, 0.9, z + q * 0.0165, 0.022, 0.16, 0.002, 0.0009);
        }
      }
      if (k === "f") {
        casing(s, o, st.trim, 2.1);
        const c = "cs".includes(typeAt(s.right) || "-") ? -1 : 1,
          n = Math.max(2, 2 * Math.round(L / 0.84)),
          pw = (L - 0.06) / n,
          ch = pw * 0.92,
          amp = Math.sqrt(pw * pw - ch * ch);
        const half = n > 2 ? n / 2 : n;
        for (let i = 0; i < n; i++) {
          const r = i >= half,
            q = r ? n - 1 - i : i,
            x0 = r ? o.s1 - 0.03 - q * ch : o.s0 + 0.03 + q * ch,
            dir = r ? -1 : 1,
            z0 = q % 2 ? c * amp : 0,
            z1 = q % 2 ? 0 : c * amp,
            lx = (dir * ch) / pw,
            lz = (z1 - z0) / pw,
            [X, Z] = B.world(x0, z0 + c * 0.02),
            wx = s.dx * lx + s.fx * lz,
            wz = s.dz * lx + s.fz * lz;
          B.push().to(X, 0, Z, -wz, wx);
          B.paint(st.door, S.wood, 0.5, 0, 3);
          B.box(0.002, 0.014, -0.011, pw - 0.004, 2.04, 0.022, 0.003);
          if (q % 2 === 0) {
            B.paint("#b9bdbf", 0, 0.25, 0.85);
            for (const z of [-0.018, 0.018]) B.cbox(pw - 0.05, 0.92, z, 0.012, 0.13, 0.012, 0.004);
          }
          B.pop();
        }
      }
      if (k === "o" && L <= 1.05 && typeAt(s.left) !== "z" && typeAt(s.right) !== "z") casing(s, o, st.trim, 2.12);
      if (k === "G") {
        B.paint("#a9adaf", 0, 0.4, 0.5);
        B.box(o.s0 - 0.02, 2.0, -0.14, L + 0.04, 0.24, 0.28, 0.03, 2);
        for (const x of [o.s0, o.s1 - 0.04]) B.box(x, 0, -0.05, 0.04, 2.0, 0.1, 0.004);
        B.box(o.s0 + 0.04, 1.93, -0.012, L - 0.08, 0.08, 0.024, 0.004);
      }
      if (k === "w" || k === "x") {
        const { lo, hi } = o,
          inn = s.right >= 0 ? 1 : -1,
          room = inn > 0 ? s.right : s.left,
          h = hi - lo,
          bar = (x, y, w, d, z = 0, t = 0.06) => B.box(x, y, z - t / 2, w, d, t, 0.005);
        B.paint(st.frame, 0, 0.4, 0.25);
        bar(o.s0, lo, 0.035, h, 0, 0.11);
        bar(o.s1 - 0.035, lo, 0.035, h, 0, 0.11);
        bar(o.s0, lo, L, 0.035, 0, 0.11);
        bar(o.s0, hi - 0.035, L, 0.035, 0, 0.11);
        const n = L > 2.5 ? 4 : L > 0.75 ? 2 : 1,
          w = (L - 0.07) / n;
        Object.assign(G, { ox: B.ox, oy: B.oy, oz: B.oz, sn: B.sn, cs: B.cs, wall: s.id });
        for (let i = 0; i < n; i++) {
          const x = o.s0 + 0.035 + i * w - (n > 1 ? 0.012 : 0),
            W = w + (n > 1 ? 0.024 : 0),
            z = n > 1 ? (i % 2 ? 0.02 : -0.02) : 0,
            y0 = lo + 0.035,
            H = h - 0.07;
          B.paint(st.frame, 0, 0.4, 0.25);
          for (const a of [x, x + W - 0.03]) bar(a, y0, 0.03, H, z, 0.03);
          for (const y of [y0, y0 + H - 0.035]) bar(x, y, W, 0.035, z, 0.03);
          G.paint("#cfe6ee", 0, 0.04);
          G.box(x + 0.03, y0 + 0.035, z - 0.004, W - 0.06, H - 0.07, 0.008);
        }
        if (lo > 0) {
          B.paint(st.trim, 0, 0.45);
          B.box(o.s0 - 0.03, lo - 0.021, inn > 0 ? 0.05 : -s.th - 0.04, L + 0.06, 0.025, s.th - 0.01, 0.005);
        }
        const rt = typeAt(room);
        if (rt === "t") {
          const w2 = L * 0.5;
          for (const q of [0]) {
            B.push();
            if (inn < 0) B.move(o.s0 + o.s1, 0, 0, Math.PI);
            B.move(0, lo, 0);
            shoji(o.s0 + (q ? L - w2 : 0.02), w2, h, s.th - 0.02);
            B.pop();
          }
        } else if ("rl".includes(rt || "-")) {
          const cw = Math.min(0.44, L * 0.22),
            under = f.fix.filter((q) => {
              const r = [q.r[0], q.r[1], q.r[0] + q.r[2], q.r[1] + q.r[3]],
                w = wbox(s, Math.max(0, o.s0 - 0.1), Math.min(s.len, o.s1 + 0.1));
              return !s.diag && hit(r, w, 0.16);
            }),
            y0 = lo > 0 ? (under.some((q) => q.k === "bed") ? 1.01 : under.length ? lo + 0.02 : lo - 0.26) : 0.015,
            c = ctx(0, s.id);
          B.push();
          if (inn < 0) B.move(o.s0 + o.s1, 0, 0, Math.PI);
          const room = (x, g) => {
              let u = 0.12;
              if (s.diag) return u;
              for (; u > -0.3; u -= 0.02) {
                const [X, Z] = B.world(x + g * (u + 0.015), s.th + 0.065);
                if (!solid.some((w) => hit([X - 0.02, Z - 0.02, X + 0.02, Z + 0.02], w))) break;
              }
              return u;
            },
            r0 = room(o.s0, -1),
            r1 = room(o.s1, 1);
          for (const x of [o.s0 + cw / 2 - Math.min(0.07, r0 - 0.03), o.s1 - cw / 2 + Math.min(0.07, r1 - 0.03)]) {
            B.push().move(x, 0, s.th + 0.065);
            F.curtain(B, cw, 2.17, c, y0);
            B.pop();
          }
          B.wall = s.id;
          B.paint(st.frame, 0, 0.4, 0.4);
          B.tube(
            [
              [o.s0 - r0, 2.19, s.th + 0.065],
              [o.s1 + r1, 2.19, s.th + 0.065],
            ],
            0.011,
            8,
          );
          for (const x of [o.s0 - r0, o.s1 + r1]) B.puff(x, 2.168, s.th + 0.065, 0.04, 0.044, 0.04, 1, 1);
          B.pop();
        }
      }
    }
  B.wall = 0;

  // ---- floors ----
  const clip = (P) => {
    if (!cut) return P;
    const [a, b, c] = [cut.p, cut.q, cut.c],
      side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]),
      sg = Math.sign(side(c));
    if (!P.some((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 0.02)) return P;
    const out = [];
    P.forEach((p, i) => {
      const q = P[(i + 1) % P.length],
        u = side(p) * sg,
        v = side(q) * sg;
      if (u <= 1e-6) out.push(p);
      if (u * v < -1e-9) {
        const t = u / (u - v);
        out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    });
    return out;
  };
  const FLOOR = {
    r: [st.bedroom, S.plank, 0.5],
    l: [st.plank, S.plank, 0.45],
    k: [st.plank, S.plank, 0.45],
    h: [st.plank, S.plank, 0.45],
    c: [mix(st.bedroom, "#ffffff", 0.2), S.plank, 0.6],
    s: [mix(st.plank, "#ffffff", 0.2), S.plank, 0.6],
    z: [st.plank, S.plank, 0.5],
    w: [st.tile, S.tile, 0.35],
    b: [mix(st.tile, "#8fa3aa", 0.25), S.tile, 0.3],
    u: [mix(st.tile, "#8fa3aa", 0.25), S.tile, 0.3],
    o: [st.tile, S.tile, 0.35],
    e: ["#b9b4aa", S.stone, 0.4],
    g: ["#b4b2ac", S.concrete, 0.85],
    t: ["#c4c39b", S.tatami, 0.8],
  };
  B.to();
  rooms.forEach((r, i) => {
    if (r.type === "z" && f.down) return;
    const [c, id, ro] = FLOOR[r.type],
      y = levelOf(i),
      big = r.rects.reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a)),
      turn = big[3] > big[2];
    if (r.type === "t") {
      mats(big, y);
      return;
    }
    B.paint(c, id, ro, 0, i);
    for (const [x, z, w, d] of r.rects) {
      const P = clip([
        [x, z],
        [x + w, z],
        [x + w, z + d],
        [x, z + d],
      ]);
      B.slab(P, -SLAB, y, turn, [0, 0]);
    }
  });
  function mats([x, z, w, d], y) {
    B.paint("#8c7a58", S.wood, 0.8);
    B.slab(
      [
        [x, z],
        [x + w, z],
        [x + w, z + d],
        [x, z + d],
      ],
      -SLAB,
      y - 0.012,
    );
    const nx = Math.max(1, Math.round(w / 0.9)),
      nz = Math.max(1, Math.round(d / 0.9)),
      a = w / nx,
      b = d / nz,
      used = new Set();
    const mat = (i, j, p, q) => {
      const X = x + i * a,
        Z = z + j * b,
        W = p * a,
        D = q * b,
        lengthways = W > D;
      B.paint(["#c9c6a0", "#cfcba8", "#c3c19a"][(i + 2 * j) % 3], S.tatami, 0.85, 0, lengthways ? 0 : 1);
      B.box(X + 0.003, y - 0.012, Z + 0.003, W - 0.006, 0.013, D - 0.006, 0.003);
      B.paint("#4f5b3a", S.fabric, 0.8);
      for (const e of [0, 1])
        lengthways || p === q
          ? B.box(X + 0.003, y, e ? Z + D - 0.035 : Z + 0.003, W - 0.006, 0.0022, 0.032)
          : B.box(e ? X + W - 0.035 : X + 0.003, y, Z + 0.003, 0.032, 0.0022, D - 0.006);
    };
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        if (used.has(i + "," + j)) continue;
        const flat = i + 1 < nx && !used.has(i + 1 + "," + j),
          up = j + 1 < nz && !used.has(i + "," + (j + 1)),
          goFlat = flat && ((Math.floor(i / 2) + j) % 2 === 0 || !up);
        used.add(i + "," + j);
        if (goFlat) {
          used.add(i + 1 + "," + j);
          mat(i, j, 2, 1);
        } else if (up) {
          used.add(i + "," + (j + 1));
          mat(i, j, 1, 2);
        } else mat(i, j, 1, 1);
      }
  }
  // Thresholds: a strip of wood under every inner door, and the step up from the entrance.
  for (const s of segs)
    for (const o of s.open)
      if ("dso".includes(o.k)) {
        const a = levelOf(s.right),
          b = levelOf(s.left);
        if (a === b && o.k === "o") continue;
        B.to(s.x, 0, s.z, s.fx, s.fz);
        wood(B, st.wood);
        B.box(o.s0 + 0.002, -0.1, -s.th - 0.004, o.s1 - o.s0 - 0.004, 0.1 + Math.max(a, b) + 0.004, 2 * s.th + 0.008, 0.003);
      }
  function wood(B, c) {
    B.paint(c, S.wood, 0.5);
  }

  // ---- stairs ----
  // On a floor shown by itself, the stairs going down appear as shallow steps that get darker.
  const stairwell = (u) => {
    const [x, z, w, d] = u.r,
      n = 13,
      q = 0.035,
      X0 = x + q,
      Z0 = z + q,
      W = w - 2 * q,
      D = d - 2 * q,
      y = (i) => -SLAB + 0.02 + ((SLAB - 0.03) * (i + 1)) / n,
      tone = (i) => mix(st.wood, "#2a231b", 0.5 * (1 - (i + 1) / n));
    P.to(0, 0, 0);
    P.paint("#4b443c", 0, 0.9);
    P.slab(
      [
        [X0, Z0],
        [X0 + W, Z0],
        [X0 + W, Z0 + D],
        [X0, Z0 + D],
      ],
      -SLAB + 0.004,
      -SLAB + 0.012,
    );
    if (Math.max(w, d) / Math.min(w, d) > 1.7) {
      const byX = w > d,
        up = byX ? u.to[0] > u.from[0] : u.to[1] > u.from[1],
        L = byX ? W : D,
        A = byX ? D : W,
        go = L / n;
      for (let i = 0; i < n; i++) {
        const a = up ? i * go : L - (i + 1) * go,
          r = byX ? [X0 + a, Z0, X0 + a + go, Z0 + A] : [X0, Z0 + a, X0 + A, Z0 + a + go];
        P.paint(tone(i), S.cap, 0.6);
        P.slab(
          [
            [r[0], r[1]],
            [r[2], r[1]],
            [r[2], r[3]],
            [r[0], r[3]],
          ],
          -SLAB + 0.01,
          y(i),
        );
        P.paint(mix(tone(i), "#000000", 0.3), S.cap, 0.7);
        const e = up ? a : a + go - 0.02;
        P.slab(
          byX
            ? [
                [X0 + e, Z0],
                [X0 + e + 0.02, Z0],
                [X0 + e + 0.02, Z0 + A],
                [X0 + e, Z0 + A],
              ]
            : [
                [X0, Z0 + e],
                [X0 + A, Z0 + e],
                [X0 + A, Z0 + e + 0.02],
                [X0, Z0 + e + 0.02],
              ],
          y(i) - 0.01,
          y(i) + 0.0015,
        );
      }
    } else {
      const cx = X0 + W / 2,
        cz = Z0 + D / 2,
        ang = (p) => Math.atan2((p[1] - cz) / D, (p[0] - cx) / W),
        a0 = ang(u.from);
      let dA = ang(u.to) - a0;
      while (dA < 0) dA += Math.PI * 2;
      if (dA < Math.PI) dA -= Math.PI * 2;
      const wide = 0.42 * Math.sign(dA),
        b0 = a0 - wide,
        bA = dA + 2 * wide,
        edge = (t) => {
          const c = Math.cos(t),
            s = Math.sin(t),
            k = 0.5 / Math.max(Math.abs(c), Math.abs(s));
          return [cx + c * k * W, cz + s * k * D];
        },
        C = Array.from({ length: 16 }, (_, k) => ((45 + 90 * (k - 8)) * Math.PI) / 180);
      for (let i = 0; i < n; i++) {
        let t0 = b0 + (bA * i) / n,
          t1 = b0 + (bA * (i + 1)) / n;
        if (t0 > t1) [t0, t1] = [t1, t0];
        const poly = (a, b) => [
          [cx, cz],
          edge(a),
          ...C.filter((t) => t > a + 0.001 && t < b - 0.001)
            .sort((p, q) => p - q)
            .map(edge),
          edge(b),
        ];
        P.paint(tone(i), S.cap, 0.6);
        P.slab(poly(t0, t1), -SLAB + 0.01, y(i));
        P.paint(mix(tone(i), "#000000", 0.3), S.cap, 0.7);
        P.slab(bA > 0 ? poly(t0, t0 + 0.035) : poly(t1 - 0.035, t1), y(i) - 0.01, y(i) + 0.0015);
      }
    }
  };
  const flight = (u, y0, from, to, open) => {
    const [x, z, w, d] = u.r,
      n = 13,
      rise = STOREY / n,
      e = (X, Z) => (at(X, Z) < 0 ? EXT : INT),
      X0 = x + e(x - 0.15, z + d / 2),
      Z0 = z + e(x + w / 2, z - 0.15),
      W = x + w - e(x + w + 0.15, z + d / 2) - X0,
      D = z + d - e(x + w / 2, z + d + 0.15) - Z0;
    B.to(0, y0, 0);
    const step = (P, i) => {
      const y = (i + 1) * rise;
      B.paint(mix(st.trim, st.wood, 0.16), 0, 0.7);
      B.slab(P, open ? y - rise - 0.09 : Math.max(0, -y0 - SLAB + 0), y - 0.03);
      wood(B, i % 2 ? st.wood : mix(st.wood, "#ffffff", 0.04));
      const c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]);
      B.slab(
        P.map((p) => [p[0] + (p[0] - c[0]) * 0.01, p[1] + (p[1] - c[1]) * 0.01]),
        y - 0.03,
        y,
      );
    };
    const ratio = Math.max(w, d) / Math.min(w, d);
    if (ratio > 1.7) {
      const byX = w > d,
        up = byX ? u.to[0] > u.from[0] : u.to[1] > u.from[1],
        L = byX ? W : D,
        go = L / n,
        A = byX ? D : W; // local x climbs, local z runs across
      if (byX) up ? B.to(X0, y0, Z0, 0, 1) : B.to(X0 + W, y0, Z0 + D, 0, -1);
      else up ? B.to(X0 + W, y0, Z0, -1, 0) : B.to(X0, y0, Z0 + D, 1, 0);
      const side = mix(st.trim, "#ffffff", 0.2),
        T = 0.034;
      for (let i = from; i < to; i++) {
        const y = (i + 1) * rise,
          x = i * go;
        if (!open) {
          B.paint(side, S.paint, 0.8);
          B.box(x, -0.04, T, go + 0.001, y - 0.03, A - 2 * T);
        } else {
          B.paint(side, 0, 0.8);
          B.box(x + go - 0.02, y - 0.06, T, 0.02, 0.06, A - 2 * T);
        }
        B.paint(mix(st.trim, st.wood, 0.22), 0, 0.65);
        B.box(x - 0.002, y - rise + 0.001, T, 0.014, rise - 0.03, A - 2 * T);
        wood(B, i % 2 ? st.wood : mix(st.wood, "#ffffff", 0.05));
        B.box(Math.max(0, x - 0.022), y - 0.034, T, go + 0.024, 0.034, A - 2 * T, 0.006);
      }
      const str = mix(st.wood, st.dark, 0.28);
      wood(B, str);
      for (const z of [0, A - T]) B.board(0, rise - 0.22, L, STOREY - 0.22, z, 0.3, T);
      if (!open)
        for (const z of [T - 0.0012, A - T - 0.0002]) {
          B.paint(mix(side, "#000000", 0.22), 0, 0.8);
          for (let q = 0.42; q < L - 0.9; q += 0.42) {
            const h = (q / L) * STOREY - 0.06;
            if (h > 0.2) B.box(q, 0, z, 0.006, h, 0.0014);
          }
          const x0 = L - 0.82,
            x1 = L - 0.16,
            h = Math.min(1.5, (x0 / L) * STOREY - 0.1);
          for (const [a, b, c, d] of [
            [x0, 0, 0.007, h],
            [x1, 0, 0.007, h],
            [x0, h, x1 - x0 + 0.007, 0.007],
          ])
            B.box(a, b, z, c, d, 0.0014);
          B.paint("#b9bdbf", 0, 0.25, 0.8);
          B.cbox(x0 + 0.07, 0.9, z, 0.016, 0.1, 0.02, 0.005);
        }
      const post = [],
        z = T / 2;
      for (let i = 0; i <= 13; i += 3) {
        const x = Math.min(L - 0.03, i * go + 0.04),
          y = (x / L) * STOREY + 0.06;
        post.push([x, y]);
        wood(B, str);
        B.cbox(x, y - 0.02, z, 0.026, 0.86, 0.026, 0.006);
      }
      wood(B, st.wood);
      B.tube(
        [
          [-0.02, post[0][1] + 0.82, z],
          [post[0][0], post[0][1] + 0.84, z],
          [post.at(-1)[0], post.at(-1)[1] + 0.84, z],
        ],
        0.022,
        10,
      );
    } else {
      const cx = X0 + W / 2,
        cz = Z0 + D / 2,
        ang = (p) => Math.atan2((p[1] - cz) / D, (p[0] - cx) / W),
        a0 = ang(u.from);
      let dA = ang(u.to) - a0;
      while (dA < 0) dA += Math.PI * 2;
      if (dA < Math.PI) dA -= Math.PI * 2;
      const wide = 0.42 * Math.sign(dA),
        b0 = a0 - wide,
        bA = dA + 2 * wide;
      const edge = (t) => {
          const c = Math.cos(t),
            s = Math.sin(t),
            k = 0.5 / Math.max(Math.abs(c), Math.abs(s));
          return [cx + c * k * W, cz + s * k * D];
        },
        C = [45, 135, 225, 315, 405, 495, 585, 675, -45, -135, -225, -315, -405, -495, -585].map((v) => (v * Math.PI) / 180);
      for (let i = from; i < to; i++) {
        let t0 = b0 + (bA * i) / n,
          t1 = b0 + (bA * (i + 1)) / n;
        if (t0 > t1) [t0, t1] = [t1, t0];
        const mid = C.filter((t) => t > t0 + 0.001 && t < t1 - 0.001).sort((a, b) => a - b);
        step([[cx, cz], edge(t0), ...mid.map(edge), edge(t1)], i);
      }
      wood(B, st.dark);
      B.cyl(cx, Math.max(0, from * rise - 0.3), cz, 0.045, (to - from) * rise + (from ? 0.3 : 0) + 0.85, 14);
    }
  };
  if (f.up) {
    flight(f.up, 0, 0, 13, level > 0);
    const r = f.up.r;
    for (let i = 0; i < 4; i++) {
      const p = f.up.to,
        q = f.up.from,
        long = r[2] > r[3],
        t = (i + 0.5) / 4;
      const rev = long ? p[0] < q[0] : p[1] < q[1],
        k = rev ? 1 - t : t;
      blocks.push(
        long
          ? [r[0] + r[2] * (k - 0.125), r[1], r[0] + r[2] * (k + 0.125), r[1] + r[3], 0.3 + t * 1.0, 0]
          : [r[0], r[1] + r[3] * (k - 0.125), r[0] + r[2], r[1] + r[3] * (k + 0.125), 0.3 + t * 1.0, 0],
      );
    }
    occ.push([r[0], r[1], r[0] + r[2], r[1] + r[3]]);
  }
  if (f.down) {
    stairwell(f.down);
    const r = f.down.r;
    occ.push([r[0], r[1], r[0] + r[2], r[1] + r[3]]);
  }

  // ---- furniture from the plan ----
  onPart?.("furniture", level, B.idx.length);
  const inRoom = (r, i) => {
    const nx = Math.ceil((r[2] - r[0]) / 0.25) + 1,
      nz = Math.ceil((r[3] - r[1]) / 0.25) + 1;
    for (let a = 0; a < nx; a++)
      for (let b = 0; b < nz; b++) if (at(r[0] + 0.004 + ((r[2] - r[0] - 0.008) * a) / (nx - 1), r[1] + 0.004 + ((r[3] - r[1] - 0.008) * b) / (nz - 1)) !== i) return false;
    return true;
  };
  const free = (r, i, { doors = true, pad = 0.03, tight = false } = {}) =>
    inRoom(r, i) && !solid.some((w) => hit(r, w, -0.002)) && !occ.some((w) => hit(r, w, pad - 0.001)) && !(doors && (tight ? swings : zones).some((w) => hit(r, w)));
  const settle = (r) => {
    // push a piece out of the walls it was drawn over, then trim what still sticks
    for (let n = 0; n < 4; n++)
      for (const w of solid)
        if (hit(r, w)) {
          const l = r[2] - w[0],
            q = w[2] - r[0],
            u = r[3] - w[1],
            d = w[3] - r[1],
            k = Math.min(l, q, u, d);
          if (k === l) {
            r[0] -= l + 0.004;
            r[2] -= l + 0.004;
          } else if (k === q) {
            r[0] += q + 0.004;
            r[2] += q + 0.004;
          } else if (k === u) {
            r[1] -= u + 0.004;
            r[3] -= u + 0.004;
          } else {
            r[1] += d + 0.004;
            r[3] += d + 0.004;
          }
        }
    for (const w of solid)
      if (hit(r, w)) {
        const l = r[2] - w[0],
          q = w[2] - r[0],
          u = r[3] - w[1],
          d = w[3] - r[1],
          k = Math.min(l, q, u, d);
        if (k === l) r[2] = w[0] - 0.003;
        else if (k === q) r[0] = w[2] + 0.003;
        else if (k === u) r[3] = w[1] - 0.003;
        else r[1] = w[3] + 0.003;
      }
    return r;
  };
  const behind = (x, z, bx, bz) => {
    let best = 0,
      bd = 0.42;
    for (const s of segs) {
      if (Math.abs(s.fx * bx + s.fz * bz) < 0.9) continue;
      const u = along(s, x, z),
        d = Math.abs(off(s, x, z));
      if (s.open.some((o) => !"wx".includes(o.k) && o.s0 < u + 0.2 && o.s1 > u - 0.2)) continue;
      if (u > -0.02 && u < s.len + 0.02 && d < bd && (s.x + s.dx * u - x) * bx + (s.z + s.dz * u - z) * bz > -0.02) {
        bd = d;
        best = s.id;
      }
    }
    return best;
  };
  const stand = (r, back) => {
    const [bx, bz] = back,
      cx = (r[0] + r[2]) / 2,
      cz = (r[1] + r[3]) / 2,
      w = bz ? r[2] - r[0] : r[3] - r[1],
      d = bz ? r[3] - r[1] : r[2] - r[0];
    return { w, d, x: cx + (bx * d) / 2, z: cz + (bz * d) / 2, fx: -bx, fz: -bz, cx, cz };
  };
  const put = [],
    high = [],
    GROW = {},
    ORDER = ["tub", "kit", "bed", "car", "fridge", "wm", "wc", "basin", "sofa", "desk", "dining", "table"];
  // Which doors, closets and balcony doors of a room can be reached by somebody 42 cm wide.
  const soft = new Set(),
    targets = new Map(),
    aims = (i) => {
      let t = targets.get(i);
      if (!t) {
        t = [];
        for (const s of segs)
          for (const sg of [1, -1])
            if ((sg > 0 ? s.right : s.left) === i)
              for (const o of s.open)
                if ("dsomf".includes(o.k) || o.full) {
                  const u = (o.s0 + o.s1) / 2;
                  t.push([s.x + s.dx * u + sg * s.fx * 0.34, s.z + s.dz * u + sg * s.fz * 0.34]);
                }
        for (const q of put) if (q.i === i && ["wc", "basin", "desk"].includes(q.k)) t.push([q.p.x + q.p.fx * (q.p.d + 0.3), q.p.z + q.p.fz * (q.p.d + 0.3)]);
        targets.set(i, t);
      }
      return t;
    };
  const linked = (i, extra) => {
    const T = aims(i);
    if (T.length < 2) return 0;
    const c = 0.1,
      rs = rooms[i].rects,
      x0 = Math.min(...rs.map((r) => r[0])),
      z0 = Math.min(...rs.map((r) => r[1])),
      x1 = Math.max(...rs.map((r) => r[0] + r[2])),
      z1 = Math.max(...rs.map((r) => r[1] + r[3])),
      W = Math.ceil((x1 - x0) / c),
      D = Math.ceil((z1 - z0) / c),
      g = new Uint8Array(W * D).fill(1),
      R0 = 0.2;
    for (const [x, z, w, d] of rs)
      for (let b = Math.max(0, Math.round((z - z0) / c)); b < Math.min(D, Math.round((z + d - z0) / c)); b++)
        for (let a = Math.max(0, Math.round((x - x0) / c)); a < Math.min(W, Math.round((x + w - x0) / c)); a++) g[b * W + a] = 0;
    for (const q of [...solid, ...occ.filter((q) => !soft.has(q)), ...extra]) {
      const a0 = Math.max(0, Math.ceil((q[0] - R0 - x0) / c - 0.5)),
        a1 = Math.min(W - 1, Math.floor((q[2] + R0 - x0) / c - 0.5)),
        b0 = Math.max(0, Math.ceil((q[1] - R0 - z0) / c - 0.5)),
        b1 = Math.min(D - 1, Math.floor((q[3] + R0 - z0) / c - 0.5));
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) g[b * W + a] = 1;
    }
    // Each open region gets a number; a target counts for the region next to it.
    const id = new Int16Array(W * D);
    let n = 0;
    const near = T.map(([x, z]) => {
      const a = Math.floor((x - x0) / c),
        b = Math.floor((z - z0) / c);
      let best = 0,
        bd = 9;
      for (let p = -2; p < 3; p++)
        for (let q = -2; q < 3; q++) {
          const A = a + p,
            Q = b + q;
          if (A < 0 || Q < 0 || A >= W || Q >= D || g[Q * W + A]) continue;
          const k = Q * W + A;
          if (!id[k]) {
            n++;
            const todo = [k];
            id[k] = n;
            while (todo.length) {
              const e = todo.pop(),
                ex = e % W;
              for (const v of [ex + 1 < W ? e + 1 : -1, ex ? e - 1 : -1, e + W < W * D ? e + W : -1, e - W])
                if (v >= 0 && !g[v] && !id[v]) {
                  id[v] = n;
                  todo.push(v);
                }
            }
          }
          const dd = p * p + q * q;
          if (dd < bd) {
            bd = dd;
            best = id[k];
          }
        }
      return best;
    });
    let pairs = 0;
    for (let a = 0; a < near.length; a++) for (let b = a + 1; b < near.length; b++) if (near[a] && near[a] === near[b]) pairs++;
    return pairs;
  };
  const blocksWay = (i, ...r) => linked(i, r) < linked(i, []);
  for (const q of [...f.fix].sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k))) {
    const [x, z, w, d] = q.r,
      i = at(x + w / 2, z + d / 2);
    let r = settle([x, z, x + w, z + d]);
    if (q.k === "fridge") {
      const others = f.fix.filter((e) => e !== q).map((e) => [e.r[0], e.r[1], e.r[0] + e.r[2], e.r[1] + e.r[3]]),
        open = ([a, b]) => {
          let u = 0;
          for (; u < 1; u += 0.05) {
            const t = [
              a > 0 ? r[2] : a < 0 ? r[0] - u - 0.05 : r[0] + 0.06,
              b > 0 ? r[3] : b < 0 ? r[1] - u - 0.05 : r[1] + 0.06,
              a > 0 ? r[2] + u + 0.05 : a < 0 ? r[0] : r[2] - 0.06,
              b > 0 ? r[3] + u + 0.05 : b < 0 ? r[1] : r[3] - 0.06,
            ];
            if ([...solid, ...others].some((w) => hit(t, w, -0.01))) break;
          }
          return u;
        },
        now = [-q.back[0], -q.back[1]];
      if (open(now) < 0.6) {
        let b = now,
          bu = open(now);
        for (const v of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const u = open(v);
          if (u > bu + 0.1) {
            bu = u;
            b = v;
          }
        }
        q.back = [-b[0], -b[1]];
      }
    }
    const y = levelOf(i);
    // Plans are scaled to the home's area, but beds and doors are not: bring beds back towards their real size where there is room.
    if (GROW[q.k]) {
      const p = stand(r, q.back),
        two = p.w > 1.2,
        want = [two ? 1.4 : 0.97, 1.98];
      for (let n = 0; n < 12; n++) {
        const c = stand(r, q.back),
          t = r.slice();
        if (c.d < want[1] - 0.02) {
          if (c.fx > 0.5) t[2] += 0.04;
          else if (c.fx < -0.5) t[0] -= 0.04;
          else if (c.fz > 0.5) t[3] += 0.04;
          else t[1] -= 0.04;
          if (free(t, i, { pad: 0, tight: true })) r = t.slice();
        }
        const v = r.slice();
        if (stand(r, q.back).w < want[0] - 0.02) {
          for (const e of [0, 1]) {
            const g = r.slice();
            if (c.fz) g[e ? 2 : 0] += e ? 0.03 : -0.03;
            else g[e ? 3 : 1] += e ? 0.03 : -0.03;
            if (free(g, i, { pad: 0, tight: true })) {
              r = g;
              break;
            }
          }
        }
        if (v.join() === r.join() && t.join() !== r.join()) break;
      }
    }
    // Where two pieces are drawn a little over each other, the later one gives way.
    for (const o of put)
      if (hit(r, o.r, -0.012)) {
        const l = r[2] - o.r[0],
          a = o.r[2] - r[0],
          u = r[3] - o.r[1],
          b = o.r[3] - r[1],
          k = Math.min(l, a, u, b);
        if (k === l) r[2] = o.r[0] - 0.012;
        else if (k === a) r[0] = o.r[2] + 0.012;
        else if (k === u) r[3] = o.r[1] - 0.012;
        else r[1] = o.r[3] + 0.012;
      }
    if (r[2] - r[0] < 0.3 || r[3] - r[1] < 0.3) {
      if (q.k === "table" || q.k === "desk") continue;
    }
    const p = stand(r, q.back),
      c = ctx(next(), behind(p.x, p.z, q.back[0], q.back[1])),
      here = () => B.to(p.x, y, p.z, p.fx, p.fz);
    B.wall = 0;
    put.push({ k: q.k, i, r, p, c });
    if (q.k === "kit") {
      const [a, b] = [p.x + p.fx * (p.d + 0.8), p.z + p.fz * (p.d + 0.8)],
        hx = (Math.abs(p.fz) * p.w) / 2,
        hz = (Math.abs(p.fx) * p.w) / 2;
      zones.push([Math.min(p.x, a) - hx, Math.min(p.z, b) - hz, Math.max(p.x, a) + hx, Math.max(p.z, b) + hz]);
      high.push([r[0] - 0.1, r[1] - 0.1, r[2] + 0.1, r[3] + 0.1]);
      if (c.wall) segs[c.wall - 1].min = 0.88;
    }
    if (q.k === "fridge") high.push(r);
    if (q.k === "table" || q.k === "dining") {
      const long = r[2] - r[0] >= r[3] - r[1];
      B.to(p.cx, y, p.cz, long ? 0 : 1, long ? 1 : 0);
      const W = Math.max(r[2] - r[0], r[3] - r[1]),
        D = Math.min(r[2] - r[0], r[3] - r[1]);
      if (q.k === "dining") {
        c.chairs = [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].map(([a, b]) => {
          const [X, Z] = B.world(a * 0.23 * W, b * (D / 2 + 0.16)),
            t = [X - 0.2, Z - 0.2, X + 0.2, Z + 0.2];
          return !solid.some((w) => hit(t, w, 0.02)) && !occ.some((w) => hit(t, w, -0.03)) && at(X, Z) === i;
        });
        c.tuck = [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].map((_, n) => (c.chairs[n] ? 0.1 : 0));
        if (c.chairs.some((v) => !v))
          c.chairs = [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ].map(([a, b], n) => {
            if (c.chairs[n]) return true;
            const [X, Z] = B.world(a * 0.23 * W, b * (D / 2 - 0.02)),
              t = [X - 0.19, Z - 0.19, X + 0.19, Z + 0.19];
            return !solid.some((w) => hit(t, w, 0.02)) && at(X, Z) === i;
          });
        {
          const rects = () =>
              [
                [-1, -1],
                [1, -1],
                [-1, 1],
                [1, 1],
              ].flatMap(([a, b], n) => {
                if (!c.chairs[n]) return [];
                const [X, Z] = B.world(a * 0.23 * W, b * (D / 2 + 0.1));
                return [[X - 0.19, Z - 0.19, X + 0.19, Z + 0.19]];
              }),
            base = linked(i, [r]);
          for (const set of [
            [0, 1],
            [2, 3],
          ])
            if (linked(i, [r, ...rects()]) < base) {
              const keep = c.chairs.slice();
              c.chairs = c.chairs.map((v, n) => (set.includes(n) ? false : v));
              if (linked(i, [r, ...rects()]) < base && set[0] === 0) c.chairs = keep;
            }
        }
        F.dining(B, W, D, c);
        [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].forEach(([a, b], n) => {
          if (c.chairs[n]) {
            const [X, Z] = B.world(a * 0.23 * W, b * (D / 2 + 0.13));
            occ.push([X - 0.22, Z - 0.22, X + 0.22, Z + 0.22]);
            blocks.push([X - 0.18, Z - 0.18, X + 0.18, Z + 0.18, 0.16, 0]);
          }
        });
      } else F.coffee(B, W, D, c, m.studio);
    } else if (q.k === "tub") {
      B.to(p.cx, y, p.cz);
      F.tub(B, r[2] - r[0], r[3] - r[1], c);
    } else if (q.k === "car") {
      B.to(p.cx, y, p.cz, -q.back[0], -q.back[1]);
      const long = r[3] - r[1] > r[2] - r[0];
      F.car(B, Math.min(1.7, long ? r[2] - r[0] : r[3] - r[1]), Math.min(3.9, long ? r[3] - r[1] : r[2] - r[0]), c);
    } else if (q.k === "desk") {
      here();
      F.deskSet(B, p.w, p.d, c);
      const bx = p.x + p.fx * (p.d + 0.4),
        bz = p.z + p.fz * (p.d + 0.4),
        roomy = at(bx + p.fx * 0.3, bz + p.fz * 0.3) === i && ![...solid, ...occ].some((w) => hit([bx - 0.24, bz - 0.24, bx + 0.24, bz + 0.24], w, -0.03)),
        out = roomy ? 0.16 : -0.06,
        X = p.x + p.fx * (p.d + out),
        Z = p.z + p.fz * (p.d + out),
        t = [X - 0.26, Z - 0.26, X + 0.26, Z + 0.26];
      if (at(X, Z) === i && !solid.some((w) => hit(t, w, -0.06))) {
        B.to(X, y, Z, -p.fx, -p.fz);
        B.move(0, 0, 0, 0.3);
        F.officeChair(B, c);
        occ.push(t);
        blocks.push([X - 0.2, Z - 0.2, X + 0.2, Z + 0.2, 0.16, 0]);
      }
    } else {
      here();
      if (q.k === "kit") {
        c.flip = q.flow[0] * B.cs - q.flow[1] * B.sn < 0;
        const s = segs[c.wall - 1],
          u = s && along(s, p.x, p.z);
        c.plain = !s || s.open.some((o) => "wx".includes(o.k) && o.s0 < u + p.w / 2 && o.s1 > u - p.w / 2);
        c.mini = !f.fix.some((e) => e.k === "fridge" && at(e.r[0] + e.r[2] / 2, e.r[1] + e.r[3] / 2) === i);
      }
      ({ kit: F.kitchen, bed: F.bed, sofa: F.sofa, fridge: F.fridge, wm: F.washer, basin: F.vanity, wc: F.toilet })[q.k]?.(B, p.w, p.d, c);
    }
  }

  // ---- everything that makes it look lived in ----
  // The best free spot along the walls of a room for a piece of a given width and depth.
  targets.clear();
  const spot = (i, w, d, score, o = {}) => {
    let away = o.off ?? [];
    for (let n = 0; n < 5; n++) {
      const p = seek(i, w, d, score, { ...o, off: away });
      if (!p || o.busy === false || !blocksWay(i, p.r)) return p;
      away = [...away, [p.r[0] + 0.05, p.r[1] + 0.05, p.r[2] - 0.05, p.r[3] - 0.05]];
    }
    return null;
  };
  const seek = (i, w, d, score, { tall = false, doors = true, solidWall = false, ext = false, busy = true, pad, off: away } = {}) => {
    let best = null,
      bs = 1e9;
    for (const s of segs)
      for (const sg of [1, -1]) {
        if (s.diag || (sg > 0 ? s.right : s.left) !== i || (ext && !s.ext)) continue;
        const nx = s.fx * sg,
          nz = s.fz * sg;
        for (let u = w / 2 + 0.01; u <= s.len - w / 2 - 0.005; u += 0.08) {
          if (s.open.some((o) => o.s0 < u + w / 2 + 0.04 && o.s1 > u - w / 2 - 0.04 && (solidWall || tall || !"wx".includes(o.k) || o.full))) continue;
          const X = s.x + s.dx * u,
            Z = s.z + s.dz * u,
            bx = X + nx * (s.th + 0.012),
            bz = Z + nz * (s.th + 0.012),
            hx = (Math.abs(s.dx) * w) / 2,
            hz = (Math.abs(s.dz) * w) / 2,
            r = [Math.min(bx - hx, bx + nx * d - hx), Math.min(bz - hz, bz + nz * d - hz), Math.max(bx + hx, bx + nx * d + hx), Math.max(bz + hz, bz + nz * d + hz)];
          if ((busy ? !free(r, i, { doors, pad }) : !inRoom(r, i) || solid.some((w) => hit(r, w, -0.004))) || away?.some((q) => hit(r, q))) continue;
          const v = score({ x: bx, z: bz, nx, nz, u, s, r });
          if (v < bs) {
            bs = v;
            best = { x: bx, z: bz, nx, nz, wall: s.id, r, v };
          }
        }
      }
    return bs < 900 ? best : null;
  };
  let futon = null;
  const go = (p, y = 0) => B.to(p.x, y, p.z, p.nx, p.nz),
    centre = (i) => {
      const b = rooms[i].rects.reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a));
      return [b[0] + b[2] / 2, b[1] + b[3] / 2, b];
    },
    dist = (p, a, b) => Math.hypot(p.x - a, p.z - b);
  const corner = (i) => (p) => {
    let d = 9;
    for (const [x, z, w, h] of rooms[i].rects) for (const X of [x, x + w]) for (const Z of [z, z + h]) d = Math.min(d, Math.hypot(p.x - X, p.z - Z));
    return d;
  };
  const rugAt = (i, cx, cz, w, d, k) => {
    for (let n = 0; n < 14; n++) {
      const r = [cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2];
      if (inRoom(r, i) && !solid.some((q) => hit(r, q, 0.05))) break;
      w -= 0.1;
      d -= 0.1;
      if (w < 0.7 || d < 0.6) return;
    }
    B.to(cx, 0, cz, w >= d ? 0 : 1, w >= d ? 1 : 0);
    F.rug(B, Math.max(w, d), Math.min(w, d), ctx(k, 0), false);
  };
  const picture = (i, near, k, w = 0.5, h = 0.66) => {
    const p = spot(i, w + 0.1, 0.05, near, { solidWall: true, busy: false });
    if (p) {
      go(p);
      F.art(B, w, h, ctx(k, p.wall), 1.12 + (h < 0.6 ? 0.1 : 0));
    }
    return p;
  };
  rooms.forEach((room, i) => {
    const { type } = room,
      mine = (k) => put.find((q) => q.i === i && q.k === k),
      [cx, cz, big] = centre(i),
      k = next(),
      c = (wall = 0) => ctx(next(), wall),
      y = levelOf(i);
    if (type === "l" || type === "r") {
      const sofa = mine("sofa"),
        table = mine("table"),
        bed = mine("bed"),
        kit = mine("kit"),
        eye = sofa ?? (m.studio ? (table ?? bed) : null);
      if (false) {
        const p = spot(
          i,
          0.58,
          0.62,
          (p) => {
            const d = dist(p, kit.p.x + kit.p.fx * 0.3, kit.p.z + kit.p.fz * 0.3);
            return d < 2.9 ? d : 999;
          },
          { tall: true },
        );
        if (p) {
          go(p);
          high.push(p.r);
          F.fridge(B, 0.58, 0.64, c());
        }
      }
      if (eye) {
        const e = eye.p,
          fx = sofa ? e.fx : 0,
          fz = sofa ? e.fz : 0,
          face = (p) => {
            const dx = p.x - e.cx,
              dz = p.z - e.cz,
              d = Math.hypot(dx, dz);
            if (sofa) {
              const side = Math.abs(dx * fz - dz * fx),
                ahead = dx * fx + dz * fz;
              const dt = mine("dining")?.r,
                a = [Math.min(e.cx, p.x), Math.min(e.cz, p.z), Math.max(e.cx, p.x), Math.max(e.cz, p.z)];
              return p.nx * fx + p.nz * fz > -0.9 || side > 0.8 || ahead < 1 || ahead > 4.4 || (dt && hit(dt, a, 0.1)) ? 999 : side * 2 + Math.abs(ahead - 2.4) * 0.3;
            }
            return (p.nx * dx + p.nz * dz) / d > -0.5 ? 999 : Math.abs(d - 1.5) + (p.x === e.x ? 0.2 : 0);
          };
        for (const w of m.studio ? [1, 0.8] : [1.6, 1.3, 1]) {
          const p = spot(i, w, 0.4, face, { tall: true });
          if (p) {
            go(p);
            F.tv(B, w, c());
            break;
          }
        }
      }
      if (table) {
        const r = table.r,
          a = r[2] - r[0],
          b = r[3] - r[1];
        if (sofa) rugAt(i, (r[0] + r[2]) / 2 - sofa.p.fx * 0.25, (r[1] + r[3]) / 2 - sofa.p.fz * 0.25, a + (sofa.p.fz ? 1 : 0.95), b + (sofa.p.fz ? 0.95 : 1), k);
        else {
          rugAt(i, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2, a + 0.8, b + 0.7, k);
          let n = 0;
          for (const [dx, dz] of [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
          ]) {
            const X = (r[0] + r[2]) / 2 + dx * (a / 2 + 0.2),
              Z = (r[1] + r[3]) / 2 + dz * (b / 2 + 0.2),
              t = [X - 0.24, Z - 0.24, X + 0.24, Z + 0.24];
            if (n < 2 && inRoom(t, i) && !solid.some((w) => hit(t, w)) && !occ.some((w) => hit(t, w, table.p && w[0] < X && w[2] > X && w[1] < Z && w[3] > Z ? 0 : -0.03))) {
              B.to(0, 0.012, 0);
              F.zabuton(B, c(), X, Z, 0.1 * (n ? 1 : -1), k + n);
              occ.push(t);
              soft.add(t);
              n++;
            }
          }
        }
      }
      if (bed) {
        const p = bed.p;
        if (type === "r")
          for (const sg of [-1, 1]) {
            const w = 0.38,
              X = p.x + sg * p.fz * (p.w / 2 + w / 2 + 0.04),
              Z = p.z - sg * p.fx * (p.w / 2 + w / 2 + 0.04),
              hx = (Math.abs(p.fz) * w) / 2 + Math.abs(p.fx) * 0,
              hz = (Math.abs(p.fx) * w) / 2,
              r = [Math.min(X - hx, X + p.fx * 0.36 - hx), Math.min(Z - hz, Z + p.fz * 0.36 - hz), Math.max(X + hx, X + p.fx * 0.36 + hx), Math.max(Z + hz, Z + p.fz * 0.36 + hz)];
            if (free(r, i, { pad: 0 }) && !blocksWay(i, r)) {
              B.to(X, 0, Z, p.fx, p.fz);
              F.nightstand(B, w, 0.36, c());
              if (p.w < 1.2) break;
            }
          }
        if (!m.studio && room.area > 7) {
          const q = 1.15;
          rugAt(i, p.x + p.fx * (p.d * 0.68), p.z + p.fz * (p.d * 0.68), p.fz ? p.w + q : 1.5, p.fz ? 1.5 : p.w + q, k + 1);
        }
        picture(
          i,
          (q) => {
            const d = Math.hypot(q.x - p.x, q.z - p.z);
            return p.fx * q.nx + p.fz * q.nz > 0.9 && d < 0.6 ? d : 999;
          },
          k,
          p.w > 1.2 ? 0.8 : 0.5,
          p.w > 1.2 ? 0.56 : 0.6,
        );
      }
      if (sofa)
        picture(
          i,
          (q) => {
            const d = Math.hypot(q.x - sofa.p.x, q.z - sofa.p.z);
            return sofa.p.fx * q.nx + sofa.p.fz * q.nz > 0.9 && d < 0.7 ? d : 999;
          },
          k + 2,
          0.9,
          0.6,
        );
      if (type === "r" && !m.studio && room.area > 8) {
        const p = spot(i, 0.8, 0.42, (p) => 3 - dist(p, bed?.p.cx ?? cx, bed?.p.cz ?? cz));
        if (p) {
          go(p);
          F.chest(B, 0.8, 0.42, c());
        }
      }
      if (type === "l" && room.area > 15) {
        const p = spot(i, 0.9, 0.32, (p) => (kit ? 6 - dist(p, kit.p.cx, kit.p.cz) : 1), { tall: true });
        if (p) {
          go(p);
          high.push(p.r);
          B.wall = p.wall;
          F.bookcase(B, 0.9, 0.3, 1.42 + 0.34 * (k % 2), c());
          B.wall = 0;
        }
      }
      if (sofa) {
        const p = spot(i, 0.36, 0.36, (p) => {
          const d = dist(p, sofa.p.x, sofa.p.z);
          return d < 2 ? d : 999;
        });
        if (p) {
          B.to(p.x + p.nx * 0.18, 0, p.z + p.nz * 0.18);
          F.floorLamp(B, c());
        }
      }
      for (let n = 0; n < (room.area > 14 ? 2 : 1); n++) {
        const near = segs.flatMap((s) =>
            s.right === i || s.left === i ? s.open.filter((o) => "wx".includes(o.k)).map((o) => [s.x + (s.dx * (o.s0 + o.s1)) / 2, s.z + (s.dz * (o.s0 + o.s1)) / 2]) : [],
          ),
          co = corner(i),
          p = spot(i, 0.52, 0.52, (p) => co(p) + 0.25 * Math.min(4, ...near.map((q) => dist(p, ...q))), { pad: 0.1 });
        if (p) {
          B.to(p.x + p.nx * 0.26, 0, p.z + p.nz * 0.26);
          const q = c();
          F.plant(B, q, 0.85 + (q.k % 5) * 0.13, (k + n) % 3);
        }
      }
      const a = spot(
        i,
        0.82,
        0.24,
        (p) => {
          const co = corner(i)(p);
          return (p.s.ext ? 0 : 1) + co * 0.2;
        },
        { solidWall: true, busy: false, off: high },
      );
      if (a) {
        go(a);
        const q = c(a.wall);
        if (m.aircon) F.aircon(B, q);
      }
    }
    if (type === "t" && !m.floors.some((q) => q.fix.some((e) => e.k === "bed")) && rooms.findIndex((q) => q.type === "t") === i) {
      let best = null,
        bs = 9;
      const [X, Z, W, D] = big;
      for (const [w, d] of [
        [1, 2],
        [2, 1],
      ])
        for (let x = X + 0.12; x < X + W - w - 0.1; x += 0.12)
          for (let z = Z + 0.12; z < Z + D - d - 0.1; z += 0.12) {
            const r = [x, z, x + w, z + d];
            if (!inRoom(r, i) || solid.some((q) => hit(r, q, 0.02)) || occ.some((q) => hit(r, q, 0.02)) || zones.some((q) => hit(r, q, -0.12)) || blocksWay(i, r)) continue;
            const edge = Math.min(x - X, X + W - x - w) + Math.min(z - Z, Z + D - z - d);
            if (edge < bs) {
              bs = edge;
              best = r;
            }
          }
      if (best) {
        const v = best[3] - best[1] > 1.5,
          low = v ? best[1] - Z > D / 2 - 1 : best[0] - X > W / 2 - 1;
        B.to(...(v ? [(best[0] + best[2]) / 2, 0, low ? best[3] : best[1], 0, low ? -1 : 1] : [low ? best[2] : best[0], 0, (best[1] + best[3]) / 2, low ? -1 : 1, 0]));
        F.futon(B, 1, 2, c());
        futon = best;
      }
    }
    if (type === "t") {
      let [tx, tz] = [cx, cz];
      if (futon) {
        const [X, Z, W, D] = big,
          f0 = futon,
          v = f0[3] - f0[1] > 1.5;
        if (v) tx = f0[0] - X > X + W - f0[2] ? (X + f0[0]) / 2 : (f0[2] + X + W) / 2;
        else tz = f0[1] - Z > Z + D - f0[3] ? (Z + f0[1]) / 2 : (f0[3] + Z + D) / 2;
      }
      B.to(tx, 0.003, tz, 0, 1);
      const s = Math.min(0.9, big[2] * 0.36, big[3] * 0.4);
      const q = c();
      F.chabudai(B, s, q);
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const X = tx + dx * (s / 2 + 0.3),
          Z = tz + dz * (s * 0.4 + 0.3),
          t = [X - 0.25, Z - 0.25, X + 0.25, Z + 0.25];
        if (inRoom(t, i) && !solid.some((w) => hit(t, w)) && !zones.some((w) => hit(t, w, -0.25)) && !(futon && hit(t, futon, -0.02))) {
          B.to(0, 0.003, 0);
          F.zabuton(B, c(), X, Z, 0, k + (dx ? 0 : 1));
          occ.push(t);
          soft.add(t);
        }
      }
      const a = spot(i, 0.6, 0.05, (p) => -dist(p, cx, cz) * 0 + corner(i)(p) * -0.3, { solidWall: true, busy: false });
      if (a) {
        go(a);
        F.alcove(B, c(a.wall), 1);
      }
      const p = spot(i, 0.8, 0.4, (p) => corner(i)(p));
      if (p) {
        go(p);
        F.chest(B, 0.8, 0.38, c());
      }
      const e = spot(i, 0.36, 0.36, (p) => corner(i)(p));
      if (e) {
        B.to(e.x + e.nx * 0.18, 0, e.z + e.nz * 0.18);
        F.plant(B, c(), 0.9, 1);
      }
    }
    if (type === "k") {
      const kit = mine("kit");
      if (false) {
        const p = spot(i, 0.56, 0.6, (p) => dist(p, kit.p.x, kit.p.z), { tall: true });
        if (p) {
          go(p);
          F.fridge(B, 0.56, 0.62, c());
        }
      }
    }
    if (type === "w") {
      const p = spot(i, 0.32, 0.32, (p) => corner(i)(p));
      if (p) {
        B.to(p.x + p.nx * 0.16, 0, p.z + p.nz * 0.16);
        F.basket(B, c(), 0.14);
      }
      const b = mine("basin"),
        a = spot(i, 0.44, 0.08, (p) => (b ? dist(p, b.p.x, b.p.z) : 1), { solidWall: true });
      if (a) {
        go(a);
        F.towel(B, c(a.wall));
      }
    }
    if (type === "b" || type === "u") {
      const tb = mine("tub"),
        off = ["wc", "basin"]
          .map(mine)
          .filter(Boolean)
          .map((q) => [q.r[0] - 0.02, q.r[1] - 0.02, q.r[2] + 0.02, q.r[3] + 0.02]),
        by = (p) => (tb ? Math.hypot(Math.max(tb.r[0] - p.x, 0, p.x - tb.r[2]), Math.max(tb.r[1] - p.z, 0, p.z - tb.r[3])) * 2 : 0) + corner(i)(p) * -0.1,
        p =
          spot(i, 0.56, 0.3, (p) => by(p) + 0.3, { solidWall: true, off }) ??
          spot(i, 0.56, 0.12, by, { solidWall: true, busy: false, off }) ??
          spot(i, 0.5, 0.1, () => 1, { solidWall: true, busy: false });
      if (p) {
        go(p, y);
        F.shower(B, c(p.wall));
        const X = p.x + p.nx * 0.42,
          Z = p.z + p.nz * 0.42,
          t = [X - 0.16, Z - 0.16, X + 0.4, Z + 0.16];
        if (inRoom(t, i) && !occ.some((w) => hit(t, w)) && !solid.some((w) => hit(t, w))) {
          B.to(X, y, Z);
          F.stool(B, c());
        }
      }
    }
    if (type === "c" || type === "s") {
      const inn = [big[0], big[1], big[0] + big[2], big[1] + big[3]];
      for (const w of solid)
        if (hit(inn, w, -0.001)) {
          if (w[2] - w[0] < w[3] - w[1]) {
            if (w[0] < inn[0] + 0.02) inn[0] = Math.max(inn[0], w[2]);
            else if (w[2] > inn[2] - 0.02) inn[2] = Math.min(inn[2], w[0]);
          } else if (w[1] < inn[1] + 0.02) inn[1] = Math.max(inn[1], w[3]);
          else if (w[3] > inn[3] - 0.02) inn[3] = Math.min(inn[3], w[1]);
        }
      const W = inn[2] - inn[0],
        D = inn[3] - inn[1],
        door = segs.flatMap((s) => (s.right === i || s.left === i ? s.open.map((o) => ({ s, o, n: s.right === i ? [s.fx, s.fz] : [-s.fx, -s.fz] })) : []))[0],
        n = door?.n ?? [0, 1],
        wide = W >= D,
        along = wide ? Math.abs(n[1]) > 0.5 : Math.abs(n[0]) > 0.5;
      const back = along ? n : wide ? [0, -1] : [-1, 0];
      const deep = Math.min(W, D);
      if (deep < 0.24) return;
      const fill = Math.min(deep - 0.01, type === "c" ? (deep > 1.15 ? 0.52 : 0.68) : 0.42),
        r = back[0]
          ? back[0] > 0
            ? [inn[2] - fill, inn[1] + 0.01, inn[2], inn[3] - 0.01]
            : [inn[0], inn[1] + 0.01, inn[0] + fill, inn[3] - 0.01]
          : back[1] > 0
            ? [inn[0] + 0.01, inn[3] - fill, inn[2] - 0.01, inn[3]]
            : [inn[0] + 0.01, inn[1], inn[2] - 0.01, inn[1] + fill];
      const p = stand(r, back);
      if (p.w < 0.3) return;
      B.to(p.x, y, p.z, p.fx, p.fz);
      B.wall = behind(p.x, p.z, ...back);
      (type === "c" && p.d > 0.36 ? F.wardrobe : F.shelving)(B, p.w, p.d, c());
      B.wall = 0;
    }
    if (type === "e") {
      const m0 = segs.flatMap((s) => s.open.filter((o) => o.k === "m").map((o) => ({ s, o })))[0];
      for (const w of [1, 0.8, 0.6, 0.45]) {
        const p = spot(i, w, 0.33, (p) => (m0 ? -dist(p, m0.s.x + (m0.s.dx * (m0.o.s0 + m0.o.s1)) / 2, m0.s.z + (m0.s.dz * (m0.o.s0 + m0.o.s1)) / 2) : 0));
        if (p) {
          go(p, y);
          F.shoeCabinet(B, w, 0.33, c());
          break;
        }
      }
      if (m0 && (m0.s.right === i || m0.s.left === i)) {
        const sg = m0.s.right === i ? 1 : -1,
          u = (m0.o.s0 + m0.o.s1) / 2,
          X = m0.s.x + m0.s.dx * u + sg * m0.s.fx * 0.42,
          Z = m0.s.z + m0.s.dz * u + sg * m0.s.fz * 0.42;
        B.to(X, y, Z, m0.s.fx * sg, m0.s.fz * sg);
        B.paint(mix(st.rug2, "#000000", 0.25), S.rug, 0.95);
        B.cbox(0, 0.001, -0.08, 0.62, 0.014, 0.38, 0.005);
        const [ax, az] = [m0.s.fx * sg, m0.s.fz * sg],
          pair = (dx, dz, t, q) => {
            const [X1, Z1] = B.world(dx, dz),
              r = [X1 - 0.13, Z1 - 0.13, X1 + 0.13, Z1 + 0.13];
            if (!occ.some((w) => hit(r, w))) F.shoes(B, c(), dx, dz, t, q);
          };
        pair(-0.13, 0.27, 0.1, k);
        pair(0.14, 0.26, -0.12, k + 1);
      }
    }
    if (type === "h" && room.area > 2) picture(i, (p) => corner(i)(p) * -1, k, 0.4, 0.54);
    if (type === "g") {
      const p = spot(i, 0.9, 0.34, (p) => corner(i)(p), { tall: true });
      if (p) {
        go(p, y);
        F.shelving(B, 0.9, 0.32, c());
      }
    }
  });

  // ---- outside: balcony, parking, a strip of garden ----
  onPart?.("balcony", level, B.idx.length);
  const near = (x, z) => at(x, z) >= 0;
  let box = [1e9, 1e9, -1e9, -1e9];
  const reach = (r) => {
    box = [Math.min(box[0], r[0]), Math.min(box[1], r[1]), Math.max(box[2], r[2]), Math.max(box[3], r[3])];
  };
  for (const r of rooms) for (const [x, z, w, d] of r.rects) reach([x - EXT, z - EXT, x + w + EXT, z + d + EXT]);
  const shell = [...box];
  if (f.bal) {
    const [x, z, w, d] = f.bal,
      top = -0.06,
      bars = m.wood || m.house || m.seed % 3 === 0;
    B.to();
    B.paint("#b9b5ac", S.deck, 0.8, 0, w > d ? 0 : 1);
    B.slab(
      [
        [x, z],
        [x + w, z],
        [x + w, z + d],
        [x, z + d],
      ],
      -SLAB,
      top,
      w < d,
    );
    reach([x, z, x + w, z + d]);
    for (const [ax, az, bx, bz, ox, oz] of [
      [x, z, x + w, z, 0, -0.15],
      [x, z + d, x + w, z + d, 0, 0.15],
      [x, z, x, z + d, -0.15, 0],
      [x + w, z, x + w, z + d, 0.15, 0],
    ]) {
      const L = Math.hypot(bx - ax, bz - az),
        ux = (bx - ax) / L,
        uz = (bz - az) / L;
      let from = null;
      const n = Math.round(L / 0.1);
      for (let i = 0; i <= n; i++) {
        const q = ((i + 0.5) * L) / n,
          open = i < n && !near(ax + ux * q + ox, az + uz * q + oz) && !near(ax + ux * q - ox * 0.3, az + uz * q - oz * 0.3);
        if (open && from === null) from = (i * L) / n;
        if (!open && from !== null) {
          rail(ax + ux * from - ox * 0.3, az + uz * from - oz * 0.3, (i * L) / n - from, ux, uz, top, bars);
          from = null;
        }
      }
    }
    onPart?.("outdoor things", level, B.idx.length);
    const wallSide = segs.filter((s) => s.ext && !s.diag),
      spotOut = (w0) => {
        for (const s of wallSide) {
          const sg = s.right < 0 ? 1 : -1;
          for (const e of [0, 1]) {
            const u = e ? s.len - w0 / 2 - 0.12 : w0 / 2 + 0.12;
            if (u < w0 / 2 || u > s.len - w0 / 2 || s.open.some((o) => o.s0 < u + w0 / 2 && o.s1 > u - w0 / 2 && o.full)) continue;
            const X = s.x + s.dx * u + sg * s.fx * 0.14,
              Z = s.z + s.dz * u + sg * s.fz * 0.14,
              r = [X - 0.4, Z - 0.4, X + 0.4, Z + 0.4];
            if (
              X + sg * s.fx * 0.25 > x + 0.05 &&
              X + sg * s.fx * 0.25 < x + w - 0.05 &&
              Z + sg * s.fz * 0.25 > z + 0.05 &&
              Z + sg * s.fz * 0.25 < z + d - 0.05 &&
              X - (Math.abs(s.dx) * w0) / 2 > x + 0.05 &&
              X + (Math.abs(s.dx) * w0) / 2 < x + w - 0.05 &&
              Z - (Math.abs(s.dz) * w0) / 2 > z + 0.05 &&
              Z + (Math.abs(s.dz) * w0) / 2 < z + d - 0.05 &&
              !occ.some((q) => hit(r, q, -0.1))
            )
              return { x: X, z: Z, nx: s.fx * sg, nz: s.fz * sg };
          }
        }
        return null;
      };
    const p = spotOut(0.8);
    if (p) {
      go(p, top);
      const q = ctx(next(), 0);
      if (m.aircon) F.acUnit(B, q);
    }
    const long = w > d;
    for (const e of [0.12, 0.88]) {
      const X = long ? x + w * e : x + w - 0.3,
        Z = long ? z + d - 0.3 : z + d * e,
        out = long ? !near(X, z + d + 0.2) : !near(x + w + 0.2, Z),
        X1 = long ? X : out ? x + w - 0.28 : x + 0.28,
        Z1 = long ? (out ? z + d - 0.28 : z + 0.28) : Z,
        t = [X1 - 0.18, Z1 - 0.18, X1 + 0.18, Z1 + 0.18];
      if (occ.some((q) => hit(t, q)) || near(X1, Z1)) continue;
      B.to(X1, top, Z1);
      const q = ctx(next(), 0);
      F.plant(B, q, 0.6 + (q.k % 3) * 0.16, q.k % 3);
      if (m.seed % 2) break;
    }
    const seat = [0, 0.6, -0.6, 1.1, -1.1].find((q) => {
      const X = x + w / 2 + (long ? q : 0),
        Z = z + d / 2 + (long ? 0 : q),
        a = long ? 0.86 : 0.3,
        b = long ? 0.3 : 0.86;
      return X - a > x + 0.1 && X + a < x + w - 0.1 && Z - b > z + 0.1 && Z + b < z + d - 0.1 && !occ.some((e) => hit([X - a, Z - b, X + a, Z + b], e));
    });
    if (Math.max(w, d) > 3.2 && Math.min(w, d) > 0.85 && seat !== undefined) {
      const X = x + w / 2 + (long ? seat : 0),
        Z = z + d / 2 + (long ? 0 : seat);
      B.to(X, top, Z, long ? 0 : 1, long ? 1 : 0);
      wood(B, st.wood);
      B.cyl(0, 0.4, 0, 0.2, 0.022, 24);
      B.tube(
        [
          [0, 0, 0],
          [0, 0.4, 0],
        ],
        0.014,
      );
      B.cyl(0, 0, 0, 0.13, 0.012, 18);
      for (const s of [-1, 1]) {
        B.push().move(s * 0.52, 0, 0, -s * 1.2);
        F.chair(B, ctx(next(), 0));
        B.pop();
      }
      blocks.push([X - 0.13, Z - 0.13, X + 0.13, Z + 0.13, 0.06, 0]);
    }
  }
  function rail(x, z, L, ux, uz, y, bars) {
    B.to(x, y, z, -uz, ux);
    B.wall = 0;
    const T = 0.035;
    if (L < 0.06) return;
    if (bars) {
      B.paint(st.frame, 0, 0.45, 0.3);
      B.box(0, 1.06, -T / 2, L, 0.04, T, 0.008);
      B.box(0, 0.09, -T / 2, L, 0.03, T, 0.006);
      const n = Math.max(1, Math.round(L / 0.11));
      for (let i = 0; i <= n; i++) B.box(Math.min(L - 0.016, (i * L) / n), i === 0 || i === n ? 0 : 0.1, -0.008, 0.016, 1, 0.016);
    } else {
      B.paint(st.ext, S.paint, 0.85);
      B.box(0, -0.18, -0.05, L, 0.5, 0.1, 0.008);
      Object.assign(G, { ox: B.ox, oy: B.oy, oz: B.oz, sn: B.sn, cs: B.cs, wall: 0 });
      G.paint("#d6e6ea", 0, 0.06);
      G.box(0, 0.36, -0.006, L, 0.64, 0.012);
      B.paint("#c3c7c9", 0, 0.3, 0.7);
      B.box(0, 1.02, -0.03, L, 0.045, 0.06, 0.012, 2);
      const n = Math.max(1, Math.round(L / 1.1));
      for (let i = 0; i <= n; i++) B.box(Math.min(L - 0.04, Math.max(0, (i * L) / n - 0.02)), 0.3, -0.02, 0.04, 0.74, 0.04, 0.004);
    }
  }
  if (level === 0 && m.house) {
    const gy = -SLAB,
      pad = 1.25;
    let g = [shell[0] - pad, shell[1] - pad, shell[2] + pad, shell[3] + pad];
    if (f.park) {
      const [x, z, w, d] = f.park.r;
      g = [Math.min(g[0], x - 0.3), Math.min(g[1], z - 0.3), Math.max(g[2], x + w + 0.3), Math.max(g[3], z + d + 0.3)];
    }
    reach(g);
    B.to(0, gy, 0);
    B.paint("#9aa487", S.grass, 0.95);
    lawn(g, -0.16, 0);
    B.paint("#b7b1a4", S.concrete, 0.9);
    B.slab(
      [
        [shell[0] - 0.28, shell[1] - 0.28],
        [shell[2] + 0.28, shell[1] - 0.28],
        [shell[2] + 0.28, shell[3] + 0.28],
        [shell[0] - 0.28, shell[3] + 0.28],
      ],
      0,
      0.025,
    );
    if (f.park) {
      const [x, z, w, d] = f.park.r,
        r = [x, z, x + w, z + d],
        tail = [-f.park.nose[0], -f.park.nose[1]];
      if (tail[0] > 0) r[2] = g[2];
      else if (tail[0] < 0) r[0] = g[0];
      else if (tail[1] > 0) r[3] = g[3];
      else r[1] = g[1];
      B.paint("#c6c2b9", S.concrete, 0.85);
      B.slab(
        [
          [r[0], r[1]],
          [r[2], r[1]],
          [r[2], r[3]],
          [r[0], r[3]],
        ],
        0,
        0.035,
      );
      const long = d > w,
        c = ctx(next(), 0);
      B.to(x + w / 2, gy + 0.035, z + d / 2, ...f.park.nose);
      const W = Math.min(w, d),
        L = Math.max(w, d);
      F.car(B, 1.7, Math.min(3.8, L - 0.5), c);
      if (f.park.roof) {
        B.paint(st.frame, 0, 0.4, 0.4);
        for (const a of [-1, 1]) for (const b of [-1, 1]) B.cbox(a * (W / 2 - 0.12), 0, b * (L / 2 - 0.3), 0.09, 2.2, 0.09, 0.008);
        for (const a of [-1, 1]) B.cbox(a * (W / 2 - 0.12), 2.16, 0, 0.09, 0.11, L - 0.3, 0.008);
        for (let i = 0; i < 5; i++) B.cbox(0, 2.2, (i / 4 - 0.5) * (L - 0.4), W - 0.2, 0.05, 0.05, 0.006);
        Object.assign(G, { ox: B.ox, oy: B.oy, oz: B.oz, sn: B.sn, cs: B.cs, wall: 0 });
        G.paint("#c4dbe4", 0, 0.15);
        G.cbox(0, 2.27, 0, W, 0.02, L - 0.2, 0.006);
      }
    }
    const md = segs.flatMap((s) => s.open.filter((o) => o.k === "m").map((o) => ({ s, o })))[0];
    if (md) {
      const { s, o } = md,
        sg = s.right < 0 ? 1 : -1,
        u = (o.s0 + o.s1) / 2;
      B.to(s.x + s.dx * u, gy, s.z + s.dz * u, s.fx * sg, s.fz * sg);
      B.paint("#bdb7ab", S.stone, 0.7);
      B.cbox(0, 0, 0.5, 1.3, 0.16, 0.8, 0.02, 2);
      for (let i = 0; i < 3; i++) {
        const Z = 1.15 + i * 0.5,
          [X, Q] = B.world(i % 2 ? 0.1 : -0.06, Z);
        if (X > g[0] + 0.3 && X < g[2] - 0.3 && Q > g[1] + 0.3 && Q < g[3] - 0.3) B.cbox(i % 2 ? 0.1 : -0.06, 0, Z, 0.56, 0.04, 0.36, 0.03, 2);
      }
    }
    const taken = [
      [shell[0] - 0.3, shell[1] - 0.3, shell[2] + 0.3, shell[3] + 0.3],
      ...(f.park ? [[f.park.r[0], f.park.r[1], f.park.r[0] + f.park.r[2], f.park.r[1] + f.park.r[3]]] : []),
      ...(md
        ? [
            [
              md.s.x + (md.s.dx * (md.o.s0 + md.o.s1)) / 2 - 1.4,
              md.s.z + (md.s.dz * (md.o.s0 + md.o.s1)) / 2 - 1.4,
              md.s.x + (md.s.dx * (md.o.s0 + md.o.s1)) / 2 + 1.4,
              md.s.z + (md.s.dz * (md.o.s0 + md.o.s1)) / 2 + 1.4,
            ],
          ]
        : []),
    ];
    for (const s of segs)
      for (const o of s.open)
        if (o.k === "G") {
          const sg = s.right < 0 ? 1 : -1,
            u = (o.s0 + o.s1) / 2,
            X = s.x + s.dx * u + sg * s.fx * 1.1,
            Z = s.z + s.dz * u + sg * s.fz * 1.1,
            a = (o.s1 - o.s0) / 2 + 0.1,
            r = [
              X - Math.abs(s.dx) * a - Math.abs(s.fx) * 1.1,
              Z - Math.abs(s.dz) * a - Math.abs(s.fz) * 1.1,
              X + Math.abs(s.dx) * a + Math.abs(s.fx) * 1.1,
              Z + Math.abs(s.dz) * a + Math.abs(s.fz) * 1.1,
            ];
          r[0] = Math.max(r[0], g[0]);
          r[1] = Math.max(r[1], g[1]);
          r[2] = Math.min(r[2], g[2]);
          r[3] = Math.min(r[3], g[3]);
          taken.push(r);
          B.to(0, gy, 0);
          B.paint("#c6c2b9", S.concrete, 0.85);
          B.slab(
            [
              [r[0], r[1]],
              [r[2], r[1]],
              [r[2], r[3]],
              [r[0], r[3]],
            ],
            0,
            0.036,
          );
        }
    if (f.park) {
      const [x, z, w, d] = f.park.r,
        [a, b] = f.park.nose;
      taken.push(
        [a < 0 || !a ? x : g[0], b < 0 || !b ? z : g[1], a <= 0 && a ? g[2] : x + w, b < 0 ? g[3] : z + d],
        [x - Math.abs(a) * 1.6, z - Math.abs(b) * 1.6, x + w + Math.abs(a) * 1.6, z + d + Math.abs(b) * 1.6],
      );
    }
    let n = 0;
    const many = m.garden ? 16 : 8;
    for (let i = 0; i < 70 && n < many; i++) {
      const side = i % 4,
        t = R(),
        X = side < 2 ? g[0] + 0.5 + t * (g[2] - g[0] - 1) : side === 2 ? g[0] + 0.45 : g[2] - 0.45,
        Z = side < 2 ? (side ? g[3] - 0.45 : g[1] + 0.45) : g[1] + 0.5 + t * (g[3] - g[1] - 1),
        r = 0.26 + R() * 0.16,
        q = [X - r - 0.05, Z - r - 0.05, X + r + 0.05, Z + r + 0.05];
      if (taken.some((w) => hit(q, w))) continue;
      B.to(X, gy, Z);
      F.shrub(B, ctx(next(), 0), r);
      taken.push(q);
      n++;
    }
  }
  function lawn(r, y0, y1) {
    const [a, b, c, d] = r,
      k = 0.5,
      P = [];
    for (const [cx, cz, s] of [
      [c - k, d - k, 0],
      [a + k, d - k, 1],
      [a + k, b + k, 2],
      [c - k, b + k, 3],
    ])
      for (let i = 0; i <= 6; i++) {
        const t = ((s + i / 6) * Math.PI) / 2;
        P.push([cx + k * Math.cos(t), cz + k * Math.sin(t)]);
      }
    B.slab(P, y0, y1);
  }

  const labels = rooms
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.name && (r.area > 1.2 || r.type === "c"))
    .map(({ r, i }) => {
      const [cx, cz] = centre(i);
      return { name: r.name, area: r.area, x: cx, z: cz, main: "rltg".includes(r.type) };
    });
  const slices = (r) => {
    if (!cut || cut.c[0] < r[0] - 0.2 || cut.c[0] > r[2] + 0.2 || cut.c[1] < r[1] - 0.2 || cut.c[1] > r[3] + 0.2) return [r];
    const out = [],
      right = cut.p[0] < cut.c[0],
      [z0, z1] = [cut.c[1], cut.q[1]],
      lo = Math.min(z0, z1),
      hi = Math.max(z0, z1),
      n = 60,
      tip = right ? [r[0], cut.p[0]] : [cut.p[0], r[2]];
    if (lo > r[1] + 0.01) out.push(lo === z0 ? [tip[0], r[1], tip[1], lo, r[4]] : [r[0], r[1], r[2], lo, r[4]]);
    if (hi < r[3] - 0.01) out.push(hi === z0 ? [tip[0], hi, tip[1], r[3], r[4]] : [r[0], hi, r[2], r[3], r[4]]);
    for (let i = 0; i < n; i++) {
      const a = lo + ((hi - lo) * i) / n,
        b = lo + ((hi - lo) * (i + 1)) / n,
        k = ((a + b) / 2 - z0) / (z1 - z0),
        X = cut.p[0] + (cut.c[0] - cut.p[0]) * k;
      out.push(right ? [r[0], a, X + 0.06, b, r[4]] : [X - 0.06, a, r[2], b, r[4]]);
    }
    return out;
  };
  const mass = [
    ...rooms.flatMap((r) => r.rects.flatMap(([x, z, w, d]) => slices([x - EXT, z - EXT, x + w + EXT, z + d + EXT, 1.1]))),
    ...(f.bal ? [[f.bal[0], f.bal[1], f.bal[0] + f.bal[2], f.bal[1] + f.bal[3], 0.35]] : []),
    ...(level === 0 && m.house ? [[box[0] + 0.35, box[1] + 0.35, box[2] - 0.35, box[3] - 0.35, 0.3]] : []),
  ];
  return {
    level,
    mass,
    cover: rooms.flatMap((r) => r.rects),
    solid: B.done(),
    glass: G.done(),
    well: P.done(),
    blocks,
    labels,
    box,
    shell,
    notes,
    walls: segs
      .map((s) => ({
        x: s.x + (s.dx * s.len) / 2,
        z: s.z + (s.dz * s.len) / 2,
        nx: s.fx,
        nz: s.fz,
        len: s.len,
        ext: s.ext,
        right: s.right,
        left: s.left,
        min: s.min ?? 0,
        gx: s.diag ? s.x + (s.dx * s.len) / 2 : s.w.vertical ? s.w.pos : (s.w.from + s.w.to) / 2,
        gz: s.diag ? s.z + (s.dz * s.len) / 2 : s.w.vertical ? (s.w.from + s.w.to) / 2 : s.w.pos,
      }))
      .concat(leaves),
    pieces: put.map((q) => ({ k: q.k, r: q.r })),
    occ,
    solids: solid,
  };
}
