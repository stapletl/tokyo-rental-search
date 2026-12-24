import { expect, it } from "vitest";
import type { Listing } from "~/domain/engine/index.ts";
import listings from "../../../data/listings.json" with { type: "json" };
import rooms from "../../../data/rooms.json" with { type: "json" };
import { createPlan, drawPlan, type RoomRecords } from "./index.ts";

it("the N of the compass has room below it, whichever way north is", () => {
  const records = rooms as unknown as RoomRecords;
  for (const home of listings as unknown as Listing[]) {
    const svg = drawPlan(createPlan(home, records[home.id]));
    const height = Number(svg.match(/viewBox="0 0 \d+ (\d+)"/)?.[1]);
    const [, compass, letter] = svg.match(/translate\(300 ([\d.]+)\).*? y="([-\d.]+)"[^>]*>N</) ?? [];
    expect(height - Number(compass) - Number(letter), home.id).toBeGreaterThanOrEqual(5);
  }
});
