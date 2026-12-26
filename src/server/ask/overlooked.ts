import type { SearchArgs, Wish } from "~/domain/engine/index.ts";

/** How people name what a home can have, in English and Japanese. Other languages are not checked. */
export const FEATURE_WORDS: Record<string, RegExp> = {
  balcony: /balcon|ベランダ|バルコニー/i,
  "auto-lock": /auto-?lock|オートロック/i,
  elevator: /elevator|\blift\b|エレベーター/i,
  "delivery box": /delivery box|宅配ボックス/i,
  "bath dryer": /bath(room)? dryer|浴室乾燥/i,
  "separate bath and toilet": /separate (bath|toilet)|(バス|風呂)・?トイレ別/i,
  "air conditioning": /\bair[- ]?con|\ba\/?c\b|エアコン|冷房/i,
  "floor heating": /floor heating|床暖房/i,
  "bike parking": /(bike|bicycle) parking|駐輪場/i,
  "corner unit": /corner (unit|flat|room|apartment)|角部屋/i,
  "walk-in closet": /walk-in (closet|wardrobe)|ウォークインクロー?ゼット/i,
  "home office nook": /home office nook|書斎/i,
  "fiber internet": /\bfib(re|er)\b|光回線/i,
  "south-facing": /south[- ]facing|南向き/i,
  "top floor": /top[- ]floor|最上階/i,
  garden: /\bgardens?\b|庭付き/i,
  "sea or river view": /(sea|ocean|river) view|(海|川)が見える/i,
};
const YES_OR_NO: [string, RegExp, (args: SearchArgs) => boolean][] = [
  ["a cat", /\bcats?\b|猫|ネコ/i, (a) => a.pet === "cat"],
  ["a dog", /\bdogs?\b|犬/i, (a) => a.pet === "dog"],
  // "Pet-free" is something else, and so is a pet that they say they don't have.
  ["a pet", /\bpets?\b(?![- ]free)|ペット(?!不可|なし|は)/i, (a) => !!a.pet],
  // Not "a flat or house", "house hunting" or "moving house".
  [
    "a house",
    /(?<!\b(or|share|shared|moving|move) (an? )?)\bhouses?\b(?![ -](hunt|share|mate|music|warming|rules)| or\b)|一戸建て?|戸建て?|一軒家/i,
    (a) => !!a.home_types?.includes("house"),
  ],
  ["furnished", /\bfurnished\b|家具付き/i, (a) => a.furnished === true],
  ["parking", /(?<!(bike|bicycle) )parking|駐車場/i, (a) => a.parking === true],
  ["no key money", /no key money|礼金(なし|ゼロ|0)/i, (a) => a.no_key_money === true],
  // Not "near a railway line" or "along the lines of".
  ["a train line", /\b(on|along|near|by) (the )?([\w-]+ ){0,2}(?!(train|rail|railway|bus|metro|subway|the|a|any|same) )[\w-]+ lines?\b|線(沿い|沿線)|沿線/i, (a) => !!a.lines],
  ["a lowest floor", /\b(2nd|3rd|\d+th|second|third) floor (and|or) (up|above|higher)|\bnot (on )?the (ground|first) floor|\d階以上/i, (a) => !!a.min_floor],
  ["no deposit", /no deposit|敷金(・?礼金)?(なし|ゼロ|0)/i, (a) => a.no_deposit === true],
];
/** Only the plainest words for these: most wishes are for the model to make out. */
const WISH_WORDS: Partial<Record<Wish, RegExp>> = {
  quiet: /\bquiet\b|静かな|静かで/i,
  nightlife: /\bnightlife\b|繁華街/i,
  cafes: /\bcaf[eé]s?\b|カフェ/i,
  green: /\bgreenery\b|\bleafy\b|\b(near|by|close to) (a |the |some )?parks?\b|緑が多|緑の多|公園(の近く|が近)/i,
  riverside: /\bnear (the|a) (river|water)\b|川沿い|水辺/i,
  shopping: /\bshops?\b|\bshopping\b|買い物/i,
  // "A good view of the river" is a feature.
  view: /\b(good|nice|great) views?\b(?! of)|眺め(が|の)(いい|良い|よい)|眺望/i,
};
/** A big home is a size, or a wish for space. Which of the two is for the model to say, so it is never told of this. */
const BIG = /\b(big|large|spacious|roomy) (place|home|house|flat|apartment)\b|広い(部屋|家|物件)/i;
/** "No garden needed" is not a wish for one, and nor is "rather parks than cafés" for cafés. */
const NOT = /(\bno|\bnot|\bthan|without|don't (need|want|have|care about))( an?| any| the)? $/i;

const says = (text: string, words: RegExp) => [...text.matchAll(new RegExp(words, `${words.flags}g`))].some((m) => /^no /i.test(m[0]) || !NOT.test(text.slice(0, m.index)));
const numbers = (text: string, pattern: RegExp, times = 1) => [...text.matchAll(pattern)].map((m) => Math.round(Number(m[1].replaceAll(",", "")) * times));

/** What a text plainly asks for, and whether the filters have it: prices, minutes, square metres, pets, wishes and features. */
function plainly(question: string, args: SearchArgs): { name: string; held: boolean; amount?: true }[] {
  const text = question.normalize("NFKC");
  const yen = [
    ...numbers(text, /(?<![\d.,#])(\d{1,3}(?:,\d{3})+|\d{5,7})(?![\d,]*\d)/g),
    ...numbers(text, /(\d+(?:\.\d+)?)万/g, 10_000),
    ...numbers(text, /(?<![\d.,])(\d{2,3})k\b/gi, 1000),
  ];
  const minutes = args.near ? [] : numbers(text, /(\d+)[ -]?(?:min(?:ute)?s?\b|分)/gi);
  const metres = numbers(text, /(\d+) ?(?:m2|sqm|sq\.? ?m|square met|平米)/gi);
  const amounts = (found: number[], unit: string, ...held: (number | undefined)[]) => found.map((n) => ({ name: `${n} ${unit}`, held: held.includes(n), amount: true as const }));
  const wished = (wish: Wish) => !!args.prefer?.[wish] || Object.keys(args.close_to ?? {}).includes(wish) || !!args.vibes?.some((vibe) => vibe === wish);
  return [
    ...amounts(yen, "yen", args.max_monthly, args.min_monthly, args.max_move_in_cost),
    ...amounts(minutes, "minutes", args.max_commute_minutes, args.max_walk_minutes, ...Object.values(args.close_to ?? {})),
    ...amounts(metres, "m2", args.min_size_m2, args.max_size_m2),
    ...YES_OR_NO.filter(([, words]) => says(text, words)).map(([name, , has]) => ({ name, held: has(args) })),
    ...(Object.keys(WISH_WORDS) as Wish[]).filter((w) => says(text, WISH_WORDS[w] as RegExp)).map((name) => ({ name, held: wished(name) })),
    ...featuresIn(text).map((name) => ({ name, held: !!args.features?.includes(name) })),
  ];
}

/**
 * What the request plainly says and the filters leave out. Models that don't think drop one now and then. It misses much,
 * but it must not object to filters that are right.
 */
export const overlooked = (question: string, args: SearchArgs) =>
  plainly(question, args)
    .filter((x) => !x.held)
    .map((x) => x.name);

/** Whether these words plainly say something that can be filtered by. An amount can be part of anything, so it only counts if it is set. */
export const canFilter = (words: string, args: SearchArgs) =>
  plainly(words, args).some((x) => x.held || !x.amount) || (says(words, BIG) && !!(args.min_size_m2 || args.prefer?.spacious));

/** The features that a text plainly asks for. */
export const featuresIn = (text: string) => Object.keys(FEATURE_WORDS).filter((f) => says(text, FEATURE_WORDS[f]));
