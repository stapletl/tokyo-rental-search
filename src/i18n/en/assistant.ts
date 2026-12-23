import type { AskErrorCode } from "~/features/assistant/protocol.ts";
import { plural } from "./format.ts";

const problems: Record<AskErrorCode, string> = {
  off: "The AI search isn't switched on here, so typed requests won't work. The examples, the map and the filters still do.",
  busy: "Too many searches at once. Wait a minute and try again.",
  daily_limit: "This demo has used up its typed searches for today. The examples, the map and the filters still work.",
  refused: "The AI declined that request. Try wording it another way.",
  empty: "The AI didn't answer that one. Try wording it another way.",
  invalid: "That request couldn't be read. Reload the page and try again.",
  failed: "That search didn't go through. Try again, or set filters by hand.",
};

export const assistant = {
  problems,
  reading: "Reading your request…",
  found: (homes: number, good: boolean) => `Found ${plural(homes, good ? "good fit" : "home")}. Choosing the best…`,
  nothing: "Nothing matches yet. Checking what to change…",
  cutOff: "Here's what matched. The comments got cut off.",
  stop: "Stop",
  showAll: "Show all",
};
