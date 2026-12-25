import { describe, expect, it } from "vitest";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import { EXAMPLES } from "~/features/search/examples.ts";
import { about as english } from "~/i18n/en/about.ts";
import { wordsIn } from "~/i18n/index.ts";
import { about as japanese } from "~/i18n/ja/about.ts";
import { overlooked } from "~/server/ask/overlooked.ts";
import { argsOf, FORGOTTEN, found, REQUESTS } from "./found.ts";
import saved from "./pictures/found.json";

const requests = Object.entries(REQUESTS) as [keyof typeof REQUESTS, (typeof REQUESTS)["cat"]][];

describe("the diagram on the About page", () => {
  it("shows what the search engine finds. If not, run scripts/about/pictures.mts", async () => {
    const { engine, region, listings } = await loadCatalogue();
    expect(saved).toEqual(found(engine, region, listings));
  });

  it.each(requests)("applies all filters of the example: %s", (_, request) => {
    expect(argsOf(request, request.steps.flat())).toEqual(EXAMPLES[request.example]);
  });

  it("treats quiet and near the water as the AI is told to: as wishes, which rule no home out", () => {
    expect(EXAMPLES.filter(({ vibes }) => vibes)).toEqual([]);
  });

  it("forgets the cat last, so that the homes it takes out are the wrong ones", () => {
    expect(REQUESTS.cat.steps.at(-1)).toEqual([FORGOTTEN]);
  });

  it.each([
    ["en", english, " "],
    ["ja", japanese, ""],
  ] as const)("cuts up the example searches as they are in %s", async (locale, { search }, space) => {
    const { engine } = await loadCatalogue();
    for (const [name, { example, steps }] of requests) {
      const wishes = search.wishes[name];
      expect(wishes.map(([words]) => words).join(space)).toBe(wordsIn(locale).page.examples[example].question);
      expect(wishes.flatMap(([, ...filters]) => filters).sort()).toEqual(steps.flat().sort());
    }
    expect(search.wishes.cat.find(([, filter]) => filter === FORGOTTEN)?.[0]).toContain(search.forgotten.words);
    if (locale === "en") return;
    for (const [name, shown] of Object.entries(search.stations)) expect(shown).toBe(engine.japanese.station(name));
    for (const [name, shown] of Object.entries(search.areas)) expect(shown).toBe(engine.japanese.area(name));
  });

  it.each(["en", "ja"] as const)("ticks only what the server would have noticed in %s", (locale) => {
    for (const [, request] of requests) {
      const { question } = wordsIn(locale).page.examples[request.example];
      const all = request.steps.flat();
      expect(overlooked(question, EXAMPLES[request.example])).toEqual([]);
      const noticed = all.filter(
        (left) =>
          overlooked(
            question,
            argsOf(
              request,
              all.filter((key) => key !== left),
            ),
          ).length,
      );
      expect(noticed.sort()).toEqual([...request.plain].sort());
    }
  });
});
