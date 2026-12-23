// Places in "world units": 2^24 of them go around the globe, so one is about 2 m here. The packed map files use them.
import type { Point } from "../../domain/engine/index.ts";

/** A line or a ring as [x, y, x, y, ...]. */
export type Line = number[];

export const WORLD = 2 ** 24;
/** The side of a square in base.json, and of one in the street files. */
export const SQUARE = 8192;
export const STREET = 1024;

const VALUE = new Uint8Array(128);
for (const [i, letter] of [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"].entries()) VALUE[letter.charCodeAt(0)] = i;

/** Reads packed lines: steps from point to point, 5 bits a letter, with a space between lines. They start from (x, y). */
export function unpack(packed: string, x: number, y: number): Line[] {
  const lines: Line[] = [];
  let line: Line = [];
  let i = 0;
  const step = () => {
    let value = 0;
    let shift = 0;
    let digit: number;
    do {
      digit = VALUE[packed.charCodeAt(i++)];
      value |= (digit & 31) << shift;
      shift += 5;
    } while (digit & 32);
    return value & 1 ? -(value + 1) / 2 : value / 2;
  };
  let [atX, atY] = [x, y];
  while (i < packed.length) {
    if (packed.charCodeAt(i) === 32) {
      lines.push(line);
      line = [];
      i++;
    } else {
      atX += step();
      atY += step();
      line.push(atX, atY);
    }
  }
  lines.push(line);
  return lines;
}

export const toWorld = ({ lng, lat }: Point): [x: number, y: number] => [((lng + 180) / 360) * WORLD, ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * WORLD];
export const toDegrees = (x: number, y: number): [lng: number, lat: number] => [(x / WORLD) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / WORLD))) * 180) / Math.PI];

/** A line as [longitude, latitude] pairs. */
export function asDegrees(line: Line): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i < line.length; i += 2) points.push(toDegrees(line[i], line[i + 1]));
  return points;
}

/** The parts of a line inside a box. */
export function clip(line: Line, x0: number, y0: number, x1: number, y1: number): Line[] {
  const parts: Line[] = [];
  let part: Line | null = null;
  for (let i = 2; i < line.length; i += 2) {
    const [ax, ay] = [line[i - 2], line[i - 1]];
    const [dx, dy] = [line[i] - ax, line[i + 1] - ay];
    // Liang–Barsky: how far along this stretch it enters and leaves the box.
    let enter = 0;
    let leave = 1;
    let outside = false;
    for (const [p, q] of [
      [-dx, ax - x0],
      [dx, x1 - ax],
      [-dy, ay - y0],
      [dy, y1 - ay],
    ]) {
      if (p === 0) outside ||= q < 0;
      else if (p < 0) enter = Math.max(enter, q / p);
      else leave = Math.min(leave, q / p);
    }
    if (outside || enter > leave) {
      part = null;
      continue;
    }
    if (!part || enter > 0) {
      part = [Math.round(ax + enter * dx), Math.round(ay + enter * dy)];
      parts.push(part);
    }
    part.push(Math.round(ax + leave * dx), Math.round(ay + leave * dy));
    if (leave < 1) part = null;
  }
  return parts;
}

/** Twice the signed area of a ring. Its sign says which way round the ring runs. */
function turn(ring: Line) {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    sum += ring[i] * ring[j + 1] - ring[j] * ring[i + 1];
  }
  return sum;
}
/** Sorts rings into polygons: one that runs clockwise on screen starts a polygon, and the rest are holes in it. */
export function polygons(rings: Line[]): Line[][] {
  const out: Line[][] = [];
  for (const ring of rings) turn(ring) > 0 ? out.push([ring]) : out.at(-1)?.push(ring);
  return out;
}
