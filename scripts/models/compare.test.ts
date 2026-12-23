import { beforeAll, describe, expect, it, vi } from "vitest";
import { type Catalogue, loadCatalogue } from "~/features/data/catalogue.ts";
import { EXAMPLES } from "~/server/ask/brief.ts";
import { readFilters } from "~/server/ask/tools.ts";
import { fakeBinding } from "../../tests/support/fakeModel.ts";
import { CASES, UNSEEN, VIEW } from "./cases.ts";
import { compare, mistakes, report } from "./compare.ts";

let catalogue: Catalogue;
beforeAll(async () => {
  catalogue = await loadCatalogue();
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("comparing models", () => {
  it("has requests whose own answers pass", () => {
    for (const one of [...CASES, ...UNSEEN])
      for (const want of [one.want].flat()) {
        const prefer = Object.fromEntries((one.wishes ?? []).map((w) => [w, 5]));
        expect(mistakes(one, want && { ...want, prefer }, catalogue.engine), one.ask).toEqual([]);
      }
  });
  it("asks nothing that the prompt gives as an example", () => {
    const asked = [...CASES, ...UNSEEN].map((c) => c.ask);
    for (const [request, filters] of EXAMPLES) {
      expect(asked).not.toContain(request);
      expect(Object.keys(readFilters(catalogue, filters, { question: request, shape: null, view: VIEW })), request).toHaveLength(Object.keys(filters).length);
    }
  });
  it("names what is missing, wrong or added", () => {
    const one = { ask: "", want: { areas: ["Shibuya"], pet: "dog" as const }, wishes: ["quiet" as const] };
    expect(mistakes(one, { areas: ["shibuya"], pet: "cat", parking: true }, catalogue.engine)).toEqual([
      'pet: "cat", not "dog"',
      "parking: true, not asked for",
      "missed the wish: quiet",
    ]);
    expect(mistakes(one, null, catalogue.engine)).toEqual(["found no filters in it"]);
    expect(mistakes({ ask: "", want: null }, { pet: "cat" }, catalogue.engine)).toEqual(['found filters in it: {"pet":"cat"}']);
  });
  it("runs them the way the site does", async () => {
    const cases = [
      { ask: '{"pet":"dog"}', want: { pet: "dog" as const } },
      { ask: '{"pet":"cat"}', want: { pet: "dog" as const } },
    ];
    const outcomes = await compare("@cf/zai-org/glm-4.7-flash", { binding: fakeBinding() }, { cases });
    expect(outcomes.map((o) => o.wrong)).toEqual([[], ['pet: "cat", not "dog"']]);
    expect(outcomes[0]).toMatchObject({ tokensIn: 1000, tokensOut: 100, rounds: 1 });
    expect(outcomes[0].waited).toBeLessThanOrEqual(outcomes[0].seconds);
    expect(report("x", outcomes)).toContain("x: 1 of 2 right");
    expect(report("x", outcomes)).toMatch(/slow: [\d.]+ s, [\d.]+ before the first word/);
  });
});
