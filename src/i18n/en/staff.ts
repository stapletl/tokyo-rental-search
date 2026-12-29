import type { GlyphName } from "~/features/staff/Glyph.tsx";
import type { Scene, Source, System } from "~/features/staff/scenes.ts";
import type { Format } from "./format.ts";

const systems: Record<System, string> = {
  homes: "Homes",
  network: "Listing network",
  requests: "Requests",
  contracts: "Contracts",
  site: "Website and guides",
  figures: "Figures, no names",
  calendar: "Calendar",
  email: "Email",
  messages: "Team messages",
};
const sources: Record<Source, string> = { friends: "Recommended by a friend", guides: "Our guides", listingSites: "Listing sites", ads: "Ads" };

/** One chat for each team, in a setup that is complete. What the homes answer in the first three is real: see features/staff/asks.ts. */
const scenes = ({ price }: Format): Scene[] => [
  {
    id: "sales",
    team: "Sales",
    name: "Get ready for a client",
    user: "Aiko",
    ask: "Get me ready to write to Emma.",
    brief: {
      said: `A quiet one-bedroom for me and my cat, up to ${price(200_000)}, within 35 minutes of Shibuya, with a gym nearby`,
      wants: ["Cat allowed", "1 bedroom", `Up to ${price(200_000)}/month`, "35 min to Shibuya"],
      matters: ["Quiet", "Short commute"],
      open: ["a gym nearby"],
    },
    calls: [
      ["get_request", "Opened Emma's request", "requests"],
      ["search_listings", "Searched the homes", "homes"],
      ["check_availability", "Looked up what is still free", "network"],
      ["find_free_times", "Checked your Saturday", "calendar"],
    ],
    closed: [],
    say: "Seven homes fit. These three suit her best, and are still free:",
    shows: "homes",
    draft: {
      to: "Notes for your reply",
      lang: "en",
      text: "Clay Whistle Heights is free from 1 March, the others in January. Ask what kind of gym she needs: we have no data on gyms.",
    },
    approve: { tool: "hold_time", system: "calendar", title: "Keep Saturday morning free for viewings?", done: "Saturday morning is free. Now it's you who writes to Emma." },
  },
  {
    id: "listings",
    team: "Listings",
    name: "Put a new home online",
    user: "Ken",
    ask: "Write the ad for Winter Orange Park Residence.",
    calls: [
      ["get_listing", "Read the home's data", "homes"],
      ["get_last_ad", "Read the last ad for it", "site"],
      ["draft_ad", "Wrote it in English and Japanese", "site"],
    ],
    closed: ["requests", "contracts"],
    say: "Both texts are written, and each fact in them is checked against our data. One differs from the last ad:",
    shows: [{ title: "Layout, year and furniture" }, { title: "Walk to the station" }, { title: "Pets", note: "Our data: small dog or cat. Last ad: none", open: true }],
    draft: {
      to: "The ad in English",
      lang: "en",
      text: "A furnished one-bedroom with an eat-in kitchen, built in 2024, five minutes on foot from Fuchu Station. A small dog or a cat is welcome.",
    },
    approve: { tool: "publish_ad", system: "site", title: "Publish both, with pets allowed?", done: "Online in both languages." },
  },
  {
    id: "marketing",
    team: "Marketing",
    name: "Find the next guide",
    user: "Maria",
    ask: "What should our next guide be about?",
    calls: [
      ["count_empty_searches", "Counted searches that found nothing", "figures"],
      ["search_listings", "Looked for what there is instead", "homes"],
      ["draft_guide", "Drafted a guide", "site"],
      ["draft_newsletter", "Drafted a short version for the newsletter", "email"],
    ],
    closed: ["requests", "contracts"],
    say: `Many look for two bedrooms that take a dog, up to ${price(300_000)}. In Shibuya they find nothing:`,
    shows: [
      { title: "In Shibuya", note: "No homes", open: true },
      { title: "Up to 40 minutes away", note: "11 homes, 3 of them in Setagaya" },
    ],
    draft: {
      to: "The guide's first lines",
      lang: "en",
      text: "Two bedrooms in Shibuya, and a dog? That is hard to find. Up to 40 minutes away there is more to choose from. Start with Setagaya.",
    },
    approve: { tool: "send_to_editor", system: "messages", title: "Send both drafts to the editor?", done: "With the editor. Nothing goes online before their yes." },
  },
  {
    id: "management",
    team: "Management",
    name: "See what brings clients",
    user: "Hiro",
    ask: "Where did our clients come from last month?",
    calls: [
      ["count_inquiries", "Counted inquiries by source", "figures"],
      ["match_contracts", "Matched them with contracts", "contracts"],
    ],
    closed: ["requests"],
    say: "Most inquiries come from listing sites. Those from friends and from our guides become contracts more often:",
    shows: { sources },
    approve: { tool: "send_report", system: "email", title: "Email this report to the other managers?", done: "Sent. It has no client names in it." },
  },
];

const points: { glyph: GlyphName; title: string; text: string }[] = [
  { glyph: "person", title: "People talk to clients", text: "The AI prepares, staff write and call. By law, a licensed specialist explains the contract." },
  { glyph: "lock", title: "Everyone sees their part", text: "Marketing gets counts, not names. The agency's server decides that, not the AI." },
  { glyph: "steps", title: "Start small", text: "Begin with the home search. Passports and payslips stay out of it." },
];

/** The staff page: how the teams of a real estate agency could work from one chat app. It names no brand. Keep it short. */
export const staff = (format: Format) => ({
  heading: "One source of truth for every team",
  lead: "The AI looks things up and prepares the work. People talk to clients.",
  day: {
    label: "Four teams in one chat app",
    picture: "Illustration",
    /** The menu of the chat app */
    menu: { plus: "New", search: "Search", projects: "Projects", library: "Your library", plugins: "Plugins", more: "More" },
    teams: "Pinned",
    share: "Share",
    used: (n: number) => `Used ${n} tools`,
    sent: "Request",
    received: "Response",
    mistakes: "AI can make mistakes.",
    model: "Auto",
    loading: "Searching the homes…",
    failed: "The homes could not be loaded. Reload the page to try again.",
    away: (stop: string, minutes: string) => `${minutes} to ${stop}`,
    /** Over the figures, and in each of their rows. */
    became: "Inquiries that became contracts",
    of: (contracts: number, inquiries: number) => `${contracts} of ${inquiries}`,
    allow: "Allow once",
    deny: "Deny",
    denied: "OK, I won't.",
    /** In the message box: whose chat comes next, and what they ask. */
    next: (team: string, ask: string) => `${team}: ${ask}`,
    agency: ["One source of truth", "The agency's own MCP server"],
    readyMade: ["Everyday tools", "Ready-made connectors"],
    closed: "No access",
    note: "An illustration of a complete setup. The people, homes and numbers are examples.",
  },
  scenes: scenes(format),
  systems,
  points,
});
export type StaffWords = ReturnType<typeof staff>;
