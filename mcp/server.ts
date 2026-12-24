#!/usr/bin/env node
// MCP server over stdio. The server is in rentals.ts, and all the search logic is in src/domain/engine.
import { readFileSync } from "node:fs";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createEngine } from "../src/domain/engine/index.ts";
import { createRentalServer } from "./rentals.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
const engine = createEngine({ ...read("../data/region.json"), listings: read("../data/listings.json") });

await createRentalServer(engine).connect(new StdioServerTransport());
