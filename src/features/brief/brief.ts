// What staff would get from someone who asks for a person: what they are looking for, so that they don't have to say it twice.

import type { Wish } from "~/domain/engine/index.ts";
import { activeFilters, filterLabel, wishName } from "~/features/search/filters.ts";
import type { SearchState } from "~/features/search/state.ts";
import type { Lang } from "~/i18n/index.ts";

export interface BriefFacts {
  /** What they typed, as they typed it. */
  said?: string;
  /** The filters, by the names they have on the page. */
  wants: string[];
  /** What matters most, the heaviest first. */
  matters: string[];
  /** What no filter covers, in their own words. For a person it is the first thing to ask about. */
  open: string[];
}

type Asked = Pick<SearchState, "args" | "question" | "fromWords" | "unanswered">;

/** `homes`: how many they want to view. With none it is a question. */
export function briefOf({ args, question, fromWords, unanswered }: Asked, homes: number, lang: Lang): BriefFacts {
  // The filters on the page are then from another search. A home that someone picks is from it too, so for a viewing they do count.
  if (unanswered && !homes) return { said: question, wants: [], matters: [], open: unanswered };
  return {
    // Once a filter changes, what was typed no longer says what they want.
    ...(fromWords ? { said: question } : {}),
    wants: activeFilters(args)
      .filter((key) => key !== "prefer")
      .map((key) => filterLabel(key, args, lang)),
    matters: Object.entries(args.prefer ?? {})
      .sort((a, b) => b[1] - a[1])
      .map(([wish]) => wishName(wish as Wish, lang)),
    open: fromWords?.uncovered ?? [],
  };
}
