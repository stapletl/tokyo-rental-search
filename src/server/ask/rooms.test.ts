import { expect, it } from "vitest";
import type { Layout, SearchArgs } from "~/domain/engine/index.ts";
import { settleRooms } from "./rooms.ts";

const KNOWN: Layout[] = ["1R", "1K", "1DK", "1LDK", "2LDK", "3LDK", "4LDK"];

it.each<[string, SearchArgs, SearchArgs]>([
  // No layout written: bedrooms
  ["a studio in Ota", { layouts: ["1R", "1K"] }, { max_bedrooms: 0 }],
  ["a studio in Ota", { layouts: ["1R"], max_bedrooms: 0 }, { max_bedrooms: 0 }],
  ["one bedroom, max 185k", { layouts: ["1LDK"] }, { min_bedrooms: 1 }],
  ["one bedroom", { layouts: ["1LDK"], min_bedrooms: 1, max_bedrooms: 1 }, { min_bedrooms: 1, max_bedrooms: 1 }],
  ["two bedrooms", { min_bedrooms: 2 }, { min_bedrooms: 2 }],
  ["2DK", { layouts: ["2LDK"] }, { min_bedrooms: 2 }],
  ["1 room, 5 km from the sea", {}, {}],
  // A layout written: that layout
  ["３ＬＤＫ、駐車場付き", { min_bedrooms: 3 }, { layouts: ["3LDK"] }],
  ["a 2 ldk", { min_bedrooms: 2, max_bedrooms: 2 }, { layouts: ["2LDK"] }],
  ["1K", { max_bedrooms: 0 }, { layouts: ["1K"] }],
  ["3LDK", { layouts: ["3LDK"], min_bedrooms: 3 }, { layouts: ["3LDK"] }],
  ["2LDK or 3LDK", { min_bedrooms: 2 }, { layouts: ["2LDK", "3LDK"] }],
  // Open to more, or not clear: as the model has it
  ["1LDK以上", { min_bedrooms: 1 }, { min_bedrooms: 1 }],
  ["2LDK or bigger", { min_bedrooms: 2 }, { min_bedrooms: 2 }],
  ["at least a 2LDK", { min_bedrooms: 2 }, { min_bedrooms: 2 }],
  ["2LDK～3LDK", { layouts: ["2LDK", "3LDK"] }, { layouts: ["2LDK", "3LDK"] }],
  ["not a 1K, two bedrooms", { min_bedrooms: 2 }, { min_bedrooms: 2 }],
  ["1Kより広い部屋", { min_bedrooms: 1 }, { min_bedrooms: 1 }],
])("%s: %j is %j", (question, given, right) => {
  expect(settleRooms(question, given, KNOWN)).toEqual(right);
});
