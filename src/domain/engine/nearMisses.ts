import { km, monthly, moveIn } from "./geo.ts";
import type { Condition, FilterKey, Filters, Listing, NearMiss, SearchArgs } from "./types.ts";

/** Ways to say where. Someone who names a place wants that place, so homes elsewhere come after the others. */
const PLACES: Condition[] = ["areas", "stations", "lines", "map_area", "map_shape", "near"];
const DAY = 86_400_000;

interface Context {
  listings: Listing[];
  filters: Filters;
  commute(home: Listing, dest: string): number;
  /** How good each of these homes is apart from the filters: 100 at most, higher is better. */
  meritAmong(homes: Listing[]): (home: Listing) => number;
}

/** How far a home is past the limit of a filter, as a share of it. 1% counts as much as a point of fit. */
function beyond(home: Listing, key: Condition, a: Required<SearchArgs>, commute: Context["commute"]): number {
  switch (key) {
    case "max_monthly":
      return monthly(home) / a.max_monthly - 1;
    case "min_monthly":
      return 1 - monthly(home) / a.min_monthly;
    case "max_move_in_cost":
      return moveIn(home).total / a.max_move_in_cost - 1;
    case "min_size_m2":
      return 1 - home.size_m2 / a.min_size_m2;
    case "max_size_m2":
      return home.size_m2 / a.max_size_m2 - 1;
    case "max_walk_minutes":
      return home.walk_minutes / a.max_walk_minutes - 1;
    case "max_commute_minutes":
      return commute(home, a.commute_to) / a.max_commute_minutes - 1;
    case "near":
      return km(home, a.near) / (a.near.km ?? 1) - 1;
    case "min_bedrooms":
      return (a.min_bedrooms - home.bedrooms) / 2;
    case "max_bedrooms":
      return (home.bedrooms - a.max_bedrooms) / 2;
    case "min_floor":
      return (a.min_floor - home.floor) / 10;
    case "max_floor":
      return (home.floor - a.max_floor) / 10;
    case "built_since":
      return (a.built_since - home.year_built) / 40;
    case "available_by":
      return (Date.parse(home.available_from) - Date.parse(a.available_by)) / DAY / 60;
    default:
      // The rest is yes or no.
      return 0;
  }
}

/**
 * The homes that come closest when none passes every filter: those that miss the fewest. They take turns by what they
 * miss, so that the first few show what each compromise would bring, and not six times the same one.
 */
export function nearMisses(args: SearchArgs, { listings, filters, commute, meritAmong }: Context, most: number): NearMiss[] {
  const tests = (Object.keys(args) as FilterKey[])
    .filter((key) => key in filters)
    .flatMap((key): [Condition, (home: Listing) => boolean][] =>
      key === "features"
        ? (args.features ?? []).map((name) => [`features:${name}`, (home) => home.features.includes(name)])
        : [[key, (home) => (filters[key] as (h: Listing, v: unknown, a: SearchArgs) => boolean)(home, args[key], args)]],
    );
  // A home that misses everything is not close to anything.
  const close = listings.map((home) => ({ home, missing: tests.filter(([, passes]) => !passes(home)).map(([key]) => key) })).filter((x) => x.missing.length < tests.length);

  /** For homes outside an area: how far it is to the closest home inside, where 10 km counts as much as twice the rent. */
  const inside = new Map<Condition, Listing[]>();
  const outside = (home: Listing, key: Condition) => {
    if (!PLACES.includes(key) || key === "near") return 0;
    let homes = inside.get(key);
    if (!homes) {
      homes = listings.filter(tests.find(([k]) => k === key)?.[1] ?? (() => false));
      inside.set(key, homes);
    }
    return homes.length ? Math.min(...homes.map((other) => km(home, other))) / 10 : 0;
  };

  const out: NearMiss[] = [];
  for (let misses = 1; misses < tests.length && out.length < most; misses++) {
    const level = close.filter((x) => x.missing.length === misses);
    if (!level.length) continue;
    const merit = meritAmong(level.map((x) => x.home));
    const points = new Map(
      level.map((x) => [x, merit(x.home) - 100 * x.missing.reduce((sum, key) => sum + beyond(x.home, key, args as Required<SearchArgs>, commute) + outside(x.home, key), 0)]),
    );
    const pointsOf = (x: NearMiss) => points.get(x) as number;
    const elsewhere = (x: NearMiss) => Number(x.missing.some((key) => PLACES.includes(key)));
    const byKind = new Map<string, NearMiss[]>();
    for (const x of level) byKind.set(x.missing.join(), [...(byKind.get(x.missing.join()) ?? []), x]);
    const kinds = [...byKind.values()];
    for (const kind of kinds) kind.sort((x, y) => pointsOf(y) - pointsOf(x) || x.home.id.localeCompare(y.home.id));
    kinds.sort(([x], [y]) => elsewhere(x) - elsewhere(y) || pointsOf(y) - pointsOf(x));
    for (let turn = 0; kinds.some((kind) => turn < kind.length); turn++) out.push(...kinds.flatMap((kind) => kind.slice(turn, turn + 1)));
  }
  return out.slice(0, most);
}
