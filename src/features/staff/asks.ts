// What each chat asks our data for, over MCP, one call after the other as an AI would. The words of the chats name what comes back, and a
// test checks that they still do.
import type { AgencyResults, Sources, Team } from "~/domain/agency/index.ts";
import type { Comparison, Details, SearchArgs, SearchResult, Summary } from "~/domain/engine/index.ts";
import { type SceneId, scenesOf } from "./scenes.ts";

export interface Results extends AgencyResults {
  search_listings: SearchResult;
  get_listing: Details;
  compare_listings: Comparison;
}
/** One call as it was sent and answered. */
export interface Call<T = unknown> {
  sent: { name: string; arguments: Record<string, unknown> };
  received: T;
}
export type Ask = <T extends keyof Results>(name: T, args?: object) => Promise<Call<Results[T]>>;

/** What one reply is based on: the calls, and what of them it shows. */
export interface Step {
  calls: readonly Call[];
  homes?: Summary[];
  sources?: Sources["sources"];
}

/** Listings: the home that gets its ad, and that Sales then asks about. Winter Orange Park Residence, the only one in that building. */
export const NEW_HOME = "TR-1444";
/** Listings: the home whose rent went down. Blue Heron Place has two much alike, so the message gives its number. Our data has the new rent already. */
export const CHEAPER_HOME = "TR-2440";
/** How many homes to offer a client. */
const OFFER = 3;

const idsOf = (homes: Summary[]) => ({ ids: homes.map(({ id }) => id) });
/** `whose` says whose clients are meant, for managers. Sales can't say, as it is always their own. */
type Asking = [ask: Ask, whose: { staff?: string }];
const NOTHING = { calls: [] } as const;

/** The calls behind each chat, by reply. */
const STORIES = {
  async client(...[ask, whose]: Asking) {
    const emma = await ask("get_client", { ...whose, client: "Emma" });
    const found = await ask("search_listings", { ...emma.received.looking_for, limit: OFFER });
    const homes = found.received.results;
    return [{ calls: [emma, found, await ask("check_homes", idsOf(homes))], homes }, { calls: [await ask("compare_listings", idsOf(homes))] }, NOTHING] as const;
  },
  async followUps(...[ask, whose]: Asking) {
    const due = await ask("list_follow_ups", whose);
    const first = await ask("get_client", { ...whose, client: due.received.clients[0].id });
    const found = await ask("search_listings", { ...first.received.looking_for, limit: OFFER });
    const homes = found.received.results;
    return [{ calls: [due] }, { calls: [first, found, await ask("check_homes", idsOf(homes))], homes }, NOTHING] as const;
  },
  async newHome(...[ask, whose]: Asking) {
    const home = await ask("get_listing", { id: NEW_HOME });
    const open = await ask("check_homes", { ids: [NEW_HOME] });
    return [{ calls: [home, open, await ask("match_clients", { ...whose, home: NEW_HOME })] }, NOTHING, NOTHING] as const;
  },
  async ad(...[ask]: Asking) {
    return [{ calls: [await ask("get_listing", { id: NEW_HOME }), await ask("check_homes", { ids: [NEW_HOME] })] }, NOTHING, NOTHING] as const;
  },
  async update(...[ask]: Asking) {
    return [{ calls: [await ask("get_listing", { id: CHEAPER_HOME }), await ask("check_homes", { ids: [CHEAPER_HOME] })] }, NOTHING, NOTHING] as const;
  },
  async guide(...[ask]: Asking) {
    const nowhere = await ask("most_wanted", { homes_at_most: 0, limit: 1 });
    const { areas: _, ...elsewhere } = nowhere.received.searches[0].looking_for;
    const near: SearchArgs = { ...elsewhere, commute_to: "Shibuya", max_commute_minutes: 40 };
    const all = await ask("search_listings", { ...near, limit: OFFER });
    return [{ calls: [nowhere, all, await ask("search_listings", { ...near, areas: ["Setagaya"], limit: OFFER })] }, NOTHING, NOTHING] as const;
  },
  async budget(...[ask]: Asking) {
    const compared = await ask("compare_sources");
    return [{ calls: [compared], sources: compared.received.sources }, { calls: [await ask("compare_guides")] }, NOTHING] as const;
  },
  async newsletter(...[ask]: Asking) {
    const common = await ask("most_wanted", { homes_at_least: OFFER, limit: 1 });
    const newest = await ask("search_listings", { ...common.received.searches[0].looking_for, sort: "newly_listed", limit: 5 });
    const checked = await ask("check_homes", idsOf(newest.received.results));
    const allowed = checked.received.homes.filter(({ may_advertise }) => may_advertise).map(({ id }) => id);
    return [{ calls: [common, newest, checked], homes: newest.received.results.filter(({ id }) => allowed.includes(id)).slice(0, OFFER) }, NOTHING, NOTHING] as const;
  },
  async report(...[ask]: Asking) {
    const compared = await ask("compare_sources");
    const { sources } = compared.received;
    return [{ calls: [compared], sources }, { calls: [], sources }, NOTHING] as const;
  },
} satisfies Record<SceneId, (...asking: Asking) => Promise<readonly [Step, Step, Step]>>;
export type Stories = { [Id in SceneId]: Awaited<ReturnType<(typeof STORIES)[Id]>> };

/** The calls behind every chat that someone sees, made with what they may open. */
export async function askAll(ask: Ask, account: Team): Promise<Partial<Stories>> {
  const whose = account === "management" ? { staff: "Aiko" } : {};
  const all: Partial<Record<SceneId, readonly Step[]>> = {};
  for (const id of scenesOf(account)) all[id] = await STORIES[id](ask, whose);
  return all as Partial<Stories>;
}
