import { beforeAll, describe, expect, it, vi } from "vitest";
import { type Catalogue, loadCatalogue } from "~/features/data/catalogue.ts";
import { fakeBinding } from "../../tests/support/fakeModel.ts";
import { CASES } from "./cases.ts";
import { compare, mistakes, report } from "./compare.ts";

let catalogue: Catalogue;
beforeAll(async () => {
  catalogue = await loadCatalogue();
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("comparing models", () => {
  it("has requests whose own answers pass", () => {
    for (const one of CASES)
      for (const want of [one.want].flat()) {
        const prefer = Object.fromEntries((one.wishes ?? []).map((w) => [w, 5]));
        expect(mistakes(one, [["search_listings", { ...want, prefer }]], catalogue.engine), one.ask).toEqual([]);
      }
  });
  it("names what is missing, wrong or added", () => {
    const one = { ask: "", want: { areas: ["Shibuya"], pet: "dog" as const }, wishes: ["quiet" as const] };
    expect(mistakes(one, [["search_listings", { areas: ["shibuya"], pet: "cat", parking: true }]], catalogue.engine)).toEqual([
      'pet: "cat", not "dog"',
      "parking: true, not asked for",
      "missed the wish: quiet",
    ]);
    expect(mistakes(one, [], catalogue.engine)).toEqual(["did not search"]);
  });
  it("runs them the way the site does", async () => {
    const cases = [
      { ask: '{"pet":"dog"}', want: { pet: "dog" as const } },
      { ask: '{"pet":"cat"}', want: { pet: "dog" as const } },
    ];
    const outcomes = await compare("@cf/zai-org/glm-4.7-flash", { binding: fakeBinding() }, cases);
    expect(outcomes.map((o) => o.wrong)).toEqual([[], ['pet: "cat", not "dog"']]);
    expect(outcomes[0]).toMatchObject({ tokensIn: 3000, tokensOut: 300 });
    expect(report("x", outcomes)).toContain("x: 1 of 2 right");
  });
});
