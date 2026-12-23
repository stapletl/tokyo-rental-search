import type { Dataset, Layout } from "./types.ts";
import { fail, plain } from "./words.ts";

export type Names = ReturnType<typeof createNames>;

/** Turns the names people and models write into the ones in the data. */
export function createNames({ stations, areas, listings }: Dataset) {
  const indexOf = new Map(stations.map((s, i) => [s.name, i]));
  const stationAt = (name: string) => stations[indexOf.get(name) as number];
  const regionOfArea = new Map(areas.map((a) => [a.name, a.region]));

  const regions = [...new Set(areas.map((a) => a.region))];
  const wards = [...new Set(listings.map((l) => l.ward))].sort();
  const wardRegion = new Map(listings.map((l) => [l.ward, regionOfArea.get(stationAt(l.station).area) as string]));
  const layouts: Layout[] = [...new Set(listings.map((l) => l.layout))].sort((a, b) => Number(a[0]) - Number(b[0]) || a.length - b.length || (a < b ? 1 : -1));

  function station(value: string): string {
    const v = plain(value);
    const exact = stations.find((s) => plain(s.name) === v || s.jp === value) ?? stations.find((s) => plain(s.name.replace(/ \(.*/, "")) === v);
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

  /** An area can be a region, a whole city such as Yokohama, or one ward. Returns the wards it covers. */
  function wardsIn(value: string): string[] {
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
    return part.length ? part : fail(`Unknown area "${value}". Regions: ${regions.join(", ")}. Wards and cities: ${wards.join(", ")}.`);
  }

  return { indexOf, stationAt, regions, wards, wardRegion, layouts, station, wardsIn };
}

export function pick<T extends string>(value: string, options: readonly T[], label: string): T {
  return options.find((o) => plain(o) === plain(value)) ?? fail(`Unknown ${label} "${value}". Choose from: ${options.join(", ")}.`);
}
