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

/** “gym”, “sauna” or “pool” */
const quoted = (list: string[]) => {
  const all = list.map((words) => `“${words}”`);
  return all.length > 1 ? `${all.slice(0, -1).join(", ")} or ${all.at(-1)}` : all[0];
};

export const assistant = {
  problems,
  reading: "Reading your request…",
  /** `uncovered`: what the person asked for that no filter covers, in their own words. */
  read: (uncovered: string[]) =>
    uncovered.length
      ? `We can't filter by ${quoted(uncovered)}. We turned the rest into filters. Check them, and change anything that's off.`
      : "We turned your request into filters. Check them, and change anything that's off.",
  /** The same when that was all they asked for. */
  nothingLeft: (uncovered: string[]) => `We can't filter by ${quoted(uncovered)}. Try something else you want: a place, a price, a size, or what should be nearby.`,
  stop: "Stop",
};
