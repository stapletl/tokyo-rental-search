import { type Engine, type SearchArgs, TOOLS } from "~/domain/engine/index.ts";
import type { AskRequest } from "~/features/assistant/protocol.ts";

const search = TOOLS.find((t) => t.name === "search_listings");
if (!search) throw new Error("The engine has no search");
// The model can keep to a drawn area, or to what the map shows, without being told where that is: given the corners,
// it uses them unasked. How many homes to list is up to the page.
const { map_shape: _shape, limit: _limit, ...properties } = search.inputSchema.properties;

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
      layouts: also("layouts", "Only for a layout they name in this way. Otherwise use min_bedrooms and max_bedrooms"),
      min_bedrooms: also("min_bedrooms", '"Two bedrooms" is 2 here and no max_bedrooms'),
      max_bedrooms: { type: "integer", description: 'Only for "exactly" or "at most", and 0 for a studio' },
      map_area: also("map_area", "Only to keep one that is in the filters on the page"),
      in_map_view: { type: "boolean", description: 'Keep to what the map shows now. Only if they say "here", "this area", "on the map" or similar' },
      in_drawn_area: { type: "boolean", description: "Keep to the area the person drew on the map. Only when a note says they have drawn one" },
    },
  },
};

/** The model's filters as the engine reads them: Japanese names in English, and nothing empty. Throws an error the model can act on. */
export function readFilters(engine: Engine, input: unknown, { args: { map_shape }, view }: Pick<AskRequest, "args" | "view">): SearchArgs {
  const { in_drawn_area, in_map_view, limit: _, map_shape: __, ...args } = (input ?? {}) as SearchArgs & { in_drawn_area?: boolean; in_map_view?: boolean };
  if (in_map_view && view) args.map_area = view;
  const { min_bedrooms, ...rest } = engine.match(in_drawn_area && map_shape ? { ...args, map_shape } : args).args;
  // Some models give a studio a lowest of 0 bedrooms too, which hides nothing.
  return min_bedrooms ? { ...rest, min_bedrooms } : rest;
}
