import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Listing } from "~/domain/engine/index.ts";
import listings from "../../../data/listings.json" with { type: "json" };
import { clusters } from "./clusters.ts";
import { asDegrees, clip, polygons, toDegrees, toWorld, unpack } from "./geometry.ts";
import { dotSize, frame, inPreview, PREVIEW } from "./preview.ts";

const homes = listings as unknown as Listing[];

describe("the packed map files", () => {
  const base = JSON.parse(readFileSync("public/map/base.json", "utf8"));
  it("unpack to lines in the region", () => {
    const points = base.rail.flatMap((r: { m: string }) => unpack(r.m, base.origin[0], base.origin[1]).flatMap(asDegrees)) as [number, number][];
    expect(points.length).toBeGreaterThan(5000);
    expect(points.every(([lng, lat]) => lng > 138 && lng < 141.5 && lat > 34.5 && lat < 37.5)).toBe(true);
  });
});

describe("geometry", () => {
  it("goes to world units and back", () => {
    const [lng, lat] = toDegrees(...toWorld({ lng: 139.7, lat: 35.68 }));
    expect(lng).toBeCloseTo(139.7, 9);
    expect(lat).toBeCloseTo(35.68, 9);
  });
  it("cuts a line at the edges of a box", () => {
    expect(clip([-10, 5, 20, 5], 0, 0, 10, 10)).toEqual([[0, 5, 10, 5]]);
    expect(clip([-10, 5, 5, 5, 5, 20, 8, 20, 8, 5], 0, 0, 10, 10)).toEqual([
      [0, 5, 5, 5, 5, 10],
      [8, 10, 8, 5],
    ]);
    expect(clip([20, 20, 30, 30], 0, 0, 10, 10)).toEqual([]);
  });
  it("tells holes from polygons by the way they turn", () => {
    const outer = [0, 0, 10, 0, 10, 10, 0, 10];
    const hole = [2, 2, 2, 4, 4, 4, 4, 2];
    expect(polygons([outer, hole, outer])).toEqual([[outer, hole], [outer]]);
  });
});

describe("pins", () => {
  it("lose no home at any zoom, and part as the map comes closer", () => {
    const counts = [8, 10, 12, 14, 16].map((zoom) => {
      const pins = clusters(homes, zoom);
      expect(pins.reduce((n, p) => n + p.homes.length, 0)).toBe(homes.length);
      return pins.length;
    });
    expect(counts).toEqual(counts.toSorted((a, b) => a - b));
  });
});

describe("the still picture", () => {
  it("has every home inside it", () => {
    const [w, h] = [PREVIEW.width / PREVIEW.unit, PREVIEW.height / PREVIEW.unit];
    for (const [x, y] of homes.map(inPreview)) expect(x > 0 && x < w && y > 0 && y < h).toBe(true);
  });
  it("frames one home without blowing it up", () => {
    const [, , w, h] = frame([[1000, 1000]])
      .split(" ")
      .map(Number);
    expect([w, h]).toEqual([1200, 1200]);
  });
  it("draws many homes as small dots, not as one blob", () => {
    expect([0, 1, 100, 200, 1500].map((n) => Math.round(dotSize(n)))).toEqual([7, 7, 7, 5, 2]);
  });
});
