import { describe, expect, it } from "vitest";
import type { SearchArgs } from "~/domain/engine/index.ts";
import { firstState, reduce } from "./state.ts";

const SHAPE: NonNullable<SearchArgs["map_shape"]> = [
  [139.6, 35.6],
  [139.7, 35.6],
  [139.7, 35.7],
];
const BOX: NonNullable<SearchArgs["map_area"]> = [139.6, 35.6, 139.7, 35.7];
const start = (args: SearchArgs) => firstState(args, "");

describe("undo", () => {
  it("brings back what Clear all wiped, and that it came from words", () => {
    const args: SearchArgs = { pet: "cat", prefer: { quiet: 5 }, sort: "newest" };
    const cleared = reduce({ ...start(args), fromWords: { uncovered: ["gym"] } }, { type: "clear" });
    expect(cleared).toMatchObject({ args: {}, fromWords: null, undo: { why: "cleared" } });
    expect(reduce(cleared, { type: "undo" })).toMatchObject({ args, fromWords: { uncovered: ["gym"] }, undo: null });
  });

  it("is not offered when there was nothing to clear, nor after the next change", () => {
    expect(reduce(start({}), { type: "clear" }).undo).toBeNull();
    const cleared = reduce(start({ pet: "cat" }), { type: "clear" });
    expect(reduce(cleared, { type: "pin", id: "TR-1001" }).undo).not.toBeNull();
    expect(reduce(cleared, { type: "filter", args: { parking: true } }).undo).toBeNull();
  });

  it.each<[string, SearchArgs, SearchArgs, string | undefined]>([
    ["an area drawn over a city", { areas: ["Yokohama"] }, { map_shape: SHAPE }, "replaced"],
    ["the view over a drawn area", { map_shape: SHAPE }, { map_area: BOX }, "replaced"],
    ["a drawn area that is cleared", { map_shape: SHAPE }, {}, "cleared"],
    ["the first area", { pet: "cat" }, { pet: "cat", map_shape: SHAPE }, undefined],
    ["the view over an earlier view", { map_area: BOX }, { map_area: BOX }, undefined],
  ])("on the map: %s", (_, from, to, why) => {
    expect(reduce(start(from), { type: "place", args: to }).undo?.why).toBe(why);
  });
});
