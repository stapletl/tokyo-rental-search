// What the furniture solver did in the home on the About page. The page only has the picture and the words: scripts/about/pictures.mts
// draws it, and a test checks that it is still true.

import { DIRECTION, parsePieces, scaleRect } from "../../domain/plans/geometry.ts";
import type { Plan, Rect } from "../../domain/plans/index.ts";

/** How deep the space is that the solver keeps free in front of a door, in metres (`keep` in scripts/rooms/settle.js). */
const FREE = 0.5;
const meet = ([x, y, w, h]: Rect, [a, b, c, d]: Rect) => x < a + c && x + w > a && y < b + d && y + h > b;

/** Where the stretched template has the washing machine and where it stands, if it was in front of a sliding door and has moved out of the way. */
export function washerOf({ template, scale, pieces, openings }: Plan): { was: Rect; now: Rect } | null {
  const drawn = parsePieces(template.fix).find(([kind]) => kind === "wm");
  const piece = pieces.find(([kind]) => kind === "wm");
  if (!drawn || !piece) return null;
  const rect = ([, x, y, w, h]: typeof piece): Rect => [x, y, w, h];
  const was = scaleRect(rect(drawn), scale);
  const now = rect(piece);
  const inFront = openings
    .filter(([kind]) => kind === "s")
    .map(([, x, y, dir, length]): Rect => {
      const [dx, dy] = DIRECTION[dir].map(Math.abs);
      const [w, h] = [dx * Number(length) * scale[0], dy * Number(length) * scale[1]];
      return [x * scale[0] - dy * FREE, y * scale[1] - dx * FREE, w + 2 * dy * FREE, h + 2 * dx * FREE];
    });
  return inFront.some((door) => meet(was, door)) && !inFront.some((door) => meet(now, door)) ? { was, now } : null;
}
