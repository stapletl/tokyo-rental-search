// A small modelling kit: rounded boxes, turned shapes, lofts, cushions and cloth, written straight into typed arrays.
// Every vertex carries a colour, a surface (pattern, roughness, metalness), its place on the piece in metres (for grain and weave),
// and the wall it hangs on, so that a wall and everything fixed to it can be lowered together.
export const S = {
  plain: 0,
  plank: 1,
  wood: 2,
  tatami: 3,
  tile: 4,
  walltile: 5,
  fabric: 6,
  stone: 7,
  rug: 8,
  concrete: 9,
  deck: 10,
  grass: 11,
  glow: 13,
  paper: 14,
  leaf: 15,
  paint: 16,
  mirror: 18,
  cap: 19,
};

const cache = new Map();
export function rgb(hex) {
  let c = cache.get(hex);
  if (c) return c;
  const n = parseInt(hex.slice(1), 16);
  c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  cache.set(hex, c);
  return c;
}
export const mix = (a, b, t) => {
  const p = parseInt(a.slice(1), 16),
    q = parseInt(b.slice(1), 16),
    f = (s) => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t);
  return "#" + ((f(16) << 16) | (f(8) << 8) | f(0)).toString(16).padStart(6, "0");
};
const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;

// How many sides a circle of this radius gets, in metres. Its corners stay within a fifth of a millimetre of the true curve, so a table
// needs more than a cup, and neither shows them however close the 3D view goes.
export const sides = (r) => 4 * Math.ceil((Math.PI * Math.sqrt(r / 0.0004)) / 4);

// A smooth line through a few points, for bent bars and the outlines of turned shapes (a centripetal Catmull-Rom spline, "n" steps to each point).
export function curve(pts, n = 5) {
  const beyond = (a, b) => a.map((v, k) => 2 * v - b[k]),
    P = [beyond(pts[0], pts[1]), ...pts, beyond(pts.at(-1), pts.at(-2))],
    out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [a, b, c, d] = P.slice(i - 1, i + 3),
      gap = (p, q) => Math.sqrt(Math.hypot(...p.map((v, k) => v - q[k]))),
      tb = gap(a, b),
      tc = tb + gap(b, c),
      td = tc + gap(c, d),
      mid = (p, q, t0, t1, t) => p.map((v, k) => (v * (t1 - t) + q[k] * (t - t0)) / (t1 - t0));
    for (let s = 1; s < n; s++) {
      const t = tb + ((tc - tb) * s) / n,
        bc = mid(b, c, tb, tc, t);
      out.push(mid(mid(mid(a, b, 0, tb, t), bc, 0, tc, t), mid(bc, mid(c, d, tc, td, t), tb, td, t), tb, tc, t));
    }
    out.push(c);
  }
  return out;
}

// A ring of points for lofts: a rounded rectangle or an ellipse, both with the same number of points.
const RING = 64;
export function rr(w, d, r, y, cx = 0, cz = 0) {
  const out = [],
    n = RING / 4 - 1,
    a = w / 2,
    b = d / 2;
  r = Math.min(r, a, b);
  for (let q = 0; q < 4; q++)
    for (let i = 0; i <= n; i++) {
      const t = ((q + i / n) * Math.PI) / 2,
        sx = q === 0 || q === 3 ? 1 : -1,
        sz = q < 2 ? 1 : -1;
      out.push([cx + sx * (a - r) + r * Math.cos(t), y, cz + sz * (b - r) + r * Math.sin(t)]);
    }
  return out;
}
export const oval = (w, d, y, cx = 0, cz = 0, p = 1) =>
  Array.from({ length: RING }, (_, i) => {
    const t = ((i + 0.5) / RING) * Math.PI * 2;
    return [cx + (w / 2) * spow(Math.cos(t), p), y, cz + (d / 2) * spow(Math.sin(t), p)];
  });

export class Mesh {
  constructor() {
    this.cap = 4096;
    this.n = 0;
    this.pos = new Float32Array(this.cap * 3);
    this.nor = new Float32Array(this.cap * 3);
    this.col = new Float32Array(this.cap * 3);
    this.mat = new Float32Array(this.cap * 4);
    this.uv = new Float32Array(this.cap * 2);
    this.wal = new Float32Array(this.cap * 2);
    this.idx = [];
    this.stack = [];
    this.to();
    this.paint("#ffffff");
    this.wall = 0;
    this.base = 0;
  }
  // The local frame: where the piece stands and which way it faces. Local +z turns to face (fx, fz).
  to(x = 0, y = 0, z = 0, fx = 0, fz = 1) {
    const l = Math.hypot(fx, fz) || 1;
    this.ox = x;
    this.oy = y;
    this.oz = z;
    this.sn = fx / l;
    this.cs = fz / l;
    return this;
  }
  push() {
    this.stack.push([this.ox, this.oy, this.oz, this.sn, this.cs]);
    return this;
  }
  pop() {
    [this.ox, this.oy, this.oz, this.sn, this.cs] = this.stack.pop();
    return this;
  }
  // Step into a frame relative to the present one, turned by an angle.
  move(x, y, z, turn = 0) {
    const [a, b] = this.world(x, z),
      s = Math.sin(turn),
      c = Math.cos(turn);
    this.ox = a;
    this.oz = b;
    this.oy += y;
    const sn = this.sn * c + this.cs * s,
      cs = this.cs * c - this.sn * s;
    this.sn = sn;
    this.cs = cs;
    return this;
  }
  world(x, z) {
    return [this.ox + this.cs * x + this.sn * z, this.oz - this.sn * x + this.cs * z];
  }
  paint(hex, id = 0, rough = 0.6, metal = 0, seed = 0) {
    this.c = rgb(hex);
    this.s = [id, rough, metal, seed % 64];
    return this;
  }
  grow() {
    this.cap *= 2;
    for (const k of ["pos", "nor", "col", "mat", "uv", "wal"]) {
      const a = new Float32Array(this[k].length * 2);
      a.set(this[k]);
      this[k] = a;
    }
  }
  v(x, y, z, nx, ny, nz, u, w) {
    if (this.n === this.cap) this.grow();
    const i = this.n++,
      a = i * 3,
      b = i * 2,
      { cs, sn, c, s } = this;
    this.pos[a] = this.ox + cs * x + sn * z;
    this.pos[a + 1] = this.oy + y;
    this.pos[a + 2] = this.oz - sn * x + cs * z;
    this.nor[a] = cs * nx + sn * nz;
    this.nor[a + 1] = ny;
    this.nor[a + 2] = cs * nz - sn * nx;
    this.col[a] = c[0];
    this.col[a + 1] = c[1];
    this.col[a + 2] = c[2];
    this.mat.set(s, i * 4);
    this.uv[b] = u;
    this.uv[b + 1] = w;
    this.wal[b] = this.wall;
    this.wal[b + 1] = this.base;
    return i;
  }
  tri(a, b, c) {
    this.idx.push(a, b, c);
  }
  quad(a, b, c, d) {
    this.idx.push(a, b, c, a, c, d);
  }
  // "hide" keeps a piece out of sight altogether once its wall is lower than that, instead of cutting it off.
  low(y) {
    this.base = this.hide ?? this.oy + y;
  }

  // A box from a corner, with softened edges. The grain runs along its longest side.
  box(x, y, z, w, h, d, r = 0, k = 1) {
    if (w <= 0 || h <= 0 || d <= 0) return this;
    this.low(y);
    const H = [w / 2, h / 2, d / 2],
      C = [x + w / 2, y + h / 2, z + d / 2];
    r = Math.min(r, H[0] * 0.98, H[1] * 0.98, H[2] * 0.98);
    if (r <= 0.0042) r = 0;
    const steps =
      r > 0
        ? [
            ...Array.from({ length: k + 1 }, (_, i) => [-1, Math.tan(((-1 + i / k) * Math.PI) / 4)]),
            ...Array.from({ length: k + 1 }, (_, i) => [1, Math.tan(((i / k) * Math.PI) / 4)]),
          ]
        : [
            [-1, 0],
            [1, 0],
          ];
    const n = steps.length,
      p = [0, 0, 0],
      q = [0, 0, 0];
    for (let A = 0; A < 3; A++)
      for (const sg of [-1, 1]) {
        const U = (A + 1) % 3,
          V = (A + 2) % 3,
          first = this.n,
          long = H[U] >= H[V];
        for (const [sv, tv] of steps)
          for (const [su, tu] of steps) {
            const l = Math.hypot(1, tu, tv);
            q[A] = sg / l;
            q[U] = tu / l;
            q[V] = tv / l;
            p[A] = C[A] + sg * (H[A] - r) + r * q[A];
            p[U] = C[U] + su * (H[U] - r) + r * q[U];
            p[V] = C[V] + sv * (H[V] - r) + r * q[V];
            const a = p[U] - C[U] + H[U],
              b = p[V] - C[V] + H[V];
            this.v(p[0], p[1], p[2], q[0], q[1], q[2], long ? a : b, long ? b : a);
          }
        for (let j = 0; j < n - 1; j++)
          for (let i = 0; i < n - 1; i++) {
            const a = first + j * n + i;
            sg > 0 ? this.quad(a, a + 1, a + n + 1, a + n) : this.quad(a, a + n, a + n + 1, a + 1);
          }
      }
    return this;
  }
  // The same, given its middle on the ground.
  cbox(cx, y, cz, w, h, d, r, k) {
    return this.box(cx - w / 2, y, cz - d / 2, w, h, d, r, k);
  }

  // Surfaces from a grid of points, smooth across both directions.
  grid(f, nu, nv, two = false, wrap = false) {
    const P = [];
    let lo = 1e9;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const p = f(i / nu, j / nv);
        P.push(p);
        lo = Math.min(lo, p[1]);
      }
    this.low(lo);
    const at = (i, j) => P[j * (nu + 1) + i],
      sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
      across = (i, j) => sub(at(wrap && i === nu ? 1 : Math.min(i + 1, nu), j), at(wrap && i === 0 ? nu - 1 : Math.max(i - 1, 0), j));
    for (const sg of two ? [1, -1] : [1]) {
      const first = this.n;
      for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
          let a = across(i, j);
          if (!Math.hypot(...a)) a = across(i, j ? j - 1 : 1); // The middle of a disc, where all its points meet, faces as those beside it do.
          const p = at(i, j),
            b = sub(at(i, Math.min(j + 1, nv)), at(i, Math.max(j - 1, 0)));
          const x = b[1] * a[2] - b[2] * a[1],
            y = b[2] * a[0] - b[0] * a[2],
            z = b[0] * a[1] - b[1] * a[0];
          const l = Math.hypot(x, y, z) || 1;
          this.v(p[0], p[1], p[2], (sg * x) / l, (sg * y) / l, (sg * z) / l, p[3] ?? p[0], p[4] ?? p[2]);
        }
      for (let j = 0; j < nv; j++)
        for (let i = 0; i < nu; i++) {
          const a = first + j * (nu + 1) + i,
            b = a + nu + 1;
          sg > 0 ? this.quad(a, b, b + 1, a + 1) : this.quad(a, a + 1, b + 1, b);
        }
    }
    return this;
  }
  // Rings joined into a skin. Edges sharper than about 50 degrees stay crisp.
  loft(rings, { start = false, end = true, flip = false } = {}) {
    const n = rings[0].length,
      m = rings.length - 1,
      F = [];
    this.low(Math.min(...rings.map((r) => r[0][1])));
    for (let j = 0; j < m; j++) {
      F.push([]);
      for (let i = 0; i < n; i++) {
        const a = rings[j][i],
          b = rings[j][(i + 1) % n],
          c = rings[j + 1][i],
          d = rings[j + 1][(i + 1) % n],
          u = [b[0] - a[0] + d[0] - c[0], b[1] - a[1] + d[1] - c[1], b[2] - a[2] + d[2] - c[2]],
          v = [c[0] - a[0] + d[0] - b[0], c[1] - a[1] + d[1] - b[1], c[2] - a[2] + d[2] - b[2]];
        const x = v[1] * u[2] - v[2] * u[1],
          y = v[2] * u[0] - v[0] * u[2],
          z = v[0] * u[1] - v[1] * u[0];
        const l = Math.hypot(x, y, z) || 1;
        F[j].push([x / l, y / l, z / l]);
      }
    }
    const sg = flip ? -1 : 1;
    let run = 0;
    for (let j = 0; j < m; j++) {
      const first = this.n,
        step = Math.hypot(rings[j + 1][0][0] - rings[j][0][0], rings[j + 1][0][1] - rings[j][0][1], rings[j + 1][0][2] - rings[j][0][2]);
      for (const e of [0, 1]) {
        let u = 0;
        for (let i = 0; i <= n; i++) {
          const q = i % n,
            p = rings[j + e][q],
            own = [F[j][q], F[j][(q + n - 1) % n]],
            o = F[e ? j + 1 : j - 1],
            N = [0, 0, 0];
          const base = own[0];
          for (const f of [...own, ...(o ? [o[q], o[(q + n - 1) % n]] : [])])
            if (f[0] * base[0] + f[1] * base[1] + f[2] * base[2] > 0.62) {
              N[0] += f[0];
              N[1] += f[1];
              N[2] += f[2];
            }
          const l = Math.hypot(...N) || 1,
            pr = rings[j][(i - 1 + n) % n],
            pc = rings[j][q];
          if (i) u += Math.hypot(pc[0] - pr[0], pc[2] - pr[2]);
          this.v(p[0], p[1], p[2], (sg * N[0]) / l, (sg * N[1]) / l, (sg * N[2]) / l, u, run + e * step);
        }
      }
      run += step;
      for (let i = 0; i < n; i++) {
        const a = first + i,
          b = a + n + 1;
        flip ? this.quad(a, a + 1, b + 1, b) : this.quad(a, b, b + 1, a + 1);
      }
    }
    for (const [on, r, up] of [
      [start, rings[0], -1],
      [end, rings[m], 1],
    ])
      if (on) this.lid(r, up * sg);
    return this;
  }
  // A flat, convex face through a ring of points, level unless it is told which way it faces.
  lid(r, up = 1, [nx, ny, nz] = [0, up, 0]) {
    const cx = r.reduce((a, p) => a + p[0], 0) / r.length,
      cy = r.reduce((a, p) => a + p[1], 0) / r.length,
      cz = r.reduce((a, p) => a + p[2], 0) / r.length,
      c = this.v(cx, cy, cz, nx, ny, nz, cx, cz),
      f = this.n;
    for (const p of r) this.v(p[0], p[1], p[2], nx, ny, nz, p[0], p[2]);
    for (let i = 0; i < r.length; i++) {
      const a = f + i,
        b = f + ((i + 1) % r.length);
      up > 0 ? this.tri(c, b, a) : this.tri(c, a, b);
    }
    return this;
  }
  // Turned shapes: a profile of [radius, height]. One that starts or ends at 0 is closed there, and any other gets a flat lid, which would cover
  // whatever lies inside a ring. So a ring is "open".
  turn(cx, cz, prof, open = false) {
    const seg = sides(Math.max(...prof.map(([r]) => r)));
    return this.loft(
      prof.map(([r, y]) =>
        Array.from({ length: seg }, (_, i) => {
          const t = (i / seg) * Math.PI * 2;
          return [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r];
        }),
      ),
      { start: !open && prof[0][0] > 0, end: !open && prof.at(-1)[0] > 0 },
    );
  }
  cyl(cx, y, cz, r, h, r2 = r, bev = Math.min(0.006, r * 0.3, h * 0.3)) {
    return this.turn(cx, cz, [
      [r - bev, y],
      [r, y + bev],
      [r2, y + h - bev],
      [r2 - bev, y + h],
    ]);
  }
  // A board that runs up a slope, for the sides of stairs: from (x0, y0) to (x1, y1) along local x, h tall.
  board(x0, y0, x1, y1, z, h, d) {
    this.low(Math.min(y0, y1));
    const n = Math.hypot(x1 - x0, y1 - y0),
      sx = -(y1 - y0) / n,
      sy = (x1 - x0) / n,
      sg = Math.sign(x1 - x0) || 1,
      f = (ps, nx, ny, nz) => {
        const i = this.n,
          L = Math.abs(x1 - x0);
        ps.forEach(([x, y, q], k) => this.v(x, y, q, nx, ny, nz, k === 0 || k === 3 ? 0 : n, k < 2 ? 0 : h));
        const a = ps[0],
          b = ps[1],
          c = ps[2],
          u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
          dot = (u[1] * w[2] - u[2] * w[1]) * nx + (u[2] * w[0] - u[0] * w[2]) * ny + (u[0] * w[1] - u[1] * w[0]) * nz;
        dot > 0 ? this.quad(i, i + 1, i + 2, i + 3) : this.quad(i, i + 3, i + 2, i + 1);
      };
    const A = [x0, y0],
      B = [x1, y1],
      C = [x1, y1 + h],
      D = [x0, y0 + h],
      P = ([x, y], q) => [x, y, q],
      a = z,
      b = z + d;
    f([P(A, b), P(B, b), P(C, b), P(D, b)], 0, 0, 1);
    f([P(A, a), P(B, a), P(C, a), P(D, a)], 0, 0, -1);
    f([P(D, a), P(C, a), P(C, b), P(D, b)], sx * sg, sy * sg, 0);
    f([P(A, a), P(B, a), P(B, b), P(A, b)], -sx * sg, -sy * sg, 0);
    f([P(A, a), P(A, b), P(D, b), P(D, a)], -sg, 0, 0);
    f([P(B, a), P(B, b), P(C, b), P(C, a)], sg, 0, 0);
    return this;
  }
  // A round bar through a line of points, closed at both ends. One that gets thicker or thinner has a function for its radius, from 0 at the
  // first point to 1 at the last.
  tube(pts, r) {
    const thick = typeof r === "function" ? pts.map((_, i) => r(i / (pts.length - 1))) : pts.map(() => r),
      most = Math.max(...thick),
      seg = sides(most),
      ways = [];
    // The cross-section is carried along the line, so that it never twists at a bend.
    let u = null;
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
      unit = (a) => {
        const l = Math.hypot(...a) || 1;
        return a.map((v) => v / l);
      };
    const rings = pts.map((p, i) => {
      const a = pts[Math.max(i - 1, 0)],
        b = pts[Math.min(i + 1, pts.length - 1)],
        d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      if (!u) {
        const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        u = unit([up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]]);
      } else {
        const k = dot(u, d);
        u = unit([u[0] - k * d[0], u[1] - k * d[1], u[2] - k * d[2]]);
      }
      const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      ways.push(d);
      return Array.from({ length: seg }, (_, k) => {
        const t = (-k / seg) * Math.PI * 2,
          c = Math.cos(t) * thick[i],
          s = Math.sin(t) * thick[i];
        return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s];
      });
    });
    const lo = Math.min(...pts.map((p) => p[1])) - most,
      was = this.n;
    this.loft(rings, { start: false, end: false });
    this.lid(
      rings[0],
      -1,
      ways[0].map((v) => -v),
    );
    this.lid(rings.at(-1), 1, ways.at(-1));
    this.low(lo);
    for (let i = was; i < this.n; i++) this.wal[i * 2 + 1] = this.base;
    return this;
  }
  // Cushions and pillows. "sq" near 0 is square seen from above, 1 is round.
  puff(cx, y, cz, w, h, d, sq = 0.35, el = 0.8) {
    const n = Math.min(40, sides(Math.max(w, d) / 2)); // Cloth and leaves have no hard edge that would show more.
    this.low(y);
    return this.grid(
      (u, v) => {
        const a = u * Math.PI * 2,
          b = (v - 0.5) * Math.PI,
          cb = Math.cos(b) ** el;
        return [cx + (w / 2) * cb * spow(Math.cos(a), sq), y + h / 2 + (h / 2) * spow(Math.sin(b), 0.9), cz + (d / 2) * cb * spow(Math.sin(a), sq)];
      },
      n,
      2 * Math.round(n / 5),
      false,
      true,
    );
  }
  // A blanket over a box: flat on top, rounded over the edges, hanging down the sides. Sides: left, right, near (-z), far (+z).
  drape(cx, z0, w, d, top, drop, { r = 0.05, sides = [1, 1, 0, 1], wave = 0.006, seed = 0 } = {}) {
    const prof = (len, lo, hi) => {
      const out = [];
      if (lo) out.push([-0.02, drop], [-0.008, drop * 0.55], [0, r], [r * 0.3, r * 0.3], [r, 0]);
      else out.push([0, 0.0]);
      for (let i = 1; i < 9; i++) out.push([r + ((len - 2 * r) * i) / 9, 0]);
      if (hi) out.push([len - r, 0], [len - r * 0.3, r * 0.3], [len, r], [len + 0.008, drop * 0.55], [len + 0.02, drop]);
      else out.push([len, 0]);
      return out;
    };
    const X = prof(w, sides[0], sides[1]),
      Z = prof(d, sides[2], sides[3]);
    return this.grid(
      (u, v) => {
        const [x, a] = X[Math.round(u * (X.length - 1))],
          [z, b] = Z[Math.round(v * (Z.length - 1))],
          dn = Math.max(a, b),
          f = dn > r ? 1 : 0.6,
          ph = seed * 1.7;
        return [
          cx - w / 2 + x + (b > r ? 0 : f * wave * 1.6 * (a > r ? Math.sin(z * 17 + ph) : 0)),
          top - dn + (dn < 0.01 ? wave * (Math.sin(x * 9 + z * 4 + ph) + Math.sin(z * 11 - x * 5 + ph * 2)) : 0),
          z0 + z + (b > r ? wave * 1.6 * Math.sin(x * 15 + ph) : 0),
          x,
          z,
        ];
      },
      X.length - 1,
      Z.length - 1,
      true,
    );
  }
  // Flat ground shapes and slabs from a convex outline [x, z].
  slab(poly, y0, y1, turn = false, off = [0, 0]) {
    this.low(y0);
    const area = poly.reduce((a, p, i) => {
        const q = poly[(i + 1) % poly.length];
        return a + p[0] * q[1] - q[0] * p[1];
      }, 0),
      P = area < 0 ? poly : poly.slice().reverse(),
      uv = (p) => (turn ? [p[1] - off[1], p[0] - off[0]] : [p[0] - off[0], p[1] - off[1]]);
    const f = this.n;
    for (const p of P) this.v(p[0], y1, p[1], 0, 1, 0, ...uv(p));
    for (let i = 1; i + 1 < P.length; i++) this.tri(f, f + i, f + i + 1);
    for (let i = 0; i < P.length; i++) {
      const a = P[i],
        b = P[(i + 1) % P.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nx = -(b[1] - a[1]) / l,
        nz = (b[0] - a[0]) / l,
        g = this.n;
      this.v(a[0], y0, a[1], nx, 0, nz, 0, y0);
      this.v(b[0], y0, b[1], nx, 0, nz, l, y0);
      this.v(b[0], y1, b[1], nx, 0, nz, l, y1);
      this.v(a[0], y1, a[1], nx, 0, nz, 0, y1);
      this.quad(g, g + 1, g + 2, g + 3);
    }
    return this;
  }
  done() {
    const n = this.n;
    return {
      count: n,
      pos: this.pos.slice(0, n * 3),
      nor: this.nor.slice(0, n * 3),
      col: this.col.slice(0, n * 3),
      mat: this.mat.slice(0, n * 4),
      uv: this.uv.slice(0, n * 2),
      wal: this.wal.slice(0, n * 2),
      idx: new Uint32Array(this.idx),
    };
  }
}
