// What the page and the Worker say to each other. Types only, so the browser loads no checking code.
import type { SearchArgs } from "~/domain/engine/index.ts";
import type { Answer, Turn } from "~/features/search/state.ts";

/** Everything the model may need to know. The prompt itself belongs to the Worker: this is never a list of messages. */
export interface AskRequest {
  question: string;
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

/** One line of the reply each, as JSON. The last is "done" or "error". */
export type AskEvent = { type: "progress"; notice: string } | { type: "done"; answer: Answer } | { type: "error"; code: AskErrorCode };
