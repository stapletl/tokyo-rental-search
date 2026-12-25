// The sea and the rail lines of public/map/base.json as SVG paths, in the units of preview.svg. Two pictures are drawn from
// them: preview.svg itself, and the map in the diagram on the About page.
import { readFileSync } from "node:fs";
import { type Line, polygons, SQUARE, unpack } from "../../src/features/map/geometry.ts";
import { PREVIEW } from "../../src/features/map/preview.ts";

const base = JSON.parse(readFileSync(new URL("../../public/map/base.json", import.meta.url), "utf8")) as {
  origin: [number, number];
  rail: { color: string; m: string }[];
  squares: { x: number; y: number; sea?: string }[];
};

/** A part of the picture. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Drops the points that a line can do without at this size (Douglas–Peucker). */
function simpler(line: Line, tolerance: number): Line {
  if (line.length <= 4) return line;
  const [ax, ay] = line;
  const [bx, by] = line.slice(-2);
  const length = Math.hypot(bx - ax, by - ay);
  let far = 0;
  let worst = 0;
  for (let i = 2; i < line.length - 2; i += 2) {
    const d = length ? Math.abs((by - ay) * (line[i] - ax) - (bx - ax) * (line[i + 1] - ay)) / length : Math.hypot(line[i] - ax, line[i + 1] - ay);
    if (d > worst) [worst, far] = [d, i];
  }
  if (worst <= tolerance) return [ax, ay, bx, by];
  return [...simpler(line.slice(0, far + 2), tolerance).slice(0, -2), ...simpler(line.slice(far), tolerance)];
}
/** Whole steps of the picture's own units, written relative to the point before, which is shorter. Nothing for a line outside the box. */
function path(line: Line, close: boolean, box?: Box): string {
  const points = simpler(line, PREVIEW.unit * 1.5).map((v, i) => Math.round((v - (i % 2 ? PREVIEW.y : PREVIEW.x)) / PREVIEW.unit));
  if (box && !touches(points, box)) return "";
  let out = `M${points[0]} ${points[1]}l`;
  for (let i = 2; i < points.length; i += 2) {
    const [dx, dy] = [points[i] - points[i - 2], points[i + 1] - points[i - 1]];
    if (dx || dy) out += `${dx < 0 || out.endsWith("l") ? "" : " "}${dx}${dy < 0 ? "" : " "}${dy}`;
  }
  return out.endsWith("l") ? "" : out + (close ? "z" : "");
}
function touches(points: Line, { left, top, width, height }: Box) {
  const [xs, ys] = [points.filter((_, i) => !(i % 2)), points.filter((_, i) => i % 2)];
  return Math.max(...xs) > left && Math.min(...xs) < left + width && Math.max(...ys) > top && Math.min(...ys) < top + height;
}

/** The sea comes in squares, cut at their edges. A thin line in the same colour hides the joints. */
export const seaPath = (box?: Box) =>
  base.squares.flatMap(({ x, y, sea }) => (sea ? polygons(unpack(sea, x * SQUARE, y * SQUARE)).map((rings) => rings.map((r) => path(r, true, box)).join("")) : [])).join("");

/** The rail lines, one path for each colour. */
export function railPaths(box?: Box): Map<string, string> {
  const lines = new Map<string, string>();
  for (const { color, m } of base.rail) {
    const d = unpack(m, ...base.origin)
      .map((line) => path(line, false, box))
      .join("");
    if (d) lines.set(color, (lines.get(color) ?? "") + d);
  }
  return lines;
}
