import type { SearchArgs } from "~/domain/engine/index.ts";
import type { Name, Request } from "~/features/about/moments.ts";
import type { Format } from "./format.ts";

/** The words of a request, cut where a wish ends, and the filters that each piece becomes. */
type Wishes = Record<Request, [words: string, ...filters: (keyof SearchArgs)[]][]>;
/** Where a stop on the line is and what happens there, each with a short form for a phone. */
type Stop = [where: string, shortWhere: string, what: string, shortWhat: string];

/** The About page. Its diagram is in features/about. Keep it short: what few readers need goes in `print`, which is folded away. */
export const about = ({ price }: Format) => ({
  heading: "What happens when you press search",
  lead: "An independent prototype with 1,500 example homes. Pick a request and watch.",

  search: {
    label: "A search, step by step",
    requests: "Requests",
    where: "Where you type",
    views: { site: "This site", apps: "AI apps" },
    /** The names in the requests, which the page needs without a search engine to look them up. */
    stations: { Shibuya: "Shibuya", Tokyo: "Tokyo", Yokohama: "Yokohama" } as Record<string, string>,
    areas: { Yokohama: "Yokohama" } as Record<string, string>,
    /** Together these are `page.examples`, which a test checks. */
    wishes: {
      cat: [
        ["A quiet place", "prefer"],
        ["for me and my cat,", "pet"],
        [`under ${price(250_000)} a month,`, "max_monthly"],
        ["within 40 minutes of Shibuya", "commute_to"],
      ],
      house: [
        ["A house with parking", "home_types", "parking"],
        ["and three bedrooms,", "min_bedrooms"],
        [`under ${price(250_000)},`, "max_monthly"],
        ["within an hour of Tokyo Station", "commute_to"],
      ],
      yokohama: [
        ["A one-bedroom or bigger", "min_bedrooms"],
        ["in Yokohama", "areas"],
        ["near the water,", "prefer"],
        [`up to ${price(180_000)}`, "max_monthly"],
      ],
    } as Wishes,
    /** What the AI forgets in the story, as it stands in the request, and what the check says about it. */
    forgotten: { words: "my cat,", missing: "a cat?" },
    stops: {
      site: [
        ["Browser", "Browser", "You type", "Type"],
        ["Server", "Server", "Limits", "Limits"],
        ["AI model", "AI", "Turns words into filters", "Filters"],
        ["Server", "Server", "Checks them", "Check"],
        ["Browser", "Browser", "Finds the homes", "Homes"],
      ] as Stop[],
      apps: [
        ["AI app", "AI app", "You type", "Type"],
        ["AI app", "AI app", "Its own AI picks the filters", "Filters"],
        ["MCP server", "MCP", "Finds the homes", "Homes"],
      ] as Stop[],
    },
    off: ["Switched off", "Off"],
    ticks: { first: "Checked", second: "2nd try" },
    /** What is said while it plays: only what the picture can’t show. More could not be read in time. */
    cues: {
      all: { ai: "It never sees the homes." },
      cat: { check: "“The request also says: a cat.”", again: "The AI is asked again.", filled: "The AI is asked again." },
      apps: { ai: "The app brings its own AI." },
    } as Record<"all" | "cat" | "apps", Partial<Record<Name, string>>>,
    /** What is said about a moment that someone opens, and what a screen reader hears. */
    says: {
      type: "You type a request. So far it’s only in your browser.",
      limits: "The server checks today’s limits, then asks the AI.",
      ai: "The AI picks the filters. It never sees the homes.",
      check: "The server looks for what you plainly said. Nothing is missing.",
      slip: "The server looks for what you plainly said. A cat is missing.",
      again: "So it asks the AI again: “The request also says: a cat.”",
      recheck: "The server looks once more. Nothing is missing.",
      homes: "Each filter takes homes out.",
      fits: "Filters take homes out. A wish keeps the good fits.",
      end: "A check mark means the whole wish was checked.",
      caught: "The AI forgot the cat, but the check noticed.",
      missed: "The AI forgot the cat, and nobody noticed.",
      apps: {
        type: "You type in an AI app that is connected to this site’s MCP server.",
        ai: "The app’s own AI picks the filters.",
        end: "The homes go back to the app. Its AI does see them.",
      },
    },
    /** Under the number of homes: at first, what has just taken homes out, and at last what is true of all of them. */
    counted: {
      all: "all examples",
      cat: [`${price(250_000)}, 40 minutes`, "for a quiet place", "all allow cats"],
      house: [`${price(250_000)}, an hour`, "3 bedrooms", "all houses with parking"],
      yokohama: [`1 bedroom, ${price(180_000)}`, "all in Yokohama", "all near the water"],
      wrong: (n: number) => `${n} don’t allow cats`,
    },
    play: "Play",
    stop: "Stop",
    withoutCheck: "Try it without the check",
    withCheck: "Turn the check back on",
    note: "Slowed down from a second or two. The filters and the AI’s mistake are set by hand, but the counts are real.",
    noteApps: "Same search engine, but not this site’s AI. The filters are set by hand here too.",
    next: "See how a real estate agency could work this way",
  },

  /** Three choices, the reason for each, and what comes of it. The search was timed in Chromium on a laptop: the
   *  first takes about 20 ms, and later ones less than 1. */
  choices: {
    label: "Three choices",
    list: [
      ["The AI only writes filters", "It can’t invent homes or prices.", "It sees none of the 1,500 homes"],
      ["The AI doesn’t think first", "Code checks its answer instead.", "1.1 s to answer, five times faster"],
      ["Search runs in the browser", "Filters need no server. Real listings would.", "About 20 ms to search all 1,500"],
    ],
    note: "In my own tests, the search got 134 of 134 requests right, in both runs. Expect real ones to do worse.",
  },

  homes: {
    title: "Where the homes come from",
    parts: [
      ["Real public data", "Leases, population, rail"],
      ["1,500 example homes", "This is one of them"],
      ["Its floor plan", "Drawn by code"],
      ["Its 3D photo", "Built from the plan"],
    ],
    note: "No listings, addresses or photos are real.",
  },

  /** How the plan of that home is made, then its 3D model and the photos of its rooms. A test checks the numbers and the washing machine. */
  making: {
    title: "From rectangles to a 3D home",
    parts: [
      ["Rooms", "A template, stretched to 83\u00a0m²"],
      ["Walls and doors", "Walls stand where rooms meet"],
      ["Furniture", "The washing machine blocked a door, so it moved"],
      ["Walls go up", "The same plan, 2.4\u00a0m high"],
      ["Furniture in 3D", "About 250,000 triangles, all from code"],
      ["Light and surfaces", "Sun, shade and wood grain, all calculated"],
      ["Find the best angle", "The best of about 7,000 views"],
      ["Render the photo", "From eye level, one for every main room"],
    ],
    note: "No 3D files and no AI pictures. The furniture positions are calculated ahead of time, and your browser builds the rest.",
  },

  /** The byline at the top of every page leads here. The name and the links are in features/site/Maker.tsx. */
  maker: {
    title: "Who built this",
    role: "Software engineer",
    why: "I built this to show how plain-language search and AI apps could work for a real estate agency.",
  },

  print: {
    title: "The small print",
    list: [
      ["Sample data", "Every home is an example, not a real listing. No real estate agency is involved."],
      ["Rough data", "439 homes in Western Tokyo, Saitama and Chiba are based on regional totals only."],
      ["Guesses", "The shares of houses, parking and air conditioning, and which areas count as lively or leafy, were set by hand."],
      ["Fit score", "An average of what you asked for, pulled toward the weakest point."],
      ["Travel times", "Estimates from distances and train speeds, not timetables."],
      ["Tests", "Of 78 requests never used to write the AI’s instructions, it got 76 and 75 right before the last fixes."],
      ["The check", "It only knows plain words, such as prices, minutes, pets and parking. The rest is up to the AI."],
      ["Limits", "300 typed searches a day across all visitors, 20 for each, about $0.10 in all. Examples and filters always work."],
      ["Server", "One Cloudflare Worker and a counter for the daily limit. No sign-in. It does not log what you type."],
      ["MCP", "A standard way for AI apps to use other software. There, the AI does see the homes."],
      ["Not tried yet", "Real phones, Safari and screen readers."],
      ["Not checked yet", "No native speaker has read the Japanese, and only AI personas have reviewed the site."],
    ],
  },
});
