// Which filters are in use, and what can be set by hand. What they are called is in src/i18n.
import type { HomeType, Layout, SearchArgs, Sort, Wish } from "~/domain/engine/index.ts";
import { type Currency, toYen } from "~/i18n/currency.ts";
import type { Lang } from "~/i18n/index.ts";

/** A key of the search arguments, or one feature of its own as "features:elevator". */
export type ChipKey = keyof SearchArgs | `features:${string}`;

const FEATURE = "features:";
export const featureOf = (key: string) => (key.startsWith(FEATURE) ? key.slice(FEATURE.length) : undefined);

// ---- what matters: on or off by hand; the model can also weigh one above another ----
export const MATTERS: Wish[] = [
  "quiet",
  "nightlife",
  "cafes",
  "green",
  "riverside",
  "shopping",
  "old-town",
  "family",
  "international",
  "cheap",
  "spacious",
  "view",
  "new",
  "short_walk",
];
export const wishName = (wish: Wish, { words }: Lang) => words.filters.wishes[wish];

/** Filters where "no" means something too. */
const FALSE_COUNTS = ["furnished", "two_floors"];
/** The longest commute is part of the commute's own chip, and the order has a menu. */
const NO_CHIP = ["max_commute_minutes", "sort", "limit"];

/** The filters in use, one key per chip. */
export function activeFilters(args: SearchArgs): ChipKey[] {
  return (Object.keys(args) as (keyof SearchArgs)[])
    .filter((k) => !NO_CHIP.includes(k) && args[k] !== undefined && (args[k] !== false || FALSE_COUNTS.includes(k)))
    .filter((k) => !(k === "max_bedrooms" && args.min_bedrooms) && !(k === "min_bedrooms" && !args[k]))
    .flatMap((k): ChipKey[] => (k === "features" ? (args.features ?? []).map((f): ChipKey => `features:${f}`) : [k]));
}

export function filterLabel(key: ChipKey, args: SearchArgs, { words, names }: Lang): string {
  const feature = featureOf(key);
  if (feature) return words.homes.feature(feature);
  if (key === "max_commute_minutes") return words.filters.commuteLimit(args.max_commute_minutes ?? 0);
  const label = words.filters.chips[key as keyof SearchArgs] as ((value: unknown, args: SearchArgs, names: Lang["names"]) => string) | null;
  return label?.(args[key as keyof SearchArgs], args, names) ?? String(key);
}

/** The search without one filter, and without whatever only made sense together with it. */
export function without(args: SearchArgs, key: ChipKey): SearchArgs {
  const feature = featureOf(key);
  const next: SearchArgs = { ...args };
  if (feature) {
    next.features = args.features?.filter((f) => f !== feature);
    if (!next.features?.length) delete next.features;
    return next;
  }
  delete next[key as keyof SearchArgs];
  if (key === "min_bedrooms" || key === "max_bedrooms") {
    delete next.min_bedrooms;
    delete next.max_bedrooms;
  }
  if (key === "prefer" && next.sort === "best_fit") delete next.sort;
  if (key === "commute_to") {
    delete next.max_commute_minutes;
    if (next.sort === "commute") delete next.sort;
    if (next.prefer?.short_commute) {
      const { short_commute: _, ...prefer } = next.prefer;
      if (Object.keys(prefer).length) next.prefer = prefer;
      else delete next.prefer;
    }
  }
  return next;
}

/** Turns one wish on or off. */
export function toggleWish(args: SearchArgs, wish: Wish): SearchArgs {
  const prefer = { ...args.prefer };
  if (wish in prefer) delete prefer[wish];
  else prefer[wish] = 4;
  const next: SearchArgs = { ...args, prefer };
  const any = Object.keys(prefer).length > 0;
  if (!any) delete next.prefer;
  if ((!any && next.sort === "best_fit") || (any && next.sort === "best_value")) delete next.sort;
  return next;
}

/** The ways to say where. A new place on the map replaces any earlier one. */
const PLACES = ["areas", "stations", "lines", "near", "map_area", "map_shape"] as const;
export function withoutPlace(args: SearchArgs): SearchArgs {
  const next = { ...args };
  for (const k of PLACES) delete next[k];
  return next;
}
export const samePlace = (a: SearchArgs, b: SearchArgs) => PLACES.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));

/**
 * What a new place on the map did to the last one, if that is worth an undo. The part of the map in view is one press to
 * choose again, so it can be replaced without a word.
 */
export function placeLost(from: SearchArgs, to: SearchArgs): "cleared" | "replaced" | null {
  if (PLACES.every((k) => !to[k])) return PLACES.some((k) => from[k]) ? "cleared" : null;
  return PLACES.some((k) => k !== "map_area" && from[k]) ? "replaced" : null;
}

// ---- order ----
export const SORTS: Sort[] = ["best_fit", "best_value", "monthly_low", "monthly_high", "move_in_low", "size_large", "newly_listed", "newest", "walk_short", "commute"];
export const usualSort = (args: SearchArgs): Sort => (args.prefer ? "best_fit" : "best_value");
export const sortOf = (args: SearchArgs): Sort => args.sort ?? usualSort(args);
export function sortedBy({ sort: _, ...args }: SearchArgs, sort: Sort): SearchArgs {
  return sort === usualSort(args) ? args : { ...args, sort };
}

// ---- the filters window ----
export type FieldKey =
  | "areas"
  | "lines"
  | "min_monthly"
  | "max_monthly"
  | "max_move_in_cost"
  | "home_types"
  | "beds"
  | "layouts"
  | "min_size_m2"
  | "max_size_m2"
  | "min_floor"
  | "max_floor"
  | "commute_to"
  | "max_commute_minutes"
  | "max_walk_minutes"
  | "built_since"
  | "pet"
  | "available_by";
type FeatureKey = `features:${string}`;
/** Those that are not a feature. A feature has the same name here as everywhere else. */
export type TickKey = "no_key_money" | "no_deposit" | "parking" | "furnished" | "two_floors";
export type TickGroup = "costs" | "building" | "inside" | "outside";
type Choice = [value: string, label: string];

/** Two to a row, so the lowest and the highest of something stand side by side. */
export const FIELDS: FieldKey[] = [
  "areas",
  "lines",
  "min_monthly",
  "max_monthly",
  "max_move_in_cost",
  "home_types",
  "beds",
  "layouts",
  "min_size_m2",
  "max_size_m2",
  "min_floor",
  "max_floor",
  "commute_to",
  "max_commute_minutes",
  "max_walk_minutes",
  "built_since",
  "pet",
  "available_by",
];
const HOME_TYPES: HomeType[] = ["concrete", "wood", "house"];
const LAYOUTS: Layout[] = ["1R", "1K", "1DK", "1LDK", "2LDK", "3LDK", "4LDK"];
const BEDS = ["0-0", "1-1", "2-2", "1-", "2-", "3-"];
/** Round amounts in each currency, in yen, as the filters are. */
const thousands = (amounts: number[]) => amounts.map((n) => n * 1000);
const AMOUNTS: Record<"monthly" | "move_in", Record<Currency, number[]>> = {
  monthly: {
    yen: thousands([50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 180, 200, 250, 300, 350, 400, 500]),
    usd: [300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1400, 1600, 1800, 2000, 2500, 3000].map(toYen),
  },
  move_in: {
    yen: thousands([200, 300, 400, 500, 750, 1000]),
    usd: [1000, 1500, 2000, 2500, 3000, 4000, 5000, 6000].map(toYen),
  },
};

/** Square meters, for the smallest and the largest. */
const SIZES = [20, 25, 30, 40, 50, 60, 80];

/** What a field offers. None for the areas and train lines, which come from the data, and for the two that are typed. */
export function choicesFor(key: FieldKey, { currency, words: { filters, format } }: Lang): Choice[] | undefined {
  const numbers = (values: number[], label: (n: number) => string) => values.map((n): Choice => [String(n), label(n)]);
  switch (key) {
    case "home_types":
      return HOME_TYPES.map((t) => [t, filters.homeTypeChoices[t]]);
    case "min_monthly":
      // No home costs as much as the last one.
      return numbers(AMOUNTS.monthly[currency].slice(0, -1), format.price);
    case "max_monthly":
      return numbers(AMOUNTS.monthly[currency], format.price);
    case "max_move_in_cost":
      return numbers(AMOUNTS.move_in[currency], format.price);
    case "beds":
      return BEDS.map((k) => [k, filters.beds[k]]);
    case "layouts":
      return LAYOUTS.map((l) => [l, filters.layoutChoices[l]]);
    case "min_size_m2":
    case "max_size_m2":
      return numbers(SIZES, format.size);
    case "min_floor":
      return numbers([2, 3, 5, 10], filters.floorUp);
    case "max_floor":
      return numbers([1, 2, 3, 5, 10], filters.floor);
    case "built_since":
      return numbers([2021, 2016, 2006, 1982], filters.since);
    case "max_commute_minutes":
      return numbers([10, 15, 20, 25, 30, 40, 50, 60, 75], filters.commuteChoice);
    case "max_walk_minutes":
      return numbers([5, 7, 10, 15], filters.walkChoice);
    case "pet":
      return [
        ["any", filters.pets.any],
        ["cat", filters.pets.cat],
        ["dog", filters.pets.dog],
      ];
  }
}

/** Not the sea or river view, which 9 homes have: next to any other filter it would leave none. It can still be asked for in words. */
export const TICKS: Record<TickGroup, (TickKey | FeatureKey)[]> = {
  costs: ["no_key_money", "no_deposit"],
  building: ["features:elevator", "features:auto-lock", "features:delivery box", "features:fiber internet", "parking", "features:bike parking"],
  inside: [
    "furnished",
    "features:air conditioning",
    "features:separate bath and toilet",
    "features:bath dryer",
    "features:floor heating",
    "features:walk-in closet",
    "features:home office nook",
    "two_floors",
  ],
  outside: ["features:balcony", "features:garden", "features:south-facing", "features:corner unit", "features:top floor"],
};
export const tickName = (key: TickKey | FeatureKey, { words }: Lang) => {
  const feature = featureOf(key);
  return feature ? words.homes.feature(feature) : words.filters.ticks[key as TickKey];
};

/** Filters in use that the window has no control for, such as a place the model chose. */
export function otherFilters(args: SearchArgs): ChipKey[] {
  const shown = new Set<string>([...FIELDS, ...Object.values(TICKS).flat(), "min_bedrooms", "max_bedrooms", "prefer"]);
  return activeFilters(args).filter((k) => !shown.has(k));
}

/** What a field shows for this search. */
export function fieldValue(key: FieldKey, args: SearchArgs): string {
  if (key === "beds") return args.min_bedrooms || args.max_bedrooms !== undefined ? `${args.min_bedrooms ?? 0}-${args.max_bedrooms ?? ""}` : "";
  const value = args[key];
  return Array.isArray(value) ? value.join("|") : String(value ?? "");
}

/** The words for a value the model chose that is not among the field's own choices. */
export function valueLabel(key: FieldKey, args: SearchArgs, lang: Lang): string {
  const { filters, format } = lang.words;
  switch (key) {
    case "beds":
      return filters.bedrooms(args.min_bedrooms, args.max_bedrooms);
    case "min_monthly":
    case "max_monthly":
    case "max_move_in_cost":
      return format.price(args[key] ?? 0);
    case "min_size_m2":
    case "max_size_m2":
      return format.size(args[key] ?? 0);
    case "min_floor":
      return filters.floorUp(args[key] ?? 0);
    case "built_since":
      return filters.since(args[key] ?? 0);
    case "max_commute_minutes":
      return filters.commuteChoice(args[key] ?? 0);
    case "max_walk_minutes":
      return filters.walkChoice(args[key] ?? 0);
    case "max_floor":
      return filters.floor(args[key] ?? 0);
    case "home_types":
    case "areas":
    case "lines":
      return filterLabel(key, args, lang);
    default:
      return filters.anyOf([args[key] ?? ""].flat());
  }
}

/** The search after a field was changed by hand. Stations are checked by the caller. */
export function withField(args: SearchArgs, key: FieldKey, value: string): SearchArgs {
  if (key === "beds") {
    const { min_bedrooms: _, max_bedrooms: __, ...rest } = args;
    const [lo, hi] = value.split("-");
    return { ...rest, ...(Number(lo) ? { min_bedrooms: Number(lo) } : {}), ...(hi ? { max_bedrooms: Number(hi) } : {}) };
  }
  if (!value) return without(args, key);
  if (key === "areas" || key === "lines" || key === "home_types" || key === "layouts") return { ...args, [key]: value.split("|") };
  return { ...args, [key]: /^\d+$/.test(value) ? Number(value) : value };
}

export function withTick(args: SearchArgs, key: ChipKey, on: boolean): SearchArgs {
  if (!on) return without(args, key);
  const feature = featureOf(key);
  return feature ? { ...args, features: [...(args.features ?? []), feature] } : { ...args, [key]: true };
}
export function isTicked(args: SearchArgs, key: ChipKey): boolean {
  const feature = featureOf(key);
  return feature ? !!args.features?.includes(feature) : args[key as keyof SearchArgs] === true;
}
