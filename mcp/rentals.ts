// The MCP server for the homes: four tools over the search engine. server.ts runs it on stdio, and agency.ts adds a team's own tools.
import { Server, type Tool } from "@modelcontextprotocol/server";
import { type Engine, TOOLS, type ToolName } from "../src/domain/engine/index.ts";

export interface Desk {
  name: string;
  instructions: string;
  tools: Tool[];
  /** Runs a tool. What it throws goes back as text that the model can act on. */
  call(name: string, args?: Record<string, unknown>): unknown;
}

/** A server that only looks things up. The tools check their own arguments, as their messages say more than a schema's would. */
export function createServer({ name, instructions, tools, call }: Desk): Server {
  const server = new Server({ name, version: "2.0.0" }, { capabilities: { tools: {} }, instructions });

  server.setRequestHandler("tools/list", async () => ({
    tools: tools.map((tool) => ({ ...tool, annotations: { readOnlyHint: true, openWorldHint: false } })),
  }));

  server.setRequestHandler("tools/call", async ({ params }) => {
    try {
      return { content: [{ type: "text", text: JSON.stringify(call(params.name, params.arguments)) }] };
    } catch (e) {
      return { isError: true, content: [{ type: "text", text: (e as Error).message }] };
    }
  });

  return server;
}

export const createRentalServer = (engine: Engine): Server =>
  createServer({
    name: "tokyo-rentals",
    instructions:
      "Plain-language rental search over EXAMPLE listings across Greater Tokyo. Always tell the person the homes are sample data, not real listings. Train times and move-in costs are estimates.",
    tools: TOOLS as unknown as Tool[],
    call: (name, args) => engine.call(name as ToolName, args),
  });
