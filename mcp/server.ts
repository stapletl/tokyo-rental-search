#!/usr/bin/env node
// MCP server over stdio. All the search logic is in src/domain/engine.
import { readFileSync } from "node:fs";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { createEngine, TOOLS, type ToolName } from "../src/domain/engine/index.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
const engine = createEngine({ ...read("../data/region.json"), listings: read("../data/listings.json") });

const server = new Server(
  { name: "tokyo-rentals", version: "1.0.0" },
  {
    capabilities: { tools: {} },
    instructions:
      "Plain-language rental search over MADE-UP listings across Greater Tokyo. Always tell the person the homes are sample data. Train times and move-in costs are estimates.",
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

await server.connect(new StdioServerTransport());
