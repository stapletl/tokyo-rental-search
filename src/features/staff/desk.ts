// The part of the page that runs: what the chats ask the agency's data, over MCP. Client and server both run in the page, so that the demo
// needs nothing else, but they talk as they would over the web. A real agency's data would stay on its server: here all of it are examples.
// Loaded only on the staff page.
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { type AgencyData, createAgency, STAFF, type Team } from "~/domain/agency/index.ts";
import type { Summary } from "~/domain/engine/index.ts";
import { PLAN_DEFS } from "~/domain/plans/index.ts";
import { type Catalogue, loadCatalogue } from "~/features/data/catalogue.ts";
import { type Lang, languageFor } from "~/i18n/index.ts";
import type { Locale } from "~/i18n/locale.ts";
import { createAgencyServer } from "../../../mcp/agency.ts";
import { type Ask, askAll, type Step, type Stories } from "./asks.ts";

export interface Found {
  lang: Lang;
  /** The calls behind each chat, by reply. */
  stories: Partial<Stories>;
  /** The floor plans of the homes in them as SVG, by the home's number, and the textures they share. */
  plans: Record<string, string>;
  textures: string;
}

/** What someone's chats find. Everyone has a server of their own, which knows only the tools of their team. */
export async function askTheAgency({ engine, home, drawing }: Catalogue, data: AgencyData, locale: Locale, account: Team): Promise<Found> {
  const agency = createAgency(engine, data);
  const server = createMcpHandler(() => createAgencyServer(engine, agency, { team: account, staff: STAFF[account] }));
  const client = new Client({ name: "staff-page", version: "2.0.0" }, { versionNegotiation: { mode: "auto" } });
  // The address is never called: the server is right here.
  await client.connect(new StreamableHTTPClientTransport(new URL("https://agency.example/mcp"), { fetch: (url, init) => server.fetch(new Request(url, init)) }));
  const ask: Ask = async (name, args = {}) => {
    const sent = { name, arguments: args as Record<string, unknown> };
    const { content, isError } = await client.callTool(sent);
    const [{ text }] = content as { text: string }[];
    if (isError) throw new Error(text);
    return { sent, received: JSON.parse(text) };
  };
  const stories = await askAll(ask, account);
  const lang = languageFor(locale, engine);
  const homes = (Object.values(stories).flat() as Step[]).flatMap((step): Summary[] => step.homes ?? []);
  return { lang, stories, plans: Object.fromEntries(homes.map(({ id }) => [id, drawing(home(id), lang)])), textures: PLAN_DEFS };
}

export async function askAgency(locale: Locale, account: Team): Promise<Found> {
  const [catalogue, data] = await Promise.all([loadCatalogue(), import("../../../data/agency.json")]);
  return askTheAgency(catalogue, data.default as unknown as AgencyData, locale, account);
}
