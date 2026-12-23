// Every filter in words, and what can be set by hand.
import type { Layout, SearchArgs, Sort, Wish } from "~/domain/engine/index.ts";
import { capital, join, longDate, ordinal, plural, stationName, yen } from "./format.ts";

/** A key of the search arguments, or one feature of its own as "features:elevator". */
export type ChipKey = keyof SearchArgs | `features:${string}`;

const FEATURE = "features:";
export const featureOf = (key: string) => (key.startsWith(FEATURE) ? key.slice(FEATURE.length) : undefined);

// ---- what matters: on or off by hand; the model can also weigh one above another ----
export const MATTERS: Wish[] = ["quiet", "nightlife", "cafes", "green", "riverside", "shopping", "old-town", "family", "international", "cheap", "spacious", "new", "short_walk"];
const MATTER: Partial<Record<Wish, string>> = {
  quiet: "Quiet",
  nightlife: "Nightlife",
  cafes: "Cafés",
  green: "Parks",
  riverside: "Water",
  shopping: "Shops",
  "old-town": "Old town",
  family: "Families",
  international: "International",
  cheap: "Low cost",
  spacious: "Space",
  new: "Newer",
  short_walk: "Short walk",
};
const THING: Record<Wish, string> = {
  quiet: "quiet",
  nightlife: "nightlife",
  cafes: "cafés",
  green: "parks",
  riverside: "water",
  family: "families",
  shopping: "shops",
  "old-town": "old town",
  international: "international",
  cheap: "low cost",
  spacious: "space",
  new: "newer buildings",
  short_commute: "short commute",
  short_walk: "short walk",
};
const MUST: Partial<Record<Wish, string>> = {
  quiet: "quiet",
  nightlife: "near nightlife",
  cafes: "near cafés",
  green: "near parks",
  riverside: "near water",
  family: "good for families",
  shopping: "near shops",
  "old-town": "near an old town",
  international: "in an international area",
};
export const wishName = (wish: Wish) => MATTER[wish] ?? capital(THING[wish] ?? wish);

const FEATURE_NAME: Record<string, string> = { "home office nook": "room for a desk" };
export const featureName = (feature: string) => FEATURE_NAME[feature] ?? feature;

const HOME_TYPE = { concrete: "Concrete building", wood: "Small wood building", house: "House" };

export function bedroomsLabel(lo?: number, hi?: number) {
  if (hi === undefined) return lo ? `${plural(lo, "bedroom")} or more` : "Any bedrooms";
  if (!hi) return "Studio";
  if (lo === hi) return plural(hi, "bedroom");
  return lo ? `${lo} to ${hi} bedrooms` : `At most ${plural(hi, "bedroom")}`;
}

// ---- filters as readable chips ----
type Labels = { [K in keyof SearchArgs]-?: ((value: NonNullable<SearchArgs[K]>, args: SearchArgs) => string) | null };
const CHIP: Labels = {
  close_to: (v) =>
    `Within ${Object.entries(v)
      .map(([k, m]) => `${m} min of ${THING[k as Wish]}`)
      .join(", ")}`,
  prefer: (v) =>
    `Best for: ${Object.entries(v)
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => THING[k as Wish])
      .join(", ")}`,
  map_area: () => "This map area",
  map_shape: () => "Area you drew",
  near: (v) => `Within ${v.km ?? 1} km of ${v.place ?? "a point"}`,
  areas: join,
  home_types: (v) => v.map((x) => HOME_TYPE[x]).join(" or "),
  two_floors: (v) => (v ? "Two floors inside" : "No stairs inside"),
  parking: () => "Parking",
  stations: (v) => (v.length > 3 ? `Near ${v.length} stations, ${v[0]} to ${v.at(-1)}` : `Near ${join(v)}`),
  vibes: (v) => `Must be ${v.map((k) => MUST[k] ?? k).join(", ")}`,
  max_monthly: (v) => `Up to ${yen(v)}/month`,
  min_monthly: (v) => `From ${yen(v)}/month`,
  max_move_in_cost: (v) => `Move-in up to ${yen(v)}`,
  min_bedrooms: (v, a) => bedroomsLabel(v, a.max_bedrooms),
  max_bedrooms: (v, a) => bedroomsLabel(a.min_bedrooms, v),
  min_size_m2: (v) => `${v} m² or more`,
  max_walk_minutes: (v) => `${v} min walk or less`,
  commute_to: (v, a) => (a.max_commute_minutes ? `${a.max_commute_minutes} min to ${stationName(v)}` : `Commute to ${stationName(v)}`),
  no_key_money: () => "No key money",
  no_deposit: () => "No deposit",
  pet: (v) => (v === "cat" ? "Cat allowed" : "Small dog allowed"),
  furnished: (v) => (v ? "Furnished" : "Unfurnished"),
  features: (v) => capital(v.map(featureName).join(", ")),
  built_since: (v) => `Built since ${v}`,
  layouts: join,
  max_floor: (v) => (v === 1 ? "1st floor only" : `${ordinal(v)} floor or lower`),
  available_by: (v) => `Available by ${longDate(v)}`,
  max_commute_minutes: null, // part of the commute's own chip
  sort: null,
  limit: null,
};

/** Filters where "no" means something too. */
const FALSE_COUNTS = ["furnished", "two_floors"];

/** The filters in use, one key per chip. */
export function activeFilters(args: SearchArgs): ChipKey[] {
  return (Object.keys(args) as (keyof SearchArgs)[])
    .filter((k) => CHIP[k] && args[k] !== undefined && (args[k] !== false || FALSE_COUNTS.includes(k)))
    .filter((k) => !(k === "max_bedrooms" && args.min_bedrooms) && !(k === "min_bedrooms" && !args[k]))
    .flatMap((k): ChipKey[] => (k === "features" ? (args.features ?? []).map((f): ChipKey => `features:${f}`) : [k]));
}

export function filterLabel(key: ChipKey, args: SearchArgs): string {
  const feature = featureOf(key);
  if (feature) return capital(featureName(feature));
  if (key === "max_commute_minutes") return `${args.max_commute_minutes} min commute limit`;
  const label = CHIP[key as keyof SearchArgs] as ((value: unknown, args: SearchArgs) => string) | null;
  return label?.(args[key as keyof SearchArgs], args) ?? String(key);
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
const PLACES = ["areas", "stations", "near", "map_area", "map_shape"] as const;
export function withoutPlace(args: SearchArgs): SearchArgs {
  const next = { ...args };
  for (const k of PLACES) delete next[k];
  return next;
}
export const samePlace = (a: SearchArgs, b: SearchArgs) => PLACES.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));

// ---- order ----
export const SORTS: Record<Sort, string> = {
  best_fit: "Best fit",
  best_value: "Best value",
  monthly_low: "Lowest monthly cost",
  monthly_high: "Highest monthly cost",
  move_in_low: "Lowest move-in cost",
  size_large: "Largest",
  newest: "Newest building",
  walk_short: "Closest to a station",
  commute: "Shortest commute",
};
export const usualSort = (args: SearchArgs): Sort => (args.prefer ? "best_fit" : "best_value");
export const sortOf = (args: SearchArgs): Sort => args.sort ?? usualSort(args);
export function sortedBy({ sort: _, ...args }: SearchArgs, sort: Sort): SearchArgs {
  return sort === usualSort(args) ? args : { ...args, sort };
}

// ---- the filters window ----
export type FieldKey =
  | "areas"
  | "home_types"
  | "max_monthly"
  | "max_move_in_cost"
  | "beds"
  | "layouts"
  | "min_size_m2"
  | "max_floor"
  | "commute_to"
  | "max_commute_minutes"
  | "max_walk_minutes"
  | "pet"
  | "available_by";
type Choice = [value: string, label: string];
export interface Field {
  key: FieldKey;
  label: string;
  /** Left out for the areas, which come from the data, and for the two that are typed. */
  choices?: Choice[];
  none?: string;
}

const choices = (values: number[], label: (n: number) => string): Choice[] => values.map((n) => [String(n), label(n)]);
const LAYOUTS: [Layout, string][] = [
  ["1R", "1R, one room"],
  ["1K", "1K, separate kitchen"],
  ["1DK", "1DK, eat-in kitchen"],
  ["1LDK", "1LDK, living room"],
  ["2LDK", "2LDK"],
  ["3LDK", "3LDK"],
  ["4LDK", "4LDK"],
];
export const FIELDS: Field[] = [
  { key: "areas", label: "Area" },
  {
    key: "home_types",
    label: "Type of home",
    choices: [
      ["concrete", "Apartment, concrete building"],
      ["wood", "Apartment, small wood building"],
      ["house", "House"],
    ],
  },
  {
    key: "max_monthly",
    label: "Monthly cost, up to",
    choices: choices(
      [50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 180, 200, 250, 300, 350, 400, 500].map((n) => n * 1000),
      yen,
    ),
  },
  {
    key: "max_move_in_cost",
    label: "Move-in cost, up to",
    choices: choices(
      [200, 300, 400, 500, 750, 1000].map((n) => n * 1000),
      yen,
    ),
  },
  {
    key: "beds",
    label: "Bedrooms",
    choices: [
      ["0-0", "Studio"],
      ["1-1", "1 bedroom"],
      ["2-2", "2 bedrooms"],
      ["1-", "1 or more"],
      ["2-", "2 or more"],
      ["3-", "3 or more"],
    ],
  },
  { key: "layouts", label: "Layout", choices: LAYOUTS },
  { key: "min_size_m2", label: "Size, at least", choices: choices([20, 25, 30, 40, 50, 60, 80], (n) => `${n} m²`) },
  { key: "max_floor", label: "Highest floor", choices: choices([1, 2, 3, 5, 10], (n) => (n === 1 ? "1st floor only" : ordinal(n))) },
  { key: "commute_to", label: "Commute to" },
  { key: "max_commute_minutes", label: "Commute, up to", choices: choices([10, 15, 20, 25, 30, 40, 50, 60, 75], (n) => `${n} minutes`) },
  { key: "max_walk_minutes", label: "Walk to the station", choices: choices([5, 7, 10, 15], (n) => `${n} minutes or less`) },
  {
    key: "pet",
    label: "Pet",
    none: "No pet",
    choices: [
      ["cat", "Cat"],
      ["dog", "Small dog"],
    ],
  },
  { key: "available_by", label: "Available by" },
];

export const TICKS: [ChipKey, string][] = [
  ["no_key_money", "No key money"],
  ["no_deposit", "No deposit"],
  ["parking", "Parking"],
  ["furnished", "Furnished"],
  ["two_floors", "Two floors inside"],
  ["features:elevator", "Elevator"],
  ["features:bike parking", "Bike parking"],
];

/** Filters in use that the window has no control for, such as a place the model chose. */
export function otherFilters(args: SearchArgs): ChipKey[] {
  const shown = new Set<string>([...FIELDS.map((f) => f.key), ...TICKS.map(([k]) => k), "min_bedrooms", "max_bedrooms", "prefer"]);
  return activeFilters(args).filter((k) => !shown.has(k));
}

/** What a field shows for this search. */
export function fieldValue(key: FieldKey, args: SearchArgs): string {
  if (key === "beds") return args.min_bedrooms || args.max_bedrooms !== undefined ? `${args.min_bedrooms ?? 0}-${args.max_bedrooms ?? ""}` : "";
  const value = args[key];
  return Array.isArray(value) ? value.join("|") : String(value ?? "");
}

/** The words for a value the model chose that is not among the field's own choices. */
export function valueLabel(key: FieldKey, args: SearchArgs): string {
  switch (key) {
    case "beds":
      return bedroomsLabel(args.min_bedrooms, args.max_bedrooms);
    case "max_monthly":
    case "max_move_in_cost":
      return yen(args[key] ?? 0);
    case "min_size_m2":
      return `${args[key]} m²`;
    case "max_commute_minutes":
      return `${args[key]} minutes`;
    case "max_walk_minutes":
      return `${args[key]} minutes or less`;
    case "max_floor":
      return ordinal(args[key] ?? 0);
    case "home_types":
      return filterLabel(key, args);
    default:
      return join([args[key] ?? ""].flat());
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
  if (key === "areas" || key === "home_types" || key === "layouts") return { ...args, [key]: value.split("|") };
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
