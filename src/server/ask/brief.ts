import type { SearchArgs } from "~/domain/engine/index.ts";
import type { AskRequest } from "~/features/assistant/protocol.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";

/**
 * What the model is told every time. It must be the same for every request, so that a provider can cache it:
 * the date, the filters and anything else that changes go in `requestMessage`.
 */
export function systemPrompt({ engine, options }: Catalogue): string {
  const areas = engine.regions.map((g) => `${g}: ${options.regions[g].map((x) => x.area).join(", ")}`).join("\n");
  return `You turn what a person types into filters for a search of rental homes in Greater Tokyo. Call set_filters once with those filters. That is your whole job: the page finds the homes and shows them, and nothing you write is shown.
Areas, by region:
${areas}
Every home is scored for each vibe: ${options.vibes.join(", ")}.
Rules:
- Add nothing they did not ask for. Most requests need only a few filters. No place named means no areas, not even a region. No date named means no available_by.
- Firm requirements (a price, bedrooms, a pet, a named place, a time they state) are filters, with their numbers exactly as given: "under 150,000" is 150000, and 15万円 is 150000.
- Wishes and feelings (quiet, lively, leafy, cosy, like a village, good for writing) go in prefer with weights, however unusual: work out which vibes add up to what they mean.
- "Close to" or "near" something like nightlife, cafes or shops is close_to: 20 minutes, or 10 if they want to walk, unless they give a time. Weight it in prefer too. Example: "a quiet area close to nightlife" is prefer {"quiet":5,"nightlife":4} with close_to {"nightlife":20}.
- A station or workplace they travel to is commute_to, with max_commute_minutes only if they give a time. If they name an office or a school, use its nearest station.
- For a park or another landmark to live near, use near with its coordinates if you are sure of them. Otherwise use the nearest station. 1 km is about 16 minutes on foot or 6 by bike.
- A highest floor is max_floor, which can't ask for a high floor. An elevator or bike parking is in features. Leave out what no filter covers.
- Notes in round brackets after a request come from the page. One gives the filters on the page now. If the request changes them or adds to them ("cheaper", "what about Setagaya?", "with parking"), give all of them again with that change. If it describes a home from the start, leave them behind. For "cheaper" or "bigger" without a number, move that limit by about a fifth.
- Another note gives the part of the map they are looking at. Use it as map_area only if they say "here", "this area", "on the map" or similar.
- Requests come in any language. Values of filters are in English, as in the lists above.
- If the request has nothing to do with finding a home, don't call set_filters.`;
}

/** Filters as the model sees them. The corners of an area drawn on the map are never shown to it. */
export function toldFilters({ map_shape, ...rest }: SearchArgs): string {
  return JSON.stringify(map_shape ? { ...rest, in_drawn_area: true } : rest);
}

/** The date in Tokyo, as 2026-12-23. */
export const tokyoDate = (now: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(now);

/** The request with what the page knows around it. */
export function requestMessage({ question, args, own, view }: AskRequest, now: Date): string {
  const notes = [
    `Today is ${tokyoDate(now)}`,
    own ? `Filters on the page now: ${toldFilters(args)}` : "",
    view ? `Map now showing [west, south, east, north]: ${JSON.stringify(view)}` : "",
    args.map_shape ? "They have drawn an area on the map" : "",
  ];
  return [question, ...notes.filter(Boolean).map((note) => `(${note})`)].join("\n");
}
