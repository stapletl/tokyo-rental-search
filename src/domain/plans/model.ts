import { backOf, DIRECTION, has, hash, layOut, lengthOf, parseOpenings } from "./geometry.ts";
import type { FloorModel, Plan, PlanModel, Rect, Room, RoomKind, Stairs, Vector } from "./types.ts";

/** What the 3D view calls the rooms. `room` is the only room of a studio. */
export interface RoomWords {
  garage: string;
  bedroom: string;
  room: string;
  tatami: string;
  kitchen: string;
  bath: string;
  closet: string;
}
const ENGLISH: RoomWords = { garage: "Garage", bedroom: "Bedroom", room: "Room", tatami: "Tatami", kitchen: "Kitchen", bath: "Bath", closet: "Closet" };
const total = (rects: Rect[]) => rects.reduce((a, [, , w, h]) => a + w * h, 0);

function roomName({ home }: Plan, kind: RoomKind, area: number, words: RoomWords): string {
  if (kind === "r" && home.bedrooms === 0) return words.room;
  if (kind === "l" && home.layout === "1DK") return "DK";
  if (kind === "c" && has(home, "walk-in closet") && area > 2) return words.closet;
  const names: Partial<Record<RoomKind, string>> = { g: words.garage, r: words.bedroom, t: words.tatami, l: "LDK", k: words.kitchen, b: words.bath, u: words.bath };
  return names[kind] ?? "";
}

/**
 * Turned and mirrored exactly as it is drawn. A template draws its floors side by side; here they come apart
 * and line up over each other at the stairs.
 */
export function modelOf(plan: Plan, words = ENGLISH): PlanModel {
  const { home, template, scale, rooms, walls, at, balcony, parking, turn } = plan;
  const [kx, ky] = scale;

  // Floors are the groups of rooms that stand apart from each other across the page.
  const spans = rooms.flatMap(([, ...rects]) => rects.map(([x, , w]): Vector => [x, x + w])).sort((a, b) => a[0] - b[0]);
  const columns: Vector[] = [];
  for (const [from, to] of spans) {
    const last = columns.at(-1);
    if (last && from < last[1] + 0.3) last[1] = Math.max(last[1], to);
    else columns.push([from, to]);
  }
  const columnAt = (x: number) =>
    Math.max(
      0,
      columns.findIndex(([a, b]) => x > a - 0.6 && x < b + 0.6),
    );
  const columnOf = ([x, , w]: Rect) => columnAt(x + w / 2);
  const stairs = columns.map(([a, b]) => rooms.find(([kind, r]) => kind === "z" && r[0] >= a - 0.01 && r[0] < b)?.[1]);
  const shift = columns.map((_, i): Vector => {
    const first = stairs[0];
    const here = stairs[i];
    return i && first && here ? [first[0] - here[0], first[1] - here[1]] : [0, 0];
  });

  // The middle of the home, with the floors on top of each other.
  const stacked = columns.flatMap((_, i) =>
    rooms.filter(([, r]) => columnOf(r) === i).flatMap(([, ...rects]) => rects.map(([x, y, w, h]) => [x + shift[i][0], y + shift[i][1], x + w + shift[i][0], y + h + shift[i][1]])),
  );
  const edge = (pick: (...v: number[]) => number, side: number) => pick(...stacked.map((r) => r[side]));
  const middle = [(edge(Math.min, 0) + edge(Math.max, 2)) / 2, (edge(Math.min, 1) + edge(Math.max, 3)) / 2];

  const vector = ([a, b]: Vector): Vector => [turn[0] * a + turn[2] * b, turn[1] * a + turn[3] * b];
  const point = (i: number, x: number, y: number) => vector([x + shift[i][0] - middle[0], y + shift[i][1] - middle[1]]);
  const rectangle = (i: number, [x, y, w, h]: Rect): Rect => {
    const [a, b] = point(i, x, y);
    const [c, d] = point(i, x + w, y + h);
    return [Math.min(a, c), Math.min(b, d), Math.abs(c - a), Math.abs(d - b)];
  };

  const floors: Omit<FloorModel, "walls" | "at">[] = columns.map(() => ({ rooms: [], open: [], fix: [], bal: null, park: null, cut: null }));

  for (const [kind, ...rects] of rooms) {
    const i = columnOf(rects[0]);
    const area = total(rects);
    floors[i].rooms.push({ type: kind, area, rects: rects.map((r) => rectangle(i, r)), name: roomName(plan, kind, area, words) });
  }

  const onBalcony = (x: number, y: number) =>
    !!balcony && x > balcony[0] - 0.05 && x < balcony[0] + balcony[2] + 0.05 && y > balcony[1] - 0.05 && y < balcony[1] + balcony[3] + 0.05;
  for (const opening of plan.openings) {
    const x = opening[1] * kx;
    const y = opening[2] * ky;
    const d = DIRECTION[opening[3]];
    const len = lengthOf(opening, scale);
    const mx = x + (d[0] * len) / 2;
    const my = y + (d[1] * len) / 2;
    const i = columnAt(mx);
    const [px, pz] = point(i, x, y);
    const hinged = opening[0] === "d" || opening[0] === "m";
    const window = opening[0] === "w" || opening[0] === "x";
    floors[i].open.push({ k: opening[0], x: px, z: pz, dir: vector(d), len, swing: hinged ? vector(DIRECTION[opening[4]]) : null, full: window && onBalcony(mx, my) });
  }

  // Furniture: where it is, the side it leans on, and for a kitchen which way it runs from hob to sink.
  for (const piece of plan.pieces) {
    const [kind, x, y, w, h] = piece;
    const i = columnAt(x + w / 2);
    floors[i].fix.push({ k: kind, r: rectangle(i, [x, y, w, h]), back: vector(kind === "car" ? [0, 1] : DIRECTION[backOf(piece, walls)]), flow: vector(w > h ? [1, 0] : [0, 1]) });
  }

  if (balcony) {
    const i = columnOf(balcony);
    floors[i].bal = rectangle(i, balcony);
  }
  if (parking) floors[0].park = { r: rectangle(0, parking), nose: vector([0, -1]), roof: home.parking.startsWith("carport") };
  if (template.cut && Math.abs(template.cut[2]) > 0.3) {
    const [cx, cy, a, b] = [template.cut[0] * kx, template.cut[1] * ky, template.cut[2] * kx, template.cut[3] * ky];
    const i = columnAt(cx);
    floors[i].cut = { c: point(i, cx, cy), p: point(i, cx + a, cy), q: point(i, cx, cy + b) };
  }

  // Stairs: where you step on, one floor down from where you step off.
  const stairDoors = (i: number): Vector[] => {
    const z = stairs[i];
    if (!z) return [];
    const besideStairs = ([x, y]: Vector) =>
      [
        [0.03, 0],
        [-0.03, 0],
        [0, 0.03],
        [0, -0.03],
      ].some(([a, b]) => rooms[at(x + a, y + b)]?.[0] === "z");
    return parseOpenings(template.open)
      .filter((o) => o[0] !== "w" && o[0] !== "x")
      .map((o): Vector => {
        const d = DIRECTION[o[3]];
        const half = lengthOf(o, scale) / 2;
        return [o[1] * kx + d[0] * half, o[2] * ky + d[1] * half];
      })
      .filter((p) => besideStairs(p) && p[0] > z[0] - 0.1 && p[0] < z[0] + z[2] + 0.1 && p[1] > z[1] - 0.1 && p[1] < z[1] + z[3] + 0.1);
  };
  const farthest = (doors: Vector[], i: number, from: Vector, j: number) => {
    const distance = (p: Vector) => Math.hypot(p[0] + shift[i][0] - from[0] - shift[j][0], p[1] + shift[i][1] - from[1] - shift[j][1]);
    return doors.reduce((a, b) => (distance(b) > distance(a) ? b : a));
  };
  let arrival: Vector | undefined;
  for (let i = 0; i + 1 < columns.length; i++) {
    const on: Vector = arrival ? farthest(stairDoors(i), i, arrival, i) : stairDoors(i)[0];
    const off = farthest(stairDoors(i + 1), i + 1, on, i);
    const flight: Stairs = { r: rectangle(i, stairs[i] as Rect), from: point(i, ...on), to: point(i + 1, ...off) };
    floors[i].up = flight;
    floors[i + 1].down = flight;
    arrival = off;
  }

  const north = (plan.north * Math.PI) / 180;
  return {
    id: home.id,
    seed: hash(home.id),
    house: home.home_type === "house",
    wood: home.home_type === "wood",
    garden: has(home, "garden"),
    aircon: has(home, "air conditioning"),
    floors: floors.map((f) => {
      const { walls, at } = layOut(f.rooms.map((r): Room => [r.type, ...r.rects]));
      return { ...f, walls, at };
    }),
    north: [Math.sin(north), -Math.cos(north)],
    studio: home.bedrooms === 0,
  };
}
