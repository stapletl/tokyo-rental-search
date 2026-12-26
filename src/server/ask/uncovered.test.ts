import { expect, it } from "vitest";
import type { SearchArgs } from "~/domain/engine/index.ts";
import { uncovered, withFeatures } from "./uncovered.ts";

it.each<[string, string, unknown, string[]]>([
  ["as it was typed", "Near a GYM, with an  Oven", ["gym", "oven"], ["GYM", "Oven"]],
  ["without what leads up to it", "with a private  garage door", ["with a private garage door."], ["private  garage door"]],
  ["in Japanese, also right beside a letter", "2LDKジム付き、サウナ", ["ジム", "サウナ。"], ["ジム", "サウナ"]],
  ["whichever apostrophe it has", "a chef’s kitchen", ["chef's kitchen"], ["chef’s kitchen"]],
  ["not what isn't there", "a flat with a sauna", ["pool", "<b>sauna</b>", "flat with a jacuzzi"], []],
  ["not a part of another word", "I do gymnastics", ["gym"], []],
  ["not signs that mean something in a pattern", "a flat (any)", [".*", "(any)", "[a-z]+"], ["any"]],
  ["not half of the request", "somewhere with a very large kitchen that has room for ten people", ["very large kitchen that has room for ten people"], []],
  ["each only once, and three at most", "gym in the building, pool, sauna, bar", ["gym in the building", "gym", "pool", "sauna", "bar"], ["gym in the building", "pool", "sauna"]],
  ["whatever the model sends", "a gym", "gym", ["gym"]],
  ["whatever else it sends", "a gym", [null, 4, { gym: true }], []],
])("quotes %s", (_, typed, not_covered, right) => {
  expect(uncovered(typed, { not_covered }, {})).toEqual(right);
});

it("leaves out what can be filtered by after all", () => {
  const args: SearchArgs = { pet: "any", prefer: { quiet: 5 }, max_monthly: 150_000, features: ["balcony"] };
  const typed = "quiet, pet friendly, balcony, under ¥150,000, elevator, gym, bakery 5 minutes away";
  expect(uncovered(typed, { not_covered: typed.split(", ") }, args)).toEqual(["gym", "bakery 5 minutes away"]);
  expect(uncovered("a gym", undefined, {})).toEqual([]);
});

it("doesn't quote a big place when the filters have its size", () => {
  const typed = "Big place for a band, 80 square meters minimum, with a big garage";
  const input = { not_covered: ["Big place for a band", "big garage"] };
  expect(uncovered(typed, input, { min_size_m2: 80 })).toEqual(["big garage"]);
  expect(uncovered(typed, input, { prefer: { spacious: 4 } })).toEqual(["big garage"]);
});

it("sets a feature that the model says no filter covers", () => {
  const typed = "中野区、バストイレ別、サウナ付き";
  expect(withFeatures(typed, { not_covered: ["バストイレ別", "サウナ"] }, { areas: ["Nakano"] })).toEqual({ areas: ["Nakano"], features: ["separate bath and toilet"] });
  expect(withFeatures("an elevator and a balcony", { not_covered: ["elevator", "balcony"] }, { features: ["balcony"] })).toEqual({ features: ["balcony", "elevator"] });
  // Not what they don't want, nor what they never said.
  expect(withFeatures("a flat, no balcony", { not_covered: ["balcony", "garden"] }, {})).toEqual({});
  expect(withFeatures("a flat", undefined, { pet: "cat" })).toEqual({ pet: "cat" });
});
