import { expect, it } from "vitest";
import type { Listing } from "~/domain/engine/index.ts";
import listings from "../../../data/listings.json" with { type: "json" };
import rooms from "../../../data/rooms.json" with { type: "json" };
import { createPlan, DEGREES, modelOf, type RoomRecords, viewsOf } from "./index.ts";

const homes = listings as unknown as Listing[];
const records = rooms as unknown as RoomRecords;
const viewsFor = (home: Listing) => viewsOf(modelOf(createPlan(home, records[home.id])));

it("a home is seen from its four sides, or from two corners instead of its short sides", () => {
  const kinds = homes.map((home) => viewsFor(home).join(" "));
  expect([...new Set(kinds)].sort()).toEqual(["n e s w", "n ne s sw", "nw e se w"]);
  for (const home of homes.filter((h) => h.floors_inside > 1)) expect(viewsFor(home)).toEqual(["n", "e", "s", "w"]);
});

it("the photos go round the home, each opposite another", () => {
  for (const home of homes) {
    const [a, b, c, d] = viewsFor(home).map((view) => DEGREES[view]);
    expect([Math.abs(a - c), d - b]).toEqual([180, 180]);
  }
});

it("which sides are short depends on where north is", () => {
  const room = { type: "r" as const, area: 24, name: "Room", rects: [[0, 0, 8, 3] as [number, number, number, number]] };
  const floor = { rooms: [room], open: [], fix: [], bal: null, park: null, cut: null, walls: [], at: () => 0 };
  const facing = (degrees: number) => viewsOf({ floors: [floor], north: [Math.sin((degrees * Math.PI) / 180), -Math.cos((degrees * Math.PI) / 180)] }).join(" ");
  expect(facing(0)).toBe("n ne s sw"); // north is up the page, and the home runs from west to east
  expect(facing(90)).toBe("nw e se w");
  expect(facing(180)).toBe("n ne s sw");
  expect(facing(45)).toBe("n e s w"); // it has no side that faces a compass point
});
