// What an agency knows beside its homes. All of it is made up of examples: see scripts/agency/generate.mts.
import type { Layout, SearchArgs } from "../engine/index.ts";

export type Team = "sales" | "listings" | "marketing" | "management";
/** Who is asking. A login would say this, never the AI. */
export interface Access {
  team: Team;
  /** The first name in the data. Sales sees the clients of this person only, and managers say whose they want to see. */
  staff: string;
}

export type Source = "friends" | "guides" | "listingSites" | "ads";
/** How far a request has come. */
export type Reached = "inquiry" | "viewing" | "contract";
export type Stage = "new" | "answered" | "viewing booked" | "viewed" | "applying";

/**
 * Someone the agency is helping now. Only what it takes to find them a home: no contact details, nationality, age, health, family, employer,
 * income or ID, which stay in the systems that need them. docs/privacy.md says why.
 */
export interface Client {
  name: string;
  /** Who looks after them. */
  staff: string;
  /** The language they asked to be answered in. */
  reply_in: "en" | "ja";
  stage: Stage;
  /** The last word between them and the agency. */
  last_contact: string;
  /** Only with a viewing booked. */
  viewing_on?: string;
  /** What they typed. */
  said?: string;
  looking_for: SearchArgs;
  /** What no filter covers, in their words. */
  no_filter_for?: string[];
  /** The day they agreed to hear about new homes, or null. Without it they get answers to what they asked, and nothing else. */
  agreed_to_news: string | null;
}
/** A request. Once it is closed only what the counts need is left, so there is no client in it. */
export interface Request {
  id: string;
  received: string;
  source: Source;
  /** The guide that led to it. */
  guide?: string;
  reached: Reached;
  client?: Client;
}

export type Topic = "Rent" | "Costs" | "Area" | "Market" | "Pets";
export interface Guide {
  id: string;
  title: string;
  topics: Topic[];
  /** The day someone last compared what it says with the data. Rents and fees go out of date. */
  facts_checked: string;
  /** The day the weekly email last had it, or null if it never did. */
  last_emailed: string | null;
  /** Visits in the month. */
  visits: number;
}
/** What visitors searched for on the site, as counts. The words they typed are not kept. */
export interface Wanted {
  looking_for: SearchArgs;
  people: number;
}

export interface AgencyData {
  note: string;
  /** The day of the story. */
  today: string;
  requests: Request[];
  /** The last full month. */
  month: string;
  /** What each source cost in that month, in yen. */
  costs: Record<Source, number>;
  guides: Guide[];
  searches: Wanted[];
  /** From the network that agencies share: homes that someone has applied for, and homes whose agency allows no ads by others. */
  network: { applied_for: string[]; no_ads: string[] };
}

export type AgencyTool = "list_follow_ups" | "get_client" | "match_clients" | "check_homes" | "average_rents" | "most_wanted" | "compare_guides" | "compare_sources";

export type ToDo = "answer" | "confirm viewing" | "ask about viewing" | "check in";
export interface FollowUp {
  id: string;
  name: string;
  reply_in: "en" | "ja";
  to_do: ToDo;
  /** Days since the last word. */
  days: number;
  viewing_on?: string;
}
export interface FollowUps {
  today: string;
  to_do: number;
  clients: FollowUp[];
}
export interface ClientRecord extends Omit<Client, "staff" | "agreed_to_news"> {
  id: string;
  received: string;
  may_hear_about_new_homes: boolean;
}
export interface Suited {
  id: string;
  name: string;
  reply_in: "en" | "ja";
  /** What the home costs below their limit, a month. */
  under_budget?: number;
  commute?: { to: string; minutes: number };
  /** 0 to 100, for those who said what matters to them. */
  fit?: number;
}
export interface Matched {
  home: string;
  building: string;
  clients: Suited[];
  /** Yours who would like it too, but did not agree to hear about new homes. */
  not_agreed: number;
  /** Clients of colleagues. */
  with_colleagues: number;
}
export interface Checked {
  checked: string;
  /** `ad_should_say`: what readers would rather know before they come, from our data. */
  homes: { id: string; building: string; status: "open" | "applied for"; may_advertise: boolean; ad_should_say: string[] }[];
}
/** Which homes a figure is about: those of one area, and of one layout if layouts were asked for. */
interface Among {
  area: string;
  layout?: Layout;
  homes: number;
}
export interface Averages {
  /** Rents move, so a figure needs its day. */
  as_of: string;
  /** The lowest and highest monthly cost, if only homes around one price count. */
  monthly_between?: [from: number, to: number];
  /** Rent plus management fee, and move-in cost with the first month in it, both in yen. */
  averages: (Among & { monthly_total: number; size_m2: number; move_in_cost: number })[];
  too_few_homes: Among[];
}
export interface MostWanted {
  month: string;
  searches: (Wanted & { homes_that_match: number })[];
  smaller_groups_left_out: number;
}
/** A count of people, unless it could point to one of them. */
export type Count = number | "too few to show";
export interface Guides {
  month: string;
  guides: (Guide & { check_facts: boolean; inquiries: Count })[];
}
export interface Sources {
  month: string;
  sources: Record<Source, { cost: number; inquiries: Count; viewings: Count; contracts: Count; cost_per_contract: number | null }>;
}
export interface AgencyResults {
  list_follow_ups: FollowUps;
  get_client: ClientRecord;
  match_clients: Matched;
  check_homes: Checked;
  average_rents: Averages;
  most_wanted: MostWanted;
  compare_guides: Guides;
  compare_sources: Sources;
}
