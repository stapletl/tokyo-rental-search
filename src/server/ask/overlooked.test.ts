import { expect, it } from "vitest";
import type { SearchArgs } from "~/domain/engine/index.ts";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import { CASES, UNSEEN } from "../../../scripts/models/cases.ts";
import { FEATURE_WORDS, overlooked } from "./overlooked.ts";

it("knows every feature a home can have", async () => {
  const { options } = await loadCatalogue();
  expect(Object.keys(FEATURE_WORDS).sort()).toEqual([...options.features].sort());
});
it.each(
  [...CASES, ...UNSEEN].flatMap(({ ask, want, wishes = [] }) =>
    [want ?? []].flat().map((right): [string, SearchArgs] => [ask, { ...right, prefer: Object.fromEntries(wishes.map((w) => [w, 5])) }]),
  ),
)("has nothing to say about the right filters for: %s", (ask, right) => {
  expect(overlooked(ask, right)).toEqual([]);
});
it.each<[string, SearchArgs, string[]]>([
  ["犬OK、庭付きの一戸建て", { pet: "dog", home_types: ["house"] }, ["garden"]],
  ["ウォークインクロゼットのある部屋", {}, ["walk-in closet"]],
  ["ウォークインクローゼットのある部屋", {}, ["walk-in closet"]],
  ["¥100,000 to ¥140,000", { min_monthly: 100_000 }, ["140000 yen"]],
  ["１２．５万円以下、駅まで８分", {}, ["125000 yen", "8 minutes"]],
  ["under 90k, 30 sqm, bike parking", { parking: true }, ["90000 yen", "30 m2", "bike parking"]],
  ["Bring my cats, no key money", {}, ["a cat", "no key money"]],
  ["I don't need parking, no garden, unfurnished, near a kindergarten", {}, []],
  ["near shops, and quiet", { prefer: { quiet: 5 } }, ["shopping"]],
  ["parks rather than cafés", { prefer: { green: 5 } }, []],
  ["an old neighbourhood, near parks", { prefer: { "old-town": 4 } }, ["green"]],
  ["near Yoyogi Park, with a car park, 公園通り", { near: { lat: 35.67, lng: 139.69, km: 1 } }, []],
  ["20 minutes on foot from Yoyogi Park", { near: { lat: 35.67, lng: 139.69, km: 1.25 } }, []],
  ["pet friendly, with a good view", {}, ["a pet", "view"]],
  ["ペット可、眺めのいい部屋", { pet: "any" }, ["view"]],
  ["pet-free building, I don't have pets, a great view of the river", {}, []],
  ["ペット不可でも大丈夫", {}, []],
  ["two-storey house in Saitama", { two_floors: true }, ["a house"]],
  ["一軒家、水辺", {}, ["a house", "riverside"]],
  ["house hunting, a flat or house, a house or flat, moving house, no house shares, a townhouse", {}, []],
  ["a flat near the water", { prefer: { riverside: 4 } }, []],
  ["one bedroom near the water", { min_bedrooms: 1 }, ["riverside"]],
  ["a big place", {}, []],
  ["on the Tokyu Toyoko Line, second floor or higher, with A/C", {}, ["a train line", "a lowest floor", "air conditioning"]],
  ["田園都市線沿線、2階以上、エアコン付き", { min_floor: 2 }, ["a train line", "air conditioning"]],
  ["not on the ground floor, 25 to 40 m2", { min_size_m2: 25 }, ["40 m2", "a lowest floor"]],
  ["not near a railway line, something along the lines of a loft, second floor, on the same line", {}, []],
  ["built since 2010, moving on 2027-03-01, phone 2", {}, []],
])("%s, as %j, leaves out %j", (ask, args, missed) => {
  expect(overlooked(ask, args)).toEqual(missed);
});
