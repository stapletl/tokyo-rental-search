import { describe, expect, it } from "vitest";
import { TOOLS } from "~/domain/engine/index.ts";
import { briefOf } from "~/features/brief/brief.ts";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import { staff as english } from "~/i18n/en/staff.ts";
import { languageFor, wordsIn } from "~/i18n/index.ts";
import { staff as japanese } from "~/i18n/ja/staff.ts";
import { EMMA, IN_SHIBUYA, NEAR_SHIBUYA, NEW_HOME } from "./asks.ts";
import { askHomes } from "./desk.ts";
import { exchanges } from "./exchanges.ts";
import { INQUIRIES, type Item, type Scene } from "./scenes.ts";

const inEnglish = english(wordsIn("en").format);
const inJapanese = japanese(wordsIn("ja").format);
const PAGES = [
  ["en", inEnglish],
  ["ja", inJapanese],
] as const;
const chat = (scenes: Scene[], id: Scene["id"]) => scenes.find((scene) => scene.id === id) as Scene;

describe("the staff page", () => {
  it("asks over MCP, and gets what the engine says", async () => {
    const { engine } = await loadCatalogue();
    const { calls, plans } = await askHomes("en");
    expect(calls.sales[0].sent.arguments).toEqual({ ...EMMA, limit: 3 });
    expect(calls.sales[0].received).toEqual(engine.call("search_listings", { ...EMMA, limit: 3 }));
    expect(calls.listings[0].received).toEqual(engine.call("get_listing", { id: NEW_HOME }));
    expect(calls.marketing.map(({ sent }) => sent.arguments)).toEqual([
      { ...IN_SHIBUYA, limit: 3 },
      { ...NEAR_SHIBUYA, limit: 3 },
    ]);
    for (const plan of plans) expect(plan).toMatch(/^<svg/);
  });

  it("has the homes in the sales chat that the search really finds", async () => {
    const [{ received }] = (await askHomes("en")).calls.sales;
    // The words of the chat: seven homes, one free from 1 March and the others in January.
    expect(received.total_matches).toBe(7);
    expect(received.results.map((home) => [home.building, home.available_from.slice(5)])).toEqual([
      ["Clay Whistle Heights", "03-01"],
      ["Drifting Cloud Gardens", "01-05"],
      ["Lost Mitten Corner", "01-15"],
    ]);
    for (const home of received.results) expect(home.scores.quiet).toBeGreaterThan(7);
  });

  it.each(PAGES)("shows in %s the brief that the search page would make of that request", async (locale, { scenes }) => {
    const lang = languageFor(locale, (await loadCatalogue()).engine);
    const { said, open, ...rest } = chat(scenes, "sales").brief as NonNullable<Scene["brief"]>;
    const made = briefOf({ args: EMMA, question: said as string, fromWords: { uncovered: open }, unanswered: null }, 0, lang);
    expect({ said, open, ...rest }).toEqual(made);
    for (const words of open) expect(said).toContain(words);
  });

  it("writes an ad with the facts of the home", async () => {
    const [{ received: home }] = (await askHomes("en")).calls.listings;
    expect(home).toMatchObject({
      building: "Winter Orange Park Residence",
      layout: "1DK",
      year_built: 2024,
      furnished: true,
      pets: "small dog or cat",
      station: "Fuchu",
      walk_minutes: 5,
    });
  });

  it("counts in the marketing chat what the engine counts", async () => {
    const { engine } = await loadCatalogue();
    const [inside, near] = (await askHomes("en")).calls.marketing;
    const inSetagaya = engine.call("search_listings", { ...NEAR_SHIBUYA, areas: ["Setagaya"] }) as { total_matches: number };
    expect([inside.received.total_matches, near.received.total_matches, inSetagaya.total_matches]).toEqual([0, 11, 3]);
    for (const [, { scenes }] of PAGES) expect((chat(scenes, "marketing").shows as Item[])[1].note).toMatch(/11.*3/);
  });

  it("says about the sources only what their numbers say", () => {
    // Friends and our guides come first by share, and listing sites by number.
    const shares = Object.values(INQUIRIES).map(({ inquiries, contracts }) => contracts / inquiries);
    expect(shares).toEqual(shares.toSorted((a, b) => b - a));
    expect(Object.keys(INQUIRIES).slice(0, 2)).toEqual(["friends", "guides"]);
    expect(Math.max(...Object.values(INQUIRIES).map(({ inquiries }) => inquiries))).toBe(INQUIRIES.listingSites.inquiries);
  });

  it.each(PAGES)("can open every call in %s, and what is an example agrees with the homes", async (locale, { scenes }) => {
    const found = await askHomes(locale);
    for (const scene of scenes) {
      const opened = exchanges(scene, found);
      expect(Object.keys(opened).sort()).toEqual(scene.calls.map(([tool]) => tool).sort());
      for (const [tool, calls] of Object.entries(opened)) for (const { sent, received } of calls) expect([sent.name, !!received]).toEqual([tool, true]);
    }
    // The last ad differs from the home in the pets alone, as the chat says.
    const [{ received: ad }] = exchanges(chat(scenes, "listings"), found).get_last_ad;
    const home = found.calls.listings[0].received as unknown as Record<string, unknown>;
    expect(Object.entries(ad as Record<string, unknown>).filter(([key, value]) => home[key] !== value)).toEqual([["pets", "none"]]);
  });

  it("uses the same tools in both languages, and asks the homes only with tools that exist", () => {
    const shape = (scenes: Scene[]) =>
      scenes.map(({ id, calls, closed, approve }) => [id, ...calls.map(([tool, , system]) => `${tool} ${system}`), ...closed, `${approve.tool} ${approve.system}`]);
    expect(shape(inJapanese.scenes)).toEqual(shape(inEnglish.scenes));
    const real = TOOLS.map(({ name }) => name as string);
    for (const { calls } of inEnglish.scenes) for (const [tool, , system] of calls) expect([tool, system === "homes"]).toEqual([tool, real.includes(tool)]);
  });

  it("uses nothing that the member of staff may not open", () => {
    for (const { calls, closed, approve } of inEnglish.scenes) for (const system of [...calls.map(([, , system]) => system), approve.system]) expect(closed).not.toContain(system);
  });
});
