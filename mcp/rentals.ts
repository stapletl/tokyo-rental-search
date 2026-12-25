// The MCP server itself: four tools over the search engine. server.ts runs it on stdio, and the staff page runs it in the browser.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { type Engine, TOOLS, type ToolName } from "../src/domain/engine/index.ts";

export function createRentalServer(engine: Engine): Server {
  const server = new Server(
    { name: "tokyo-rentals", version: "1.0.0" },
    {
      capabilities: { tools: {} },
      instructions:
        "Plain-language rental search over EXAMPLE listings across Greater Tokyo. Always tell the person the homes are sample data, not real listings. Train times and move-in costs are estimates.",
    },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS.map((t) => ({ ...t, annotations: { readOnlyHint: true, openWorldHint: false } })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    try {
      return { content: [{ type: "text", text: JSON.stringify(engine.call(params.name as ToolName, params.arguments)) }] };
    } catch (e) {
      return { isError: true, content: [{ type: "text", text: (e as Error).message }] };
    }
  });

  return server;
}
