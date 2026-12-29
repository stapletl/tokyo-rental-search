import { describe, expect, it } from "vitest";
import type { SearchArgs } from "~/domain/engine/index.ts";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import { firstState, reduce } from "~/features/search/state.ts";
import { languageFor } from "~/i18n/index.ts";
import { briefOf } from "./brief.ts";

const args: SearchArgs = { pet: "cat", max_monthly: 200_000, prefer: { short_commute: 3, quiet: 5 }, sort: "newest" };
const inEnglish = async () => languageFor("en", (await loadCatalogue()).engine);
const asked = reduce(firstState(null, ""), { type: "asking", question: "a quiet place for my cat, with a gym", notice: "" });

describe("the brief for staff", () => {
  it("has the filters and wishes by their names, the heaviest wish first, and what no filter covers", async () => {
    const state = reduce(asked, { type: "read", args, uncovered: ["with a gym"] });
    expect(briefOf(state, 1, await inEnglish())).toEqual({
      said: "a quiet place for my cat, with a gym",
      wants: ["Cat allowed", "Up to ¥200,000/month"],
      matters: ["Quiet", "Short commute"],
      open: ["with a gym"],
    });
  });

  it("no longer quotes what was typed once a filter has changed", async () => {
    const state = reduce(reduce(asked, { type: "read", args, uncovered: ["with a gym"] }), { type: "filter", args: { pet: "dog" } });
    expect(briefOf(state, 0, await inEnglish())).toEqual({ wants: ["Small dog allowed"], matters: [], open: [] });
  });

  it("leaves the filters of the search before out of a question that none of them answers, but not out of a viewing", async () => {
    const before = reduce(firstState({ pet: "cat" }, ""), { type: "asking", question: "a gym", notice: "" });
    const state = reduce(before, { type: "failed", notice: "", unanswered: ["a gym"] });
    expect(briefOf(state, 0, await inEnglish())).toEqual({ said: "a gym", wants: [], matters: [], open: ["a gym"] });
    expect(briefOf(state, 1, await inEnglish())).toMatchObject({ wants: ["Cat allowed"], open: [] });
    expect(reduce(state, { type: "filter", args: { pet: "dog" } }).unanswered).toBeNull();
  });
});
