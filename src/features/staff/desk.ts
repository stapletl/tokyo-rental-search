// The part of the page that is real: what the chats ask the homes for, over MCP. Client and server both run in the page, so that the demo
// needs nothing else, but they talk in real MCP messages. Loaded only on the staff page.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { Details, SearchArgs, SearchResult } from "~/domain/engine/index.ts";
import { PLAN_DEFS } from "~/domain/plans/index.ts";
import { type Catalogue, loadCatalogue } from "~/features/data/catalogue.ts";
import { type Lang, languageFor } from "~/i18n/index.ts";
import type { Locale } from "~/i18n/locale.ts";
import { createRentalServer } from "../../../mcp/rentals.ts";
import { EMMA, IN_SHIBUYA, NEAR_SHIBUYA, NEW_HOME } from "./asks.ts";
import type { Team } from "./scenes.ts";

/** How many homes to offer a client. */
const OFFER = 3;

/** One call as it was sent and answered. */
export interface Call<T = unknown> {
  sent: { name: string; arguments: Record<string, unknown> };
  received: T;
}
export interface Found {
  lang: Lang;
  calls: {
    sales: [Call<SearchResult>];
    listings: [Call<Details>];
    marketing: [Call<SearchResult>, Call<SearchResult>];
  } & Partial<Record<Team, Call[]>>;
  /** The floor plans of the homes for the client, as SVG, and the textures they share. */
  plans: string[];
  textures: string;
}

export async function askTheHomes({ engine, home, drawing }: Catalogue, locale: Locale): Promise<Found> {
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  await createRentalServer(engine).connect(theirs);
  const client = new Client({ name: "staff-page", version: "1.0.0" });
  await client.connect(ours);
  async function call<T>(name: string, args: Record<string, unknown>): Promise<Call<T>> {
    const sent = { name, arguments: args };
    const { content, isError } = await client.callTool(sent);
    const [{ text }] = content as [{ text: string }];
    if (isError) throw new Error(text);
    return { sent, received: JSON.parse(text) };
  }
  const search = (args: SearchArgs) => call<SearchResult>("search_listings", { ...args, limit: OFFER });
  const forEmma = await search(EMMA);
  const calls = {
    sales: [forEmma],
    listings: [await call<Details>("get_listing", { id: NEW_HOME })],
    marketing: [await search(IN_SHIBUYA), await search(NEAR_SHIBUYA)],
  } satisfies Found["calls"];
  const lang = languageFor(locale, engine);
  return { lang, calls: calls as Found["calls"], plans: forEmma.received.results.map(({ id }) => drawing(home(id), lang)), textures: PLAN_DEFS };
}

export const askHomes = async (locale: Locale) => askTheHomes(await loadCatalogue(), locale);
