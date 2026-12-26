import { expect, it } from "vitest";
import type { SearchArgs } from "~/domain/engine/index.ts";
import { settleLines } from "./ride.ts";

const trip: SearchArgs = { lines: ["Hibiya"], commute_to: "Ginza" };
it.each<[string, SearchArgs, boolean]>([
  ["I take the Hibiya Line to Ginza every day", trip, false],
  ["my wife uses trains, I'd be using the Hibiya line to get to Ginza", trip, false],
  ["日比谷線で通勤、銀座まで30分以内", trip, false],
  // To live on
  ["On the Hibiya Line, 20 minutes to Ginza", trip, true],
  ["I'd take anything along the Hibiya Line, 20 minutes to Ginza", trip, true],
  ["日比谷線沿線、銀座まで30分以内", trip, true],
  ["日比谷線で探しています。銀座まで30分以内", trip, true],
  // No trip to go by
  ["I take the Hibiya Line a lot", { lines: ["Hibiya"] }, true],
])("%s, with %j, keeps the line: %s", (question, given, kept) => {
  expect(settleLines(question, given)).toEqual(kept ? given.lines : undefined);
});
