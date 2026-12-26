import type { Names } from "./names.ts";
import { pick } from "./names.ts";
import { TOOLS } from "./tools.ts";
import type { Dataset, SearchArgs, ToolName } from "./types.ts";
import { fail, featureSpelled, HOME_WISHES, isJapanese, PLACE_NOUN } from "./words.ts";

interface Property {
  type: string;
  enum?: string[];
  items?: { enum?: string[] };
}

const isLngLat = (p: unknown): p is [number, number] => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;

/** Checks the type and range of one argument against the schema the tool publishes. */
function checkValue(key: string, value: unknown, property: Property) {
  const { type } = property;
  const right = type === "array" ? Array.isArray(value) : type === "integer" || type === "number" ? typeof value === "number" && Number.isFinite(value) : typeof value === type;
  if (!right) fail(`"${key}" must be ${type === "array" ? "a list" : `a ${type}`}.`);
  if (typeof value === "number" && value < 0) fail(`"${key}" cannot be negative.`);
  if (property.enum && !property.enum.includes(value as string)) fail(`"${key}" must be one of: ${property.enum.join(", ")}.`);
  const allowed = property.items?.enum;
  if (allowed && (value as string[]).some((x) => !allowed.includes(x))) fail(`"${key}" can only hold: ${allowed.join(", ")}.`);
  if (type === "object" && Array.isArray(value)) fail(`"${key}" must be an object.`);
}

/** `close_to` and `prefer`: known names, each with a number in range. Weights of 0 count as not given. */
function checkWeights(args: Record<string, unknown>, key: "close_to" | "prefer", names: string[], low: number, high: number, what: string) {
  if (!args[key]) return;
  const entries = Object.entries(args[key]).filter(([, v]) => v !== null && v !== 0);
  if (!entries.length) {
    delete args[key];
    return;
  }
  for (const [name, v] of entries) {
    if (!names.includes(name)) fail(`"${key}" does not know "${name}". Choose from: ${names.join(", ")}.`);
    if (!(typeof v === "number" && v >= low && v <= high)) fail(`"${key}.${name}" must be ${what} from ${low} to ${high}.`);
  }
  args[key] = Object.fromEntries(entries);
}

export function createCheck({ vibes, features }: Dataset, names: Names) {
  /** Arguments as they were meant: empty ones left out, names spelled as in the data. Throws on anything unknown. */
  return function check<T extends object>(raw: unknown, tool: ToolName): T {
    const properties = TOOLS.find((t) => t.name === tool)?.inputSchema.properties as Record<string, Property>;
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(raw ?? {})) {
      if (value === null || value === undefined || (Array.isArray(value) && !value.length)) continue;
      const property = Object.hasOwn(properties, key) ? properties[key] : fail(`Unknown filter "${key}". Choose from: ${Object.keys(properties).join(", ")}.`);
      checkValue(key, value, property);
      out[key] = value;
    }
    checkWeights(out, "close_to", ["riverside", ...Object.keys(PLACE_NOUN)], 1, 120, "minutes");
    checkWeights(out, "prefer", [...vibes, ...HOME_WISHES], 1, 5, "a weight");
    const args = out as SearchArgs;
    // English names stay as they were written, and are read again when they are used.
    if (args.areas) args.areas = [...new Set(args.areas.flatMap((s) => (isJapanese(s) ? names.areaNames(s) : [s])))];
    if (args.stations) args.stations = args.stations.map(names.station);
    if (args.lines) args.lines = [...new Set(args.lines.flatMap(names.linesIn))];
    if (args.vibes) args.vibes = args.vibes.map((s) => pick(s, vibes, "vibe"));
    if (args.layouts) args.layouts = args.layouts.map((s) => pick(s, names.layouts, "layout"));
    if (args.features) args.features = args.features.map((s) => pick(featureSpelled(s), features, "feature"));
    if (args.commute_to) args.commute_to = names.station(args.commute_to);
    return out as T;
  };
}

/** The rules that involve more than one argument, or the shape of a place on the map. */
export function checkSearch(args: SearchArgs) {
  if (args.max_commute_minutes !== undefined && !args.commute_to) fail('"max_commute_minutes" needs "commute_to", which can be any station.');
  if (args.available_by && !/^\d{4}-\d\d-\d\d$/.test(args.available_by)) fail('"available_by" must be a date like 2027-01-15.');
  const { map_area: area, map_shape: shape, near } = args;
  if (area && !(area.length === 4 && area.every(Number.isFinite) && area[0] < area[2] && area[1] < area[3]))
    fail('"map_area" must be [west, south, east, north] in degrees, such as [139.69, 35.65, 139.72, 35.67].');
  if (shape && !(shape.length >= 3 && shape.every(isLngLat))) fail('"map_shape" must be at least 3 corner points, each [longitude, latitude].');
  if (near) {
    if (Array.isArray(near) || !isLngLat([near.lng, near.lat]))
      fail('"near" needs "lat" and "lng" in degrees, such as {"lat": 35.7148, "lng": 139.7737, "km": 1, "place": "Ueno Park"}.');
    const km = near.km ?? 1;
    args.near = { ...near, km };
    if (!(km > 0 && km <= 50)) fail('"near.km" must be between 0 and 50.');
  }
}
