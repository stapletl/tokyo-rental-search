import { expect, it } from "vitest";
import type { Listing } from "~/domain/engine/index.ts";
import { createPlan, modelOf, type RoomRecords, roomsOf } from "~/domain/plans/index.ts";
import listings from "../../../../data/listings.json" with { type: "json" };
import rooms from "../../../../data/rooms.json" with { type: "json" };
import { buildHome, type HomeModel } from "./index.ts";
import { isIn, LENS, SHAPE, type Spot, spotFinder } from "./spots.ts";

const homes = listings as unknown as Listing[];
/** Homes whose rooms are hard to photograph, and some of every kind. */
const HARD = ["TR-1004", "TR-1011", "TR-1025", "TR-1053", "TR-1116", "TR-1123", "TR-1151", "TR-1249", "TR-1496", "TR-1669"];
const sample = homes.filter(({ id }, i) => HARD.includes(id) || i % 40 === 0);

type Vector = [number, number, number];
const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vector) => a.map((v) => v / Math.hypot(...a)) as Vector;

/** How much of the picture is closer than this, in metres, by rays through 12 × 8 points of it that meet the triangles themselves. */
const CLOSE = 0.5;
function closeUp({ solid, glass }: HomeModel["floors"][number], { from, at }: Spot) {
  const near: [Vector, Vector, Vector][] = [];
  for (const { pos, idx } of [solid, glass])
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]].map((v): Vector => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]]);
      if (from.every((v, q) => Math.min(a[q], b[q], c[q]) < v + CLOSE && Math.max(a[q], b[q], c[q]) > v - CLOSE)) near.push([a, minus(b, a), minus(c, a)]);
    }
  const ahead = unit(minus(at, from));
  const right = unit(cross(ahead, [0, 1, 0]));
  const up = cross(right, ahead);
  const tall = Math.tan((LENS * Math.PI) / 360);
  let hits = 0;
  for (let u = 0; u < 12; u++)
    for (let v = 0; v < 8; v++) {
      const [x, y] = [((u + 0.5) / 6 - 1) * tall * SHAPE, ((v + 0.5) / 4 - 1) * tall];
      const ray = unit(ahead.map((n, q) => n + right[q] * x + up[q] * y) as Vector);
      const meets = ([a, e, f]: [Vector, Vector, Vector]) => {
        const p = cross(ray, f);
        const size = dot(e, p);
        if (Math.abs(size) < 1e-12) return false;
        const s = minus(from, a);
        const i = dot(s, p) / size;
        const q = cross(s, e);
        const j = dot(ray, q) / size;
        const far = dot(f, q) / size;
        return i >= 0 && j >= 0 && i + j <= 1 && far > 0 && far < CLOSE;
      };
      if (near.some(meets)) hits++;
    }
  return hits / 96;
}

it("every photographed room has a spot inside it, beside the furniture and with a clear view", () => {
  for (const home of sample) {
    const plan = modelOf(createPlan(home, (rooms as unknown as RoomRecords)[home.id]));
    const model = buildHome(plan);
    const find = spotFinder(model, plan);
    for (const { k, level, room } of roomsOf(plan)) {
      const search = find(level, room);
      let step = search.next();
      while (!step.done) step = search.next();
      const [x, , z] = step.value.from;
      const name = `${home.id} ${k}`;
      expect(isIn(plan.floors[level].rooms[room].rects, x, z), `${name} is taken from inside`).toBe(true);
      const blocks = model.floors[level].blocks.filter(([, , , , , wall]: number[]) => !wall);
      expect(
        blocks.filter(([l, t, r, b]: number[]) => x > l && x < r && z > t && z < b),
        `${name} is not taken from inside the furniture`,
      ).toEqual([]);
      expect(closeUp(model.floors[level], step.value), `${name} has a clear view`).toBeLessThanOrEqual(0.08);
    }
  }
});
