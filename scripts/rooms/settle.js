// ---- making a plan liveable ----
// Templates are stretched to the size of each home, so a piece that was fine in one can block a door in another. Each room is checked:
// can every door open, can you get through it and across the room, is there space to stand at the basin, sit on the toilet, open the
// closet and reach the balcony? Where not, the pieces of that room (and if need be the hang of its doors) move to the nearest arrangement that works.
// Where a door would still hit something, it gets a little narrower, a single bed becomes a semi-single, or a kitchen counter gets shorter.
// This takes a moment for each home, so solve.js runs it for all of them ahead of time and saves the answers in data/rooms.json.
import { backOf, layOut as layout, openingsOf as openings, parsePieces as parse, scaleOf, DIRECTION as V } from "../../src/domain/plans/geometry.ts";
import { chairsOf, gapToSwing } from "./swing.js";

const REAL = {
  tub: [
    [1.1, 1.65],
    [0.65, 0.8],
  ],
  wc: [
    [0.4, 0.48],
    [0.6, 0.72],
  ],
  basin: [
    [0.45, 1.1],
    [0.4, 0.52],
  ],
  wm: [
    [0.55, 0.62],
    [0.54, 0.6],
  ],
  kit: [
    [0.8, 2.9],
    [0.5, 0.62],
  ],
  fridge: [
    [0.54, 0.62],
    [0.56, 0.64],
  ],
  bed: [
    [0.95, 1.52],
    [1.94, 2.04],
  ],
  sofa: [
    [1.2, 2.02],
    [0.7, 0.84],
  ],
  desk: [
    [0.85, 1.25],
    [0.46, 0.54],
  ],
  table: [
    [0.45, 1.15],
    [0.45, 0.9],
  ],
  dining: [
    [1.1, 1.5],
    [0.72, 0.9],
  ],
  car: [
    [1.68, 1.74],
    [3.8, 4.1],
  ],
};
const box = (q) => [q[1], q[2], q[1] + q[3], q[2] + q[4]],
  meets = (a, b, p = 0) => a[0] < b[2] - p && a[2] > b[0] + p && a[1] < b[3] - p && a[3] > b[1] + p,
  FLIP = { n: "s", s: "n", w: "e", e: "w" },
  clampTo = (v, [a, b]) => Math.min(b, Math.max(a, v));

/** Finds a workable arrangement for one home. onStuck hears of rooms where there is none. */
export function settle(l, t, onStuck) {
  const [kx, ky] = scaleOf(l, t),
    rooms = t.rooms.map(([type, ...rs]) => [type, ...rs.map(([x, y, w, h]) => [x * kx, y * ky, w * kx, h * ky])]),
    plan = layout(rooms),
    { walls } = plan,
    C = t.cut && [t.cut[0] * kx, t.cut[1] * ky, t.cut[2] * kx, t.cut[3] * ky],
    at = (x, y) =>
      C && (x - C[0]) / C[2] > -0.2 && (y - C[1]) / C[3] > -0.2 && (x - C[0]) / C[2] + (y - C[1]) / C[3] < 1 + 0.16 * Math.hypot(1 / C[2], 1 / C[3]) ? -1 : plan.at(x, y),
    ty = (i) => (i < 0 ? "" : rooms[i][0]),
    bal = l.features.includes("balcony") && t.bal ? [t.bal[0] * kx, t.bal[1] * ky, t.bal[2] * kx, t.bal[3] * ky] : null;
  const thick = (w) => (w.kind === 2 ? 0.1 : 0.055),
    slab = walls.map((w) => (w.vertical ? [w.pos - thick(w), w.from, w.pos + thick(w), w.to] : [w.from, w.pos - thick(w), w.to, w.pos + thick(w)]));
  // Openings as geometry: start, direction, length, which side a door swings to.
  let open = openings(l, t).map((q) => q.slice());
  const geom = (q) => {
    const [o, x, y, dir, a, b] = q,
      d = V[dir],
      len = o === "m" ? (b ?? 0.85) : o === "d" ? (b ?? 0.75) : a * (d[0] ? kx : ky),
      X = x * kx,
      Y = y * ky,
      mx = X + (d[0] * len) / 2,
      my = Y + (d[1] * len) / 2;
    return {
      q,
      o,
      x: X,
      y: Y,
      d,
      len,
      sw: o === "d" || o === "m" ? V[a] : null,
      mx,
      my,
      full: "wx".includes(o) && bal && mx > bal[0] - 0.05 && mx < bal[0] + bal[2] + 0.05 && my > bal[1] - 0.05 && my < bal[1] + bal[3] + 0.05,
    };
  };
  const sides = (g) => {
    const n = [-g.d[1], g.d[0]];
    return [
      [at(g.mx + n[0] * 0.15, g.my + n[1] * 0.15), n],
      [at(g.mx - n[0] * 0.15, g.my - n[1] * 0.15), [-n[0], -n[1]]],
    ];
  };
  const strip = (g, n, deep, trim) => {
    const a = [g.x + g.d[0] * trim, g.y + g.d[1] * trim],
      b = [g.x + g.d[0] * (g.len - trim) + n[0] * deep, g.y + g.d[1] * (g.len - trim) + n[1] * deep];
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
  };

  // Real sizes. A piece that gets smaller stays at its wall; its long side follows the wall, except for beds.
  const fix = [];
  for (const q of parse(t.fix)) {
    const [f, x, y, w, h, side] = q;
    if (f === "desk" && !l.features.includes("home office nook")) continue;
    if (f === "ubath") {
      const [X, Y, W, D] = [x * kx, y * ky, w * kx, h * ky],
        th = Math.min(0.72, D * 0.48);
      fix.push(["tub", X + 0.1, Y + 0.1, Math.min(1.6, W - 0.2), th, "n"], ["wc", X + W - 0.55, Y + D - 0.75, 0.42, 0.62, "s"], ["basin", X + 0.1, Y + D - 0.5, 0.42, 0.34, "w"]);
      continue;
    }
    const p = [f, x * kx, y * ky, w * kx, h * ky, side],
      back = backOf(p, walls),
      v = "ns".includes(back),
      R = REAL[f];
    if (f === "bed") {
      const a = v ? 4 : 3,
        o = v ? 3 : 4;
      if (p[a] < 1.95) {
        if (back === "s" || back === "e") p[a - 2] -= 1.95 - p[a];
        p[a] = 1.95;
      }
      if (p[o] < 0.97) {
        p[o - 2] -= (0.97 - p[o]) / 2;
        p[o] = 0.97;
      }
    }
    if (R) {
      let long = f === "tub" || f === "table" || f === "dining",
        [A, B] = long ? (p[3] > p[4] ? [R[0], R[1]] : [R[1], R[0]]) : f === "car" ? (p[3] > p[4] ? [R[1], R[0]] : [R[0], R[1]]) : v ? [R[0], R[1]] : [R[1], R[0]],
        W = Math.min(p[3], clampTo(p[3], A)),
        H = Math.min(p[4], clampTo(p[4], B));
      if (f === "kit" && ty(at(p[1] + p[3] / 2, p[2] + p[4] / 2)) === "k") v ? (H = Math.min(H, 0.46)) : (W = Math.min(W, 0.46));
      const c = [p[1] + p[3] / 2, p[2] + p[4] / 2],
        gap = (dx, dy) => {
          let u = 0;
          while (u < 1 && at(c[0] + dx * (p[3] / 2 + u), c[1] + dy * (p[4] / 2 + u)) === at(...c)) u += 0.05;
          return u;
        };
      if (W < p[3]) p[1] = back === "e" || (v && gap(1, 0) < gap(-1, 0)) ? p[1] + p[3] - W : back === "w" || gap(-1, 0) < 0.2 ? p[1] : c[0] - W / 2;
      if (H < p[4]) p[2] = back === "s" || (!v && gap(0, 1) < gap(0, -1)) ? p[2] + p[4] - H : back === "n" || gap(0, -1) < 0.2 ? p[2] : c[1] - H / 2;
      p[3] = W;
      p[4] = H;
    }
    p[5] = back; // a long kitchen in a living room gives up its end to a fridge, at the end that meets a wall
    const L = Math.max(p[3], p[4]);
    if (f === "kit" && L >= 2.05 && !/fridge/.test(t.fix)) {
      const wide = p[3] > p[4],
        c = [p[1] + p[3] / 2, p[2] + p[4] / 2],
        near = (s) => {
          for (let u = 0; u < 1; u += 0.05) if (at(wide ? c[0] + s * (L / 2 + u) : c[0], wide ? c[1] : c[1] + s * (L / 2 + u)) !== at(...c)) return u;
          return 1;
        },
        end = near(1) < near(-1) - 0.05,
        F = 0.62;
      fix.push(wide ? [f, end ? p[1] : p[1] + F, p[2], L - F, p[4], back] : [f, p[1], end ? p[2] : p[2] + F, p[3], L - F, back]);
      fix.push(wide ? ["fridge", end ? p[1] + L - F + 0.02 : p[1], p[2], F - 0.02, p[4], back] : ["fridge", p[1], end ? p[2] + L - F + 0.02 : p[2], p[3], F - 0.02, back]);
      continue;
    }
    fix.push(p);
  }
  // Out of the thickness of the walls.
  const clear = (q) => {
    for (let n = 0; n < 3; n++)
      for (const w of slab) {
        const r = box(q);
        if (!meets(r, w)) continue;
        const a = r[2] - w[0],
          b = w[2] - r[0],
          c = r[3] - w[1],
          d = w[3] - r[1],
          k = Math.min(a, b, c, d);
        if (k > 0.2) continue;
        if (k === a) q[1] -= a + 0.003;
        else if (k === b) q[1] += b + 0.003;
        else if (k === c) q[2] -= c + 0.003;
        else q[2] += d + 0.003;
      }
    return q;
  };
  fix.forEach(clear);
  for (const e of fix)
    if (e[0] === "fridge")
      for (const q of fix)
        if (q[0] === "kit" && meets(box(e), box(q))) {
          if (q[3] > q[4]) {
            if (e[1] < q[1]) {
              const d = e[1] + e[3] - q[1];
              q[1] += d;
              q[3] -= d;
            } else q[3] = e[1] - q[1];
          } else if (e[2] < q[2]) {
            const d = e[2] + e[4] - q[2];
            q[2] += d;
            q[4] -= d;
          } else q[4] = e[2] - q[2];
        }

  const roomOf = (q) => at(q[1] + q[3] / 2, q[2] + q[4] / 2),
    inside = (r, i) => {
      const nx = Math.ceil((r[2] - r[0]) / 0.3) + 1,
        ny = Math.ceil((r[3] - r[1]) / 0.3) + 1;
      for (let a = 0; a < nx; a++)
        for (let b = 0; b < ny; b++) if (at(r[0] + 0.003 + ((r[2] - r[0] - 0.006) * a) / (nx - 1), r[1] + 0.003 + ((r[3] - r[1] - 0.006) * b) / (ny - 1)) !== i) return false;
      return !slab.some((w) => meets(r, w, 0.004));
    };
  const FRONT = { wc: 0.4, basin: 0.42, wm: 0.36, desk: 0.5, sofa: 0.3, kit: 0.55 },
    stood = (q, d, edge = 0.06) => {
      const n = V[FLIP[q[5]]],
        [x0, y0, x1, y1] = box(q),
        m = edge;
      return n[0] ? [n[0] > 0 ? x1 : x0 - d, y0 + m, n[0] > 0 ? x1 + d : x0, y1 - m] : [x0 + m, n[1] > 0 ? y1 : y0 - d, x1 - m, n[1] > 0 ? y1 + d : y0];
    };
  // What must stay free in a room, from strict to just bearable.
  const keep = (i, gs, lv, tight) => {
    const out = [],
      deep = [0.5, 0.45, 0.38, 0.3][lv],
      trim = [0.05, 0.08, 0.12, 0.16][lv];
    for (const g of gs)
      for (const [r, n] of sides(g)) {
        if (r !== i) continue;
        if ("dsom".includes(g.o)) {
          out.push(strip(g, n, ty(i) === "o" ? [0.42, 0.36, 0.32, 0.28][lv] : deep, trim));
          if (!tight && g.o === "d" && n[0] * g.sw[0] + n[1] * g.sw[1] > 0.5) out.push(strip(g, n, g.len - 0.04, 0.02));
        }
        if (g.o === "f") out.push(strip(g, n, lv > 1 ? 0.3 : 0.42, lv ? g.len * 0.22 : 0.08));
        if (g.full) out.push(strip(g, n, 0.42, Math.max(0.06, (g.len - [0.9, 0.7, 0.55, 0.5][lv]) / 2)));
      }
    return out;
  };
  const walkable = (i, items, gs, r) => {
    const doors = [];
    for (const q of items)
      if (q[0] === "desk") {
        const s = stood(q, 0.5);
        doors.push([(s[0] + s[2]) / 2, (s[1] + s[3]) / 2]);
      }
    for (const g of gs)
      if ("dsom".includes(g.o) || g.full || (g.o === "f" && r > 0.2)) for (const [q, n] of sides(g)) if (q === i) doors.push([g.mx + n[0] * (r + 0.13), g.my + n[1] * (r + 0.13)]);
    if (doors.length < 2) return true;
    const rs = rooms[i].slice(1),
      x0 = Math.min(...rs.map((q) => q[0])),
      y0 = Math.min(...rs.map((q) => q[1])),
      x1 = Math.max(...rs.map((q) => q[0] + q[2])),
      y1 = Math.max(...rs.map((q) => q[1] + q[3])),
      s = 0.08,
      W = Math.ceil((x1 - x0) / s),
      H = Math.ceil((y1 - y0) / s),
      no = new Uint8Array(W * H),
      solid = [...items.map(box), ...slab.filter((w) => meets(w, [x0, y0, x1, y1], -0.2))],
      ok = (a, b) => {
        const X = x0 + (a + 0.5) * s,
          Y = y0 + (b + 0.5) * s;
        if (at(X, Y) !== i) return false;
        return !solid.some((q) => {
          const dx = Math.max(q[0] - X, 0, X - q[2]),
            dy = Math.max(q[1] - Y, 0, Y - q[3]);
          return dx * dx + dy * dy < r * r;
        });
      };
    const cell = ([x, y]) => [Math.floor((x - x0) / s), Math.floor((y - y0) / s)],
      start = cell(doors[0]),
      todo = [start];
    no[start[1] * W + start[0]] = 1;
    while (todo.length) {
      const [a, b] = todo.pop();
      for (const [p, q] of [
        [a + 1, b],
        [a - 1, b],
        [a, b + 1],
        [a, b - 1],
      ])
        if (p >= 0 && q >= 0 && p < W && q < H && !no[q * W + p]) {
          no[q * W + p] = 1;
          if (ok(p, q)) todo.push([p, q]);
          else no[q * W + p] = 2;
        }
    }
    return doors.slice(1).every((d) => {
      const [a, b] = cell(d);
      for (let p = -2; p < 3; p++) for (let q = -2; q < 3; q++) if (no[(b + q) * W + a + p] === 1) return true;
      return false;
    });
  };
  // A door may not hit anything on its way, chairs included. The space beside its path gets a little smaller where there is no other way.
  const intoRoom = (g, i) => g.o === "d" && at(g.mx + g.sw[0] * 0.15, g.my + g.sw[1] * 0.15) === i,
    swept = (g, q, spare) => {
      const r = box(q);
      return [r, ...chairsOf(q[0], r, V[q[5]])].some((w) => gapToSwing({ x: g.x, y: g.y, dir: g.d, swing: g.sw, len: g.len }, w) < spare);
    };
  const together = (a, b) => ((a === "tub" && b === "basin") || (a === "basin" && b === "tub") ? 0.1 : a === "table" || b === "table" ? 0 : 0.012);
  // While a room is rearranged for a door, the small basins keep nearly their whole front free. Elsewhere they stay as they are.
  let moving = false;
  const fine = (i, items, gs, lv, tight) => {
    const no = keep(i, gs, lv, tight),
      swings = gs.filter((g) => intoRoom(g, i)),
      rs = items.map(box);
    for (let a = 0; a < items.length; a++) {
      const q = items[a],
        r = rs[a];
      if (!inside(r, i) || no.some((w) => meets(r, w, 0.015)) || swings.some((g) => swept(g, q, tight || lv > 1 ? 0.01 : 0.02))) return false;
      const f = FRONT[q[0]];
      if (f) {
        const s = stood(q, f * [1, 0.85, 0.68, 0.5][lv], q[0] === "basin" && moving ? 0.03 : 0.06);
        if (
          slab.some((w) => meets(s, w, 0.02)) ||
          rs.some((w, b) => b !== a && !(q[0] === "sofa" && items[b][0] === "table") && !(q[0] === "kit" && items[b][0] === "dining" && lv) && meets(s, w, 0.02))
        )
          return false;
      }
      for (let b = 0; b < a; b++) if (meets(r, rs[b], together(q[0], items[b][0]))) return false;
    }
    return walkable(i, items, gs, [0.24, 0.21, 0.2, 0.15][lv]);
  };

  // Places along the walls of a room, with the piece's back to the wall. A tub may lie either way.
  const places = (i, [f, x, y, w, h, back], no, step, tight) => {
    const along = "ns".includes(back) ? w : h,
      deep = "ns".includes(back) ? h : w,
      out = [],
      seen = new Set(),
      sizes =
        f === "tub"
          ? [
              [along, deep],
              [deep, along],
            ].flatMap(([a, b]) =>
              [0, 0.15, 0.3, 0.45].map((d) => [a > b ? Math.max(1.02, a - d) : Math.min(a, 0.72 - d * 0.15), b > a ? Math.max(1.02, b - d) : Math.min(b, 0.72 - d * 0.15)]),
            )
          : f === "basin"
            ? [
                [along, deep],
                [Math.min(along, 0.6), deep],
                [Math.min(along, 0.45), Math.min(deep, 0.36)],
                [Math.min(along, 0.36), Math.min(deep, 0.32)],
              ]
            : f === "bed"
              ? [[along, deep], ...(along > 1.25 ? [[1.22, deep]] : []), ...(along > 1 ? [[0.97, deep]] : []), ...(tight ? [[0.85, deep]] : [])]
              : f === "desk"
                ? [
                    [along, deep],
                    [Math.min(along, 0.9), deep],
                  ]
                : f === "sofa"
                  ? [
                      [along, deep],
                      [Math.min(along, 1.35), deep],
                    ]
                  : [[along, deep]];
    for (const [ri, rs] of [[i, rooms[i].slice(1)]])
      for (const [X, Y, W, H] of rs)
        for (const b of ["n", "s", "w", "e"]) {
          const v = "ns".includes(b);
          sizes.forEach(([A, D], k) => {
            const L = v ? W : H;
            for (let u = 0; u <= L - A + 0.24; u += step) {
              const p = v ? [f, X + 0.003 + u, b === "n" ? Y + 0.003 : Y + H - D - 0.003, A, D, b] : [f, b === "w" ? X + 0.003 : X + W - D - 0.003, Y + 0.003 + u, D, A, b];
              clear(p);
              const key = p
                .slice(1)
                .map((q) => (typeof q === "number" ? q.toFixed(2) : q))
                .join();
              if (seen.has(key)) continue;
              seen.add(key);
              const r = box(p);
              if (!inside(r, ri) || no.some((w) => meets(r, w, 0.015))) continue;
              // There has to be a real wall behind it, not a door, a closet or a balcony window.
              const o = V[b],
                c = [p[1] + p[3] / 2, p[2] + p[4] / 2],
                mid = [c[0] + o[0] * (D / 2 + 0.16), c[1] + o[1] * (D / 2 + 0.16)];
              if (at(...mid) === ri) continue;
              if (
                geoms.some(
                  (g) =>
                    (g.full || !"wx".includes(g.o)) &&
                    Math.abs((g.mx - c[0]) * o[0] + (g.my - c[1]) * o[1] - D / 2) < 0.2 &&
                    Math.abs((g.mx - c[0]) * (v ? 1 : 0) + (g.my - c[1]) * (v ? 0 : 1)) < g.len / 2 + A / 2 - 0.06 &&
                    Math.abs(g.d[0]) === (v ? 1 : 0),
                )
              )
                continue;
              out.push({ p, cost: Math.hypot(c[0] - x - w / 2, c[1] - y - h / 2) * 0.55 + (b === back || f === "tub" ? 0 : 0.22) + k * 0.3 });
            }
          });
        }
    return out.sort((a, b) => a.cost - b.cost);
  };
  let geoms = open.map(geom);
  for (const q of fix)
    if (q[0] === "kit")
      for (const g of geoms)
        if ("dsom".includes(g.o))
          for (const [r, n] of sides(g)) {
            if (r !== roomOf(q)) continue;
            const st = strip(g, n, 0.44, 0.06);
            if (!meets(box(q), st)) continue;
            const wide = q[3] > q[4],
              o = wide ? 1 : 2,
              L = q[o + 2],
              a = st[wide ? 2 : 3] - q[o],
              b = q[o] + L - st[wide ? 0 : 1],
              c = Math.min(a, b) + 0.01;
            if (c > 0.55 || L - c < 1.05) continue;
            if (a < b) q[o] += c;
            q[o + 2] -= c;
          }
  const MOVES = ["tub", "bed", "wc", "sofa", "wm", "basin", "desk", "dining", "table"];
  rooms.forEach((_, i) => {
    const mine = fix.filter((q) => roomOf(q) === i);
    if (!mine.length || "gz".includes(ty(i))) return;
    const still = mine.filter((q) => !MOVES.includes(q[0])),
      all = mine.filter((q) => MOVES.includes(q[0])).sort((a, b) => MOVES.indexOf(a[0]) - MOVES.indexOf(b[0])),
      wet = "wobu".includes(ty(i)),
      caught = geoms.some((g) => intoRoom(g, i) && mine.some((q) => swept(g, q, 0.01)));
    moving = false;
    if ((!all.length && !caught) || fine(i, mine, geoms, 0)) return;
    moving = caught;
    // Doors of this room may be hung the other way round, or open outwards.
    const hang = geoms.map((g, n) => (g.o === "d" && sides(g).some(([r]) => r === i) ? n : -1)).filter((n) => n >= 0),
      ways = [[geoms, 0]];
    for (const n of hang)
      for (const [set, c] of ways.slice()) {
        const g = geoms[n],
          [, x, y, dir, sw, b] = g.q,
          far = [(g.x + g.d[0] * g.len) / kx, (g.y + g.d[1] * g.len) / ky];
        for (const [q, e] of [
          [["d", ...far, FLIP[dir], sw, b ?? 0.75], 0.35],
          [["d", x, y, dir, FLIP[sw], b ?? 0.75], 0.5],
          [["d", ...far, FLIP[dir], FLIP[sw], b ?? 0.75], 0.6],
        ]) {
          const s = set.slice();
          s[n] = geom(q);
          ways.push([s, c + e]);
        }
      }
    // Strict first. In a very small washroom the washing machine goes (many such flats have it on the balcony) before the space to stand does.
    const small = wet && all.some((q) => q[0] === "wm"),
      squeeze = caught || small;
    // Where a door would be caught, or a washing machine would have to go, the door may be a little narrower, at either end.
    const narrower = [[geoms, 0]];
    if (squeeze)
      for (const n of hang.filter((n) => intoRoom(geoms[n], i))) {
        const g = geoms[n],
          [, x, y, dir, sw] = g.q,
          least = sides(g).some(([r]) => "wobu".includes(ty(r) || "-")) ? 0.55 : 0.6;
        for (const [set, c] of narrower.slice())
          for (let len = g.len; len > least; ) {
            len = +Math.max(least, len - 0.02).toFixed(3);
            for (const from of [0, g.len - len]) {
              const s = set.slice();
              s[n] = geom(["d", x + (g.d[0] * from) / kx, y + (g.d[1] * from) / ky, dir, sw, len]);
              narrower.push([s, c + (g.len - len) * 4]);
            }
          }
      }
    // A kitchen counter alone doesn't move. If a narrower door is not enough, it gets shorter at the end that is in the way.
    if (!all.length) {
      const catches = (gs) => gs.some((g) => intoRoom(g, i) && mine.some((q) => swept(g, q, 0.01))),
        way = narrower.sort((a, b) => a[1] - b[1]).find(([gs]) => !catches(gs));
      if (way) {
        geoms = way[0];
        return;
      }
      for (const q of mine) {
        const o = q[3] > q[4] ? 1 : 2,
          [from, long] = [q[o], q[o + 2]];
        for (let less = 0.02; q[0] === "kit" && long - less >= 1.05; less += 0.02)
          for (const start of [from, from + less]) {
            q[o] = start;
            q[o + 2] = long - less;
            if (!catches(geoms)) return;
          }
        q[o] = from;
        q[o + 2] = long;
      }
      onStuck?.(i, ty(i));
      return;
    }
    const doorsFit = (gs) =>
      hang.every((n) => {
        const g = gs[n],
          [a] = sides(g).filter(([, m]) => m[0] * g.sw[0] + m[1] * g.sw[1] > 0.5),
          r = strip(g, a[1], g.len - 0.05, 0.03);
        return (
          gs === geoms ||
          (a[0] >= 0 &&
            !"csz".includes(ty(a[0])) &&
            inside(r, a[0]) &&
            (a[0] === i || !fix.some((q) => roomOf(q) === a[0] && (meets(box(q), r, 0.02) || swept(g, q, 0.01)))) &&
            !gs.some(
              (o, m) => m !== n && o.o === "d" && sides(o).some(([s, k]) => s === a[0] && k[0] * o.sw[0] + k[1] * o.sw[1] > 0.5 && meets(strip(o, k, o.len - 0.05, 0.03), r, 0.05)),
            ))
        );
      });
    const plans = [
      [all, 0],
      [all, 1],
      ...(squeeze ? [0, 1].map((lv) => [all, lv, true]) : []),
      ...(small ? [] : [[all, 2], ...(squeeze ? [[all, 2, true]] : [])]),
      ...(small ? [0, 1, 2].map((lv) => [all.filter((q) => q[0] !== "wm"), lv]) : []),
      ...(all.some((q) => q[0] === "desk") ? [0, 1, 2].map((lv) => [all.filter((q) => q[0] !== "desk"), lv]) : []),
      [all, 3],
      ...(caught ? [[all, 3, true]] : []),
      ...(small ? [[all.filter((q) => q[0] !== "wm"), 3]] : []),
    ];
    for (const [loose, lv, tight] of plans) {
      let best = null,
        top = lv < 3 ? 2.6 + lv : 9;
      for (const [gs, extra] of (tight ? narrower : ways).sort((a, b) => a[1] - b[1])) {
        if (extra >= top || (!tight && !doorsFit(gs))) continue;
        const no = keep(i, gs, lv, tight),
          lists = loose.map((q) => (q[0] === "table" || q[0] === "dining" ? null : places(i, q, no, wet ? 0.07 : 0.16, tight)));
        if (lists.some((q) => q && !q.length)) continue;
        let tries = 0;
        const next = (n, set, cost) => {
          if (cost >= top || tries > 60000) return;
          if (n === loose.length) {
            tries++;
            if (fine(i, [...still, ...set], gs, lv, tight)) {
              top = cost;
              best = { gs, set: set.slice() };
            }
            return;
          }
          const list = lists[n] ?? float(loose[n], set, no);
          for (const { p, cost: c } of list) {
            if (cost + c >= top) break;
            tries++;
            const r = box(p);
            if ([...still, ...set].some((q) => meets(r, box(q), together(p[0], q[0])))) continue;
            const f = FRONT[p[0]];
            if (f && slab.some((w) => meets(stood(p, f * 0.5), w, 0.02))) continue;
            next(n + 1, [...set, p], cost + c + (p[0] === "basin" && set.some((q) => q[0] === "wm" && q[5] !== p[5]) ? 0.25 : 0));
          }
        };
        // Tables stand free: in front of the sofa, or somewhere near where they were drawn.
        const float = (q, set, no) => {
          const [f, x, y, w, h] = q,
            out = [],
            so = set.find((p) => p[0] === "sofa");
          if (f === "table" && so) {
            const n = V[FLIP[so[5]]],
              A = Math.max(w, h),
              B = Math.min(w, h),
              W = n[0] ? B : A,
              H = n[0] ? A : B,
              c = [so[1] + so[3] / 2, so[2] + so[4] / 2];
            for (const e of [0.36, 0.28, 0.5])
              for (const sh of [0, 0.25, -0.25]) {
                const d = (n[0] ? so[3] + W : so[4] + H) / 2 + e,
                  X = c[0] + n[0] * d + (n[0] ? 0 : sh),
                  Y = c[1] + n[1] * d + (n[0] ? sh : 0);
                out.push({ p: [f, X - W / 2, Y - H / 2, W, H, "n"], cost: Math.abs(e - 0.36) + Math.abs(sh) * 0.4 });
              }
          }
          for (const [W, H, t] of [
            [w, h, 0],
            [h, w, 0.15],
            [w * 0.8, h * 0.8, 0.3],
          ])
            for (let a = -6; a <= 6; a++)
              for (let b = -6; b <= 6; b++)
                out.push({ p: [f, x + w / 2 - W / 2 + a * 0.2, y + h / 2 - H / 2 + b * 0.2, W, H, "n"], cost: Math.hypot(a, b) * 0.11 + t + (so && f === "table" ? 0.5 : 0) });
          return out
            .filter(({ p }) => {
              const r = box(p),
                g = f === "dining" ? 0.3 : 0;
              return (
                inside(r, i) &&
                !no.some((z) => meets(r, z, 0.015)) &&
                !(g && slab.some((z) => meets([r[0] - (p[3] > p[4] ? 0 : g), r[1] - (p[3] > p[4] ? g : 0), r[2] + (p[3] > p[4] ? 0 : g), r[3] + (p[3] > p[4] ? g : 0)], z, 0.02)))
              );
            })
            .sort((a, b) => a.cost - b.cost)
            .slice(0, 60);
        };
        next(0, [], extra);
        if (best && lv === 0 && top < 0.9) break;
      }
      if (best) {
        const old = new Set(all);
        for (let n = fix.length - 1; n >= 0; n--) if (old.has(fix[n])) fix.splice(n, 1);
        fix.push(...best.set);
        geoms = best.gs;
        return;
      }
    }
    onStuck?.(i, ty(i));
  });
  // Homes let with a home office nook have a desk somewhere, if there is any place for it.
  if (l.features.includes("home office nook") && !fix.some((q) => q[0] === "desk"))
    desk: for (const lv of [0, 1, 2])
      for (const i of rooms
        .map((_, i) => i)
        .filter((i) => "rl".includes(ty(i)))
        .sort((a, b) => (ty(a) === "r" ? 0 : 1) - (ty(b) === "r" ? 0 : 1))) {
        const mine = fix.filter((q) => roomOf(q) === i),
          [X, Y, W, D] = rooms[i][1];
        for (const w of [1.05, 0.85])
          for (const { p } of places(i, ["desk", X + W / 2 - w / 2, Y + D / 2 - 0.23, w, 0.46, "n"], keep(i, geoms, lv), 0.12))
            if (fine(i, [...mine, p], geoms, lv)) {
              fix.push(p);
              break desk;
            }
      }
  open = geoms.map((g) => g.q);
  return { open, fix };
}

/** One home as it is stored in rooms.json: its pieces in centimetres, and the doors that hang differently from the template. */
export function packRoom(l, t, onStuck) {
  const { fix, open } = settle(l, t, onStuck);
  const was = openings(l, t);
  const pieces = fix.map(([f, x, y, w, h, s]) => [f, ...[x, y, w, h].map((v) => Math.round(v * 100)), s].join(" ")).join(";");
  const doors = open
    .map((q, i) => (q.join() === was[i].join() ? "" : [i, q[0], ...q.slice(1, 3).map((v) => +v.toFixed(3)), ...q.slice(3)].join(" ")))
    .filter(Boolean)
    .join(";");
  return [pieces, doors];
}
