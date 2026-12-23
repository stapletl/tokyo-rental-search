// Works out what the page shows for a search. No React here, so it can be tested on its own.
import { type FitPart, GOOD_FIT, type Listing, type Match, type SearchArgs, type Sort, type Summary } from "~/domain/engine/index.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { activeFilters, type ChipKey, filterLabel, SORTS, sortOf } from "./filters.ts";
import { count, duration, plural, stationName } from "./format.ts";
import type { Pick, SearchState } from "./state.ts";

export interface Part {
  title?: string;
  /** Said after the title in lighter type. */
  note?: string;
  homes: Summary[];
}

export interface Results {
  args: SearchArgs;
  sort: Sort;
  /** Every home in the list, in order: the model's picks first, until the person sorts it another way. */
  order: Listing[];
  parts: Part[];
  shown: number;
  passed: number;
  dest?: string;
  heading: { text: string; of?: string };
  /** The button that closes the filters. */
  showButton: string;
  loosen: { key: ChipKey; label: string; homes: string }[];
  /** Homes that match but fit less well, when they are left out of the list. */
  weaker: { hidden: number; listed: string; onTop: boolean } | null;
  picks: Pick[];
  map: MapInfo;
  fitOf(home: Listing): number | undefined;
  partsOf(home: Listing): FitPart[];
}

/** What only the map needs. */
export interface MapInfo {
  /** Homes that stand out: the model's picks, or else the five best fits. */
  stars: string[];
  starLabel: string;
  noun: string;
  total: string;
}

type Input = { [K in "args" | "picks" | "limit" | "everything" | "resorted"]: SearchState[K] };

export function resultsOf({ engine, home }: Catalogue, { args, picks, limit, everything, resorted }: Input): Results {
  const match = engine.match(args, everything);
  const { hits, dest, passed, fits, good } = match;
  const sort = sortOf(args);
  const fitOf = (l: Listing) => fits?.get(l.id);
  const isGood = (l: Listing) => !fits || (fits.get(l.id) ?? 0) >= GOOD_FIT;

  const chosen = resorted ? [] : picks.map((p) => home(p.id));
  const rest = hits.filter((l) => !chosen.includes(l));
  const mixed = !!(fits && good && good < hits.length && sort === "best_fit");
  const order = [...chosen, ...(mixed ? [...rest.filter(isGood), ...rest.filter((l) => !isGood(l))] : rest)];
  const weakAt = mixed ? order.findIndex((l, i) => i >= chosen.length && !isGood(l)) : -1;
  const shown = order.slice(0, limit).map((l) => engine.summary(l, dest, args, fitOf(l)));

  const left = passed - hits.length;
  const onTop = left > 0 && sort !== "best_fit";
  const narrowed = activeFilters(args).some((k) => k !== "prefer");

  return {
    args,
    sort,
    order,
    parts: partsIn(shown, chosen.length && order.length > chosen.length ? chosen.length : -1, weakAt, sort),
    shown: shown.length,
    passed,
    dest,
    heading: headingFor(match, narrowed),
    showButton: passed ? (fits && good ? `Show ${plural(good, "good fit")}` : `Show ${plural(fits ? hits.length : passed, "home")}`) : "No homes match",
    loosen: (match.loosen ?? []).map((x) => ({ key: x.drop, label: `Without “${filterLabel(x.drop, args)}”`, homes: plural(x.matches_without_it, "home") })),
    weaker: left > 0 && (onTop || order.length <= limit) ? { hidden: left, onTop, listed: plural(hits.length, good ? "good fit" : "closest home") } : null,
    picks,
    map: {
      stars: picks.length ? picks.map((p) => p.id) : fits ? (sort === "best_fit" ? hits : engine.match({ ...args, sort: "best_fit" }).hits).slice(0, 5).map((l) => l.id) : [],
      starLabel: picks.length ? "Top picks" : fits ? "Best fits" : "",
      noun: fits && good && good === hits.length ? "good fit" : "home",
      total: fits && good ? `${plural(good, "good fit")}${good < hits.length ? ` of ${count(hits.length)} homes` : ""}` : plural(hits.length, "home"),
    },
    fitOf,
    partsOf: (l) => (fits?.has(l.id) ? (match.parts?.(l) ?? []) : []),
  };
}

function headingFor({ passed, fits, good, hits }: Match, narrowed: boolean): Results["heading"] {
  if (!passed) return { text: "Nothing matches all of that" };
  const matches = `${plural(passed, "home")} ${passed === 1 ? "matches" : "match"}`;
  if (!fits) return { text: narrowed ? matches : plural(passed, "home") };
  const text = good ? plural(good, "good fit") : hits.length < passed ? plural(hits.length, "closest home") : matches;
  return { text, ...((good || hits.length) < passed ? { of: `of ${count(passed)} ${narrowed ? "matches" : "homes"}` } : {}) };
}

/** Splits the list under headings: the model's picks, more homes, weaker fits. */
function partsIn(shown: Summary[], picksEnd: number, weakAt: number, sort: Sort): Part[] {
  const breaks: { at: number; title?: string; note?: string }[] = [{ at: 0, title: picksEnd > 0 ? "Top picks" : weakAt === 0 ? "Weaker fits" : undefined }];
  if (picksEnd > 0 && picksEnd < shown.length && picksEnd !== weakAt) breaks.push({ at: picksEnd, title: "More homes", note: `by ${SORTS[sort].toLowerCase()}` });
  if (weakAt > 0 && weakAt < shown.length) breaks.push({ at: weakAt, title: "Weaker fits" });
  return breaks.map(({ at, title, note }, i) => ({ title, note, homes: shown.slice(at, breaks[i + 1]?.at) }));
}

/** A way to get from a home to a place that was named. */
export interface Way {
  to: { station: string } | { place: NonNullable<SearchArgs["near"]> };
  how: "trip" | "walk" | "bike";
  minutes: number;
  /** Another way, if it is worth a mention. */
  or?: { how: "walk" | "bike"; minutes: number };
}
/** How to get from a home to the places that were named: a station to commute to, or a spot to live near. */
export function waysTo({ engine }: Catalogue, home: Listing, { commute_to, near }: SearchArgs): Way[] {
  const out: Way[] = [];
  if (commute_to) {
    const t = engine.trip(home, commute_to);
    const how = !t.on_foot && t.walk <= 30 ? "walk" : t.on_foot || t.bike <= 30 ? "bike" : null;
    out.push({ to: { station: commute_to }, how: t.on_foot ? "walk" : "trip", minutes: t.minutes, ...(how ? { or: { how, minutes: t[how] } } : {}) });
  }
  if (near) {
    const t = engine.legs(home, near);
    out.push({ to: { place: near }, ...(t.walk <= 45 ? { how: "walk", minutes: t.walk, or: { how: "bike", minutes: t.bike } } : { how: "bike", minutes: t.bike }) });
  }
  return out;
}
/** `short` leaves out the other way. */
export function sayWay({ to, how, minutes, or }: Way, short = false): string {
  const name = "station" in to ? stationName(to.station) : placeName(to.place);
  const first = how === "bike" ? `${duration(minutes)} by bike to ${name}` : `${minutes} min ${how} to ${name}`;
  return or && !short ? `${first}, ${or.minutes} min ${or.how === "walk" ? "on foot" : "by bike"}` : first;
}
export const placeName = (near: NonNullable<SearchArgs["near"]>) => near.place ?? "the point you chose";
