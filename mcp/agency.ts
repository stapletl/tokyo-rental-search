// The agency's own MCP server, for staff only: the homes, and what one team may see beside them. Who is asking is settled before the server
// starts, so the AI can't choose it. The rules are in src/domain/agency, and why they are so is in docs/privacy.md.
import type { Server, Tool } from "@modelcontextprotocol/server";
import { type Access, type Agency, type AgencyTool, type Team, toolsFor } from "../src/domain/agency/index.ts";
import { type Engine, TOOLS, type ToolName } from "../src/domain/engine/index.ts";
import { createServer } from "./rentals.ts";

const CLIENTS =
  " What clients asked for is personal data. Use it to find them a home and for nothing else, show only what the question needs, and never copy it to another tool, file or chat. Don't guess at their nationality, health, family, religion or income, and don't rank or turn anyone down by them. You prepare, and staff write to clients and decide.";
const COUNTS = " Counts name nobody. Don't try to work out who is behind a small one.";
const ABOUT: Record<Team, string> = { sales: CLIENTS, listings: "", marketing: COUNTS, management: CLIENTS + COUNTS };

export function createAgencyServer(engine: Engine, agency: Agency, access: Access): Server {
  const own = toolsFor(access.team);
  return createServer({
    name: `agency-${access.team}`,
    instructions: `INTERNAL tool of a real estate agency, for ${access.staff} in ${access.team}. All homes, clients and numbers are EXAMPLES: nobody is real, and you say so when it matters.${ABOUT[access.team]} Before a home is offered or advertised, check that it is still open.`,
    tools: [...TOOLS, ...own] as unknown as Tool[],
    call: (name, args) => (own.some((tool) => tool.name === name) ? agency.call(name as AgencyTool, access, args) : engine.call(name as ToolName, args)),
  });
}
