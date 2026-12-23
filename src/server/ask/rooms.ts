import type { Layout, SearchArgs } from "~/domain/engine/index.ts";

type Rooms = Pick<SearchArgs, "layouts" | "min_bedrooms" | "max_bedrooms">;

/** A layout as people write it: 1R, 2ldk, 3 LDK. Not the end of 180k. */
const CODE = /(?<![\d.,])([1-9]) ?(R|K|DK|LDK)(?![A-Za-z])/gi;
/** Next to a layout, these make it the smallest or largest that will do. */
const OPEN_AFTER = /^\s*(以上|以下|から|まで|[~〜+-]|(or|and) (bigger|larger|more|up|above|over|smaller|less|under))/i;
const OPEN_BEFORE = /(at least|minimum|min\.?|at most|up to|from|(bigger|larger|smaller) than)( an?)?\s*$/i;

/** 1R and 1K are one room to live and sleep in. */
const bedroomsIn = (layout: Layout) => (/^1(R|K)$/.test(layout) ? 0 : Number(layout[0]));

/**
 * Layouts for people who write "2LDK", and a number of bedrooms for those who say "two bedrooms" or "studio". Models mix
 * the two up, which hides homes or lets in others, and the request itself can tell. Where it can't, the model has the say.
 */
export function settleRooms(question: string, { layouts, min_bedrooms, max_bedrooms }: Rooms, known: readonly Layout[]): Rooms {
  const text = question.normalize("NFKC");
  const codes = [...text.matchAll(CODE)].map((m) => ({
    layout: `${m[1]}${m[2].toUpperCase()}` as Layout,
    before: text.slice(0, m.index),
    after: text.slice(m.index + m[0].length),
  }));
  const written = [...new Set(codes.map((c) => c.layout))].filter((l) => known.includes(l));
  const bedrooms = { min_bedrooms, max_bedrooms };
  if (!written.length) {
    if (!layouts || min_bedrooms || max_bedrooms !== undefined) return bedrooms;
    const fewest = Math.min(...layouts.map(bedroomsIn));
    return fewest ? { min_bedrooms: fewest } : { max_bedrooms: Math.max(...layouts.map(bedroomsIn)) };
  }
  if (codes.some((c) => OPEN_AFTER.test(c.after) || OPEN_BEFORE.test(c.before))) return { layouts, ...bedrooms };
  if (layouts) return written.length === layouts.length && written.every((l) => layouts.includes(l)) ? { layouts } : { layouts, ...bedrooms };
  // The model gave bedrooms for a layout. "Not a 1K" is for it to judge, so this is only where the numbers agree.
  const sizes = written.map(bedroomsIn);
  const given = min_bedrooms !== undefined || max_bedrooms !== undefined;
  const agree = Math.min(...sizes) === (min_bedrooms ?? 0) && Math.max(...sizes) === (max_bedrooms ?? Math.max(...sizes));
  return given && agree ? { layouts: written } : bedrooms;
}
