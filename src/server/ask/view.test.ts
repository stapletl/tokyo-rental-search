import { expect, it } from "vitest";
import type { SearchArgs } from "~/domain/engine/index.ts";
import { settleView } from "./view.ts";

const WATER = "sea or river view";
it.each<[string, SearchArgs, SearchArgs]>([
  ["quiet, with a good view", { features: [WATER], prefer: { quiet: 5 } }, { prefer: { quiet: 5, view: 4 } }],
  ["a balcony and nice views", { features: ["balcony", WATER] }, { features: ["balcony"], prefer: { view: 4 } }],
  ["眺めのいい部屋", { features: [WATER], prefer: { view: 5 } }, { prefer: { view: 5 } }],
  // They name the water
  ["a view of the bay", { features: [WATER] }, { features: [WATER] }],
  ["海が見える、眺めのいい部屋", { features: [WATER] }, { features: [WATER] }],
  ["riverside, with a view", { features: [WATER] }, { features: [WATER] }],
  // Near the water is not a view of it
  ["one-bedroom near the water", { prefer: { view: 5 } }, { prefer: { riverside: 5 } }],
  ["川沿いの静かな部屋", { prefer: { quiet: 4, view: 3 } }, { prefer: { quiet: 4, riverside: 3 } }],
  ["near the river", { prefer: { view: 3, riverside: 5 } }, { prefer: { riverside: 5 } }],
  ["near the water, with a view", { prefer: { view: 5 } }, { prefer: { view: 5 } }],
  ["near the water, on a high floor", { prefer: { view: 5 } }, { prefer: { view: 5 } }],
  ["a one-bedroom near the water", { features: [WATER] }, { prefer: { riverside: 5 } }],
  ["水辺で、エレベーター付き", { features: ["elevator", WATER], prefer: { riverside: 3 } }, { features: ["elevator"], prefer: { riverside: 3 } }],
  ["near the river, with an elevator", { features: ["elevator"] }, { features: ["elevator"] }],
  ["near the river, and I want to see it", { features: [WATER] }, { features: [WATER] }],
  ["川沿いで、川が見える部屋", { features: [WATER] }, { features: [WATER] }],
  // Not for this to judge
  ["con vistas al mar", { features: [WATER] }, { features: [WATER] }],
  ["a good view", { features: ["balcony"], prefer: { view: 5 } }, { features: ["balcony"], prefer: { view: 5 } }],
])("%s: %j is %j", (question, given, right) => {
  expect(settleView(question, given)).toEqual(right);
});
