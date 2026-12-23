// Draws public/map/preview.svg: the still picture that stands in for the map on a phone until it is opened.
// Run it after changing base.json: node scripts/map/preview.mts
import { readFileSync, writeFileSync } from "node:fs";
import { type Line, polygons, SQUARE, unpack } from "../../src/features/map/geometry.ts";
import { LOOK } from "../../src/features/map/look.ts";
import { PREVIEW } from "../../src/features/map/preview.ts";

const at = (path: string) => new URL(`../../${path}`, import.meta.url);
const base = JSON.parse(readFileSync(at("public/map/base.json"), "utf8")) as {
  origin: [number, number];
  rail: { color: string; m: string }[];
  squares: { x: number; y: number; sea?: string }[];
};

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
/** Whole steps of the picture's own units, written relative to the point before, which is shorter. */
function path(line: Line, close = false): string {
  const points = simpler(line, PREVIEW.unit * 1.5).map((v, i) => Math.round((v - (i % 2 ? PREVIEW.y : PREVIEW.x)) / PREVIEW.unit));
  let out = `M${points[0]} ${points[1]}l`;
  for (let i = 2; i < points.length; i += 2) {
    const [dx, dy] = [points[i] - points[i - 2], points[i + 1] - points[i - 1]];
    if (dx || dy) out += `${dx < 0 || out.endsWith("l") ? "" : " "}${dx}${dy < 0 ? "" : " "}${dy}`;
  }
  return out.endsWith("l") ? "" : out + (close ? "z" : "");
}

// The sea comes in squares, cut at their edges. A thin line in the same colour hides the joints.
const sea = base.squares.flatMap(({ x, y, sea }) => (sea ? polygons(unpack(sea, x * SQUARE, y * SQUARE)).map((rings) => rings.map((r) => path(r, true)).join("")) : [])).join("");
const lines = new Map<string, string>();
for (const { color, m } of base.rail)
  lines.set(
    color,
    (lines.get(color) ?? "") +
      unpack(m, ...base.origin)
        .map((line) => path(line))
        .join(""),
  );
const rail = [...lines].map(([color, d]) => `<path stroke="${color}" d="${d}"/>`).join("");
const style = (look: (typeof LOOK)["light"]) => `.l{fill:${look.land}}.s{fill:${look.water};stroke:${look.water}}`;
const [w, h] = [PREVIEW.width / PREVIEW.unit, PREVIEW.height / PREVIEW.unit];
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><style>${style(LOOK.light)}@media(prefers-color-scheme:dark){${style(LOOK.dark)}}</style><path class="l" d="M0 0h${w}v${h}H0z"/><path class="s" stroke-width="4" d="${sea}"/><g fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="8" opacity=".5">${rail}</g></svg>\n`;
writeFileSync(at("public/map/preview.svg"), svg);
console.log(`preview.svg: ${Math.round(svg.length / 1024)} KB`);
