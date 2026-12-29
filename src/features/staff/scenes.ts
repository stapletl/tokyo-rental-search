// What the chats in the picture of the chat app are made of. The chats themselves are words, so they are in src/i18n/*/staff.ts.
import type { Team } from "~/domain/agency/index.ts";
import type { BriefFacts } from "~/features/brief/brief.ts";

/** The agency's one source of truth, all of it behind its own MCP server. The page shows a complete setup: see desk.ts for what runs. */
export const AGENCY = ["homes", "network", "requests", "contracts", "site", "figures"] as const;
/** What chat apps have ready-made connectors for. */
export const READY_MADE = ["calendar", "email", "messages"] as const;
export type System = (typeof AGENCY)[number] | (typeof READY_MADE)[number];

/** What names clients. Sales sees their own there, and managers those of the person they name. */
export const PERSONAL: readonly System[] = ["requests", "contracts"];
/** What someone may not open. So neither can the AI, for them. */
export const CLOSED: Record<Team, readonly System[]> = {
  management: [],
  sales: [],
  listings: PERSONAL,
  marketing: PERSONAL,
};
/** The accounts to switch between, and the projects that each of them is in. The first is who a visitor starts as. */
export const PROJECTS: Record<Team, readonly Team[]> = {
  management: ["listings", "sales", "marketing", "management"],
  listings: ["listings"],
  sales: ["sales"],
  marketing: ["marketing"],
};
export const ACCOUNTS = Object.keys(PROJECTS) as Team[];

/** The order of the chats in the sidebar, the project of each, and the day it was last used. The first is what a visitor sees first. */
export const SCENES = {
  ad: { team: "listings", day: "2027-01-06" },
  update: { team: "listings", day: "2027-01-05" },
  client: { team: "sales", day: "2027-01-07" },
  followUps: { team: "sales", day: "2027-01-07" },
  newHome: { team: "sales", day: "2027-01-06" },
  guide: { team: "marketing", day: "2027-01-07" },
  weekly: { team: "marketing", day: "2027-01-05" },
  fourHomes: { team: "marketing", day: "2027-01-04" },
  report: { team: "management", day: "2027-01-05" },
} as const satisfies Record<string, { team: Team; day: string }>;
export type SceneId = keyof typeof SCENES;

/** The chats that someone sees. */
export const scenesOf = (account: Team) => (Object.keys(SCENES) as SceneId[]).filter((id) => PROJECTS[account].includes(SCENES[id].team));

/** What the pane of the window shows. */
export type View = { kind: "chat"; id: SceneId } | { kind: "project"; id: Team } | { kind: "projects" };

/** One tool call: its name, what it was for, and the system behind it. */
export type ToolCall = [tool: string, what: string, system: System];

export interface Item {
  title: string;
  note?: string;
  /** What stands before it: a tick, unless someone has to look at it ("look") or it is something else. */
  sign?: "look" | "person" | "calendar" | "requests" | "figures" | "homes" | "lock";
}

/** The photos of the new home, which scripts/staff/photos.mts takes in its 3D model. The files are in photos/. */
export const PHOTOS = ["kitchen", "bedroom", "bath"] as const;
export type PhotoName = (typeof PHOTOS)[number];

/** The pictures of the guides in an email, drawn in Mail.tsx. */
export type CoverName = "costs" | "quiet" | "furnished";
/** An email to readers who signed up, as the AI drafted it. It is about guides or about homes, never about a client. */
export interface Mail {
  subject: string;
  heading: string;
  guides?: { cover: CoverName; topics: string; title: string; text: string }[];
  /** What to say about each home of this reply, in the same order. The floor plans and facts come from our data. */
  homes?: string[];
  /** The person who answers questions about them. */
  contact?: string;
  /** The day of the figures, and how to get no more of these. */
  small: string;
}

/** A message and its reply. */
export interface Turn {
  /** What the member of staff types. The first message of a chat has to say what it is about: whoever reads it knows nothing yet. */
  ask: string;
  /** The photos that they send along, each with what it shows, for those who can't see it. */
  photos?: Record<PhotoName, string>;
  /** What the client wants, as the search page hands it over. */
  brief?: BriefFacts;
  calls?: ToolCall[];
  say: string;
  /** What the reply shows: homes, a list, or bars for each source of inquiries or for the size of homes in each area. */
  shows?: "homes" | "became" | "viewed" | "sizes" | Item[];
  mail?: Mail;
  /** What the AI wrote for staff to use, in the language it is meant for. Never a message to a client: those come from people. */
  draft?: { to: string; lang: "en" | "ja"; text: string };
  approve?: Approval;
}
/** The one thing that the AI does only after a yes. It ends the chat. */
export interface Approval {
  tool: string;
  system: System;
  /** The question. It names the action, so that a yes to it can't be misread. */
  title: string;
  /** What exactly would be made or sent, and where. Afterwards the same stands there as done. */
  makes: { title: string; note: string };
  /** What the call was for, as with every other call */
  what: string;
  done: string;
}
export interface Scene {
  id: SceneId;
  /** In the list of chats. */
  name: string;
  turns: [Turn, Turn, Turn];
}
