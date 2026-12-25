// The engine, the floor plans and the 3D geometry must give exactly what the original artifact gave, but for the two changes noted in record.ts.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { createEngine, sayReason, TOOLS } from "../../src/domain/engine/index.ts";
import type { Listing } from "../../src/domain/engine/types.ts";
import { createPlan, drawPlan, modelOf, type Plan } from "../../src/domain/plans/index.ts";
import { buildHome } from "../../src/features/viewer3d/model/index.ts";
import { captureEngine, captureHouses, capturePlans } from "./capture.ts";

const read = (file: string) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const listings = read("../../data/listings.json");
const region = read("../../data/region.json");

/** The original gave the surroundings of a home in words. */
const worded: Parameters<typeof captureEngine>[0] = (data) => {
  const engine = createEngine(data);
  return { ...engine, around: (...given: Parameters<typeof engine.around>) => engine.around(...given).map(sayReason) };
};

test("the engine answers as recorded", () => {
  expect(captureEngine(worded, TOOLS, { ...region, listings })).toEqual(read("./engine.json"));
});

/** The original kept every home's plan in one module. This gives the new functions the same shape. */
const rooms = read("../../data/rooms.json");
const plans = {
  useRooms: () => {},
  assignPlans: (homes: Listing[]) => new Map(homes.map((home) => [home.id, createPlan(home, rooms[home.id])])),
  planSVG: (_: Listing, plan: Plan) => drawPlan(plan),
  planModel: (_: Listing, plan: Plan) => modelOf(plan),
};

test("all 1,500 floor plans are drawn and modelled as recorded", () => {
  expect(capturePlans(plans, listings, rooms)).toEqual(read("./plans.json"));
});

test("the 3D geometry of every tenth home is as recorded, to the vertex", () => {
  expect(captureHouses(plans, { buildHome }, listings, rooms)).toEqual(read("./houses.json"));
});
