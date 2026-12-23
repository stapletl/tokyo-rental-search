import type { Direction, PlanModel, Rect } from "./types.ts";

/** Clockwise from north. */
export const DEGREES: Record<Direction, number> = { n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315 };
const SIDES = ["n", "e", "s", "w"] as const;
const CORNERS = { n: "nw", e: "ne", s: "se", w: "sw" } as const;
/** How far the outer walls reach beyond the rooms, in metres. */
const WALLS = 0.1;

/**
 * Where the four photos of a home are taken from. Both their names and the camera follow this, so a photo is always
 * what it says. A long, narrow home is seen from a corner instead of its short sides, or its rooms would hide
 * behind each other. Homes with several floors are laid out side by side, which leaves no short side.
 */
export function viewsOf({ floors, north: [nx, nz] }: Pick<PlanModel, "floors" | "north">): Direction[] {
  if (floors.length > 1) return [...SIDES];
  const [{ rooms, bal, park }] = floors;
  const walled = rooms.flatMap((r) => r.rects.map(([x, y, w, h]): Rect => [x - WALLS, y - WALLS, w + 2 * WALLS, h + 2 * WALLS]));
  const rects: Rect[] = [...walled, ...(bal ? [bal] : []), ...(park ? [park.r] : [])];
  const width = Math.max(...rects.map(([x, , w]) => x + w)) - Math.min(...rects.map(([x]) => x));
  const height = Math.max(...rects.map(([, y, , h]) => y + h)) - Math.min(...rects.map(([, y]) => y));
  return SIDES.map((side) => {
    const angle = (DEGREES[side] * Math.PI) / 180;
    // From the home towards the camera, on the plan.
    const x = Math.abs(nx * Math.cos(angle) - nz * Math.sin(angle));
    const y = Math.abs(nz * Math.cos(angle) + nx * Math.sin(angle));
    return x * width + y * height > 1.3 * (y * width + x * height) ? CORNERS[side] : side;
  });
}
