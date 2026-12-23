import type { Listing, Point } from "~/domain/engine/index.ts";
import { toWorld, WORLD } from "./geometry.ts";

export interface Cluster extends Point {
  homes: Listing[];
  /** All in one building, so it shows a price and not a number. */
  one: boolean;
}

/** Pins closer than this, in pixels, are gathered into one. */
const WIDTH = 64;
const HEIGHT = 37;

/** Gathers homes whose pins would overlap at this zoom level. The best home of each comes first. */
export function clusters(homes: Listing[], zoom: number): Cluster[] {
  const buildings = new Map<string, Listing[]>();
  for (const home of homes) {
    const key = `${home.lat},${home.lng}`;
    const there = buildings.get(key);
    if (there) there.push(home);
    else buildings.set(key, [home]);
  }
  type Placed = Cluster & { x: number; y: number };
  const placed: Placed[] = [];
  // Looking only at neighbouring cells keeps this quick with all 1,500 homes.
  const cells = new Map<string, Placed[]>();
  const pixels = (512 * 2 ** zoom) / WORLD;
  for (const there of buildings.values()) {
    const { lng, lat } = there[0];
    const [x, y] = toWorld(there[0]).map((v) => v * pixels);
    const [column, row] = [Math.floor(x / WIDTH), Math.floor(y / HEIGHT)];
    let closest: Placed | null = null;
    let distance = 1;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const c of cells.get(`${column + i},${row + j}`) ?? []) {
          const d = Math.max(Math.abs(c.x - x) / WIDTH, Math.abs(c.y - y) / HEIGHT);
          if (d < distance) [closest, distance] = [c, d];
        }
    if (closest) {
      closest.homes.push(...there);
      closest.one = false;
      continue;
    }
    const cluster: Placed = { x, y, lng, lat, homes: [...there], one: true };
    placed.push(cluster);
    const cell = `${column},${row}`;
    const inCell = cells.get(cell);
    if (inCell) inCell.push(cluster);
    else cells.set(cell, [cluster]);
  }
  return placed;
}
