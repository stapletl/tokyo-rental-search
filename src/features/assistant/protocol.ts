// What the page and the Worker say to each other. Types only, so the browser loads no checking code.
import type { SearchArgs } from "~/domain/engine/index.ts";
import type { Answer, Turn } from "~/features/search/state.ts";
import type { Locale } from "~/i18n/locale.ts";

/** Everything the model may need to know. The prompt itself belongs to the Worker: this is never a list of messages. */
export interface AskRequest {
  question: string;
  /** The language of the page. The request itself can be in any. */
  locale: Locale;
  /** Earlier requests of this conversation, oldest first. */
  turns: Turn[];
  /** The filters on the page now. */
  args: SearchArgs;
  /** Whether the person set those by hand, so that the model keeps them for "same but cheaper". */
  byHand: boolean;
  /** Homes being compared. */
  pinned: string[];
  /** The part of the map in view, as [west, south, east, north]. */
  view: [number, number, number, number] | null;
}

export type AskErrorCode = "off" | "busy" | "daily_limit" | "refused" | "empty" | "invalid" | "failed";

/** How the search is going. The page puts all but the model's own words in its own language. */
export type Progress =
  | { type: "words"; text: string }
  /** `good`: these are the homes that fit well, and not all that match. */
  | { type: "found"; homes: number; good: boolean }
  | { type: "nothing" };

/**
 * One line of the reply each, as JSON. The last is "done" or "error".
 * With `cutOff` the search worked, but the reply ended before the answer did, so it has no text.
 */
export type AskEvent = Progress | { type: "done"; answer: Answer; cutOff?: boolean } | { type: "error"; code: AskErrorCode };
