import { describe, expect, it } from "vitest";
import type { Listing } from "~/domain/engine/index.ts";
import { createPlan, modelOf, type RoomRecords } from "~/domain/plans/index.ts";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import { EXAMPLES } from "~/features/search/examples.ts";
import { buildHome, WALL } from "~/features/viewer3d/model/index.ts";
import { about as english } from "~/i18n/en/about.ts";
import { wordsIn } from "~/i18n/index.ts";
import { about as japanese } from "~/i18n/ja/about.ts";
import { overlooked } from "~/server/ask/overlooked.ts";
import listings from "../../../data/listings.json" with { type: "json" };
import rooms from "../../../data/rooms.json" with { type: "json" };
import { argsOf, FORGOTTEN, found, HOME, REQUESTS } from "./found.ts";
import saved from "./pictures/found.json";
import { spotOf } from "./spot.ts";
import { washerOf } from "./washer.ts";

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
    ["en", "yen", english, " "],
    ["en", "usd", english, " "],
    ["ja", "yen", japanese, ""],
    ["ja", "usd", japanese, ""],
  ] as const)("cuts up the example searches as they are in %s and %s", async (locale, currency, about, space) => {
    const { engine } = await loadCatalogue();
    const { page, format } = wordsIn(locale, currency);
    const { search } = about(format);
    for (const [name, { example, steps }] of requests) {
      const wishes = search.wishes[name];
      expect(wishes.map(([words]) => words).join(space)).toBe(page.examples[example].question);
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

describe("how the home on the About page is made", () => {
  const home = (listings as unknown as Listing[]).find(({ id }) => id === HOME) as Listing;
  const plan = createPlan(home, (rooms as unknown as RoomRecords)[HOME]);
  const words = [english(wordsIn("en").format), japanese(wordsIn("ja").format)].map(({ making }) => making.parts.map(([, how]) => how));

  it("is a template made larger, to the size that the words give", () => {
    expect(plan.scale[0] * plan.scale[1]).toBeGreaterThan(1.1);
    for (const [template] of words) expect(template).toContain(`${Math.round(home.size_m2)}`);
  });

  it("has a washing machine that moved out of the way of a door. If not, change the picture and the words", () => {
    expect(washerOf(plan)).not.toBeNull();
  });

  it("has walls as high and as many triangles as the words say", () => {
    const [{ solid }] = buildHome(modelOf(plan)).floors;
    const triangles = Math.round(solid.idx.length / 3 / 10_000);
    const [en, ja] = words;
    for (const how of [en, ja]) expect(how[3]).toContain(`${WALL}`);
    expect(en[4]).toContain(`${triangles}0,000`);
    expect(ja[4]).toContain(`${triangles}万`);
  });

  it("has a living room whose photo was picked from as many views as the words say, from eye level", () => {
    const { views, spot } = spotOf(plan);
    for (const how of words) expect(how[6]).toContain(`${Math.round(views / 1000)},000`);
    expect(spot.from[1]).toBeGreaterThan(1.4);
    expect(spot.from[1]).toBeLessThan(1.6);
  });
});
