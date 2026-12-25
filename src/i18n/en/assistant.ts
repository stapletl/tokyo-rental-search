import type { AskErrorCode } from "~/features/assistant/protocol.ts";

const problems: Record<AskErrorCode, string> = {
  off: "The AI search isn't switched on here, so typed requests won't work. The examples, the map and the filters still do.",
  busy: "Too many searches at once. Wait a minute and try again.",
  daily_limit: "This demo has used up its typed searches for today. The examples, the map and the filters still work.",
  visitor_limit: "Your connection has used up its typed searches for today. The examples, the map and the filters still work.",
  refused: "The AI declined that request. Try wording it another way.",
  empty: "We couldn't find any filters in that. Describe the home you want: a place, a price, a size, or what should be nearby.",
  invalid: "That request couldn't be read. Reload the page and try again.",
  failed: "That search didn't go through. Try again, or set filters by hand.",
};

export const assistant = {
  problems,
  reading: "Reading your request…",
  read: "We turned your request into filters. Check them, and change anything that's off.",
  stop: "Stop",
};
