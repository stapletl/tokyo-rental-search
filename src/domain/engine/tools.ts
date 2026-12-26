// The tools a model can call, in the shape MCP and the Claude API both take.
import type { ToolName } from "./types.ts";

type Schema = {
  type: string;
  description?: string;
  enum?: string[];
  items?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean;
  minimum?: number;
  maximum?: number;
};
export interface Tool {
  name: ToolName;
  description: string;
  inputSchema: Schema & { type: "object"; properties: Record<string, Schema> };
}

const list = (description: string, values?: string[]): Schema => ({ type: "array", items: { type: "string", ...(values ? { enum: values } : {}) }, description });
const int = (description: string): Schema => ({ type: "integer", description });
const DEST = "Any station. For a workplace, use its nearest one";

export const TOOLS: Tool[] = [
  {
    name: "search_listings",
    description:
      "Search about 1,500 example rental listings, none of them real, across Greater Tokyo, from the 23 wards out to Yokohama, Kawasaki, Saitama, Chiba and the western cities. Turn firm requirements into filters and wishes into prefer; leave out anything they did not ask for. Money is in yen per month and includes the management fee. If fewer than 3 homes match, the result says which single filter to loosen and how many homes that would open up.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        areas: list(
          "Any of: a region (Tokyo 23 wards, Western Tokyo, Yokohama, Kawasaki, Saitama, Chiba), a ward or city (Meguro, Urayasu), or another city's ward (Yokohama Naka)",
        ),
        stations: list("Any of these nearest stations"),
        lines: list("On any of these train lines, by the nearest station"),
        map_area: { type: "array", items: { type: "number" }, description: "Inside [west, south, east, north] in degrees" },
        near: {
          type: "object",
          required: ["lat", "lng"],
          properties: { lat: { type: "number" }, lng: { type: "number" }, km: { type: "number", description: "Default 1" }, place: { type: "string", description: "Its name" } },
          description: "Around a landmark that is not a station (park, office, school). Use coordinates you are sure of. 1 km is 16 min on foot, 6 by bike",
        },
        map_shape: { type: "array", items: { type: "array", items: { type: "number" } }, description: "Inside a drawn shape: its corners, each [longitude, latitude]" },
        vibes: list(
          "Must score 6 of 10 or more on all of: quiet, nightlife, cafes, green, riverside, family, shopping, old-town, international. For firm needs; otherwise use prefer",
        ),
        close_to: {
          type: "object",
          description:
            'At most this many minutes, door to door, from an area known for it, e.g. {"nightlife": 20}. Keys: nightlife, cafes, green, riverside, shopping, old-town, international',
        },
        prefer: {
          type: "object",
          description:
            'Ranks homes by fit and rules none out. What matters, 1 (nice) to 5 (most), e.g. {"quiet": 5, "cafes": 2}. Keys: any vibe, cheap, spacious, view, new, short_commute, short_walk',
        },
        home_types: list("concrete: apartment in a concrete building. wood: in a small wood one, usually cheaper", ["concrete", "wood", "house"]),
        two_floors: { type: "boolean", description: "Has an upstairs" },
        max_monthly: int("Rent plus management fee, yen a month"),
        min_monthly: int("Same, lowest"),
        max_move_in_cost: int("Most to pay up front, in yen"),
        min_bedrooms: int("0 is a studio"),
        max_bedrooms: int("With min_bedrooms for an exact number"),
        min_size_m2: { type: "number", description: "Smallest floor area" },
        max_size_m2: { type: "number", description: "Largest" },
        layouts: list("Any of: 1R, 1K, 1DK, 1LDK, 2LDK, 3LDK, 4LDK"),
        min_floor: int("2 is above the ground floor"),
        max_floor: int("1 is the ground floor"),
        max_walk_minutes: int("To the nearest station"),
        commute_to: { type: "string", description: DEST },
        max_commute_minutes: int("Door to station"),
        no_key_money: { type: "boolean" },
        no_deposit: { type: "boolean" },
        pet: { type: "string", enum: ["cat", "dog", "any"] },
        parking: { type: "boolean", description: "Has a space, included or for a fee" },
        furnished: { type: "boolean" },
        features: list(
          "All of: balcony, auto-lock, elevator, delivery box, bath dryer, separate bath and toilet, air conditioning, floor heating, bike parking, corner unit, walk-in closet, home office nook, fiber internet, south-facing, top floor, garden, sea or river view",
        ),
        built_since: int("Earliest year. 1982 on follows the newer earthquake code"),
        available_by: { type: "string", description: "YYYY-MM-DD" },
        sort: {
          type: "string",
          enum: ["best_fit", "best_value", "monthly_low", "monthly_high", "move_in_low", "size_large", "newest", "newly_listed", "walk_short", "commute"],
          description: "Default best_fit with prefer, else best_value (price per m2, size, travel time). newest: year built. newly_listed: date listed",
        },
        limit: { type: "integer", minimum: 1, maximum: 20, description: "Default 6" },
      },
    },
  },
  {
    name: "get_listing",
    description: "Everything about one listing: fees, an itemized move-in cost, features, and travel time to the main hubs.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["id"],
      properties: {
        id: { type: "string", description: "Listing ID such as TR-1001" },
        commute_to: { type: "string", description: "Also give the travel time to this station, by train, on foot and by bike" },
      },
    },
  },
  {
    name: "compare_listings",
    description: "Compare 2 to 5 listings side by side, including the real monthly cost once one-off fees are spread over the stay.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["ids"],
      properties: {
        ids: list("2 to 5 listing IDs"),
        commute_to: { type: "string", description: DEST },
        stay_months: { type: "integer", minimum: 1, description: "How long they plan to stay. Default 24" },
      },
    },
  },
  {
    name: "list_options",
    description:
      "The regions, wards and cities that can be searched, with how many homes each has and its typical price per square meter, plus vibes and features. Give an area to get its stations instead.",
    inputSchema: { type: "object", additionalProperties: false, properties: { area: { type: "string", description: "A region, city or ward. Lists the stations there" } } },
  },
];
