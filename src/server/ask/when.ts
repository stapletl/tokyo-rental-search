import type { SearchArgs } from "~/domain/engine/index.ts";

/**
 * "By 15 January", said in December, is the next one. Models sometimes take the last, which no home is free by.
 * A year that the person wrote themselves stays.
 */
export function settleDate(question: string, date: SearchArgs["available_by"], today: string): SearchArgs["available_by"] {
  if (!date || date >= today || question.normalize("NFKC").includes(date.slice(0, 4))) return date;
  const next = `${today.slice(0, 4)}${date.slice(4)}`;
  return next >= today ? next : `${Number(today.slice(0, 4)) + 1}${date.slice(4)}`;
}
