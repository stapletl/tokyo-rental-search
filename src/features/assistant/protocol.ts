// What the page and the Worker say to each other. Types only, so the browser loads no checking code.
import type { SearchArgs } from "~/domain/engine/index.ts";

/** Everything the model may need to know. The prompt itself belongs to the Worker: this is never a list of messages. */
export interface AskRequest {
  question: string;
  /** The filters on the page now. */
  args: SearchArgs;
  /** Whether those are the person's own and not an example's, so that the model keeps them for "same but cheaper". */
  own: boolean;
  /** The part of the map in view, as [west, south, east, north]. */
  view: [number, number, number, number] | null;
}

/** `empty`: the model found nothing to search for in the request. */
export type AskErrorCode = "off" | "busy" | "daily_limit" | "refused" | "empty" | "invalid" | "failed";

/** The request as filters, or why there are none. The page has the words for either. */
export type AskReply = { args: SearchArgs } | { code: AskErrorCode };
