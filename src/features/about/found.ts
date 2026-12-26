// What the search engine finds for the three requests of the diagram on the About page. The page itself has no search engine:
// scripts/about/pictures.mts saves this in pictures/found.json, and a test checks that it is still true.
import type { Engine, Listing, Region, SearchArgs } from "~/domain/engine/index.ts";
import { GOOD_FIT } from "../../domain/engine/fit.ts";
import { inPreview } from "../map/preview.ts";
import { EXAMPLES } from "../search/examples.ts";

type Filter = keyof SearchArgs;
interface Traced {
  /** Which of the example searches it is. */
  example: number;
  /** Its filters, in the three steps in which the homes go out. */
  steps: Filter[][];
  /** Those that the check in `overlooked.ts` would miss if the AI left them out. It only knows plain words. */
  plain: Filter[];
  /** The station that the map names. */
  station: string;
}
export const REQUESTS: Record<"cat" | "house" | "yokohama", Traced> = {
  cat: { example: 2, steps: [["max_monthly", "commute_to"], ["prefer"], ["pet"]], plain: ["prefer", "max_monthly", "commute_to", "pet"], station: "Shibuya" },
  house: { example: 3, steps: [["max_monthly", "commute_to"], ["min_bedrooms"], ["home_types", "parking"]], plain: ["parking", "home_types", "max_monthly"], station: "Tokyo" },
  yokohama: { example: 4, steps: [["min_bedrooms", "max_monthly"], ["areas"], ["prefer"]], plain: ["prefer", "max_monthly"], station: "Yokohama" },
};
/** The filter of the first request that the AI leaves out in the story. It is the last step, so that what it takes out is what would be wrong without it. */
export const FORGOTTEN: Filter = "pet";
/** Whether a wish is among the filters of the first steps. It rules nothing out, so the homes left are the good fits, as on the start page. */
export const ranks = ({ steps }: Traced, first: number) => steps.slice(0, first).flat().includes("prefer");
/** The filters of an example, of which the longest commute is a part of the commute. */
export function argsOf({ example }: Traced, filters: Filter[]): SearchArgs {
  const all = EXAMPLES[example];
  return Object.fromEntries(filters.flatMap((key) => (key === "commute_to" ? [key, "max_commute_minutes" as const] : [key])).map((key) => [key, all[key]]));
}

/** The part of the map that all three fit in, also on a wide screen. It is what pictures/ground.svg shows. */
export const GROUND = { left: 1850, top: 1650, width: 2500, height: 1600 };
/** The home whose plan and photo the page shows. */
export const HOME = "TR-1722";

/** One path with a step to each home, which takes far less room than a circle each. */
export function dots(homes: Listing[]): string {
  let path = "";
  let [atX, atY] = [0, 0];
  for (const [x, y] of homes.map(inPreview).sort(([ax, ay], [bx, by]) => ay - by || ax - bx)) {
    path += `m${x - atX} ${y - atY}h0`;
    [atX, atY] = [x, y];
  }
  return path.replaceAll(" -", "-");
}

/** The homes that each step takes out, and those that are left. */
export function found(engine: Engine, { stations }: Region, listings: Listing[]) {
  const trace = (request: Traced) => {
    let homes = listings;
    const steps = request.steps.map((_, i) => {
      const { hits, fits } = engine.match(argsOf(request, request.steps.slice(0, i + 1).flat()), true);
      const right = new Set(hits.filter(({ id }) => !fits || (fits.get(id) ?? 0) >= GOOD_FIT).map(({ id }) => id));
      const gone = homes.filter(({ id }) => !right.has(id));
      homes = homes.filter(({ id }) => right.has(id));
      return { left: homes.length, gone: dots(gone) };
    });
    return { at: inPreview(stations.find(({ name }) => name === request.station) as Region["stations"][number]), steps, homes: dots(homes) };
  };
  const home = listings.find(({ id }) => id === HOME) as Listing;
  return { cat: trace(REQUESTS.cat), house: trace(REQUESTS.house), yokohama: trace(REQUESTS.yokohama), home: { building: home.building, at: inPreview(home) } };
}
