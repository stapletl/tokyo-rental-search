import { expect, it } from "vitest";
import { settleDate } from "./when.ts";

it.each<[string, string | undefined, string, string | undefined]>([
  ["by the 15th of January", "2026-01-15", "2026-12-23", "2027-01-15"],
  ["by the 15th of January", "2027-01-15", "2026-12-23", "2027-01-15"],
  ["by 1 December", "2024-12-01", "2026-12-23", "2027-12-01"],
  ["by the end of March", "2025-03-31", "2027-01-10", "2027-03-31"],
  ["as soon as possible", "2026-12-23", "2026-12-23", "2026-12-23"],
  // Their own year
  ["by January 2026", "2026-01-31", "2026-12-23", "2026-01-31"],
  ["２０２６年１月まで", "2026-01-31", "2026-12-23", "2026-01-31"],
  ["anything", undefined, "2026-12-23", undefined],
])("%s: %s on %s is %s", (question, given, today, right) => {
  expect(settleDate(question, given, today)).toBe(right);
});
