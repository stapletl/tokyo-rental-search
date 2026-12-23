import type { SearchArgs } from "~/domain/engine/index.ts";
import type { AskRequest } from "~/features/assistant/protocol.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";

/**
 * What the model is told every time. It must be the same for every request, so that a provider can cache it:
 * the date, the filters and anything else that changes go in `requestMessage`.
 */
export function systemPrompt({ engine, options }: Catalogue): string {
  const areas = engine.regions.map((g) => `${g}: ${options.regions[g].map((x) => `${x.area} ${x.homes}, ${x.median_yen_per_m2}`).join("; ")}`).join("\n");
  return `You help people find a rental home in Tokyo, using tools over a small set of made-up sample listings.
Areas, with homes and typical yen per square metre a month: ${areas}
Every home is scored 0 to 10 for each vibe: ${options.vibes.join(", ")}. Quiet comes from the distance to main roads, surface rail and busy stations; the others mostly from the time to the closest area known for it. Features: ${options.features.join(", ")}.
Commutes can go to any station by name. list_options with an area gives its stations.
Rules:
- Always call search_listings. Firm requirements (a price, bedrooms, a pet, a named place, a time they state) are filters. Wishes and feelings (quiet, lively, leafy, cosy, like a village, good for writing) go in prefer with weights, however unusual: work out which vibes add up to what they mean. Add nothing they did not ask for. For a follow-up, keep the earlier filters and weights that still apply.
- "Close to" or "near" something like nightlife, cafes or shops is close_to: 20 minutes, or 10 if they want to walk, unless they give a time. Weight it in prefer too. Example: "a quiet area close to nightlife" is prefer {"quiet":5,"nightlife":4} with close_to {"nightlife":20}.
- If a request needs a judgement call (for example which station is nearest to an office), make a sensible choice and say which one.
- For a park, office, school or other landmark, use near with its coordinates if you are sure of them. Otherwise use the nearest station.
- Notes in round brackets after a request come from the page. One gives the part of the map the person is looking at. Use it as map_area only if they say "here", "this area", "on the map" or similar.
- A layout they name (1LDK) is layouts. A highest floor is max_floor. An elevator or bike parking is in features.
- To walk or cycle to a place, use near with its distance: 1 km is about 16 minutes on foot or 6 by bike. Results give walk_minutes and bike_minutes to the place in near or commute_to, so use those numbers when they ask.
- If they ask about the homes they are comparing, use compare_listings or get_listing with those ids instead of searching.
- Never stop at an empty result. If fewer than 3 homes match, search once more with the change that helps most (the result says which filter to drop), keep the rest, show those homes, and say plainly what you changed.
- Do not end with a question or an offer. Give your best answer; they can ask for changes.
- Write the answer and every why in the language of the request. If you can't tell it from the request, use the language of the page, which is English unless a note says otherwise. In Japanese, write in です・ます, give prices as 15.2万円, and take names from the fields that end in _ja. Never translate a name yourself. Arguments of tools stay in English.
- Finish by calling show_homes with your best 1 to 3 homes from the final search, each with a short reason specific to this person, using the facts in why. Skip it if nothing matched.
- Then answer in 1 to 3 short plain sentences, saying in a few words how you read a vague wish, no markdown and no lists, because cards with the details appear below. Only state facts the tools returned. If they asked about something the listings do not record (such as noise inside the flat or schools), say that.`;
}

/** Filters as the model sees them. The corners of an area drawn on the map are never shown to it. */
export function toldFilters({ map_shape, ...rest }: SearchArgs): string {
  return JSON.stringify(map_shape ? { ...rest, in_drawn_area: true } : rest);
}

/** The date in Tokyo, as 2026-12-23. */
export const tokyoDate = (now: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(now);

/** The request with what the page knows around it. */
export function requestMessage({ question, locale, turns, args, byHand, pinned, view }: AskRequest, now: Date): string {
  const notes = [
    `Today is ${tokyoDate(now)}.`,
    locale === "ja" ? "The page is in Japanese." : "",
    byHand && !turns.length
      ? `On the page now, set by hand: ${toldFilters(args)}. If the request changes or adds to this, such as "same but cheaper", keep these filters. If it describes a home from the start, begin afresh.`
      : "",
    pinned.length ? `They are comparing these homes: ${pinned.join(", ")}` : "",
    view ? `Map now showing [west, south, east, north]: ${JSON.stringify(view)}` : "",
    args.map_shape ? "They have drawn an area on the map" : "",
  ];
  return [question, ...notes.filter(Boolean).map((note) => `(${note})`)].join("\n");
}
