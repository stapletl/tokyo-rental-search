import Anthropic from "@anthropic-ai/sdk";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { AskEvent, AskRequest } from "~/features/assistant/protocol.ts";
import { type Catalogue, loadCatalogue } from "~/features/data/catalogue.ts";
import { fakeFetch, type Reply, reply } from "../../../tests/support/fakeClaude.ts";
import { askClaude } from "./loop.ts";
import { readRequest } from "./request.ts";
import { claudeTools } from "./tools.ts";

let catalogue: Catalogue;
beforeAll(async () => {
  catalogue = await loadCatalogue();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

const SHAPE: [number, number][] = [
  [139.6, 35.6],
  [139.8, 35.6],
  [139.8, 35.75],
  [139.6, 35.75],
];
const base: AskRequest = { question: "a cat flat", turns: [], args: {}, byHand: false, pinned: [], view: null };
type Asked = Anthropic.Beta.Messages.MessageCreateParamsStreaming[];

async function run(change: Partial<AskRequest> = {}, answer: (body: Asked[number]) => Reply = reply) {
  const asked: Asked = [];
  const client = new Anthropic({ apiKey: "test", maxRetries: 0, fetch: fakeFetch(asked, answer) });
  const events: AskEvent[] = [];
  for await (const e of askClaude({ client, catalogue, request: { ...base, ...change }, signal: new AbortController().signal, now: new Date("2026-12-23T20:00:00Z") }))
    events.push(e);
  return { asked, events, last: events.at(-1) as AskEvent };
}
const answerOf = (e: AskEvent) => (e.type === "done" ? e.answer : expect.fail(JSON.stringify(e)));

describe("asking Claude", () => {
  it("searches, picks and answers", async () => {
    const { events, last, asked } = await run();
    const answer = answerOf(last);
    expect(answer.args).toEqual({ pet: "cat", max_monthly: 200_000 });
    expect(answer.text).toMatch(/^Done \d+\.$/);
    expect(answer.picks).toEqual([{ id: expect.any(String), why: "Good value" }]);
    expect(answer.trace.map(([name]) => name)).toEqual(["search_listings"]);
    expect(events[0]).toEqual({ type: "progress", notice: expect.stringMatching(/^Found .* Choosing the best…$/) });
    expect(asked).toHaveLength(3);
  });
  it("sends the same prompt and tools every time, so they can be cached", async () => {
    const [a, b] = [await run(), await run({ question: "cheaper", args: { pet: "dog" }, byHand: true, view: [1, 2, 3, 4] })];
    expect(b.asked[0].system).toEqual(a.asked[0].system);
    expect(b.asked[0].tools).toEqual(a.asked[0].tools);
  });
  it("tells Claude what the page knows, with the date in Tokyo", async () => {
    const [id] = [...catalogue.listings].map((l) => l.id);
    const { asked } = await run({ args: { pet: "dog" }, byHand: true, pinned: [id], view: [139.6, 35.6, 139.8, 35.7] });
    const message = asked[0].messages[0].content;
    expect(message).toContain("Today is 2026-12-24");
    expect(message).toContain('set by hand: {"pet":"dog"}');
    expect(message).toContain(id);
    expect(message).toContain("[139.6,35.6,139.8,35.7]");
  });
  it("keeps to a drawn area without showing Claude where it is", async () => {
    const turns = [{ question: "x", answer: "y", args: { map_shape: SHAPE }, shown: [] }];
    const { last, asked } = await run({ args: { map_shape: SHAPE }, turns });
    expect(answerOf(last).args?.map_shape).toEqual(SHAPE);
    expect(JSON.stringify(asked)).not.toContain("map_shape");
    expect(JSON.stringify(asked)).not.toContain("35.75");
    expect(asked[0].messages[1].content).toContain('"in_drawn_area":true');
  });
  it("ignores a drawn area that nobody drew", async () => {
    const { last } = await run({ question: "drawn an area" });
    expect(answerOf(last).args).not.toHaveProperty("map_shape");
  });
  it("keeps the results if the reply breaks off after the search", async () => {
    const answer = answerOf((await run({ question: "break off" })).last);
    expect(answer.args).toEqual({ pet: "cat", max_monthly: 200_000 });
    expect(answer.text).toContain("cut off");
  });
  it.each([
    ["service down", "failed"],
    ["too busy", "busy"],
    ["refuse", "refused"],
    ["say nothing", "empty"],
  ])("%s: %s", async (question, code) => {
    expect((await run({ question })).last).toEqual({ type: "error", code });
  });
  it("lets Claude correct a wrong filter, and gives up after a few rounds", async () => {
    const wrong = (): Reply => ({ status: 200, stop: "tool_use", blocks: [{ type: "tool_use", id: "t", name: "search_listings", input: { pet: "dragon" } }] });
    const { asked, last } = await run({}, wrong);
    expect(asked).toHaveLength(6);
    expect(JSON.stringify(asked[1].messages.at(-1))).toMatch(/is_error.*true/);
    expect(last).toEqual({ type: "error", code: "empty" });
  });
  it("survives a tool that doesn't exist and picks that make no sense", async () => {
    const odd = (body: Asked[number]): Reply => {
      const call = (name: string, input: unknown): Reply => ({ status: 200, stop: "tool_use", blocks: [{ type: "tool_use", id: `t${body.messages.length}`, name, input }] });
      if (body.messages.length === 1) return call("rm_rf", {});
      if (body.messages.length === 3) return call("show_homes", { homes: [{ id: "NOPE", why: "x" }] });
      return { status: 200, stop: "end_turn", blocks: [{ type: "text", text: "Sorry." }] };
    };
    expect(answerOf((await run({}, odd)).last)).toEqual({ text: "Sorry.", args: null, picks: [], trace: [] });
  });
  it("does not run a tool call that was cut short", async () => {
    const short = (): Reply => ({ status: 200, stop: "max_tokens", blocks: [{ type: "tool_use", id: "t", name: "search_listings", input: {} }] });
    expect((await run({}, short)).last).toEqual({ type: "error", code: "empty" });
  });
});

describe("the tools Claude gets", () => {
  it("are the engine's and show_homes, without the drawn shape", () => {
    expect(claudeTools.map((t) => t.name)).toEqual(["search_listings", "get_listing", "compare_listings", "list_options", "show_homes"]);
    expect(JSON.stringify(claudeTools)).not.toContain("map_shape");
  });
});

describe("what the Worker accepts", () => {
  const read = (body: unknown) => readRequest(new Request("http://x/", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }), catalogue.engine);
  const turn = { question: "q", answer: "a", args: {}, shown: [] };
  it("takes what the page sends", async () => {
    expect(await read({ ...base, turns: [turn], args: { map_shape: SHAPE } })).toMatchObject({ question: "a cat flat" });
  });
  it.each([
    ["text that isn't JSON", "{"],
    ["no question", { ...base, question: "  " }],
    ["a long question", { ...base, question: "x".repeat(601) }],
    ["too many turns", { ...base, turns: [turn, turn, turn, turn] }],
    ["an unknown filter", { ...base, args: { ignore_previous: "x" } }],
    ["an unknown filter in a turn", { ...base, turns: [{ ...turn, args: { x: 1 } }] }],
    ["an unknown home", { ...base, pinned: ["NOPE"] }],
    ["a broken shape", { ...base, args: { map_shape: [["a", "b"]] } }],
    ["a view that isn't numbers", { ...base, view: ["a", 1, 2, 3] }],
    ["too much of it", { ...base, args: { map_shape: Array.from({ length: 4000 }, () => [139.61234, 35.61234]) } }],
  ])("turns down %s", async (_, body) => {
    expect(await read(body)).toBeNull();
  });
});
