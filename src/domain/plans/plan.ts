import type { Listing } from "../engine/types.ts";
import { has, layOut, northOf, openingsOf, parkingOf, parseDoors, parsePieces, scaleOf, scaleRect, turnOf } from "./geometry.ts";
import { TEMPLATES } from "./templates.ts";
import type { Piece, Plan, Room, RoomRecord, Template } from "./types.ts";

/** Templates are named by their list and place in it, such as "1LDK#2". */
export function templateNamed(name: string): Template {
  const [list, index] = name.split("#");
  const template = TEMPLATES[list]?.[Number(index)];
  if (!template) throw new Error(`No floor plan template "${name}". Run: npm run solve-rooms`);
  return template;
}

/** Fits a home's template to its size, with the furniture worked out for it by `npm run solve-rooms`. */
export function createPlan(home: Listing, [name, pieces, doors]: RoomRecord): Plan {
  const template = templateNamed(name);
  const scale = scaleOf(home, template);
  const rooms = template.rooms.map(([kind, ...rects]): Room => [kind, ...rects.map((r) => scaleRect(r, scale))]);
  const balcony = has(home, "balcony") && template.bal ? scaleRect(template.bal, scale) : null;
  const parking = parkingOf(home, template, scale[1]);
  const openings = openingsOf(home, template);
  if (doors) for (const [index, ...door] of parseDoors(doors)) openings[index] = door;
  const walls = layOut(rooms);
  const { turn, tall, extent } = turnOf(home, template, scale, walls.box, balcony, parking);
  return {
    ...walls,
    home,
    template,
    scale,
    rooms,
    openings,
    pieces: parsePieces(pieces).map(([kind, x, y, w, h, back]): Piece => [kind, x / 100, y / 100, w / 100, h / 100, back]),
    balcony,
    parking,
    turn,
    tall,
    extent,
    north: northOf(home, template, turn),
  };
}
