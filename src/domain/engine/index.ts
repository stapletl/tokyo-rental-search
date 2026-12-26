// The search engine. Plain functions over the listing data, with no dependencies, so the page,
// the Worker and the MCP server run exactly the same code.
import { checkSearch, createCheck } from "./check.ts";
import { createFit, GOOD_FIT } from "./fit.ts";
import { km, legs, metres, monthly, moveIn, walkMinutes, wholeMinutes, within } from "./geo.ts";
import { createNames } from "./names.ts";
import { nearMisses } from "./nearMisses.ts";
import { sayReason } from "./reasons.ts";
import { createScoring, FAR } from "./scores.ts";
import { createTravel } from "./travel.ts";
import type {
  AreaOptions,
  Comparison,
  Dataset,
  Details,
  FilterKey,
  Filters,
  Listing,
  Match,
  Options,
  Reason,
  SearchArgs,
  SearchResult,
  Sort,
  Summary,
  ToolName,
  ToolResults,
  Trip,
  Vibe,
  Wish,
} from "./types.ts";
import { AROUND, fail, HOME_TYPES } from "./words.ts";

export { isAgainst, isDrawback, sayReason, shortStation } from "./reasons.ts";
export { TOOLS } from "./tools.ts";
export { createTravel } from "./travel.ts";
export type * from "./types.ts";
export { featureSpelled, isJapanese, plainJapanese } from "./words.ts";
export { GOOD_FIT };

export type Engine = ReturnType<typeof createEngine>;

const unique = <T>(list: T[]) => [...new Set(list)];
const median = (v: number[]) => [...v].sort((x, y) => x - y)[v.length >> 1];

export function createEngine(data: Dataset) {
  const { stations, listings, features, vibes } = data;
  const travel = createTravel(data);
  const names = createNames(data);
  const check = createCheck(data, names);
  const byId = new Map(listings.map((l) => [l.id, l]));

  // ---- getting around ----
  /** Front door to the destination station: the walk, waiting, trains and transfers. */
  function trip(home: Listing, dest: string): Trip {
    const to = names.indexOf.get(dest) as number;
    const own = home.station === dest;
    const train = home.walk_minutes + (own ? 0 : travel(to)[names.indexOf.get(home.station) as number]);
    const walk = own ? home.walk_minutes : walkMinutes(metres(home, stations[to]));
    const on_foot = own || (walk < 25 && walk <= train);
    return { minutes: wholeMinutes(on_foot ? walk : train), on_foot, ...(own ? {} : { train: wholeMinutes(train) }), ...legs(home, stations[to], walk) };
  }
  const commute = (home: Listing, dest: string) => trip(home, dest).minutes;
  const { closest, scores, reasons } = createScoring(data, names, travel, commute);

  // ---- filters: one test each, so an empty search can say which one to loosen ----
  function filtersFor(args: SearchArgs): Filters {
    const wards = new Set((args.areas ?? []).flatMap(names.wardsIn));
    const waterMinutes = (l: Listing) => (l.nearby.water_m < FAR ? walkMinutes(l.nearby.water_m) : Number.POSITIVE_INFINITY);
    return {
      areas: (l) => wards.has(l.ward),
      stations: (l, v) => v.includes(l.station),
      lines: (l, v) => names.stationAt(l.station).lines.some((line) => v.includes(line)),
      map_area: (l, [w, s, e, n]) => l.lng >= w && l.lng <= e && l.lat >= s && l.lat <= n,
      map_shape: (l, v) => within(v, l),
      near: (l, v) => km(l, v) <= (v.km ?? 1),
      vibes: (l, v) => v.every((x) => scores(l)[x] >= 6),
      close_to: (l, v) => Object.entries(v).every(([k, m]) => (k === "riverside" ? waterMinutes(l) : closest(l, k as Vibe).minutes) <= m),
      home_types: (l, v) => v.includes(l.home_type),
      two_floors: (l, v) => l.floors_inside > 1 === v,
      max_monthly: (l, v) => monthly(l) <= v,
      min_monthly: (l, v) => monthly(l) >= v,
      max_move_in_cost: (l, v) => moveIn(l).total <= v,
      min_bedrooms: (l, v) => l.bedrooms >= v,
      max_bedrooms: (l, v) => l.bedrooms <= v,
      min_size_m2: (l, v) => l.size_m2 >= v,
      max_size_m2: (l, v) => l.size_m2 <= v,
      min_floor: (l, v) => l.floor >= v,
      max_floor: (l, v) => l.floor <= v,
      layouts: (l, v) => v.includes(l.layout),
      max_walk_minutes: (l, v) => l.walk_minutes <= v,
      max_commute_minutes: (l, v, a) => commute(l, a.commute_to as string) <= v,
      no_key_money: (l, v) => !v || l.key_money_months === 0,
      no_deposit: (l, v) => !v || l.deposit_months === 0,
      pet: (l, v) => (v === "any" ? l.pets !== "none" : l.pets.includes(v)),
      parking: (l, v) => !v || l.parking !== "none",
      furnished: (l, v) => l.furnished === v,
      features: (l, v) => v.every((x) => l.features.includes(x)),
      built_since: (l, v) => l.year_built >= v,
      available_by: (l, v) => l.available_from <= v,
    };
  }

  /** What was asked for, heaviest wish first. */
  const askedFor = (a: SearchArgs): Wish[] =>
    unique([
      ...Object.entries(a.prefer ?? {})
        .sort((x, y) => y[1] - x[1])
        .map(([k]) => k as Wish),
      ...(Object.keys(a.close_to ?? {}) as Wish[]),
      ...(a.vibes ?? []),
    ]);

  /** How a home does on what was asked for. */
  const reasonsFor = (l: Listing, args: SearchArgs): Reason[] => (args.prefer || args.close_to || args.vibes ? reasons(l, askedFor(args), args.commute_to) : []);

  /** "Best value": rent per m², size and travel time, each scored against the other matches. Lower is better. */
  function createValue(among: Listing[], dest?: string) {
    const range = (f: (home: Listing) => number) => {
      const values = among.map(f);
      const lo = Math.min(...values);
      const hi = Math.max(...values);
      return (home: Listing) => (hi === lo ? 0.5 : (f(home) - lo) / (hi - lo));
    };
    const perM2 = range((l) => monthly(l) / l.size_m2);
    const size = range((l) => l.size_m2);
    const time = range((l) => (dest ? commute(l, dest) : l.walk_minutes));
    return (home: Listing) => 0.45 * perM2(home) - 0.25 * size(home) + 0.3 * time(home);
  }

  /** Every home that matches, in order. `every` lists the ones that fit less well too. */
  function match(raw: SearchArgs, every = false): Match {
    const args = check<SearchArgs>(raw, "search_listings");
    checkSearch(args);
    const filters = filtersFor(args);
    const active = Object.keys(args).filter((k): k is FilterKey => k in filters);
    const passes = (home: Listing, skip?: FilterKey) => active.every((k) => k === skip || (filters[k] as (h: Listing, v: unknown, a: SearchArgs) => boolean)(home, args[k], args));
    const passed = listings.filter((l) => passes(l));

    const { prefer, commute_to: dest } = args;
    const sort: Sort = args.sort ?? (prefer ? "best_fit" : "best_value");
    if ((sort === "commute" || prefer?.short_commute) && !dest) fail('Ranking by commute needs "commute_to".');
    if (sort === "best_fit" && !prefer) fail('Sorting by "best_fit" needs "prefer".');

    // With preferences, the homes that fit well are the answer: everything from 65 up, and never fewer than the best dozen.
    let hits = passed;
    let fits: Match["fits"] = null;
    let parts: Match["parts"];
    if (prefer && passed.length) {
      const f = createFit(prefer, { among: passed, scores, commute: (l) => commute(l, dest as string) });
      parts = f.parts;
      const all = new Map(passed.map((l) => [l.id, f.fit(l)]));
      const twelfth = [...all.values()].sort((x, y) => y - x)[Math.min(11, passed.length - 1)];
      const cut = Math.min(GOOD_FIT, twelfth);
      hits = every ? [...passed] : passed.filter((l) => (all.get(l.id) as number) >= cut);
      fits = all;
    }

    const value = createValue(passed, dest);
    const fitOf = (l: Listing) => fits?.get(l.id) ?? 0;
    const orders: Record<Sort, (home: Listing) => number> = {
      best_fit: (l) => -fitOf(l) + 0.9 * value(l),
      best_value: value,
      monthly_low: monthly,
      move_in_low: (l) => moveIn(l).total,
      size_large: (l) => -l.size_m2,
      newest: (l) => -l.year_built,
      newly_listed: (l) => -Date.parse(l.listed_on),
      commute: (l) => commute(l, dest as string),
      monthly_high: (l) => -monthly(l),
      walk_short: (l) => l.walk_minutes,
    };
    // Homes that tie, such as all those 3 minutes from a station, go by how good they are otherwise.
    const rank = new Map(hits.map((l) => [l, [orders[sort](l), -fitOf(l) + 0.9 * value(l)]]));
    hits.sort((x, y) => {
      const p = rank.get(x) as number[];
      const q = rank.get(y) as number[];
      return p[0] - q[0] || p[1] - q[1] || x.id.localeCompare(y.id);
    });

    let loosen: Match["loosen"];
    if (passed.length < 3 && active.length) {
      loosen = active
        .map((k) => ({ drop: k, was: args[k], matches_without_it: listings.filter((l) => passes(l, k)).length }))
        .filter((x) => x.matches_without_it > passed.length)
        .sort((x, y) => y.matches_without_it - x.matches_without_it)
        .slice(0, 4);
    }
    /** How well a home does on everything but the filters, as in the order of the list. */
    const meritAmong = (homes: Listing[]) => {
      const f = prefer && createFit(prefer, { among: homes, scores, commute: (l) => commute(l, dest as string) });
      const value = createValue(homes, dest);
      return (l: Listing) => (f?.fit(l) ?? 0) - 0.9 * value(l);
    };
    const near = passed.length ? {} : { nearMisses: (most: number) => nearMisses(args, { listings, filters, commute, meritAmong }, most) };
    return { args, hits, ...near, passed: passed.length, fits, parts, good: fits ? hits.filter((l) => fitOf(l) >= GOOD_FIT).length : null, sort, dest, loosen };
  }

  /** One home as the tools and the cards describe it. */
  function summary(l: Listing, dest?: string, args: SearchArgs = {}, fit?: number): Summary {
    const out: Summary = {
      id: l.id,
      building: l.building,
      home_type: HOME_TYPES[l.home_type],
      area: l.ward,
      station: l.station,
      walk_minutes: l.walk_minutes,
      lat: l.lat,
      lng: l.lng,
      monthly_total: monthly(l),
      layout: l.layout,
      bedrooms: l.bedrooms,
      size_m2: l.size_m2,
      ...(l.floors_inside > 1 ? { floors_inside: l.floors_inside } : {}),
      move_in_cost: moveIn(l).total,
      key_money_months: l.key_money_months,
      deposit_months: l.deposit_months,
      pets: l.pets,
      parking: l.parking,
      ...(l.parking_fee ? { parking_fee: l.parking_fee } : {}),
      furnished: l.furnished,
      year_built: l.year_built,
      features: l.features,
      scores: Object.fromEntries(Object.entries(scores(l)).map(([k, v]) => [k, Math.round(v)])) as Summary["scores"],
      available_from: l.available_from,
      listed_on: l.listed_on,
    };
    if (fit !== undefined) out.fit = fit;
    if (args.prefer || args.close_to || args.vibes) out.why = reasonsFor(l, args).map(sayReason);
    if (dest) {
      const t = trip(l, dest);
      out.commute = { to: dest, minutes: t.minutes, walk_minutes: t.walk, bike_minutes: t.bike };
    }
    if (args.near) {
      const t = legs(l, args.near);
      out.near = { to: args.near.place ?? "the point given", km: Math.round(km(l, args.near) * 10) / 10, walk_minutes: t.walk, bike_minutes: t.bike };
    }
    return out;
  }

  // ---- the tools ----
  function search(raw: SearchArgs): SearchResult {
    const { args, hits, passed, fits, good, sort, dest, loosen } = match(raw);
    const limit = Math.max(1, Math.min(20, Math.round(args.limit ?? 6)));
    return {
      total_matches: passed,
      ...(fits ? { good_fits: good } : {}),
      showing: Math.min(limit, hits.length),
      sorted_by: sort,
      results: hits.slice(0, limit).map((l) => summary(l, dest, args, fits?.get(l.id))),
      ...(loosen ? { loosen_one_filter: loosen } : {}),
    };
  }

  const find = (id: string) => byId.get(String(id).toUpperCase().trim()) ?? fail(`No listing "${id}". IDs look like ${listings[0].id} and come from search_listings.`);

  function get(raw: { id: string; commute_to?: string }): Details {
    const { id, commute_to } = check<{ id?: string; commute_to?: string }>(raw, "get_listing");
    const l = find(id || fail('"id" is required.'));
    const hubs = [...data.hubs, ...(commute_to && !data.hubs.includes(commute_to) ? [commute_to] : [])];
    const out: Details = {
      ...l,
      home_type: HOME_TYPES[l.home_type],
      area: l.ward,
      monthly_total: monthly(l),
      move_in: moveIn(l),
      lines: names.stationAt(l.station).lines,
      scores: scores(l),
      surroundings: reasons(l, AROUND).map(sayReason),
      commute_minutes: Object.fromEntries(hubs.map((h) => [h, commute(l, h)])),
    };
    if (commute_to) {
      const { walk, bike } = trip(l, commute_to);
      out.walk_and_bike = { to: commute_to, walk_minutes: walk, bike_minutes: bike };
    }
    return out;
  }

  function compare(raw: { ids: string[]; commute_to?: string; stay_months?: number }): Comparison {
    const args = check<{ ids?: string[]; commute_to?: string; stay_months?: number }>(raw, "compare_listings");
    const ids = unique(args.ids ?? []);
    if (ids.length < 2 || ids.length > 5) fail('"ids" needs 2 to 5 different listings.');
    const homes = ids.map(find);
    const dest = args.commute_to;
    const months = args.stay_months ?? 24;
    if (months < 1) fail('"stay_months" must be at least 1.');
    // Real monthly cost: everything paid that does not come back, spread over the stay.
    const effective = (l: Listing) => {
      const m = moveIn(l);
      return Math.round((m.total - m.refundable_deposit + monthly(l) * (months - 1)) / months);
    };
    const rows = homes.map((l) => ({ ...summary(l, dest), rent_per_m2: Math.round(monthly(l) / l.size_m2), stay_months: months, effective_monthly_cost: effective(l) }));
    const lowest = (f: (row: (typeof rows)[number]) => number) => rows.reduce((x, y) => (f(y) < f(x) ? y : x)).id;
    return {
      listings: rows,
      winners: {
        lowest_effective_monthly_cost: lowest((r) => r.effective_monthly_cost),
        lowest_move_in_cost: lowest((r) => r.move_in_cost),
        largest: lowest((r) => -r.size_m2),
        newest: lowest((r) => -r.year_built),
        shortest_walk: lowest((r) => r.walk_minutes),
        ...(dest ? { shortest_commute: lowest((r) => r.commute?.minutes ?? 0) } : {}),
      },
      note: "Effective monthly cost assumes the deposit comes back in full and there are no renewal fees.",
    };
  }

  function allOptions(): Options {
    const costs = listings.map(monthly);
    const inWard = (ward: string) => {
      const homes = listings.filter((l) => l.ward === ward);
      return { area: ward, homes: homes.length, median_yen_per_m2: Math.round(median(homes.map((l) => monthly(l) / l.size_m2))) };
    };
    return {
      listings: listings.length,
      regions: Object.fromEntries(names.regions.map((r) => [r, names.wards.filter((w) => names.wardRegion.get(w) === r).map(inWard)])),
      vibes,
      features,
      home_types: HOME_TYPES,
      commute_to: "Any station on the Greater Tokyo rail network",
      monthly_total_range: [Math.min(...costs), Math.max(...costs)],
      layouts: names.layouts,
      note: data.note,
    };
  }

  function areaOptions(area: string): AreaOptions {
    const inside = new Set(names.wardsIn(area));
    const homes = new Map<string, number>();
    for (const l of listings) if (inside.has(l.ward)) homes.set(l.station, (homes.get(l.station) ?? 0) + 1);
    const all = [...homes].sort((x, y) => y[1] - x[1]);
    return {
      area,
      stations: all.slice(0, 60).map(([name, count]) => {
        const s = names.stationAt(name);
        return { name, area: s.ward, homes: count, lines: s.lines, vibes: s.vibes };
      }),
      ...(all.length > 60 ? { stations_not_shown: all.length - 60, tip: "Ask for one ward or city to see all of its stations" } : {}),
    };
  }

  function options(raw: { area?: string }): Options | AreaOptions {
    const { area } = check<{ area?: string }>(raw, "list_options");
    return area ? areaOptions(area) : allOptions();
  }

  // biome-ignore lint/suspicious/noExplicitAny: each tool checks its own arguments, which come from a model
  const run: Record<ToolName, (args: any) => unknown> = { search_listings: search, get_listing: get, compare_listings: compare, list_options: options };

  return {
    /** Runs a tool by name, as a model calls it. Throws an error with a message the model can act on. */
    call<T extends ToolName>(name: T, args?: unknown): ToolResults[T] {
      return (Object.hasOwn(run, name) ? run[name](args) : fail(`Unknown tool "${name}".`)) as ToolResults[T];
    },
    match,
    summary,
    get,
    compare,
    allOptions,
    scores,
    trip,
    legs,
    monthly,
    /** The home with this id, if there is one. */
    home: (id: string) => byId.get(id),
    reasonsFor,
    /** The surroundings that were not asked about. */
    around: (home: Listing, args: SearchArgs) =>
      reasons(
        home,
        AROUND.filter((k) => !askedFor(args).includes(k)),
      ),
    station: names.station,
    /** Japanese names of stations, areas and lines. */
    japanese: names.japanese,
    /** Minutes by train from every station to this one. */
    reach: (name: string) => travel(names.indexOf.get(name) as number),
    /** The train lines that have homes, by who runs them. */
    lines: names.linesByOperator,
    regions: names.regions,
    wards: names.wards,
    wardRegion: names.wardRegion,
  };
}
