import { describe, expect, it } from "vitest";
import { TOOLS } from "~/domain/engine/index.ts";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import { staff as english } from "~/i18n/en/staff.ts";
import { wordsIn } from "~/i18n/index.ts";
import { staff as japanese } from "~/i18n/ja/staff.ts";
import { runSearch } from "./desk.ts";
import { EMMA } from "./emma.ts";
import type { Item, Scene } from "./scenes.ts";

const inEnglish = english(wordsIn("en").format);
const inJapanese = japanese(wordsIn("ja").format);
const PAGES = [
  ["en", inEnglish],
  ["ja", inJapanese],
] as const;

describe("the staff page", () => {
  it("searches over MCP, and gets what the engine says", async () => {
    const { engine } = await loadCatalogue();
    const { sent, received, plans } = await runSearch("en");
    expect(sent.arguments).toEqual({ ...EMMA, limit: 3 });
    expect(received).toEqual(engine.call("search_listings", { ...EMMA, limit: 3 }));
    for (const plan of plans) expect(plan).toMatch(/^<svg/);
  });

  it.each(PAGES)("tells a story in %s about the homes that the search really finds", async (locale, { scenes }) => {
    const { received, lang } = await runSearch(locale);
    // The words of the first scene: seven homes, all quiet, one free from 1 March and the others in January.
    expect(received.total_matches).toBe(7);
    expect(received.results.map((home) => [home.building, home.available_from.slice(5)])).toEqual([
      ["Clay Whistle Heights", "03-01"],
      ["Drifting Cloud Gardens", "01-05"],
      ["Lost Mitten Corner", "01-15"],
    ]);
    for (const home of received.results) expect(home.scores.quiet).toBeGreaterThan(7);
    const viewings = (scenes[1].shows as Item[]).map(({ title }) => title);
    expect(viewings.sort()).toEqual(received.results.map((home) => lang.names.building(home.building)).sort());
  });

  it("uses the same tools in both languages, and calls only a real one real", () => {
    const shape = (scenes: Scene[]) => scenes.map(({ calls, approve }) => [...calls.map(([tool, , system]) => `${tool} ${system}`), `${approve.tool} ${approve.system}`]);
    expect(shape(inJapanese.scenes)).toEqual(shape(inEnglish.scenes));
    const real = TOOLS.map(({ name }) => name as string);
    for (const { calls } of inEnglish.scenes) for (const [tool, , system] of calls) expect([tool, system === "homes"]).toEqual([tool, real.includes(tool)]);
  });
});
