import type { Direction, PlanModel, Rect, RoomKind } from "./types.ts";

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

/** A photo taken inside a room. */
export interface RoomView {
  /** Its name among all pictures of the home. */
  k: string;
  /** The floor, and which of its rooms. */
  level: number;
  room: number;
  type: PhotoRoom;
  /** Counts the rooms of a kind from 1, if there are several. */
  number?: number;
}
export type PhotoRoom = Extract<RoomKind, "l" | "r" | "t" | "k" | "b" | "u">;
const isPhotographed = (type: RoomKind): type is PhotoRoom => "lrtkbu".includes(type);
/** Smaller ones, in m², leave no space for a camera. */
const SMALLEST = 1.2;
/** The kitchen follows the main room, and baths come last, as most look alike. */
const TURN: Record<PhotoRoom, number> = { l: 0, k: 1, r: 2, t: 3, b: 4, u: 4 };

/** The rooms of a home that get a photo, in the order they are shown: the main one first, and of the same kind the largest. */
export function roomsOf({ floors, studio }: Pick<PlanModel, "floors" | "studio">): RoomView[] {
  const rooms = floors.flatMap(({ rooms }, level) =>
    rooms.flatMap(({ type, area }, room) => (isPhotographed(type) && area >= SMALLEST ? [{ k: `${level}-${room}`, level, room, type, area }] : [])),
  );
  const turn = ({ type }: { type: PhotoRoom }) => (studio && type === "r" ? 0 : TURN[type]);
  rooms.sort((a, b) => turn(a) - turn(b) || b.area - a.area);
  return rooms.map(({ area: _, ...view }) => {
    const alike = rooms.filter(({ type }) => type === view.type);
    return alike.length > 1 ? { ...view, number: alike.findIndex(({ k }) => k === view.k) + 1 } : view;
  });
}
