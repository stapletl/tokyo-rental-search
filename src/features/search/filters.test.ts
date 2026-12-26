import { beforeAll, expect, it } from "vitest";
import type { SearchArgs } from "~/domain/engine/index.ts";
import { type Catalogue, loadCatalogue } from "~/features/data/catalogue.ts";
import { type Lang, languageFor } from "~/i18n/index.ts";
import { activeFilters, choicesFor, FIELDS, fieldValue, filterLabel, isTicked, otherFilters, TICKS, tickName, valueLabel, withField, withTick } from "./filters.ts";

let catalogue: Catalogue;
let langs: Lang[];
beforeAll(async () => {
  catalogue = await loadCatalogue();
  langs = (["en", "ja"] as const).map((locale) => languageFor(locale, catalogue.engine));
});
const ticks = Object.values(TICKS).flat();

it("has a checkbox for every feature but the sea or river view, which hardly any home has", () => {
  const ticked = ticks.flatMap((key) => (key.startsWith("features:") ? [key.slice("features:".length)] : []));
  expect(ticked.sort()).toEqual(catalogue.options.features.filter((name) => name !== "sea or river view").sort());
});

it("has checkboxes that each leave some homes and take some out, and are named as their chips are", () => {
  for (const key of ticks) {
    const args = withTick({}, key, true);
    expect(isTicked(args, key)).toBe(true);
    expect(withTick(args, key, false)).toEqual({});
    const { passed } = catalogue.engine.match(args);
    expect(passed, key).toBeGreaterThan(20);
    expect(passed, key).toBeLessThan(catalogue.options.listings);
    for (const lang of langs) expect(filterLabel(activeFilters(args)[0], args, lang)).toBe(tickName(key, lang));
  }
});

it("has choices that all find homes, and shows each as it was chosen", () => {
  for (const key of FIELDS)
    for (const [value, label] of choicesFor(key, langs[0]) ?? []) {
      const args = withField(key === "max_commute_minutes" ? { commute_to: "Shibuya" } : {}, key, value);
      expect(fieldValue(key, args), key).toBe(value);
      expect(catalogue.engine.match(args).passed, `${key} ${label}`).toBeGreaterThan(0);
      expect(otherFilters(args)).toEqual([]);
    }
});

it("words the values that only a typed request can bring", () => {
  const args: SearchArgs = { lines: ["Chuo Rapid", "Chuo-Sobu"], min_floor: 4, max_size_m2: 33, built_since: 2018, min_monthly: 75_000 };
  const shown = (lang: Lang) => FIELDS.filter((key) => fieldValue(key, args)).map((key) => valueLabel(key, args, lang));
  expect(shown(langs[0])).toEqual(["On the Chuo Rapid or Chuo-Sobu line", "¥75,000", "33 m²", "4th or higher", "2018"]);
  expect(shown(langs[1])).toEqual(["中央線快速、中央・総武線各駅停車の沿線", "7.5万円", "33㎡", "4階以上", "2018年以降"]);
});
