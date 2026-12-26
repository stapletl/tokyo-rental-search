import { beforeAll, describe, expect, it } from "vitest";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import type { Engine, SearchArgs } from "./index.ts";

let engine: Engine;
beforeAll(async () => {
  ({ engine } = await loadCatalogue());
});
const near = (args: SearchArgs, most = 6) => {
  const { passed, nearMisses } = engine.match(args);
  expect(passed).toBe(0);
  return nearMisses?.(most) ?? expect.fail("no near misses");
};

describe("the homes that come closest", () => {
  const view: SearchArgs = { prefer: { quiet: 5 }, pet: "dog", features: ["sea or river view"], min_bedrooms: 1, max_monthly: 200_000 };
  it("are only looked for when none match", () => {
    expect(engine.match({ pet: "dog" }).nearMisses).toBeUndefined();
  });
  it("say what they miss, which is true, and nothing else", () => {
    for (const { home, missing } of near(view, 40)) {
      expect(missing).toEqual([
        ...(home.pets.includes("dog") ? [] : ["pet"]),
        ...(home.features.includes("sea or river view") ? [] : ["features:sea or river view"]),
        ...(home.bedrooms ? [] : ["min_bedrooms"]),
        ...(engine.monthly(home) <= 200_000 ? [] : ["max_monthly"]),
      ]);
    }
  });
  it("take turns, so the first ones show every compromise", () => {
    const kinds = near(view).map((x) => x.missing.join());
    expect(new Set(kinds.slice(0, 3))).toEqual(new Set(["features:sea or river view", "pet", "min_bedrooms"]));
    // The quiet one with a view that takes a cat, but no dog.
    expect(near(view).map((x) => x.home.id)).toContain("TR-2151");
  });
  it("name one feature of several", () => {
    const [first] = near({ pet: "dog", features: ["sea or river view", "elevator"], min_bedrooms: 2 });
    expect(first.missing).toEqual(["features:sea or river view"]);
  });
  it("stay in the place that was named, if they can, and otherwise close to it", () => {
    const shibuya = near({ areas: ["Shibuya"], min_bedrooms: 2, pet: "dog", max_monthly: 300_000 });
    expect(shibuya[0].home.ward).toBe("Shibuya");
    const elsewhere = shibuya.find((x) => x.missing.includes("areas"));
    const station = engine.station("Shibuya");
    expect(engine.trip(elsewhere?.home ?? expect.fail("none elsewhere"), station).minutes).toBeLessThan(45);
  });
  it("are barely over a limit, not far over it", () => {
    const [first] = near({ areas: ["Minato"], max_monthly: 40_000 }).filter((x) => x.missing[0] === "max_monthly");
    const rents = engine.match({ areas: ["Minato"], sort: "monthly_low" }).hits.map(engine.monthly);
    expect(engine.monthly(first.home)).toBe(rents[0]);
  });
  it("are none when a home would miss everything", () => {
    expect(near({ near: { lat: 35.0, lng: 139.0, km: 1 } })).toEqual([]);
  });
});

describe("a good view", () => {
  it("goes by the floor, with the sea or a river first, and rules nothing out", () => {
    const { hits, passed } = engine.match({ prefer: { view: 5 } }, true);
    expect(passed).toBe(1500);
    const score = (i: number) => engine.match({ prefer: { view: 5 } }, true).fits?.get(hits[i].id) ?? 0;
    expect(score(0)).toBe(100);
    expect(score(1499)).toBe(0);
    expect(hits[1499].floor).toBe(1);
  });
  it("is explained on every home", () => {
    const why = (id: string) => engine.reasonsFor(engine.home(id) ?? expect.fail(id), { prefer: { view: 5 } });
    expect(why("TR-2151")).toEqual([{ kind: "view" }]);
    const [high, low] = [true, false].map((up) => engine.match({}).hits.find((l) => !l.features.includes("sea or river view") && (up ? l.floor === 6 : l.floor === 5)));
    expect(why(high?.id ?? "")).toEqual([{ kind: "high floor", floor: 6 }]);
    expect(why(low?.id ?? "")).toEqual([{ kind: "not high" }]);
  });
});

it("any pet is a home that takes a cat, a small dog or both", () => {
  const count = (pet: SearchArgs["pet"]) => engine.match({ pet }).passed;
  expect([count("cat"), count("dog"), count("any")]).toEqual([285, 294, 368]);
});
