#!/usr/bin/env node
// MCP server over stdio. All the search logic is in engine.js.
import { readFileSync } from "node:fs";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { createEngine, TOOLS } from "../web/engine.js";

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
const engine = createEngine({ ...read("../web/region.json"), listings: read("../web/listings.json") });

const server = new Server({ name: "tokyo-rentals", version: "0.4.0" }, {
  capabilities: { tools: {} },
  instructions: "Plain-language rental search over MADE-UP listings across Greater Tokyo. Always tell the person the homes are sample data. Train times and move-in costs are estimates.",
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS.map((t) => ({ ...t, annotations: { readOnlyHint: true, openWorldHint: false } })),
}));

server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
  try {
    return { content: [{ type: "text", text: JSON.stringify(engine.call(params.name, params.arguments)) }] };
  } catch (e) {
    return { isError: true, content: [{ type: "text", text: e.message }] };
  }
});

await server.connect(new StdioServerTransport());
