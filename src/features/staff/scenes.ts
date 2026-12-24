// What a scene in the picture of the chat app is made of. The scenes themselves are words, so they are in src/i18n/*/staff.ts.

/** What the agency's own MCP server would reach. Only `homes` is built. */
export const AGENCY = ["homes", "network", "viewings", "applications"] as const;
/** What chat apps have ready-made connectors for. */
export const READY_MADE = ["email", "calendar"] as const;
export type System = (typeof AGENCY)[number] | (typeof READY_MADE)[number];

/** One tool call: its name, what it was for, and the system behind it. */
export type ToolCall = [tool: string, what: string, system: System];

export interface Item {
  /** A time, if the list is a plan for a day. */
  at?: string;
  title: string;
  note?: string;
  /** `open`: something is missing. `gone`: no longer possible. */
  state?: "open" | "gone";
}

export interface Scene {
  day: string;
  /** In the list of chats. */
  name: string;
  /** What the member of staff types, and the email it is about. */
  ask: string;
  email?: string;
  calls: ToolCall[];
  say: string;
  /** What the reply shows: the homes that the real search found, or a list. */
  shows: "homes" | Item[];
  /** The message that the AI wrote, in the language of the person who gets it. */
  letter: { to: string; lang: "en" | "ja"; text: string };
  /** The one thing that the AI does only after a yes. */
  approve: { tool: string; system: System; title: string; done: string };
}
