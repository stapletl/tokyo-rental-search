// Standing in a room in the 3D view: how much of it the lens takes in, and the way from there to the whole home and back.
import { LENS, SHAPE, type Spot } from "./model/spots.ts";

const half = (degrees: number) => Math.tan((degrees * Math.PI) / 360);
/** The most a lens may take in from side to side and from top to bottom, in degrees. More would bend what is near the edges. */
const [WIDEST, TALLEST] = [96, 88];

/**
 * The lens for a screen of this shape, as the tangent of half its angle from top to bottom. It takes in all that the photo shows, and more
 * beside it or above it. Only on a phone some of the photo is left out: held upright at the sides, on its side a little at the top and bottom.
 */
export const lensFor = (aspect: number) => Math.min(Math.max(half(LENS), (half(LENS) * SHAPE) / aspect), half(TALLEST), half(WIDEST) / aspect);

/** The way that the camera looks from a spot, as the 3D view has it: the angles from what it looks at back to the camera. */
export function gaze({ from, at }: Spot) {
  const [x, y, z] = at.map((v, i) => from[i] - v);
  return { th: Math.atan2(x, z), ph: Math.acos(y / Math.hypot(x, y, z)) };
}

const ease = (t: number) => {
  const v = Math.min(1, Math.max(0, t));
  return v < 0.5 ? 2 * v ** 2 : 1 - 2 * (1 - v) ** 2;
};
/**
 * How much of the way is done at a time from 0 to 1: in height, and over the ground. There are no ceilings, so on the way out the camera
 * goes up over the walls first and only then away. The way in is the same backwards, so it comes down last.
 */
export function along(t: number, out: boolean) {
  const v = out ? t : 1 - t;
  const [up, across] = [ease(v / 0.8), ease((v - 0.15) / 0.85)];
  return out ? { up, across } : { up: 1 - up, across: 1 - across };
}

/** The same on the way from one room to another: up over the walls, over to the other room, and down into it. */
export const hop = (t: number) => ({ up: ease((1 - Math.abs(2 * t - 1)) / 0.84), across: ease((t - 0.2) / 0.6) });
