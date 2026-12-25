import type { SearchArgs, Vibe } from "~/domain/engine/index.ts";

/** How people name what a home can have, in English and Japanese. Other languages are not checked. */
export const FEATURE_WORDS: Record<string, RegExp> = {
  balcony: /balcon|ベランダ|バルコニー/i,
  "auto-lock": /auto-?lock|オートロック/i,
  elevator: /elevator|\blift\b|エレベーター/i,
  "delivery box": /delivery box|宅配ボックス/i,
  "bath dryer": /bath(room)? dryer|浴室乾燥/i,
  "separate bath and toilet": /separate (bath|toilet)|(バス|風呂)・?トイレ別/i,
  "floor heating": /floor heating|床暖房/i,
  "bike parking": /(bike|bicycle) parking|駐輪場/i,
  "corner unit": /corner (unit|flat|room|apartment)|角部屋/i,
  "walk-in closet": /walk-in (closet|wardrobe)|ウォークインクロー?ゼット/i,
  "home office nook": /home office nook|書斎/i,
  "fibre internet": /\bfib(re|er)\b|光回線/i,
  "south-facing": /south[- ]facing|南向き/i,
  "top floor": /top[- ]floor|最上階/i,
  garden: /\bgardens?\b|庭付き/i,
  "sea or river view": /(sea|ocean|river) view|(海|川)が見える/i,
};
const YES_OR_NO: [string, RegExp, (args: SearchArgs) => boolean][] = [
  ["a cat", /\bcats?\b|猫|ネコ/i, (a) => a.pet === "cat"],
  ["a dog", /\bdogs?\b|犬/i, (a) => a.pet === "dog"],
  ["furnished", /\bfurnished\b|家具付き/i, (a) => a.furnished === true],
  ["parking", /(?<!(bike|bicycle) )parking|駐車場/i, (a) => a.parking === true],
  ["no key money", /no key money|礼金(なし|ゼロ|0)/i, (a) => a.no_key_money === true],
  ["no deposit", /no deposit|敷金(・?礼金)?(なし|ゼロ|0)/i, (a) => a.no_deposit === true],
];
/** Only the plainest words for these: most wishes are for the model to make out. */
const WISH_WORDS: Partial<Record<Vibe, RegExp>> = {
  quiet: /\bquiet\b|静かな|静かで/i,
  nightlife: /\bnightlife\b|繁華街/i,
  cafes: /\bcaf[eé]s?\b|カフェ/i,
  green: /\bgreenery\b|\bleafy\b|緑が多|緑の多/i,
  riverside: /\bnear (the|a) river\b|川沿い/i,
  shopping: /\bshops?\b|\bshopping\b|買い物/i,
};
/** "No garden needed" is not a wish for one, and nor is "rather parks than cafés" for cafés. */
const NOT = /(\bno|\bnot|\bthan|without|don't (need|want|care about))( an?| any| the)? $/i;

const says = (text: string, words: RegExp) => [...text.matchAll(new RegExp(words, `${words.flags}g`))].some((m) => /^no /i.test(m[0]) || !NOT.test(text.slice(0, m.index)));
const numbers = (text: string, pattern: RegExp, times = 1) => [...text.matchAll(pattern)].map((m) => Math.round(Number(m[1].replaceAll(",", "")) * times));

/**
 * What the request plainly says and the filters leave out: prices, minutes, square metres, pets and features. Models that
 * don't think drop one now and then. It misses much, but it must not object to filters that are right.
 */
export function overlooked(question: string, args: SearchArgs): string[] {
  const text = question.normalize("NFKC");
  const yen = [
    ...numbers(text, /(?<![\d.,#])(\d{1,3}(?:,\d{3})+|\d{5,7})(?![\d,]*\d)/g),
    ...numbers(text, /(\d+(?:\.\d+)?)万/g, 10_000),
    ...numbers(text, /(?<![\d.,])(\d{2,3})k\b/gi, 1000),
  ];
  const minutes = args.near ? [] : numbers(text, /(\d+)[ -]?(?:min(?:ute)?s?\b|分)/gi);
  const metres = numbers(text, /(\d+) ?(?:m2|sqm|sq\.? ?m|square met|平米)/gi);
  const among =
    (...held: (number | undefined)[]) =>
    (n: number) =>
      !held.includes(n);
  return [
    ...yen.filter(among(args.max_monthly, args.min_monthly, args.max_move_in_cost)).map((n) => `${n} yen`),
    ...minutes.filter(among(args.max_commute_minutes, args.max_walk_minutes, ...Object.values(args.close_to ?? {}))).map((n) => `${n} minutes`),
    ...metres.filter(among(args.min_size_m2)).map((n) => `${n} m2`),
    ...YES_OR_NO.filter(([, words, has]) => says(text, words) && !has(args)).map(([name]) => name),
    ...(Object.keys(WISH_WORDS) as Vibe[]).filter(
      (w) => says(text, WISH_WORDS[w] as RegExp) && !(args.prefer && w in args.prefer) && !(args.close_to && w in args.close_to) && !args.vibes?.includes(w),
    ),
    ...Object.keys(FEATURE_WORDS).filter((f) => says(text, FEATURE_WORDS[f]) && !args.features?.includes(f)),
  ];
}
