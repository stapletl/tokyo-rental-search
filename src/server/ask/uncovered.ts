import type { SearchArgs } from "~/domain/engine/index.ts";
import { canFilter, featuresIn } from "./overlooked.ts";
import { type ToolFilters, tidy } from "./tools.ts";

const MOST = 3;
/** Enough for "gym in the building". A longer one is more likely half of the request. */
const LONGEST = 40;
const LATIN = /[\p{Script=Latin}\d]/u;
const OUTSIDE = /^[\s\p{P}]+|[\s\p{P}]+$/gu;
const LEADING = /^((an?|the|and|with|has) )+/i;

/** Where the request says this, as it was typed there. Not inside another word: "gym" is not in "gymnastics". */
function asTyped(request: string, words: string): string | undefined {
  const inner = words.replace(OUTSIDE, "");
  if (!inner) return undefined;
  const pattern = inner
    .replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")
    .replace(/['’]/g, "['’]")
    .replace(/\s+/g, "\\s+");
  const before = LATIN.test(inner[0]) ? "(?<![\\p{Script=Latin}\\d])" : "";
  const after = LATIN.test(inner.at(-1) ?? "") ? "(?![\\p{Script=Latin}\\d])" : "";
  return request.match(new RegExp(before + pattern + after, "iu"))?.[0];
}

const pointedAt = (input: unknown) => [((tidy(input ?? {}) as ToolFilters).not_covered ?? []) as unknown].flat().filter((words) => typeof words === "string");

/**
 * The model sometimes says that no filter covers a feature that has one, such as バストイレ別. Asking it again takes seconds,
 * so the Worker sets that feature itself, if the request does ask for it.
 */
export function withFeatures(question: string, input: unknown, args: SearchArgs): SearchArgs {
  const asked = featuresIn(question);
  const named = pointedAt(input).flatMap((words) => featuresIn(words.normalize("NFKC")));
  const features = [...new Set([...(args.features ?? []), ...named.filter((name) => asked.includes(name))])];
  return features.length ? { ...args, features } : args;
}

/**
 * What the request asks for that no filter covers, for the page to say so. The model points to it, but what is shown is
 * cut out of the request itself: anything that isn't in there word for word is dropped. So is what can be filtered by after all.
 */
export function uncovered(typed: string, input: unknown, args: SearchArgs): string[] {
  const out: string[] = [];
  for (const words of pointedAt(input)) {
    const own = asTyped(typed, words)?.replace(LEADING, "");
    if (!own || [...own].length > LONGEST || canFilter(own, args)) continue;
    if (!out.some((other) => other.toLowerCase().includes(own.toLowerCase()))) out.push(own);
  }
  return out.slice(0, MOST);
}
