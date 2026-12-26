export type Vibe = "quiet" | "nightlife" | "cafes" | "green" | "riverside" | "family" | "shopping" | "old-town" | "international";
/** What a person can ask to be ranked by: a vibe, or something about the home itself. */
export type Wish = Vibe | "cheap" | "spacious" | "view" | "new" | "short_commute" | "short_walk";
export type HomeType = "concrete" | "wood" | "house";
export type Layout = "1R" | "1K" | "1DK" | "1LDK" | "2LDK" | "3LDK" | "4LDK";
export type Sort = "best_fit" | "best_value" | "monthly_low" | "monthly_high" | "move_in_low" | "size_large" | "newest" | "newly_listed" | "walk_short" | "commute";
/** Who runs a train line. */
export type Operator = "JR" | "Tokyo Metro" | "Toei" | "Tokyu" | "Keio" | "Odakyu" | "Seibu" | "Tobu" | "Keisei" | "Keikyu" | "Sotetsu" | "Other";

export interface Point {
  lat: number;
  lng: number;
}

export interface Listing extends Point {
  id: string;
  building: string;
  home_type: HomeType;
  ward: string;
  station: string;
  walk_minutes: number;
  /** Metres to each. 990 means "that far or more". */
  nearby: { highway_m: number; main_road_m: number; rail_m: number; water_m: number };
  rent: number;
  management_fee: number;
  layout: Layout;
  bedrooms: number;
  size_m2: number;
  floor: number;
  floors_in_building: number;
  floors_inside: number;
  year_built: number;
  deposit_months: number;
  key_money_months: number;
  agency_fee_months: number;
  pets: "none" | "small dog or cat" | "small dog only" | "cat only";
  parking: "none" | "space for a fee" | "space included" | "carport included" | "built-in garage";
  parking_fee?: number;
  furnished: boolean;
  features: string[];
  available_from: string;
  /** When it was first offered. */
  listed_on: string;
  last_checked: string;
}

export interface Station extends Point {
  name: string;
  jp: string;
  lines: string[];
  area: string;
  ward: string;
  vibes: Vibe[];
}

export interface Network {
  /** Trains: the stations they stop at, as indexes, and the minutes between them. */
  services: { code: number; stops: number[]; mins: number[] }[];
  /** Stations within a walk of each other: from, to, minutes. */
  walks: [number, number, number][];
  /** Pairs of lines whose trains run through onto each other. */
  through: [number, number][];
}

export interface Region {
  note: string;
  hubs: string[];
  features: string[];
  vibes: Vibe[];
  areas: { name: string; region: string; central: number }[];
  /** Japanese names by the English ones. A station has its own next to it. */
  jp: { regions: Record<string, string>; wards: Record<string, string>; lines: Record<string, string> };
  stations: Station[];
  network: Network;
}

export interface Dataset extends Region {
  listings: Listing[];
}

export interface Near extends Point {
  km?: number;
  place?: string;
}

/** The arguments of `search_listings`. The page keeps its filters in the same shape. */
export interface SearchArgs {
  areas?: string[];
  stations?: string[];
  /** Train lines that the home's nearest station is on. */
  lines?: string[];
  map_area?: [west: number, south: number, east: number, north: number];
  near?: Near;
  map_shape?: [lng: number, lat: number][];
  vibes?: Vibe[];
  close_to?: Partial<Record<Vibe, number>>;
  prefer?: Partial<Record<Wish, number>>;
  home_types?: HomeType[];
  two_floors?: boolean;
  max_monthly?: number;
  min_monthly?: number;
  max_move_in_cost?: number;
  min_bedrooms?: number;
  max_bedrooms?: number;
  min_size_m2?: number;
  max_size_m2?: number;
  layouts?: Layout[];
  min_floor?: number;
  max_floor?: number;
  max_walk_minutes?: number;
  commute_to?: string;
  max_commute_minutes?: number;
  no_key_money?: boolean;
  no_deposit?: boolean;
  /** `any`: a home that takes some pet, for someone who has not said which. */
  pet?: "cat" | "dog" | "any";
  parking?: boolean;
  furnished?: boolean;
  features?: string[];
  built_since?: number;
  available_by?: string;
  sort?: Sort;
  limit?: number;
}
export type FilterKey = Exclude<keyof SearchArgs, "prefer" | "commute_to" | "sort" | "limit">;
/** One test for each filter. */
export type Filters = { [K in FilterKey]: (home: Listing, value: NonNullable<SearchArgs[K]>, args: SearchArgs) => boolean };
/** A filter, or one feature of its own as "features:elevator". */
export type Condition = FilterKey | `features:${string}`;

export type Scores = Record<Vibe, number>;

/** Minutes on foot and by bike. */
export interface Legs {
  walk: number;
  bike: number;
}
export interface Trip extends Legs {
  /** The quicker of train and foot. */
  minutes: number;
  on_foot: boolean;
  /** Left out at the home's own station. */
  train?: number;
}

export interface MoveIn {
  total: number;
  refundable_deposit: number;
  parts: {
    first_month: number;
    deposit: number;
    key_money: number;
    agency_fee_with_tax: number;
    guarantor_estimate: number;
    locks_and_insurance_estimate: number;
  };
}

export interface Loosen {
  drop: FilterKey;
  was: unknown;
  matches_without_it: number;
}

/** A fact about a home and its surroundings, as data. `sayReason` puts it in English. */
export type Reason =
  | { kind: "near"; wishes: Wish[]; minutes: number; on_foot: boolean; station: string }
  /** Metres are null where there is nothing close enough to mention. */
  | { kind: "quiet"; rail_m: number | null; road_m: number | null }
  | { kind: "noisy"; by: "road" | "rail" | "crowd" }
  | { kind: "water"; metres: number }
  | { kind: "fairly quiet" | "river" | "no water" | "family" | "not family" | "not cheap" }
  | { kind: "commute"; minutes: number; to: string }
  | { kind: "cheap"; percent: number }
  | { kind: "size"; m2: number }
  | { kind: "built"; year: number }
  | { kind: "walk"; minutes: number }
  | { kind: "view" | "not high" }
  | { kind: "high floor"; floor: number };

/** A home that comes close, and the filters it does not pass. */
export interface NearMiss {
  home: Listing;
  missing: Condition[];
}

/** What a fit score is made of: the wish, how the home did out of 10, and its weight. */
export type FitPart = [wish: Wish, score: number, weight: number];

export interface Match {
  args: SearchArgs;
  /** The homes to show, best first. With preferences, only the ones that fit well unless every home was asked for. */
  hits: Listing[];
  /** How many homes pass every filter. */
  passed: number;
  fits: Map<string, number> | null;
  parts?: (home: Listing) => FitPart[];
  /** How many of the hits fit well (65 or more), or null without preferences. */
  good: number | null;
  sort: Sort;
  dest?: string;
  loosen?: Loosen[];
  /** Only when no home passes: the ones that come closest, at most this many. */
  nearMisses?: (most: number) => NearMiss[];
}

export interface Summary extends Point {
  id: string;
  building: string;
  home_type: string;
  area: string;
  station: string;
  walk_minutes: number;
  monthly_total: number;
  layout: Layout;
  bedrooms: number;
  size_m2: number;
  floors_inside?: number;
  move_in_cost: number;
  key_money_months: number;
  deposit_months: number;
  pets: Listing["pets"];
  parking: Listing["parking"];
  parking_fee?: number;
  furnished: boolean;
  year_built: number;
  features: string[];
  scores: Scores;
  available_from: string;
  listed_on: string;
  fit?: number;
  why?: string[];
  commute?: { to: string; minutes: number; walk_minutes: number; bike_minutes: number };
  near?: { to: string; km: number; walk_minutes: number; bike_minutes: number };
}

export interface SearchResult {
  total_matches: number;
  good_fits?: number | null;
  showing: number;
  sorted_by: Sort;
  results: Summary[];
  loosen_one_filter?: Loosen[];
}

export interface Details extends Omit<Listing, "home_type"> {
  home_type: string;
  area: string;
  monthly_total: number;
  move_in: MoveIn;
  lines: string[];
  scores: Scores;
  surroundings: string[];
  commute_minutes: Record<string, number>;
  walk_and_bike?: { to: string; walk_minutes: number; bike_minutes: number };
}

export interface Comparison {
  listings: (Summary & { rent_per_m2: number; stay_months: number; effective_monthly_cost: number })[];
  winners: {
    lowest_effective_monthly_cost: string;
    lowest_move_in_cost: string;
    largest: string;
    newest: string;
    shortest_walk: string;
    shortest_commute?: string;
  };
  note: string;
}

export interface Options {
  listings: number;
  regions: Record<string, { area: string; homes: number; median_yen_per_m2: number }[]>;
  vibes: Vibe[];
  features: string[];
  home_types: Record<HomeType, string>;
  commute_to: string;
  monthly_total_range: [number, number];
  layouts: Layout[];
  note: string;
}

export interface AreaOptions {
  area: string;
  stations: { name: string; area: string; homes: number; lines: string[]; vibes: Vibe[] }[];
  stations_not_shown?: number;
  tip?: string;
}

export type ToolName = "search_listings" | "get_listing" | "compare_listings" | "list_options";
export interface ToolResults {
  search_listings: SearchResult;
  get_listing: Details;
  compare_listings: Comparison;
  list_options: Options | AreaOptions;
}
