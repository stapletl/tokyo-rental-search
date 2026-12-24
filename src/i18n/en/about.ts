/** The About page. Its diagrams are in features/about. Keep it short: what few readers need goes in `print`, which is folded away. */
export const about = {
  heading: "About this demo",
  lead: "Describe a home in your own words, and this independent prototype searches 1,500 made-up ones.",

  search: {
    title: "What happens when you search",
    places: { browser: "Browser", server: "Server", ai: "AI" },
    steps: ["You type a request", "Checks limits", "Turns words into filters", "Checks filters", "Search engine finds homes", "Draws homes and map"],
    again: "Wrong? Try again",
    caption: "Usually one or two seconds.",
  },

  setup: {
    title: "What runs where",
    sides: ["This site", "AI apps"],
    zones: { browser: "Browser", server: "Server", ai: "AI model", app: "AI app", mcp: "MCP server" },
    boxes: { engine: "Search engine", model: "Picks filters", assistant: "Chat assistant" },
    hops: {
      words: ["Your words", "Filters"],
      tools: ["Tool calls", "Homes"],
    },
    caption: "One search engine, in three places.",
  },

  quality: {
    title: "How well it works",
    figures: [
      ["115 of 115", "test requests right, in both runs"],
      ["1.1 s", "usual AI answer time"],
      ["$0.0003", "per search, roughly"],
    ],
    note: "Our own tests: expect real requests to do worse.",
  },

  homes: {
    title: "Where the homes come from",
    parts: { map: "Real public data", homes: "1,500 made-up homes", plan: "Floor plans", photo: "3D photos" },
    real: "Leases, population, rail",
    caption: "No listing, address or photo is real.",
  },

  choices: {
    title: "Three choices",
    list: [
      ["The AI only writes filters", "It can't make up homes or prices."],
      ["The AI doesn't think first", "Code checks its answer instead: five times faster."],
      ["Search runs in the browser", "Filters need no server. Real listings would."],
    ],
  },

  print: {
    title: "The small print",
    list: [
      ["Sample data", "Every home is invented, and no rental agency is involved."],
      ["Rough data", "439 homes, in Western Tokyo, Saitama and Chiba, rest on regional totals only."],
      ["Guesses", "The shares of houses and parking, and which areas count as lively or leafy, were set by hand."],
      ["Fit score", "An average of what you asked for, pulled toward the weakest point."],
      ["Travel times", "Estimates from distances and train speeds, not timetables."],
      ["Tests", "62 of the 115 requests were never used to write the AI's instructions."],
      ["Limits", "300 typed searches a day for everyone, about $0.09 in all. Examples and filters always work."],
      ["Server", "One Cloudflare Worker, with no database and no sign-in. It does not log what you type."],
      ["MCP", "A standard way for AI apps to use other software. There, the AI does see the homes."],
      ["Not tried yet", "Real phones, Safari and screen readers."],
      ["Not checked yet", "No native speaker has read the Japanese, and only AI personas have reviewed the site."],
    ],
  },
  next: "See what an agency could do with it",
};
