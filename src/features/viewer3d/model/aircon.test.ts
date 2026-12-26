import { expect, it } from "vitest";
import type { Listing } from "~/domain/engine/index.ts";
import { createPlan, modelOf, type RoomRecords } from "~/domain/plans/index.ts";
import listings from "../../../../data/listings.json" with { type: "json" };
import rooms from "../../../../data/rooms.json" with { type: "json" };
import { buildHome } from "./index.ts";

it("shows an air conditioner only in a home that has one", () => {
  const homes = listings as unknown as Listing[];
  const corners = (home: Listing, aircon?: boolean) => {
    const model = modelOf(createPlan(home, (rooms as unknown as RoomRecords)[home.id]));
    return buildHome({ ...model, aircon: aircon ?? model.aircon }).floors.reduce((sum, { solid }) => sum + solid.idx.length, 0);
  };
  for (const has of [true, false])
    for (const home of homes.filter((h) => h.features.includes("air conditioning") === has).slice(0, 4)) {
      expect(corners(home), home.id).toBe(corners(home, has));
      expect(corners(home, true), home.id).toBeGreaterThan(corners(home, false));
    }
});
