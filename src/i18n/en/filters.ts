import type { HomeType, Layout, Operator, SearchArgs, Sort, Wish } from "~/domain/engine/index.ts";
import type { FieldKey, TickGroup, TickKey } from "~/features/search/filters.ts";
import type { Names } from "../index.ts";
import { type Format, format, ordinal, plural } from "./format.ts";
import { features } from "./homes.ts";

const wishes: Record<Wish, string> = {
  quiet: "Quiet",
  nightlife: "Nightlife",
  cafes: "Cafés",
  green: "Parks",
  riverside: "Water",
  shopping: "Shops",
  "old-town": "Old town",
  family: "Families",
  international: "International area",
  cheap: "Low cost",
  spacious: "Space",
  view: "View",
  new: "Newer",
  short_walk: "Short walk",
  short_commute: "Short commute",
};
/** The same inside a sentence. */
const thing = (wish: string) => (wish === "new" ? "newer buildings" : (wishes[wish as Wish] ?? wish).toLowerCase());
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

const homeTypes: Record<HomeType, string> = { concrete: "Concrete building", wood: "Small wood building", house: "House" };
/** As a choice in the filters, where there is room to say what it is. */
const homeTypeChoices: Record<HomeType, string> = { concrete: "Apartment, concrete building", wood: "Apartment, small wood building", house: "House" };
const layoutChoices: Record<Layout, string> = {
  "1R": "1R, one room",
  "1K": "1K, separate kitchen",
  "1DK": "1DK, eat-in kitchen",
  "1LDK": "1LDK, living room",
  "2LDK": "2LDK",
  "3LDK": "3LDK",
  "4LDK": "4LDK",
};

function bedrooms(lo?: number, hi?: number) {
  if (hi === undefined) return lo ? `${plural(lo, "bedroom")} or more` : "Any bedrooms";
  if (!hi) return "Studio";
  if (lo === hi) return plural(hi, "bedroom");
  return lo ? `${lo} to ${hi} bedrooms` : `At most ${plural(hi, "bedroom")}`;
}
/** A few names in full, or else the first and how many more. */
const anyOf = (list: string[]) => (list.length > 3 ? `${list[0]} and ${list.length - 1} more` : list.join(" or "));

/** Each filter as a chip. Null for those that are part of another one's chip. */
export type Chips = { [K in keyof SearchArgs]-?: ((value: NonNullable<SearchArgs[K]>, args: SearchArgs, names: Names) => string) | null };
const chips = ({ price, size }: Format): Chips => ({
  close_to: (v) =>
    `Within ${Object.entries(v)
      .map(([k, m]) => `${m} min of ${k === "international" ? "an " : ""}${thing(k)}`)
      .join(", ")}`,
  prefer: (v) =>
    `Best for: ${Object.entries(v)
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => thing(k))
      .join(", ")}`,
  lines: (v, _, names) => `On the ${anyOf(v.map(names.line))} line`,
  map_area: () => "This map area",
  map_shape: () => "Area you drew",
  near: (v) => `Within ${v.km ?? 1} km of ${v.place ?? "a point"}`,
  areas: (v, _, names) => anyOf(v.map(names.area)),
  home_types: (v) => v.map((x) => homeTypes[x]).join(" or "),
  two_floors: (v) => (v ? "Two floors inside" : "No stairs inside"),
  parking: () => "Parking",
  stations: (v, _, names) => (v.length > 3 ? `Near ${v.length} stations, ${names.station(v[0])} to ${names.station(v.at(-1) ?? "")}` : `Near ${anyOf(v.map(names.station))}`),
  vibes: (v) => `Must be ${v.map((k) => MUST[k] ?? k).join(", ")}`,
  max_monthly: (v) => `Up to ${price(v)}/month`,
  min_monthly: (v) => `From ${price(v)}/month`,
  max_move_in_cost: (v) => `Move-in up to ${price(v)}`,
  min_bedrooms: (v, a) => bedrooms(v, a.max_bedrooms),
  max_bedrooms: (v, a) => bedrooms(a.min_bedrooms, v),
  min_size_m2: (v) => `${size(v)} or more`,
  max_size_m2: (v) => `Up to ${size(v)}`,
  max_walk_minutes: (v) => `${v} min walk or less`,
  commute_to: (v, a, names) => (a.max_commute_minutes ? `${a.max_commute_minutes} min to ${names.stop(v)}` : `Commute to ${names.stop(v)}`),
  no_key_money: () => "No key money",
  no_deposit: () => "No deposit",
  pet: (v) => ({ cat: "Cat allowed", dog: "Small dog allowed", any: "Pets allowed" })[v],
  furnished: (v) => (v ? "Furnished" : "Unfurnished"),
  features,
  built_since: (v) => `Built since ${v}`,
  layouts: (v) => anyOf(v),
  min_floor: (v) => `${ordinal(v)} floor or higher`,
  max_floor: (v) => (v === 1 ? "1st floor only" : `${ordinal(v)} floor or lower`),
  available_by: (v) => `Available by ${format.date(v)}`,
  max_commute_minutes: null,
  sort: null,
  limit: null,
});

const sorts: Record<Sort, string> = {
  best_fit: "Best fit",
  best_value: "Best value",
  monthly_low: "Lowest monthly cost",
  monthly_high: "Highest monthly cost",
  move_in_low: "Lowest move-in cost",
  size_large: "Largest",
  newest: "Newest building",
  newly_listed: "Newest listing",
  walk_short: "Closest to a station",
  commute: "Shortest commute",
};

const fields: Record<FieldKey, string> = {
  areas: "Area",
  lines: "Train line",
  min_monthly: "Monthly cost, at least",
  home_types: "Type of home",
  max_monthly: "Monthly cost, up to",
  max_move_in_cost: "Move-in cost, up to",
  beds: "Bedrooms",
  layouts: "Layout",
  min_size_m2: "Size, at least",
  max_size_m2: "Size, up to",
  min_floor: "Lowest floor",
  max_floor: "Highest floor",
  commute_to: "Commute to",
  max_commute_minutes: "Commute, up to",
  max_walk_minutes: "Walk to the station",
  built_since: "Built since",
  pet: "Pet",
  available_by: "Available by",
};
const ticks: Record<TickKey, string> = {
  no_key_money: "No key money",
  no_deposit: "No deposit",
  parking: "Parking",
  furnished: "Furnished",
  two_floors: "Two floors inside",
};
const tickGroups: Record<TickGroup, string> = { costs: "Costs", building: "Building", inside: "Inside", outside: "Position and outdoors" };
const operators: Record<Operator, string> = {
  JR: "JR",
  "Tokyo Metro": "Tokyo Metro",
  Toei: "Toei",
  Tokyu: "Tokyu",
  Keio: "Keio",
  Odakyu: "Odakyu",
  Seibu: "Seibu",
  Tobu: "Tobu",
  Keisei: "Keisei",
  Keikyu: "Keikyu",
  Sotetsu: "Sotetsu",
  Other: "Other lines",
};

export const filters = (format: Format) => ({
  title: "Filters",
  /** On the button, with the number of filters in use next to it. */
  button: "Filters",
  clearAll: "Clear all",
  clearFilters: "Clear all filters",
  /** What is said after something was wiped, with a button that brings it back. */
  undo: { cleared: "Cleared.", replaced: "The new area replaced the last place.", button: "Undo" },
  active: "Active filters. Select one to remove it",
  remove: (label: string) => `Remove filter: ${label}`,
  more: (n: number) => `${n} more`,
  without: (label: string) => `Without “${label}”`,
  matters: "What matters most?",
  mustHave: "Must have",
  alsoSet: "Also set",
  wishes,
  homeTypes,
  homeTypeChoices,
  layoutChoices,
  chips: chips(format),
  commuteLimit: (n: number) => `${n} min commute limit`,
  bedrooms,
  anyOf,
  sort: "Sort",
  sortBy: "Sort homes by",
  sorts,
  /** The order inside a sentence. */
  needsCommute: (name: string) => `${name} (set a commute in Filters first)`,
  fields,
  ticks,
  tickGroups,
  operators,
  any: "Any",
  noPet: "No pet",
  pets: { any: "Any pet", cat: "Cat", dog: "Small dog" },
  allOf: (region: string) => `All of ${region}`,
  beds: { "0-0": "Studio", "1-1": "1 bedroom", "2-2": "2 bedrooms", "1-": "1 or more", "2-": "2 or more", "3-": "3 or more" } as Record<string, string>,
  floor: (n: number) => (n === 1 ? "1st floor only" : ordinal(n)),
  floorUp: (n: number) => `${ordinal(n)} or higher`,
  /** 1982 is a choice of its own because of the code. */
  since: (year: number) => (year === 1982 ? "1982 (newer earthquake code)" : `${year}`),
  commuteChoice: (n: number) => `${n} minutes`,
  walkChoice: (n: number) => `${n} minutes or less`,
  anyStation: "Any station",
  unknownStation: (typed: string, some: boolean) => `We don't know a station called “${typed}”. ${some ? "Did you mean one of these?" : "Pick one from the list as you type."}`,
});
