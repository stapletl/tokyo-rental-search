// Starts the agency's server as an app would, once for each team, in the MCP of July 2026 and in the one before it.
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { afterAll, describe, expect, it } from "vitest";
import type { Team } from "../src/domain/agency/index.ts";
import { TOOLS } from "../src/domain/engine/index.ts";

const SERVER = fileURLToPath(new URL("../mcp/server.ts", import.meta.url));
const clients: Client[] = [];
async function connect(args: string[], mode: "legacy" | "auto" = "auto") {
  const client = new Client({ name: "test", version: "1" }, { versionNegotiation: { mode } });
  const transport = new StdioClientTransport({ command: process.execPath, args: [SERVER, ...args], stderr: "pipe" });
  let log = "";
  transport.stderr?.on("data", (chunk) => {
    log += chunk;
  });
  await client.connect(transport);
  clients.push(client);
  return { client, log: () => log };
}
const text = (result: unknown) => (result as { content: [{ text: string }] }).content[0].text;
afterAll(() => Promise.all(clients.map((client) => client.close())));

const OWN: Record<Team, string[]> = {
  sales: ["list_follow_ups", "get_client", "match_clients", "check_homes"],
  listings: ["check_homes"],
  marketing: ["check_homes", "average_rents", "most_wanted", "compare_guides", "compare_sources"],
  management: ["list_follow_ups", "get_client", "match_clients", "check_homes", "average_rents", "most_wanted", "compare_guides", "compare_sources"],
};

describe("the agency's server", () => {
  it.each(Object.entries(OWN))("gives %s the homes and its own tools, all of which only read", async (team, own) => {
    const { client } = await connect(["--team", team]);
    const { tools } = await client.listTools();
    expect(tools.map(({ name }) => name)).toEqual([...TOOLS.map(({ name }) => name), ...own]);
    for (const { annotations } of tools) expect(annotations?.readOnlyHint).toBe(true);
    expect(client.getInstructions()).toMatch(/^INTERNAL tool.*EXAMPLES/);
  });

  it.each([
    ["legacy", "2025-11-25"],
    ["auto", "2026-07-28"],
  ] as const)("answers in %s mode, which is MCP %s", async (mode, version) => {
    const { client, log } = await connect(["--team", "sales", "--staff", "Aiko"], mode);
    expect(client.getNegotiatedProtocolVersion()).toBe(version);
    expect(JSON.parse(text(await client.callTool({ name: "get_client", arguments: { client: "Emma" } })))).toMatchObject({ name: "Emma", stage: "new" });
    await expect.poll(log).toMatch(/"tool":"get_client","requests":\["RQ-\d+"\]/);
    expect(log()).not.toContain("Emma");
  });

  it("does not know a tool of another team", async () => {
    const { client } = await connect(["--team", "marketing"]);
    const result = await client.callTool({ name: "get_client", arguments: { client: "Emma" } });
    expect([result.isError, text(result)]).toEqual([true, 'Unknown tool "get_client".']);
  });
});
