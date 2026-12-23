// The engine, the floor plans and the 3D geometry must give exactly what the original artifact gave.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { createEngine, TOOLS } from "../../src/domain/engine/index.ts";
import { captureEngine } from "./capture.ts";

const read = (file: string) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const listings = read("../../data/listings.json");
const region = read("../../data/region.json");

test("the engine answers as recorded", () => {
  expect(captureEngine(createEngine, TOOLS, { ...region, listings })).toEqual(read("./engine.json"));
});
