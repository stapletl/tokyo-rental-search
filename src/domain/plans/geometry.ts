// What the drawing, the 3D model and the furniture solver all need to know about a template.
import type { Listing } from "../engine/types.ts";
import type { Box, Opening, Piece, Rect, Room, Side, Template, Vector, Wall, Walls } from "./types.ts";

export const DIRECTION: Record<Side, Vector> = { e: [1, 0], w: [-1, 0], n: [0, -1], s: [0, 1] };
const FRONT_DOOR = 0.85;
const INNER_DOOR = 0.75;

export const has = (home: Listing, feature: string) => home.features.includes(feature);
export const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** "bed 1 2 1 2 n;desk ..." as lists, with the numbers as numbers. */
function parse<T>(text: string): T[] {
  return text.split(";").map((item) =>
    item
      .trim()
      .split(/\s+/)
      .map((v) => (Number.isNaN(Number(v)) ? v : Number(v))),
  ) as T[];
}
export const parseOpenings = (text: string) => parse<Opening>(text);
export const parsePieces = (text: string) => parse<Piece>(text);
export const parseDoors = (text: string) => parse<[index: number, ...door: Opening]>(text);

/** Which room is at a point, and every stretch of wall between two different rooms. */
export function layOut(rooms: Room[]): Walls {
  const flat = rooms.flatMap(([, ...rects], i) => rects.map((rect) => ({ i, rect })));
  const lines = (values: number[]) => [...new Set(values.map((v) => +v.toFixed(3)))].sort((a, b) => a - b);
  const xs = lines(flat.flatMap(({ rect: [x, , w] }) => [x, x + w]));
  const ys = lines(flat.flatMap(({ rect: [, y, , h] }) => [y, y + h]));
  const at = (x: number, y: number) => flat.find(({ rect: [a, b, w, h] }) => x > a && x < a + w && y > b && y < b + h)?.i ?? -1;
  const middle = (v: number[], i: number) => (i < 0 ? v[0] - 1 : i >= v.length - 1 ? v[v.length - 1] + 1 : (v[i] + v[i + 1]) / 2);

  const walls: Wall[] = [];
  const scan = (across: number[], along: number[], vertical: boolean) => {
    for (let i = 0; i < across.length; i++) {
      let run: Wall | null = null;
      for (let j = 0; j < along.length; j++) {
        const m = middle(along, j);
        const [before, after] = [middle(across, i - 1), middle(across, i)].map((v) => (vertical ? at(v, m) : at(m, v)));
        const kind = j === along.length - 1 || before === after ? 0 : before === -1 || after === -1 ? 2 : 1;
        if (run && run.kind !== kind) {
          run.to = along[j];
          walls.push(run);
          run = null;
        }
        if (kind && !run) run = { vertical, pos: across[i], from: along[j], kind, to: along[j] };
      }
    }
  };
  scan(xs, ys, true);
  scan(ys, xs, false);
  return { walls, at, box: [xs[0], ys[0], xs[xs.length - 1], ys[ys.length - 1]] };
}

/** Stretches the template to the home's real floor area, with a slight change of proportion. */
export function scaleOf(home: Listing, template: Template): Vector {
  const rooms = template.rooms.reduce((sum, [kind, ...rects]) => sum + (kind === "g" ? 0 : rects.reduce((a, [, , w, h]) => a + w * h, 0)), 0);
  const area = rooms - (template.cut ? Math.abs(template.cut[2] * template.cut[3]) / 2 : 0);
  const k = Math.sqrt(home.size_m2 / area);
  const stretch = [0.95, 1, 1.05][hash(home.id) % 3];
  return [k * stretch, k / stretch];
}

export const scaleRect = ([x, y, w, h]: Rect, [kx, ky]: Vector): Rect => [x * kx, y * ky, w * kx, h * ky];

/** The length of an opening in metres. Hinged doors keep their real width while rooms are stretched. */
export function lengthOf(opening: Opening, [kx, ky]: Vector): number {
  if (opening[0] === "m" || opening[0] === "d") return opening[5] ?? (opening[0] === "m" ? FRONT_DOOR : INNER_DOOR);
  return Number(opening[4]) * (DIRECTION[opening[3]][0] ? kx : ky);
}

/** The openings of a template in one home. Hinged doors are fitted between the walls beside them. */
export function openingsOf(home: Listing, template: Template): Opening[] {
  const scale = scaleOf(home, template);
  const [kx, ky] = scale;
  const rects = template.rooms.flatMap(([, ...r]) => r).map((r) => scaleRect(r, scale));
  return parseOpenings(template.open)
    .filter((o) => o[0] !== "x" || (has(home, "corner unit") && o[4]))
    .map((o) => {
      if (o[0] !== "m" && o[0] !== "d") return o;
      const [kind, x, y, dir, swing] = o;
      const d = DIRECTION[dir];
      const axis = d[0] ? 0 : 1;
      const k = axis ? ky : kx;
      const want = lengthOf(o, scale);
      const mx = x * kx + (d[0] * want) / 2;
      const my = y * ky + (d[1] * want) / 2;
      let lo = -1e9;
      let hi = 1e9;
      for (const side of [1, -1]) {
        const p = [mx + (axis ? side * 0.2 : 0), my + (axis ? 0 : side * 0.2)];
        const room = rects.find(([a, b, w, h]) => p[0] > a && p[0] < a + w && p[1] > b && p[1] < b + h);
        if (!room) continue;
        lo = Math.max(lo, room[axis]);
        hi = Math.min(hi, room[axis] + room[axis + 2]);
      }
      if (lo < -1e8) return o;
      const margin = kind === "m" ? 0.11 : 0.075;
      lo += margin;
      hi -= margin;
      const width = Math.min(want, Math.max(0.5, hi - lo));
      const start = o[(1 + axis) as 1 | 2] * k;
      const fitted = d[axis] > 0 ? Math.min(Math.max(start, lo), hi - width) : Math.max(Math.min(start, hi), lo + width);
      if (Math.abs(fitted - start) < 0.002 && width === want) return o;
      const out: Opening = [kind, x, y, dir, swing, +width.toFixed(3)];
      out[(1 + axis) as 1 | 2] = fitted / k;
      return out;
    });
}

/** The side of a piece that belongs against a wall: the nearest one, along the axis that makes sense for it. */
export function backOf([kind, x, y, w, h, back]: Piece, walls: Wall[]): Side {
  if (back) return back;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const gap = { n: 9, s: 9, w: 9, e: 9 };
  for (const wall of walls) {
    const c = wall.vertical ? cy : cx;
    if (c < wall.from || c > wall.to) continue;
    if (wall.vertical) {
      if (wall.pos <= cx) gap.w = Math.min(gap.w, x - wall.pos);
      else gap.e = Math.min(gap.e, wall.pos - x - w);
    } else if (wall.pos <= cy) gap.n = Math.min(gap.n, y - wall.pos);
    else gap.s = Math.min(gap.s, wall.pos - y - h);
  }
  const wide = w > h;
  const squarish = ["basin", "wm", "fridge"].includes(kind) && Math.max(w, h) < 1.3 * Math.min(w, h);
  const level = kind === "bed" ? !wide : wide;
  const sides: Side[] = squarish ? ["n", "w", "s", "e"] : level ? ["n", "s"] : ["w", "e"];
  return sides.reduce((a, b) => (gap[b] < gap[a] - 0.12 ? b : a));
}

/** The parking space, for homes that have one outdoors. Cars don't stretch, so only its distance does. */
export const parkingOf = (home: Listing, { park }: Template, ky: number): Rect | null =>
  park && /space included|carport/.test(home.parking) ? [park[0], park[1] * ky, park[2], park[3]] : null;

/** Turns tall plans on their side and mirrors some. */
export function turnOf(home: Listing, template: Template, [kx, ky]: Vector, box: Box, balcony: Rect | null, parking: Rect | null) {
  const seed = hash(home.id);
  const storeys = !!template.tags;
  const points: Vector[] = [
    [box[0], box[1]],
    [box[2], box[3]],
  ];
  if (balcony) points.push([balcony[0], balcony[1]], [balcony[0] + balcony[2], balcony[1] + balcony[3]]);
  const front = parseOpenings(template.open).find((o) => o[0] === "m") as Opening;
  const swing = DIRECTION[front[4] as Side];
  points.push([front[1] * kx + swing[0] * FRONT_DOOR, front[2] * ky + swing[1] * FRONT_DOOR]);
  if (parking) points.push([parking[0], parking[1]], [parking[0], parking[1] + parking[3]]);
  if (storeys) points.push([0, -0.7 * ky]);
  const x = points.map((p) => p[0]);
  const y = points.map((p) => p[1]);
  const extent: Box = [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
  const tall = (extent[3] - extent[1]) / (extent[2] - extent[0]) > 1.12;
  const mx = !storeys && (seed >> 3) & 1 ? -1 : 1;
  const my = !storeys && (seed >> 5) & 1 ? -1 : 1;
  const turn: [number, number, number, number] = tall ? [0, my, mx, 0] : [mx, 0, 0, my];
  return { extent, tall, turn };
}

/** Degrees clockwise from the top of the drawing to north. "South-facing" homes really do have the balcony side to the south. */
export function northOf(home: Listing, { bal, rooms }: Template, turn: [number, number, number, number]): number {
  const bottom = rooms.reduce((v, [, ...rects]) => Math.max(v, ...rects.map((r) => r[1] + r[3])), 0);
  const [sx, sy] = bal[1] >= bottom - 0.8 ? [0, 1] : [1, 0];
  const face = (Math.atan2(turn[1] * sx + turn[3] * sy, turn[0] * sx + turn[2] * sy) * 180) / Math.PI + 90;
  return face + (has(home, "south-facing") ? 180 : [90, 270, 135, 225, 0][hash(home.id) % 5]);
}
