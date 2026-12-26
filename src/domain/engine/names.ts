import { createLines } from "./lines.ts";
import type { Dataset, Layout } from "./types.ts";
import { fail, isJapanese, plain, plainJapanese } from "./words.ts";

export type Names = ReturnType<typeof createNames>;

/** What people call our regions in Japanese, besides the names in the data. */
const REGIONS_IN_JAPANESE: Record<string, string[]> = {
  "Tokyo 23 wards": ["東京", "東京都", "23区", "都内", "都心"],
  "Western Tokyo": ["多摩地域", "多摩地区"],
  Yokohama: ["横浜", "神奈川", "神奈川県"],
  Kawasaki: ["川崎", "神奈川", "神奈川県"],
  Saitama: ["埼玉"],
  Chiba: ["千葉"],
};

/** Turns the names people and models write into the ones in the data. */
export function createNames({ stations, areas, listings, jp }: Dataset) {
  const indexOf = new Map(stations.map((s, i) => [s.name, i]));
  const stationAt = (name: string) => stations[indexOf.get(name) as number];
  const regionOfArea = new Map(areas.map((a) => [a.name, a.region]));

  const regions = [...new Set(areas.map((a) => a.region))];
  const wards = [...new Set(listings.map((l) => l.ward))].sort();
  const wardRegion = new Map(listings.map((l) => [l.ward, regionOfArea.get(stationAt(l.station).area) as string]));
  const layouts: Layout[] = [...new Set(listings.map((l) => l.layout))].sort((a, b) => Number(a[0]) - Number(b[0]) || a.length - b.length || (a < b ? 1 : -1));

  /** Two stations can share a name, such as 浅草. The one with its line in the English name gets it in Japanese too. */
  const shared = new Set(stations.map((s) => plainJapanese(s.jp)).filter((name, i, all) => all.indexOf(name) !== i));
  const stationsJp = new Map(stations.map((s) => [s.name, shared.has(plainJapanese(s.jp)) && s.name.includes(" (") ? `${s.jp}（${jp.lines[s.lines[0]]}）` : s.jp]));
  const stationJp = (name: string) => stationsJp.get(name) ?? name;

  function stationInJapanese(value: string): string {
    const v = plainJapanese(value).replace(/(?<=.)駅$/, "");
    const exact = stations.find((s) => plainJapanese(stationJp(s.name)) === v);
    if (exact) return exact.name;
    const near = stations.filter((s) => plainJapanese(s.jp).includes(v) || v.includes(plainJapanese(s.jp))).slice(0, 8);
    return fail(
      `Unknown station "${value}".${near.length ? ` Did you mean: ${near.map((s) => `${s.name} (${s.jp})`).join(", ")}?` : " Use list_options with an area to see its stations."}`,
    );
  }

  function station(value: string): string {
    if (isJapanese(value)) return stationInJapanese(value);
    const v = plain(value);
    const exact = stations.find((s) => plain(s.name) === v) ?? stations.find((s) => plain(s.name.replace(/ \(.*/, "")) === v);
    if (exact) return exact.name;
    const near = stations
      .filter((s) => {
        const n = plain(s.name);
        return n.includes(v) || v.includes(n) || n.slice(0, 4) === v.slice(0, 4);
      })
      .slice(0, 8)
      .map((s) => s.name);
    return fail(`Unknown station "${value}".${near.length ? ` Did you mean: ${near.join(", ")}?` : " Use list_options with an area to see its stations."}`);
  }

  const unknownArea = (value: string) => fail(`Unknown area "${value}". Regions: ${regions.join(", ")}. Wards and cities: ${wards.join(", ")}.`);

  function wardsInJapanese(value: string): string[] {
    const v = plainJapanese(value);
    const named = regions.filter((r) => jp.regions[r] === v || REGIONS_IN_JAPANESE[r]?.includes(v));
    if (named.length) return wards.filter((w) => named.includes(wardRegion.get(w) as string));
    const place = v.replace(/^(東京都|神奈川県|埼玉県|千葉県)/, "");
    const bare = (name: string) => name.replace(/[区市町村]$/, "");
    // The whole name first, then a city by its wards ("千葉市"), a ward without its city ("港北区"), and names cut short ("世田谷").
    const ways: ((name: string) => boolean)[] = [
      (name) => name === place,
      (name) => place.endsWith("市") && name.startsWith(place),
      (name) => place.endsWith("区") && name.endsWith(`市${place}`),
      (name) => bare(name) === place,
      (name) => bare(name).split("市").at(-1) === place,
    ];
    for (const way of ways) {
      const hit = wards.filter((w) => way(plainJapanese(jp.wards[w])));
      if (hit.length) return hit;
    }
    return unknownArea(value);
  }

  /** An area can be a region, a whole city such as Yokohama, or one ward. Returns the wards it covers. */
  function wardsIn(value: string): string[] {
    if (isJapanese(value)) return wardsInJapanese(value);
    const v = plain(value);
    const region = regions.find((r) => plain(r) === v || (r === "Tokyo 23 wards" && ["tokyo", "centraltokyo", "23wards", "tokyo23"].includes(v)));
    const hit = region ? wards.filter((w) => wardRegion.get(w) === region) : wards.filter((w) => plain(w) === v);
    if (hit.length) return hit;
    // "Kohoku" for "Yokohama Kohoku"
    const part = wards.filter((w) =>
      w
        .split(" ")
        .slice(1)
        .some((p) => plain(p) === v),
    );
    return part.length ? part : unknownArea(value);
  }

  /** An area by the names in the data, with a region as one name. */
  function areaNames(value: string): string[] {
    const inside = wardsIn(value);
    const whole = regions.filter((r) => wards.every((w) => wardRegion.get(w) !== r || inside.includes(w)));
    return [...whole, ...inside.filter((w) => !whole.includes(wardRegion.get(w) as string))];
  }

  /** Names for a Japanese page, by the ones in the data. */
  const japanese = {
    station: stationJp,
    line: (name: string) => jp.lines[name] ?? name,
    /** A region, a ward, or an area as someone wrote it. */
    area(value: string): string {
      const known = jp.regions[value] ?? jp.wards[value];
      if (known || isJapanese(value)) return known ?? value;
      return areaNames(value)
        .map((name) => jp.regions[name] ?? jp.wards[name])
        .join("・");
    },
  };

  const { linesIn, byOperator } = createLines({ stations, listings, jp });

  return { indexOf, stationAt, linesIn, linesByOperator: byOperator, regions, wards, wardRegion, layouts, station, wardsIn, areaNames, japanese };
}

export function pick<T extends string>(value: string, options: readonly T[], label: string): T {
  return options.find((o) => plain(o) === plain(value)) ?? fail(`Unknown ${label} "${value}". Choose from: ${options.join(", ")}.`);
}
