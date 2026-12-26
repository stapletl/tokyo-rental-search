import { type Format, plural } from "./format.ts";

export const page = ({ count, price }: Format) => ({
  title: "Tokyo Rental Search demo",
  description:
    "Describe the Tokyo home you want in your own words, and see matches on a map with floor plans, move-in costs and commute times. A prototype by Logan Stapleton. All 1,500 homes are examples, not real listings.",
  /** The picture that chat apps show with a link. It also has the heading. After a change, run scripts/icon/share.mts. */
  share: { request: "A quiet place for me and my cat", picture: "A small Tokyo apartment building beside a search box" },
  notFound: "Page not found",
  toSearch: "Go to the search",
  brand: "Tokyo Rental Search",
  brandLabel: "Tokyo Rental Search, back to the start page",
  heading: "Describe the Tokyo home you want",
  lead: "Say it in your own words. AI turns them into filters.",
  prototype: (homes: number) => `Independent prototype. All ${count(homes)} homes are examples, not real listings. Their sizes and prices follow real leasing figures.`,
  /** Above the filters as the search engine takes them. */
  behind: "The search behind the results above",
  skip: "Skip to the homes",
  close: "Close",

  question: "What are you looking for?",
  search: "Search",
  examplesLabel: "Example searches",
  orTry: "Or try one of these",
  try: "Try:",
  /** In the order of EXAMPLES in features/search/examples.ts, which has their filters. */
  examples: [
    { name: "Quiet, near nightlife", question: `A quiet area that is close to nightlife, under ${price(150_000)}` },
    { name: "Village feel", question: `Somewhere that feels like an old village, with good cafés, for under ${price(130_000)}` },
    { name: "Quiet, with a cat", question: `A quiet place for me and my cat, under ${price(250_000)} a month, within 40 minutes of Shibuya` },
    { name: "Family house", question: `A house with parking and three bedrooms, under ${price(250_000)}, within an hour of Tokyo Station` },
    { name: "Yokohama waterfront", question: `A one-bedroom or bigger in Yokohama near the water, up to ${price(180_000)}` },
    { name: "Short trip to Otemachi", question: `A studio under ${price(90_000)} with the shortest possible trip to Otemachi` },
    { name: "Low upfront cost", question: `I can only pay ${price(250_000)} up front and I don't want to pay key money` },
    { name: "A tough one", question: `Two bedrooms in Shibuya that take a dog, under ${price(300_000)}` },
  ],

  homes: (n: number) => plural(n, "home"),
  goodFits: (n: number) => plural(n, "good fit"),
  closest: (n: number) => plural(n, "closest fit"),
  matches: (n: number) => `${plural(n, "home")} ${n === 1 ? "matches" : "match"}`,
  ofMatches: (n: number) => `of ${count(n)} matches`,
  ofHomes: (n: number) => `of ${count(n)} homes`,
  nothing: "Nothing matches all of that",
  /** Above the homes that are listed when none matches, and on each of them. */
  closestHomes: "Closest homes",
  missing: (filters: string[]) => `Doesn't match: ${filters.join(", ")}`,
  show: (what: string) => `Show ${what}`,
  noneToShow: "No homes match",
  weakerFits: "Weaker fits",
  bestFits: "Best fits",
  sorting: (what: string) => `Sorting the ${what}.`,
  sortAll: (n: number) => `Sort all ${count(n)} matches`,
  showWeaker: (n: number) => `Show ${count(n)} more that fit less well`,
  showMore: (n: number, left: number) => `Show ${n} more (${count(left)} left)`,
  loosen: {
    hopeless: "No homes have all of these, and removing any one of them doesn't help.",
    few: "Only a few homes match. Drop one to see more:",
    none: "No homes have all of these. Drop one to see more:",
  },
});
