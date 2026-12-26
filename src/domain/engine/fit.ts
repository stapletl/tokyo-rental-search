import { monthly } from "./geo.ts";
import type { FitPart, Listing, Scores, Vibe, Wish } from "./types.ts";
import { WATER_VIEW } from "./words.ts";

/** Homes from here up count as a good fit. */
export const GOOD_FIT = 65;

const clamp = (v: number) => Math.max(0, Math.min(10, v));

/** Nobody looked out of the windows, so apart from the sea and rivers it goes by the floor: the 6th is good, and from the 8th up is full marks. */
export const viewScore = (l: Listing) => (l.features.includes(WATER_VIEW) ? 10 : clamp((l.floor - 1) * 1.5));

interface Context {
  /** The homes that passed the filters. "Cheap" and "spacious" are judged against these. */
  among: Listing[];
  scores: (home: Listing) => Scores;
  commute: (home: Listing) => number;
}

/** Fit, 0 to 100: a weighted average, pulled toward the weakest point so that one great score can't hide a poor one. */
export function createFit(prefer: Partial<Record<Wish, number>>, { among, scores, commute }: Context) {
  const rank = (f: (home: Listing) => number) => {
    const sorted = among.map(f).sort((a, b) => a - b);
    return (home: Listing) => {
      const x = f(home);
      let lo = 0;
      let hi = sorted.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (sorted[mid] < x) lo = mid + 1;
        else hi = mid;
      }
      return sorted.length < 2 ? 5 : (10 * lo) / (sorted.length - 1);
    };
  };
  const own: Partial<Record<Wish, (home: Listing) => number>> = {
    cheap: rank((l) => -monthly(l)),
    spacious: rank((l) => l.size_m2),
    view: viewScore,
    new: (l) => clamp((l.year_built - 1980) / 4.5),
    short_walk: (l) => clamp(10 - (l.walk_minutes - 1) * 0.6),
    short_commute: (l) => clamp(10 - (commute(l) - 10) * 0.2),
  };
  const wishes = Object.entries(prefer) as [Wish, number][];
  const sum = wishes.reduce((a, [, weight]) => a + weight, 0);
  const heaviest = Math.max(...wishes.map(([, weight]) => weight));

  const parts = (home: Listing) => wishes.map(([wish, weight]): FitPart => [wish, own[wish]?.(home) ?? scores(home)[wish as Vibe], weight]);
  const fit = (home: Listing) => {
    let average = 0;
    let lowest = 10;
    for (const [, score, weight] of parts(home)) {
      average += (score * weight) / sum;
      lowest = Math.min(lowest, 10 - ((10 - score) * weight) / heaviest);
    }
    return Math.round(6.5 * average + 3.5 * lowest);
  };
  return { fit, parts };
}
