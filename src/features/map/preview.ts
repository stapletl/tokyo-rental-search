import type { Point } from "../../domain/engine/index.ts";
import { SQUARE, toWorld } from "./geometry.ts";

/** The part of the world in preview.svg, in world units, and how many of those make one unit of the picture. */
export const PREVIEW = { x: 1807 * SQUARE, y: 797 * SQUARE, width: 23 * SQUARE, height: 19 * SQUARE, unit: 32 };

/** A place in the picture. */
export function inPreview(p: Point): [x: number, y: number] {
  const [x, y] = toWorld(p);
  return [Math.round((x - PREVIEW.x) / PREVIEW.unit), Math.round((y - PREVIEW.y) / PREVIEW.unit)];
}
/** How wide a dot is, in pixels: the more homes, the smaller, or all of them together are one blob. */
export const dotSize = (homes: number) => Math.min(7, Math.max(2.2, 70 / Math.sqrt(homes || 1)));
/** The box that shows all of these, with some room around them. A few homes close together are not blown up past this. */
const LEAST = 1200;
const ROOM = 0.12;
export function frame(places: [number, number][]): string {
  if (!places.length) return `0 0 ${PREVIEW.width / PREVIEW.unit} ${PREVIEW.height / PREVIEW.unit}`;
  const [xs, ys] = [places.map((p) => p[0]), places.map((p) => p[1])];
  const side = (values: number[]) => {
    const [low, high] = [Math.min(...values), Math.max(...values)];
    const size = Math.max((high - low) * (1 + 2 * ROOM), LEAST);
    return [(low + high - size) / 2, size].map(Math.round);
  };
  const [[x, w], [y, h]] = [side(xs), side(ys)];
  return `${x} ${y} ${w} ${h}`;
}
