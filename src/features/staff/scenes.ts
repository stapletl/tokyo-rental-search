// What a chat in the picture of the chat app is made of. The chats themselves are words, so they are in src/i18n/*/staff.ts.
import type { BriefFacts } from "~/features/brief/brief.ts";

/** The agency's one source of truth, all of it behind its own MCP server. The page shows a complete setup, though only `homes` runs. */
export const AGENCY = ["homes", "network", "requests", "contracts", "site", "figures"] as const;
/** What chat apps have ready-made connectors for. */
export const READY_MADE = ["calendar", "email", "messages"] as const;
export type System = (typeof AGENCY)[number] | (typeof READY_MADE)[number];

export type Team = "sales" | "listings" | "marketing" | "management";

/** One tool call: its name, what it was for, and the system behind it. */
export type ToolCall = [tool: string, what: string, system: System];

export interface Item {
  title: string;
  note?: string;
  /** Someone has to look at this. */
  open?: boolean;
}
/** Where inquiries came from, and how many of them became contracts. Example numbers, the best share first. */
export const INQUIRIES = {
  friends: { inquiries: 30, contracts: 9 },
  guides: { inquiries: 60, contracts: 12 },
  listingSites: { inquiries: 120, contracts: 12 },
  ads: { inquiries: 75, contracts: 6 },
};
export type Source = keyof typeof INQUIRIES;

export interface Scene {
  id: Team;
  team: string;
  /** In the list of chats. */
  name: string;
  /** Who is asking, and what they type. */
  user: string;
  ask: string;
  /** What the client wants, as the search page hands it over. */
  brief?: BriefFacts;
  calls: ToolCall[];
  /** What this member of staff may not open. So neither can the AI, for them. */
  closed: System[];
  say: string;
  /** What the reply shows: the homes that the real search found, a list, or figures. */
  shows: "homes" | Item[] | { sources: Record<Source, string> };
  /** What the AI wrote for staff to use, in the language it is meant for. Never a message to a client: those come from people. */
  draft?: { to: string; lang: "en" | "ja"; text: string };
  /** The one thing that the AI does only after a yes. */
  approve: { tool: string; system: System; title: string; done: string };
}
