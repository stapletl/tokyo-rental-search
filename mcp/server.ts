#!/usr/bin/env node
// MCP server over stdio. Without options it is the one for the homes (rentals.ts), and with a team the agency's own (agency.ts):
//   node mcp/server.ts --team sales --staff Aiko
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createAgency, STAFF, type Team } from "../src/domain/agency/index.ts";
import { createEngine } from "../src/domain/engine/index.ts";
import { createAgencyServer } from "./agency.ts";
import { createRentalServer } from "./rentals.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
const { team, staff } = parseArgs({ options: { team: { type: "string" }, staff: { type: "string" } } }).values;
const engine = createEngine({ ...read("../data/region.json"), listings: read("../data/listings.json") });

function forTeam(name: string) {
  if (!Object.hasOwn(STAFF, name)) throw new Error(`--team must be one of: ${Object.keys(STAFF).join(", ")}.`);
  // The record of who looked at whose request goes to stderr, as stdout is for MCP.
  const agency = createAgency(engine, read("../data/agency.json"), (look) => console.error(JSON.stringify(look)));
  const access = { team: name as Team, staff: staff ?? STAFF[name as Team] };
  if (access.team === "sales" && !agency.staff.includes(access.staff)) throw new Error(`--staff must be one of: ${agency.staff.join(", ")}.`);
  return () => createAgencyServer(engine, agency, access);
}

// It answers apps that speak the MCP of July 2026, and older ones too.
serveStdio(team ? forTeam(team) : () => createRentalServer(engine));
