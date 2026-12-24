// The one part of the story that is real: a search over MCP. Client and server both run in the page, so that the demo
// needs nothing else, but they talk in real MCP messages. Loaded only on the staff page.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { SearchResult } from "~/domain/engine/index.ts";
import { PLAN_DEFS } from "~/domain/plans/index.ts";
import { type Catalogue, loadCatalogue } from "~/features/data/catalogue.ts";
import { type Lang, languageFor } from "~/i18n/index.ts";
import type { Locale } from "~/i18n/locale.ts";
import { createRentalServer } from "../../../mcp/rentals.ts";
import { EMMA } from "./emma.ts";

/** How many homes to offer a client. */
const OFFER = 3;

export interface Found {
  lang: Lang;
  /** The call as it was sent and answered. */
  sent: { name: "search_listings"; arguments: Record<string, unknown> };
  received: SearchResult;
  /** The floor plans of the homes, as SVG, and the textures they share. */
  plans: string[];
  textures: string;
}

export async function searchForEmma({ engine, home, drawing }: Catalogue, locale: Locale): Promise<Found> {
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  await createRentalServer(engine).connect(theirs);
  const client = new Client({ name: "staff-page", version: "1.0.0" });
  await client.connect(ours);
  const sent = { name: "search_listings" as const, arguments: { ...EMMA, limit: OFFER } };
  const { content, isError } = await client.callTool(sent);
  const [{ text }] = content as [{ text: string }];
  if (isError) throw new Error(text);
  const received: SearchResult = JSON.parse(text);
  const lang = languageFor(locale, engine);
  return { lang, sent, received, plans: received.results.map(({ id }) => drawing(home(id), lang)), textures: PLAN_DEFS };
}

export const runSearch = async (locale: Locale) => searchForEmma(await loadCatalogue(), locale);
