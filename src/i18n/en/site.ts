import { RATE_DATE, YEN_PER_DOLLAR } from "../currency.ts";
import { format } from "./format.ts";

/** What the pages beside the search are called, and what every page has. */
export const site = {
  pages: "Pages",
  staff: {
    link: "For agencies",
    title: "A rental agency working from one chat app, Tokyo rental search demo",
    description: "An idea for a rental agency: staff work from one chat app, connected to the agency's systems over MCP. The people and homes are made up.",
  },
  about: {
    link: "About",
    title: "About the Tokyo rental search demo",
    description: "How this rental search demo is set up, what the AI does and does not do, and how its 1,500 made-up homes were generated.",
  },
  skip: "Skip to the content",
  settings: {
    title: "Settings",
    language: "Language",
    currency: "Currency",
    currencies: { yen: "¥ Yen", usd: "$ Dollar" },
    theme: "Theme",
    themes: { auto: "Auto", light: "Light", dark: "Dark" },
    rate: `At $1 = ¥${YEN_PER_DOLLAR}, the rate on ${format.date(RATE_DATE)}.`,
  },
  /** Every page must say that the homes are sample data. */
  footer: "Sample data: this is a demo, and every home in it is made up.",
  aboutLong: "About this demo",
  staffLong: "How an agency could use AI",
};
