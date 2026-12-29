import { expect, it } from "vitest";
import { along, gaze, hop, lensFor } from "./inside.ts";
import { LENS, SHAPE } from "./model/spots.ts";

const degrees = (tangent: number) => (Math.atan(tangent) * 360) / Math.PI;
const steps = Array.from({ length: 101 }, (_, i) => i / 100);

it("shows all of the photo on a screen from square to 16:9, and exactly as tall as the photo from its shape on", () => {
  const photo = Math.tan((LENS * Math.PI) / 360);
  for (const aspect of [1, 4 / 3, 1.45, SHAPE, 1.6, 16 / 9]) {
    expect(lensFor(aspect), `${aspect}`).toBeGreaterThan(photo - 1e-9);
    expect(lensFor(aspect) * aspect, `${aspect}`).toBeGreaterThan(photo * SHAPE - 1e-9);
  }
  for (const aspect of [SHAPE, 1.6, 16 / 9]) expect(degrees(lensFor(aspect))).toBeCloseTo(LENS);
});

it("never bends the picture on a phone, upright or on its side", () => {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [568, 320],
    [3440, 1000],
  ]) {
    const tall = lensFor(width / height);
    expect(degrees(tall)).toBeLessThanOrEqual(88.01);
    expect(degrees((tall * width) / height)).toBeLessThanOrEqual(96.01);
    expect(degrees(tall)).toBeGreaterThan(30);
  }
});

it("looks from the spot to what it was pointed at", () => {
  const spot = { from: [2, 1.45, 3], at: [4, 0.6, 1.5] } satisfies Parameters<typeof gaze>[0];
  const { th, ph } = gaze(spot);
  const far = Math.hypot(2, 0.85, 1.5);
  const ahead = [-Math.sin(th) * Math.sin(ph), -Math.cos(ph), -Math.cos(th) * Math.sin(ph)];
  for (const [i, v] of ahead.entries()) expect(spot.from[i] + v * far).toBeCloseTo(spot.at[i]);
});

it("goes up over the walls before it goes away, and comes back the same way", () => {
  for (const out of [true, false]) {
    expect(along(0, out)).toEqual({ up: 0, across: 0 });
    expect(along(1, out)).toEqual({ up: 1, across: 1 });
  }
  for (const t of steps) {
    const { up, across } = along(t, true);
    expect(up).toBeGreaterThanOrEqual(across);
    if (up < 1 / 8) expect(across).toBeLessThan(1 / 100);
    const back = along(1 - t, false);
    expect(1 - back.up).toBeCloseTo(up);
    expect(1 - back.across).toBeCloseTo(across);
  }
});

it("goes up over the walls between two rooms, and comes down only over the other one", () => {
  expect(hop(0)).toEqual({ up: 0, across: 0 });
  expect(hop(1).up).toBeCloseTo(0);
  expect(hop(1).across).toBe(1);
  expect(hop(0.5).up).toBe(1);
  for (const { up, across } of steps.map(hop)) if (up < 0.4) expect(Math.min(across, 1 - across)).toBe(0);
});
