import { RATE_DATE, YEN_PER_DOLLAR } from "../currency.ts";
import { format } from "./format.ts";

/** What the pages beside the search are called, and what every page has. */
export const site = {
  pages: "Pages",
  staff: {
    link: "For Agencies",
    title: "How a real estate agency could work from one chat app | Tokyo Rental Search demo",
    description: "How the teams of a real estate agency could work from one chat app, connected to all of its systems over MCP. The people and homes are examples, not real ones.",
  },
  about: {
    link: "About",
    title: "About the Tokyo Rental Search demo",
    description: "How Logan Stapleton built this rental search demo: what the AI does and doesn't do, and how its 1,500 example homes were generated.",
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
  /** Every page must say that the homes are sample data, and who built the site. */
  footer: "Sample data: this is a demo with example homes, not real listings.",
  /** Before the maker's name, under the name of the site and in the footer. */
  by: "by ",
  builtBy: "Built by ",
  /** The link beside LinkedIn and GitHub */
  portfolio: "Portfolio",
  aboutLong: "About this demo",
  staffLong: "How a real estate agency could use AI",
};
