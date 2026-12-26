// What the page and the Worker say to each other. Types only, so the browser loads no checking code.
import type { SearchArgs } from "~/domain/engine/index.ts";

/**
 * Everything the model may need to know. The prompt itself belongs to the Worker: this is never a list of messages.
 * Every request is a new search, so the filters on the page are not part of it.
 */
export interface AskRequest {
  question: string;
  /** The corners of the area drawn on the map, if there is one. The model is not told of it, and the search keeps to it only if the request says so. */
  shape: [number, number][] | null;
  /** The part of the map in view, as [west, south, east, north]. */
  view: [number, number, number, number] | null;
}

/** `empty`: the model found nothing to search for in the request. `daily_limit` is everyone's together, `visitor_limit` this visitor's own. */
export type AskErrorCode = "off" | "busy" | "daily_limit" | "visitor_limit" | "refused" | "empty" | "invalid" | "failed";

/**
 * The request as filters, or why there are none. The page has the words for either. `uncovered` is what no filter covers,
 * in the person's own words: the Worker cuts them out of the request, so they are never the model's.
 */
export type AskReply = ({ args: SearchArgs } | { code: AskErrorCode }) & { uncovered?: string[] };
