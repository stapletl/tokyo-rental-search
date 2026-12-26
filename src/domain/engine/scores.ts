import { GOOD_FIT, viewScore } from "./fit.ts";
import { metres, monthly, walkMinutes } from "./geo.ts";
import type { Names } from "./names.ts";
import { shortStation } from "./reasons.ts";
import type { Reach, Travel } from "./travel.ts";
import type { Dataset, Listing, Reason, Scores, Vibe, Wish } from "./types.ts";
import { PLACE_NOUN, WATER_VIEW } from "./words.ts";

const clamp = (v: number) => Math.max(0, Math.min(10, v));
const oneDecimal = (v: number) => Math.round(v * 10) / 10;
/** Homes this far or more from water say 990, so it means "not near". */
export const FAR = 990;
/** People walk to a place this close instead of taking a train. */
const WALKABLE = 25;

interface Closest {
  minutes: number;
  station: string;
  on_foot: boolean;
}

export type Scoring = ReturnType<typeof createScoring>;

/** How much of each thing a home has, 0 to 10, and the facts behind it. */
export function createScoring({ stations, listings }: Dataset, names: Names, travel: Travel, commute: (home: Listing, dest: string) => number) {
  const known = new Map<string, Scores>();
  const places = new Map<Vibe, Reach & { at: number[]; found: Map<string, Closest> }>();

  /** Minutes from the front door to the closest area known for something, on foot or by train, whichever is quicker. */
  function closest(home: Listing, vibe: Vibe): Closest {
    let place = places.get(vibe);
    if (!place) {
      const at = stations.flatMap((s, i) => (s.vibes.includes(vibe) ? [i] : []));
      place = { at, ...travel.nearest(at), found: new Map() };
      places.set(vibe, place);
    }
    const seen = place.found.get(home.id);
    if (seen) return seen;
    const own = names.indexOf.get(home.station) as number;
    let out: Closest = { minutes: home.walk_minutes + place.minutes[own], station: stations[place.origin[own]]?.name, on_foot: place.minutes[own] === 0 };
    for (const i of place.at) {
      if (i === own) continue;
      const minutes = walkMinutes(metres(home, stations[i]));
      if (minutes < WALKABLE && minutes < out.minutes) out = { minutes, station: stations[i].name, on_foot: true };
    }
    out.minutes = Math.max(1, Math.round(out.minutes));
    place.found.set(home.id, out);
    return out;
  }

  /**
   * Quiet starts at 10 and loses points for what is close by. Each loss fades with distance. The last step spreads
   * the scores out, so that a typical home gets about 7 and the noisiest streets get 2 or less.
   */
  function quiet(home: Listing): number {
    const { highway_m, main_road_m, rail_m } = home.nearby;
    const fade = (distance: number, reach: number) => Math.exp(-distance / reach);
    let crowd = 0;
    for (const s of stations) {
      if (Math.abs(s.lat - home.lat) > 0.008 || Math.abs(s.lng - home.lng) > 0.01) continue;
      const size = s.vibes.includes("nightlife") ? 6 : s.vibes.includes("shopping") || s.lines.length > 3 ? 3.5 : 1.2;
      crowd = Math.max(crowd, size * fade(metres(home, s), 330));
    }
    return clamp(10 - 4.5 * fade(highway_m, 90) - 2.8 * fade(main_road_m, 55) - 2.5 * fade(rail_m, 60) - crowd) ** 3 / 100;
  }

  function scores(home: Listing): Scores {
    const seen = known.get(home.id);
    if (seen) return seen;
    const vibesHere = names.stationAt(home.station).vibes;
    const reachable = (v: Vibe) => oneDecimal(clamp(10 - (closest(home, v).minutes - 5) * 0.4));
    const calm = oneDecimal(quiet(home));
    const park = closest(home, "green");
    const green = oneDecimal(park.on_foot ? clamp(10 - (park.minutes - 6) * 0.5) : clamp(3 - (park.minutes - 10) * 0.1));
    // The order of the keys is the order the tools report them in.
    const out: Scores = {
      quiet: calm,
      nightlife: reachable("nightlife"),
      cafes: reachable("cafes"),
      shopping: reachable("shopping"),
      "old-town": reachable("old-town"),
      international: reachable("international"),
      green,
      riverside: oneDecimal(Math.max(clamp(10 - (home.nearby.water_m - 100) / 90), vibesHere.includes("riverside") ? clamp(9 - home.walk_minutes * 0.4) : 0)),
      family: oneDecimal(clamp((vibesHere.includes("family") ? 4.5 : 1) + 0.35 * calm + 0.2 * green)),
    };
    known.set(home.id, out);
    return out;
  }

  let prices: number[] | undefined;
  /** The share of homes that cost more than this one, in percent. */
  function dearer(home: Listing): number {
    prices ??= listings.map(monthly).sort((a, b) => a - b);
    const own = monthly(home);
    let lo = 0;
    let hi = prices.length;
    while (lo < hi) {
      const i = (lo + hi) >> 1;
      if (prices[i] <= own) lo = i + 1;
      else hi = i;
    }
    return Math.floor((100 * (prices.length - lo)) / prices.length);
  }

  function describeQuiet(home: Listing, score: number): Reason {
    const { highway_m, main_road_m, rail_m } = home.nearby;
    if (score >= 6.5) {
      const road = Math.min(highway_m, main_road_m);
      const byRail = rail_m < 150;
      return { kind: "quiet", rail_m: byRail ? rail_m : null, road_m: road < (byRail ? 400 : FAR) ? road : null };
    }
    if (score >= 4.5) return { kind: "fairly quiet" };
    return { kind: "noisy", by: highway_m <= 80 || main_road_m <= 40 ? "road" : rail_m <= 80 ? "rail" : "crowd" };
  }

  /** What stands behind one score, so that a ranking can always be explained. */
  function reason(home: Listing, wish: Wish, dest?: string): Reason | null {
    const s = scores(home);
    const water = home.nearby.water_m;
    if (PLACE_NOUN[wish]) return { kind: "near", wishes: [wish], ...closest(home, wish as Vibe) };
    switch (wish) {
      case "quiet":
        return describeQuiet(home, s.quiet);
      case "riverside":
        return water < FAR ? { kind: "water", metres: water } : { kind: s.riverside > 4 ? "river" : "no water" };
      case "family":
        return { kind: s.family >= 6 ? "family" : "not family" };
      case "short_commute":
        return dest ? { kind: "commute", minutes: commute(home, dest), to: dest } : null;
      case "cheap":
        return dearer(home) >= 50 ? { kind: "cheap", percent: dearer(home) } : { kind: "not cheap" };
      case "spacious":
        return { kind: "size", m2: home.size_m2 };
      case "view":
        if (home.features.includes(WATER_VIEW)) return { kind: "view" };
        return viewScore(home) * 10 >= GOOD_FIT ? { kind: "high floor", floor: home.floor } : { kind: "not high" };
      case "new":
        return { kind: "built", year: home.year_built };
      case "short_walk":
        return { kind: "walk", minutes: home.walk_minutes };
      default:
        return null;
    }
  }

  /** One for each fact. Two things found at the same place share one: "5 min walk to Sendagi (old town, cafés)". */
  function reasons(home: Listing, wishes: Wish[], dest?: string): Reason[] {
    const out: Reason[] = [];
    for (const wish of wishes) {
      const r = reason(home, wish, dest);
      if (!r) continue;
      const same =
        r.kind === "near" && out.find((x) => x.kind === "near" && x.minutes === r.minutes && x.on_foot === r.on_foot && shortStation(x.station) === shortStation(r.station));
      if (same && same.kind === "near") same.wishes.push(wish);
      else out.push(r);
    }
    return out;
  }

  return { closest, scores, reasons };
}
