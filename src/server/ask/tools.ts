import { type SearchArgs, TOOLS } from "~/domain/engine/index.ts";
import type { AskRequest } from "~/features/assistant/protocol.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { tokyoDate } from "./brief.ts";
import { settleLines } from "./ride.ts";
import { settleRooms } from "./rooms.ts";
import { settleView } from "./view.ts";
import { settleDate } from "./when.ts";

const search = TOOLS.find((t) => t.name === "search_listings");
if (!search) throw new Error("The engine has no search");
// The model can keep to a drawn area, or to what the map shows, without being told where that is: given the corners,
// it uses them unasked. How many homes to list is up to the page.
const { map_shape: _shape, map_area: _area, limit: _limit, ...properties } = search.inputSchema.properties;

const also = (key: string, words: string) => ({ ...properties[key], description: `${properties[key].description}. ${words}` });

/**
 * The model's one tool: the engine's filters, with a few words more on those that models add without being asked.
 * It is the same for every request, so that it can be cached. The MCP server keeps the engine's own wording.
 */
export const FILTER_TOOL = {
  name: "set_filters",
  description: "Sets the filters of the search on the page. Give only what the person asked for: every other filter hides homes from them.",
  inputSchema: {
    ...search.inputSchema,
    properties: {
      ...properties,
      areas: also("areas", "Only for a place they name. Leave it out to search everywhere"),
      available_by: also("available_by", "Only if they say when they want to move in"),
      layouts: also("layouts", "Only for a code they write themselves. A studio is max_bedrooms 0, and one bedroom is min_bedrooms 1"),
      min_bedrooms: also("min_bedrooms", '"Two bedrooms" is 2 here and no max_bedrooms'),
      max_bedrooms: { type: "integer", description: 'Only for "exactly" or "at most", and 0 for a studio' },
      lines: also("lines", 'For a line they name, such as "Ginza" or "Tokyu Toyoko". The line alone, without its stations'),
      pet: { ...properties.pet, description: '"any" if they name no animal, as in "pet friendly"' },
      prefer: also("prefer", "view is a high floor, or the sea or a river in sight"),
      features: also("features", '"sea or river view" is only for people who name the water: any other good view is view in prefer'),
      not_covered: {
        type: "array",
        items: { type: "string" },
        description:
          "What they want in or near the home that no filter, vibe or wish here covers, such as a gas stove. Copy each from the request word for word, as few words as will do",
      },
      in_map_view: { type: "boolean", description: 'Keep to what the map shows now. Only if they say "here", "this area", "on the map" or similar' },
      in_drawn_area: {
        type: "boolean",
        description: 'Keep to the area the person drew on the map. Only if they mention it, as in "in the area I drew"',
      },
    },
  },
};

/** What the model fills in: the engine's filters, two places that the page knows and it does not, and what is left over (see `uncovered.ts`). */
export type ToolFilters = SearchArgs & { in_drawn_area?: boolean; in_map_view?: boolean; not_covered?: string[] };

const EDGES = /^[\s"'`{}<|>]+|[\s"'`{}<|>]+$/g;
/**
 * A model's call can reach us with bits of its own notation left in it, most of all without thinking: '<|"|>riverside<|"|>'
 * or '"Shibuya"' for a name, and "5" for 5. No filter has a text that looks like a number.
 */
export function tidy(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(tidy);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k.replace(EDGES, ""), tidy(v)]));
  if (typeof value !== "string") return value;
  const text = value.replace(EDGES, "");
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : text;
}

/** The model's filters as the engine reads them: Japanese names in English, and nothing empty. Throws an error the model can act on. */
export function readFilters({ engine, options }: Catalogue, input: unknown, { question, shape, view }: AskRequest, now: Date): SearchArgs {
  const { in_drawn_area, in_map_view, not_covered: ____, limit: _, map_shape: __, map_area: ___, ...args } = tidy(input ?? {}) as ToolFilters;
  const place = { ...(in_map_view && view ? { map_area: view } : {}), ...(in_drawn_area && shape ? { map_shape: shape } : {}) };
  const { layouts, min_bedrooms, max_bedrooms, ...rest } = engine.match({ ...args, ...place }).args;
  const available_by = settleDate(question, rest.available_by, tokyoDate(now));
  // Some models give a studio a lowest of 0 bedrooms too, which hides nothing.
  const rooms = settleRooms(question, { layouts, min_bedrooms: min_bedrooms || undefined, max_bedrooms }, options.layouts);
  return Object.fromEntries(
    Object.entries({ ...rest, available_by, lines: settleLines(question, rest), ...settleView(question, rest), ...rooms }).filter(([, v]) => v !== undefined),
  );
}
