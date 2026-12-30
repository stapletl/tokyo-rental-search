// Where a photographer would stand in a room, and what they would point the camera at. No WebGL here, so it also runs in Node.
//
// Everything in the model is sorted into small cubes first. From each point where somebody can stand, rays go out in all directions
// until they meet a full cube. So it is known what a picture from there would show, how much of it, and how far away it is. Each
// picture gets a score for that, and the best one wins.
import type { PlanModel, Rect } from "../../../domain/plans/types.ts";
import type { HomeModel } from "./index.ts";

type Point = [x: number, y: number, z: number];
/** Where the camera stands and a point that it looks at: metres on the room's own floor, before the floors are moved apart. */
export interface Spot {
  from: Point;
  at: Point;
}

/** The lens, in degrees from the bottom of the picture to its top, and the shape of the picture. */
export const LENS = 62;
export const SHAPE = 3 / 2;

/** How a kind of room is photographed. */
interface Way {
  /** How high the camera is, and how many degrees it may look down. */
  height: number;
  down: number[];
  /** The pieces that belong in the picture, by how much they matter. */
  subjects: Record<string, number>;
  /** How much of the picture a piece that matters should fill. */
  fill: number;
  /** How much it matters to see all of the room. */
  room: number;
}
const LIVING: Way = { height: 1.45, down: [8, 13, 18, 24], subjects: { sofa: 1, dining: 1, bed: 1, kit: 0.8, table: 0.4, desk: 0.4 }, fill: 0.1, room: 1.2 };
const KITCHEN: Way = { height: 1.45, down: [8, 14, 20, 26], subjects: { kit: 2, fridge: 0.6, dining: 0.6 }, fill: 0.25, room: 0.4 };
const BATH: Way = { height: 1.6, down: [20, 27, 34, 40], subjects: { tub: 1.6, basin: 0.8, wc: 0.6, wm: 0.3 }, fill: 0.25, room: 0.8 };
const WAYS: Partial<Record<string, Way>> = { k: KITCHEN, b: BATH, u: BATH };

/** The points to stand on are this far apart, and so far from the walls. A narrow room leaves less space. */
const PACE = 0.15;
const [FROM_WALL, FROM_WALL_NARROW, NARROW] = [0.2, 0.12, 1.9];
const FROM_FURNITURE = 0.08;

// ---- what is where ----
const CUBE = 0.05;
/** Up to 2.5 m, which is over the walls. */
const LEVELS = 50;
/** What a cube holds. Where two things meet, the later one counts. */
const [NOTHING, FLOOR, WALL, SHUT, FIXED, THING, GLASS, DOOR] = [0, 1, 2, 3, 4, 5, 6, 7];
/** Surfaces, as in mesh.js. */
const [WOOD, WALLTILE, PAINT] = [2, 5, 16];

interface Cubes {
  x0: number;
  z0: number;
  /** Cubes across and down the plan. */
  W: number;
  D: number;
  what: Uint8Array;
  /** The wall or the door that a cube belongs to. */
  wall: Uint8Array;
  /** Which heights of a column are full, a bit for each. */
  low: Int32Array;
  high: Int32Array;
  /** The piece of furniture that stands on a column, counted from 1. */
  piece: Uint8Array;
}

/** Calls back for each column of cubes in a rectangle: left, top, right, bottom. */
function columns({ x0, z0, W, D }: Pick<Cubes, "x0" | "z0" | "W" | "D">, [left, top, right, bottom]: number[], on: (at: number) => void) {
  const cell = (v: number, most: number) => Math.min(most, Math.max(0, Math.round(v / CUBE)));
  for (let j = cell(top - z0, D); j < cell(bottom - z0, D); j++) for (let i = cell(left - x0, W); i < cell(right - x0, W); i++) on(j * W + i);
}

function* sort({ solid, glass, walls, pieces, shell }: HomeModel["floors"][number]): Generator<void, Cubes> {
  const [x0, z0] = [shell[0] - 0.1, shell[1] - 0.1];
  const [W, D] = [Math.ceil((shell[2] + 0.1 - x0) / CUBE), Math.ceil((shell[3] + 0.1 - z0) / CUBE)];
  const what = new Uint8Array(W * D * LEVELS);
  const wall = new Uint8Array(W * D * LEVELS);
  const [low, high] = [new Int32Array(W * D), new Int32Array(W * D)];
  const piece = new Uint8Array(W * D);
  pieces.forEach((q: { r: number[] }, i: number) => {
    columns({ x0, z0, W, D }, q.r, (at) => {
      piece[at] = i + 1;
    });
  });
  // The model numbers its walls first, and then the doors that stand open.
  const doors = walls.filter((w: { follow?: number }) => w.follow === undefined).length;

  for (const { pos, idx, nor, mat, wal } of [solid, glass])
    for (let i = 0; i < idx.length; i += 3) {
      if (i % 30_000 === 29_997) yield;
      const a = idx[i] * 3;
      const b = idx[i + 1] * 3;
      const c = idx[i + 2] * 3;
      const id = wal[idx[i] * 2];
      const surface = mat[idx[i] * 4];
      let it = THING;
      if (pos === glass.pos) it = id ? GLASS : THING;
      else if (id > doors) it = DOOR;
      else if (id) it = surface === PAINT || surface === WALLTILE ? WALL : surface === WOOD ? SHUT : FIXED;
      else if (nor[a + 1] > 0.9 && pos[a + 1] < 0.03) continue; // The floor is where nothing else is.
      const ax = (pos[a] - x0) / CUBE;
      const ay = pos[a + 1] / CUBE;
      const az = (pos[a + 2] - z0) / CUBE;
      const ux = (pos[b] - pos[a]) / CUBE;
      const uy = (pos[b + 1] - pos[a + 1]) / CUBE;
      const uz = (pos[b + 2] - pos[a + 2]) / CUBE;
      const vx = (pos[c] - pos[a]) / CUBE;
      const vy = (pos[c + 1] - pos[a + 1]) / CUBE;
      const vz = (pos[c + 2] - pos[a + 2]) / CUBE;
      const nu = Math.max(1, Math.ceil(Math.sqrt(ux * ux + uy * uy + uz * uz) * 1.2));
      const nv = Math.max(1, Math.ceil(Math.sqrt(vx * vx + vy * vy + vz * vz) * 1.2));
      for (let p = 0; p <= nu; p++)
        for (let q = 0; q * nu <= nv * (nu - p); q++) {
          const s = p / nu;
          const t = q / nv;
          const x = Math.floor(ax + ux * s + vx * t);
          const y = Math.floor(ay + uy * s + vy * t);
          const z = Math.floor(az + uz * s + vz * t);
          if (x < 0 || z < 0 || y < 0 || x >= W || z >= D || y >= LEVELS) continue;
          const at = z * W + x;
          const cube = at * LEVELS + y;
          if (what[cube] >= it) continue;
          what[cube] = it;
          wall[cube] = id;
          if (y < 32) low[at] |= 1 << y;
          else high[at] |= 1 << (y - 32);
        }
    }
  return { x0, z0, W, D, what, wall, low, high, piece };
}

// ---- what can be seen ----
const rad = (degrees: number) => (degrees * Math.PI) / 180;
/** Rays go out this many times around, and at these angles above and below the horizon. */
const AROUND = 72;
const TURN = (2 * Math.PI) / AROUND;
const TILTS = Array.from({ length: 16 }, (_, i) => rad(24 - i * 6.4));
const ROWS = TILTS.length;
const TAN = TILTS.map(Math.tan);
const COS = TILTS.map(Math.cos);
/** How far beyond its walls a ray still belongs to the room, in cubes: far enough to meet the glass in a window. */
const BEYOND = 3;

class Panorama {
  /** For each ray what it meets, which wall or piece that is, and how far away. */
  what = new Uint8Array(AROUND * ROWS);
  which = new Uint8Array(AROUND * ROWS);
  far = new Float32Array(AROUND * ROWS);
  /** How much of the room's ground there is in each direction, in m². */
  ground = new Float32Array(AROUND);
  private open = new Uint8Array(ROWS);

  look({ x0, z0, W, D, what, wall, low, high, piece }: Cubes, inside: Uint8Array, x: number, y: number, z: number) {
    const { open } = this;
    const eye = y / CUBE;
    for (let turn = 0; turn < AROUND; turn++) {
      const dx = Math.sin(turn * TURN);
      const dz = Math.cos(turn * TURN);
      let i = Math.floor((x - x0) / CUBE);
      let j = Math.floor((z - z0) / CUBE);
      const stepX = 1 / Math.max(1e-6, Math.abs(dx));
      const stepZ = 1 / Math.max(1e-6, Math.abs(dz));
      let nextX = (dx < 0 ? (x - x0) / CUBE - i : i + 1 - (x - x0) / CUBE) * stepX;
      let nextZ = (dz < 0 ? (z - z0) / CUBE - j : j + 1 - (z - z0) / CUBE) * stepZ;
      const base = turn * ROWS;
      // Everything in cubes from here on. A ray that meets nothing sees another room, or the open sky over the walls.
      for (let row = 0; row < ROWS; row++) {
        open[row] = 1;
        this.what[base + row] = NOTHING;
        this.which[base + row] = 0;
        this.far[base + row] = 99;
      }
      let left = ROWS;
      let out = 0;
      let start = 0;
      let reach = 0;
      let wide = true;
      while (left && i >= 0 && j >= 0 && i < W && j < D) {
        const at = j * W + i;
        const end = Math.min(nextX, nextZ);
        if (!inside[at]) {
          if (++out > BEYOND) break;
        } else if (wide) reach = end;
        const full = low[at] | high[at];
        for (let row = 0; row < ROWS; row++) {
          if (!open[row]) continue;
          const a = eye + start * TAN[row];
          let b = eye + end * TAN[row];
          const lands = b <= 0;
          if (lands) b = 0;
          let it = NOTHING;
          let cube = 0;
          if (full) {
            const top = Math.min(LEVELS - 1, Math.floor(Math.max(a, b)));
            for (let v = Math.floor(Math.min(a, b)); v <= top; v++)
              if (((v < 32 ? low[at] >>> v : high[at] >>> (v - 32)) & 1) === 1) {
                cube = at * LEVELS + v;
                it = what[cube];
                break;
              }
          }
          if (it === NOTHING && !lands) continue;
          open[row] = 0;
          left--;
          // A closed door or closet is as dull as a wall. The wood of furniture on a wall belongs to the furniture.
          if (it === SHUT) it = piece[at] ? FIXED : WALL;
          if (it === NOTHING && inside[at]) it = FLOOR;
          this.what[base + row] = it;
          this.which[base + row] = it === WALL || it === DOOR ? wall[cube] : piece[at];
          this.far[base + row] = (start * CUBE) / COS[row];
          if (it !== THING && it !== FLOOR && Math.abs(TILTS[row]) < 0.06) wide = false;
        }
        start = end;
        if (nextX < nextZ) {
          i += dx < 0 ? -1 : 1;
          nextX += stepX;
        } else {
          j += dz < 0 ? -1 : 1;
          nextZ += stepZ;
        }
      }
      this.ground[turn] = ((reach * CUBE) ** 2 * TURN) / 2;
    }
  }
}

/** The rays that are in a picture which looks down by some degrees, and how much of it each stands for: more in the middle, where people look. */
interface Ray {
  turn: number;
  row: number;
  share: number;
  weight: number;
}
const pictures = new Map<number, Ray[]>();
function picture(down: number): Ray[] {
  const known = pictures.get(down);
  if (known) return known;
  const [cos, sin, tall] = [Math.cos(rad(down)), Math.sin(rad(down)), Math.tan(rad(LENS / 2))];
  const rays: Ray[] = [];
  for (let turn = -AROUND / 2; turn < AROUND / 2; turn++)
    TILTS.forEach((tilt, row) => {
      const [x, y, z] = [Math.cos(tilt) * Math.sin(turn * TURN), Math.sin(tilt), Math.cos(tilt) * Math.cos(turn * TURN)];
      const depth = z * cos - y * sin;
      if (depth < 0.1) return;
      const [u, v] = [x / depth / tall / SHAPE, (y * cos + z * sin) / depth / tall];
      if (Math.abs(u) > 1 || Math.abs(v) > 1) return;
      const share = Math.cos(tilt) / depth ** 3;
      rays.push({ turn, row, share, weight: share * (1.6 - 1.2 * u * u - 0.6 * v * v) });
    });
  const all = rays.reduce((sum, { share }) => sum + share, 0);
  for (const ray of rays) {
    ray.share /= all;
    ray.weight /= all;
  }
  pictures.set(down, rays);
  return rays;
}
/** Half of the picture's width, in rays. */
const HALF = Math.round(Math.atan(Math.tan(rad(LENS / 2)) * SHAPE) / TURN);

// ---- which picture is best ----
interface View {
  score: number;
  /** The point to stand on, in paces. */
  a: number;
  b: number;
  turn: number;
  down: number;
}
const over = (value: number, free: number) => Math.max(0, value - free);

/**
 * Finds the spots in one home. A search takes a while, so it stops now and then, and whoever asks can do something else in between.
 * Asking room by room is cheapest: the cubes of a floor are kept. `tell` hears of each point tried: how many views from there got a score,
 * and the best one.
 */
export function spotFinder(home: HomeModel, plan: Pick<PlanModel, "floors">, tell?: (x: number, z: number, score: number, views: number) => void) {
  const sorted: Cubes[] = [];
  const panorama = new Panorama();
  const { what, which, far, ground } = panorama;

  return function* find(level: number, room: number): Generator<void, Spot> {
    const floor = home.floors[level];
    sorted[level] ??= yield* sort(floor);
    const cubes = sorted[level];
    const { x0, z0, W, D, piece, low, high } = cubes;
    const { rects, type } = plan.floors[level].rooms[room];
    const way = WAYS[type] ?? LIVING;
    const inside = new Uint8Array(W * D);
    const here = new Set<number>();
    for (const [x, z, w, d] of rects)
      columns(cubes, [x, z, x + w, z + d], (at) => {
        inside[at] = 1;
        if (piece[at]) here.add(piece[at]);
      });
    const subjects = [...here].map((id) => ({ id, worth: way.subjects[floor.pieces[id - 1].k] ?? 0 })).filter(({ worth }) => worth);
    const worth = subjects.reduce((sum, one) => sum + one.worth, 0) || 1;
    const area = rects.reduce((sum, [, , w, d]) => sum + w * d, 0);
    const margin = Math.min(...rects.flatMap(([, , w, d]) => [w, d])) < NARROW ? FROM_WALL_NARROW : FROM_WALL;

    const place = ({ a, b }: Pick<View, "a" | "b">) => [left + a * PACE, top + b * PACE];
    const [left, top] = [Math.min(...rects.map(([x]) => x)), Math.min(...rects.map(([, z]) => z))];
    const free = (x: number, z: number) => {
      if (floor.blocks.some(([l, t, r, b, , wall]: number[]) => !wall && x > l - FROM_FURNITURE && x < r + FROM_FURNITURE && z > t - FROM_FURNITURE && z < b + FROM_FURNITURE))
        return false;
      const [i, j, n] = [Math.floor((x - x0) / CUBE), Math.floor((z - z0) / CUBE), Math.round(margin / CUBE)];
      for (let q = -n; q <= n; q++)
        for (let p = -n; p <= n; p++) {
          const at = (j + q) * W + i + p;
          // The lowest cube is left out, for rugs and thresholds.
          if (p * p + q * q <= n * n + 1 && (!inside[at] || (low[at] & ~1) | high[at])) return false;
        }
      return true;
    };

    const [walls, things, shown, whole] = Array.from({ length: 4 }, () => new Float32Array(256));
    const rate = (turn: number, down: number) => {
      let [near, door, dull, glass, sky, beyond] = [0, 0, 0, 0, 0, 0];
      walls.fill(0);
      things.fill(0);
      shown.fill(0);
      for (const ray of picture(down)) {
        const at = ((ray.turn + turn + AROUND) % AROUND) * ROWS + ray.row;
        const it = what[at];
        if (it === FLOOR) continue;
        if (it === NOTHING) {
          if (TILTS[ray.row] > 0) sky += ray.share;
          else beyond += ray.share;
          continue;
        }
        near += ray.share * over(1, far[at] / (it === THING ? 0.9 : 1.3));
        if (it === WALL) {
          dull += ray.weight;
          walls[which[at]] += ray.weight;
        } else if (it === DOOR) door += ray.weight;
        else if (it === GLASS) glass += ray.share;
        else if (which[at]) {
          things[which[at]] += ray.weight;
          shown[which[at]] += COS[ray.row];
        }
      }
      let seen = 0;
      for (let t = -HALF; t <= HALF; t++) seen += ground[(turn + t + AROUND) % AROUND];
      let good = 0;
      for (const one of subjects)
        if (whole[one.id]) good += one.worth * Math.min(1, things[one.id] / (way.fill * Math.min(1, one.worth))) * (0.1 + (0.9 * shown[one.id]) / whole[one.id]);
      return (
        // As much as possible of the room, of what belongs in it, and of a window.
        way.room * Math.min(1, seen / area / 0.9) +
        (1.2 * good) / worth +
        0.6 * Math.min(1, glass / 0.08) -
        // Nothing close to the camera, no door in the way, and no wall that fills the picture, however far away.
        4 * near -
        2.5 * over(door, 0.03) -
        2 *
          over(
            walls.reduce((p, q) => Math.max(p, q)),
            0.24,
          ) -
        1.2 * over(dull, 0.35) -
        // Little of what is above the walls, as there are no ceilings, and little of other rooms.
        over(sky, 0.1) -
        over(beyond, 0.03)
      );
    };
    const look = (a: number, b: number, turns: number[], downs: number[]) => {
      const [x, z] = place({ a, b });
      panorama.look(cubes, inside, x, way.height, z);
      whole.fill(0);
      for (let at = 0; at < what.length; at++) if (what[at] === THING || what[at] === FIXED) whole[which[at]] += COS[at % ROWS];
      const best: View = { score: -Infinity, a, b, turn: 0, down: 0 };
      for (const down of downs)
        for (const turn of turns) {
          const score = rate(turn, down);
          if (score > best.score) Object.assign(best, { score, turn, down });
        }
      tell?.(x, z, best.score, turns.length * downs.length);
      return best;
    };

    // First a look around from every other point, or from all if the room is small or full. A room without space to stand is not known, but
    // the photo would be missing, so then the furniture doesn't count.
    const across = Math.ceil((Math.max(...rects.map(([x, , w]) => x + w)) - left) / PACE);
    const along = Math.ceil((Math.max(...rects.map(([, z, , d]) => z + d)) - top) / PACE);
    const around = Array.from({ length: AROUND / 3 }, (_, i) => i * 3);
    const rough: View[] = [];
    let step = area > 7 ? 2 : 1;
    const survey = function* (stands: (x: number, z: number) => unknown) {
      for (let b = 1; b < along; b += step) {
        for (let a = 1; a < across; a += step) {
          const [x, z] = place({ a, b });
          if (stands(x, z)) rough.push(look(a, b, around, [way.down[0], way.down[2]]));
        }
        yield;
      }
    };
    yield* survey(free);
    if (!rough.length) {
      step = 1;
      yield* survey(free);
    }
    if (!rough.length) yield* survey((x, z) => inside[Math.floor((z - z0) / CUBE) * W + Math.floor((x - x0) / CUBE)]);

    // Then a closer look from around the best few that differ.
    rough.sort((p, q) => q.score - p.score);
    const few: View[] = [];
    for (const one of rough) if (few.length < 4 && few.every((o) => Math.hypot(o.a - one.a, o.b - one.b) > 2.5 || Math.abs(o.turn - one.turn) > 6)) few.push(one);
    let best = few[0];
    for (const { a, b, turn } of few)
      for (let q = 1 - step; q < step; q++) {
        for (let p = 1 - step; p < step; p++) {
          if ((p || q) && !free(...(place({ a: a + p, b: b + q }) as [number, number]))) continue;
          const one = look(
            a + p,
            b + q,
            [-2, -1, 0, 1, 2].map((t) => (turn + t + AROUND) % AROUND),
            way.down,
          );
          if (one.score > best.score) best = one;
        }
        yield;
      }

    const [x, z] = place(best);
    const angle = best.turn * TURN;
    return { from: [x, way.height, z], at: [x + Math.sin(angle), way.height - Math.tan(rad(best.down)), z + Math.cos(angle)] };
  };
}

/** Whether a point on the plan is in one of the rectangles. */
export const isIn = (rects: Rect[], x: number, z: number) => rects.some(([a, b, w, d]) => x > a && x < a + w && z > b && z < b + d);
