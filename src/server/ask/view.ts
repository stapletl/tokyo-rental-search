import type { SearchArgs } from "~/domain/engine/index.ts";

type View = Pick<SearchArgs, "features" | "prefer">;

const FEATURE = "sea or river view";
/** Only English and Japanese are checked. In any other language the model has the say. */
const VIEW = /\bviews?\b|眺め|眺望|景色/i;
const WATER = /\b(sea|seaside|seafront|ocean|bay|river\w*|water\w*|harbou?r|canal|lake|coast\w*|beach)\b|海|川|湾|水|湖|運河/i;

/** Close to water, which is another wish than seeing it. */
const NEAR_WATER = /\b(near|by|beside|along|close to) (the|a) (water|river|sea|bay|ocean|canal|lake)\b|\bwaterfront\b|\briverside\b|\bseaside\b|(川|海)(沿い|の近く)|水辺/i;
const HIGH = /\bhigh\b|\bfloors?\b|階|高層/i;

/**
 * "A good view" is a wish. A sea or river view is a filter that 9 of the 1,500 homes pass, so it is only for people who
 * name the water: models take it for any view, and then nothing is left. The other way round, "near the water" is no
 * wish for a view, though models take it for one.
 */
export function settleView(question: string, { features, prefer }: View): View {
  const text = question.normalize("NFKC");
  if (prefer?.view && NEAR_WATER.test(text) && !VIEW.test(text) && !HIGH.test(text)) {
    const { view, ...others } = prefer;
    return { features, prefer: { riverside: view, ...others } };
  }
  if (!features?.includes(FEATURE) || !VIEW.test(text) || WATER.test(text)) return { features, prefer };
  const others = features.filter((name) => name !== FEATURE);
  return { features: others.length ? others : undefined, prefer: { ...prefer, view: prefer?.view ?? 4 } };
}
