import type { SearchArgs } from "~/domain/engine/index.ts";

type Ride = Pick<SearchArgs, "lines" | "commute_to">;

/** A line that takes them somewhere. */
const RIDES = /\b(take|taking|ride|riding|use|using|catch|catching)\b[^.,;!?]{0,40}\blines?\b|線(で(通|行)|を使|に乗|を利用)/i;
/** A line to live on. */
const LIVES = /\b(on|along|near|by|beside|off) (the )?([\w-]+ ){0,3}lines?\b|沿線|沿い/i;

/**
 * "I take the Hibiya Line to Ginza" is about the trip, and the trip is what limits the homes. Models also keep only the homes
 * on that line, which hides those that are as close by another.
 */
export function settleLines(question: string, { lines, commute_to }: Ride): SearchArgs["lines"] {
  const text = question.normalize("NFKC");
  return lines && commute_to && RIDES.test(text) && !LIVES.test(text) ? undefined : lines;
}
