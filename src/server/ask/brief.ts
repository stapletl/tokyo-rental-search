import type { AskRequest } from "~/features/assistant/protocol.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import type { ToolFilters } from "./tools.ts";

/**
 * Requests with their filters, for the model to go by. A model that doesn't think follows these better than rules.
 * Never take one from scripts/models/cases.ts, which would then measure nothing.
 */
export const EXAMPLES: [string, ToolFilters][] = [
  ["Two-bedroom flat in Nerima for up to ¥210,000, I have a dog", { areas: ["Nerima"], min_bedrooms: 2, max_monthly: 210_000, pet: "dog" }],
  ["studio with an elevator, 15 minutes or less to Ikebukuro", { max_bedrooms: 0, features: ["elevator"], commute_to: "Ikebukuro", max_commute_minutes: 15 }],
  ["a one-bedroom on the top floor, south-facing", { min_bedrooms: 1, features: ["top floor", "south-facing"] }],
  ["2LDK in Adachi, on a low floor", { areas: ["Adachi"], layouts: ["2LDK"], max_floor: 2 }],
  ["2LDK以上、駐車場と庭付き、八王子市", { areas: ["Hachioji"], min_bedrooms: 2, parking: true, features: ["garden"] }],
  ["I paint at home and would rather have old streets than bars", { prefer: { "old-town": 5, quiet: 4 } }],
  ["pet-friendly 1K with a nice view, an oven and a rooftop terrace", { layouts: ["1K"], pet: "any", prefer: { view: 5 }, not_covered: ["oven", "rooftop terrace"] }],
  ["ペット可で床下収納のある部屋、11万円以下", { pet: "any", max_monthly: 110_000, not_covered: ["床下収納"] }],
  ["On the Ginza Line, second floor or higher, 25 to 45 m2, air con", { lines: ["Ginza"], min_floor: 2, min_size_m2: 25, max_size_m2: 45, features: ["air conditioning"] }],
  ["この地図の範囲で家具付きのワンルーム", { in_map_view: true, furnished: true, max_bedrooms: 0 }],
];

/**
 * What the model is told every time. It must be the same for every request, so that a provider can cache it:
 * the date and anything else that changes go in `requestMessage`.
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
- "Pet friendly" with no animal named is pet "any".
- Wishes and feelings (quiet, lively, leafy, cosy, like a village, good for writing) go in prefer with weights, however unusual: work out which vibes add up to what they mean.
- "Close to" or "near" something like nightlife, cafes or shops is close_to: 20 minutes, or 10 if they want to walk, unless they give a time. Weight it in prefer too. Example: "a quiet area close to nightlife" is prefer {"quiet":5,"nightlife":4} with close_to {"nightlife":20}.
- Bedrooms: "two bedrooms" is min_bedrooms 2, "one bedroom" is min_bedrooms 1, and a studio, one-room flat or ワンルーム is max_bedrooms 0. layouts is only for a code they write themselves, such as 2LDK or 1K, and then without bedrooms. With "or bigger" (1LDK以上) it is min_bedrooms instead.
- A station or workplace they travel to is commute_to. If they give a time for the trip, it always goes in max_commute_minutes. If they name an office or a school, use its nearest station.
- For a park or another landmark to live near, use near with its coordinates if you are sure of them. Otherwise use the nearest station. 1 km is about 16 minutes on foot or 6 by bike.
- A train line they want to live on, as in "along the Mita Line" or 三田線沿線, is lines. One that they only travel by is not.
- max_floor is for people who want a low floor, and min_floor for a lowest one they state: "not the ground floor" and 2階以上 are 2. The top floor is in features, and so are a garden, a balcony, an elevator and bike parking.
- A good view or a high floor is view in prefer. The feature "sea or river view" is only for people who name the sea, a river or other water.
- What they want that nothing here covers goes in not_covered, copied from the request word for word. Not what you set a filter or a wish for, and not what they say about themselves.
- Every request is a new search. If it points back to an earlier one ("same but up to 120,000"), use only what it says itself.
- "Here", "this area", "on the map" or similar, with no place named, is in_map_view: the page knows what its map shows. An area they say they drew is in_drawn_area.
- Requests come in any language. Values of filters are in English, as in the lists above.
- If the request has nothing to do with finding a home, don't call set_filters. Otherwise always call it, even for a single wish.
Examples:
${EXAMPLES.map(([request, filters]) => `${request} → ${JSON.stringify(filters)}`).join("\n")}`;
}

/** The date in Tokyo, as 2026-12-23. */
export const tokyoDate = (now: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(now);

/** The request and the date. That an area is drawn on the map is not said: told of one, the model kept to it unasked. */
export const requestMessage = ({ question }: AskRequest, now: Date) => `${question}\n(Today is ${tokyoDate(now)})`;
