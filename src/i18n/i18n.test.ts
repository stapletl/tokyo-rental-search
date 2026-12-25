import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { type Catalogue, loadCatalogue } from "~/features/data/catalogue.ts";
import { EXAMPLES } from "~/features/search/examples.ts";
import { similarStations } from "~/features/search/stations.ts";
import { Credits as english } from "./en/Credits.tsx";
import { type Lang, languageFor } from "./index.ts";
import { Credits as japanese } from "./ja/Credits.tsx";
import { inOtherLanguage, localeOf, pageAt } from "./locale.ts";

let catalogue: Catalogue;
let en: Lang;
let ja: Lang;
beforeAll(async () => {
  catalogue = await loadCatalogue();
  en = languageFor("en", catalogue.engine);
  ja = languageFor("ja", catalogue.engine);
});
const LATIN_WORD = /[A-Za-z]{3,}/;
const unique = (list: string[]) => [...new Set(list)];

describe("Japanese names", () => {
  it("cover every building", () => {
    const names = unique(catalogue.listings.map((l) => l.building));
    const written = names.map(ja.names.building);
    expect(written.filter((name) => LATIN_WORD.test(name))).toEqual([]);
    expect(unique(written)).toHaveLength(names.length);
    expect(ja.names.building("Soft Rain Heights East")).toBe("ソフトレインハイツ イースト");
    expect(ja.names.building("Something Else")).toBe("Something Else");
  });
  it("cover every feature, station and line", () => {
    const { listings, region } = catalogue;
    const names = [
      ...unique(listings.flatMap((l) => l.features)).map(ja.words.homes.feature),
      ...region.stations.map((s) => ja.names.station(s.name)),
      ...unique(region.stations.flatMap((s) => s.lines)).map(ja.names.line),
      ...unique(listings.map((l) => l.ward)).map(ja.names.area),
    ];
    expect(names.filter((name) => LATIN_WORD.test(name))).toEqual([]);
  });
  it("call an apartment on two levels メゾネット, but not a house", () => {
    const { floorsInside } = ja.words.homes;
    expect([floorsInside(2, false), floorsInside(2, true), floorsInside(3, true)]).toEqual(["メゾネット", "2階建て", "3階建て"]);
  });
  it("put 駅 before the line in brackets", () => {
    expect(ja.names.stop("Shibuya")).toBe("渋谷駅");
    expect(ja.names.stop("Asakusa (Tsukuba Express)")).toMatch(/^浅草駅（.+）$/);
  });
});

describe("figures", () => {
  it("are written the way each language does it", () => {
    expect([152_000, 150_000, 1_000_000, 90_000].map(ja.words.format.price)).toEqual(["15.2万円", "15万円", "100万円", "9万円"]);
    expect(ja.words.format.yen(291_400)).toBe("291,400円");
    expect(ja.words.format.date("2027-01-15")).toBe("2027年1月15日");
    expect(ja.words.format.duration(75)).toBe("1時間15分");
    expect([en.words.format.price(152_000), en.words.format.date("2027-01-15"), en.words.format.duration(75)]).toEqual(["¥152,000", "15 January 2027", "1 h 15 min"]);
  });
  it("lose nothing where they are shortened", () => {
    for (const { rent, management_fee } of catalogue.listings)
      expect(Number.parseFloat(ja.words.format.price(rent + management_fee)) * 10_000).toBeCloseTo(rent + management_fee, 3);
  });
});

describe("both languages", () => {
  it("have a name and a question for every example", () => {
    for (const { words } of [en, ja]) expect(words.page.examples).toHaveLength(EXAMPLES.length);
  });
  it("credit the same sources", () => {
    const links = { stations: "a", roads: "b", tiles: "c" };
    for (const Credits of [english, japanese]) {
      const text = renderToStaticMarkup(Credits(links));
      for (const part of ['href="a"', 'href="b"', 'href="c"', "CC BY 4.0", "Seo-4d696b75", "REINS", "MapLibre", "three.js"]) expect(text).toContain(part);
    }
  });
  it("have the same addresses", () => {
    expect(["/", "/ja", "/search", "/ja/search"].map(inOtherLanguage)).toEqual(["/ja", "/", "/ja/search", "/search"]);
    expect(["/about", "/ja/about", "/ja/staff"].map(inOtherLanguage)).toEqual(["/ja/about", "/about", "/staff"]);
    expect(["/about", "/ja/staff", "/ja", "/search"].map(pageAt)).toEqual(["about", "staff", null, null]);
    expect(["/", "/ja", "/ja/search", "/jazz"].map(localeOf)).toEqual(["en", "ja", "ja", "en"]);
  });
});

describe("a mistyped station", () => {
  const similar = (typed: string) => similarStations(catalogue.region.stations, typed);
  it("gets suggestions in either writing", () => {
    expect(similar("Shibuyaa")).toContain("Shibuya");
    expect(similar("渋屋")).toContain("Shibuya");
    expect(similar("新宿西")).toContain("Shinjuku");
    expect(similar("zzzz")).toEqual([]);
    expect(similar("ぬぬ")).toEqual([]);
  });
});
