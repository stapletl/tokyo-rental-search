import { beforeAll, describe, expect, it, vi } from "vitest";
import type { AskEvent, AskRequest } from "~/features/assistant/protocol.ts";
import { type Catalogue, loadCatalogue } from "~/features/data/catalogue.ts";
import { type Body, fakeBinding, REASONS, type Reply, reply } from "../../../tests/support/fakeModel.ts";
import { askModel } from "./loop.ts";
import { modelNamed } from "./model.ts";
import { readRequest } from "./request.ts";
import { modelTools } from "./tools.ts";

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
const base: AskRequest = { question: "a cat flat", locale: "en", turns: [], args: {}, byHand: false, pinned: [], view: null };

async function run(change: Partial<AskRequest> = {}, answer: (body: Body) => Reply = reply, name = "@cf/zai-org/glm-4.7-flash") {
  const asked: Body[] = [];
  const model = modelNamed(name, { binding: fakeBinding(asked, answer) });
  const events: AskEvent[] = [];
  for await (const e of askModel({ model, catalogue, request: { ...base, ...change }, signal: new AbortController().signal, now: new Date("2026-12-23T20:00:00Z") }))
    events.push(e);
  return { asked, events, last: events.at(-1) as AskEvent };
}
const answerOf = (e: AskEvent) => (e.type === "done" ? e.answer : expect.fail(JSON.stringify(e)));

describe("asking the model", () => {
  it("searches, picks and answers", async () => {
    const { events, last, asked } = await run();
    const answer = answerOf(last);
    expect(answer.args).toEqual({ pet: "cat", max_monthly: 200_000 });
    expect(answer.text).toMatch(/^Done \d+\.$/);
    expect(answer.picks.map((p) => p.why)).toEqual(REASONS);
    expect(answer.trace.map(([name]) => name)).toEqual(["search_listings"]);
    expect(events[0]).toEqual({ type: "found", homes: expect.any(Number), good: false });
    expect(asked).toHaveLength(3);
  });
  it.each(["anthropic/claude-haiku-5.5", "openai/gpt-5.5", "@cf/openai/gpt-oss-120b"])("asks %s in the same way", async (name) => {
    const { last, asked } = await run({}, reply, name);
    expect(answerOf(last).picks).toHaveLength(2);
    expect(asked[0].model).toBe(name);
  });
  it("sends the same prompt and tools every time, so they can be cached", async () => {
    const [a, b] = [await run(), await run({ question: "もっと安く", locale: "ja", args: { pet: "dog" }, byHand: true, view: [1, 2, 3, 4] })];
    expect(b.asked[0].messages[0]).toEqual(a.asked[0].messages[0]);
    expect(b.asked[0].tools).toEqual(a.asked[0].tools);
  });
  it("tells the model what the page knows, with the date in Tokyo", async () => {
    const [id] = [...catalogue.listings].map((l) => l.id);
    const { asked } = await run({ args: { pet: "dog" }, byHand: true, pinned: [id], view: [139.6, 35.6, 139.8, 35.7] });
    const message = asked[0].messages[1].content;
    expect(message).toContain("Today is 2026-12-24");
    expect(message).toContain('set by hand: {"pet":"dog"}');
    expect(message).toContain(id);
    expect(message).toContain("[139.6,35.6,139.8,35.7]");
  });
  it("gives a Japanese page the Japanese names, and says that it is one", async () => {
    const question = '静かな部屋 {"prefer":{"quiet":5},"commute_to":"Shibuya"}';
    const { asked } = await run({ question, locale: "ja" });
    expect(asked[0].messages[1].content).toContain("The page is in Japanese.");
    const [home] = JSON.parse(asked[1].messages.at(-1)?.content ?? "").results;
    expect(home).toMatchObject({ station: expect.stringMatching(/^[A-Z]/), commute: { to: "Shibuya", to_ja: "渋谷" } });
    for (const name of [home.station_ja, home.area_ja, home.building_ja, ...home.why]) expect(name).toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
    // The request decides, whatever the page is in. English requests cost nothing more.
    expect(JSON.stringify((await run({ question })).asked)).toContain("station_ja");
    const english = (await run()).asked;
    expect(JSON.stringify(english.map((a) => a.messages.slice(1)))).not.toMatch(/_ja|page is in/);
  });
  it("keeps to a drawn area without showing the model where it is", async () => {
    const turns = [{ question: "x", answer: "y", args: { map_shape: SHAPE }, shown: [] }];
    const { last, asked } = await run({ args: { map_shape: SHAPE }, turns });
    expect(answerOf(last).args?.map_shape).toEqual(SHAPE);
    expect(JSON.stringify(asked)).not.toContain("map_shape");
    expect(JSON.stringify(asked)).not.toContain("35.75");
    expect(asked[0].messages[2].content).toContain('"in_drawn_area":true');
  });
  it("ignores a drawn area that nobody drew", async () => {
    const { last } = await run({ question: "drawn an area" });
    expect(answerOf(last).args).not.toHaveProperty("map_shape");
  });
  it("keeps the results if the reply breaks off after the search", async () => {
    const { last } = await run({ question: "break off" });
    expect(last).toMatchObject({ type: "done", cutOff: true });
    expect(answerOf(last)).toMatchObject({ text: "", args: { pet: "cat", max_monthly: 200_000 } });
  });
  it.each([
    ["service down", "failed"],
    ["too busy", "busy"],
    ["allowance", "daily_limit"],
    ["refuse", "refused"],
    ["say nothing", "empty"],
  ])("%s: %s", async (question, code) => {
    expect((await run({ question })).last).toEqual({ type: "error", code });
  });
  it("lets the model correct a wrong filter, and gives up after a few rounds", async () => {
    const wrong = (): Reply => ({ status: 200, stop: "tool_calls", blocks: [{ name: "search_listings", input: { pet: "dragon" } }] });
    const { asked, last } = await run({}, wrong);
    expect(asked).toHaveLength(6);
    expect(asked[1].messages.at(-1)).toMatchObject({ role: "tool", content: expect.stringContaining("must be one of: cat, dog") });
    expect(last).toEqual({ type: "error", code: "empty" });
  });
  it("survives a tool that doesn't exist and picks that make no sense", async () => {
    const odd = (body: Body): Reply => {
      const call = (name: string, input: unknown): Reply => ({ status: 200, stop: "tool_calls", blocks: [{ name, input }] });
      if (body.messages.length === 2) return call("rm_rf", {});
      if (body.messages.length === 4) return call("show_homes", { homes: [{ id: "NOPE", why: "x" }] });
      return { status: 200, stop: "stop", blocks: [{ text: "Sorry." }] };
    };
    expect(answerOf((await run({}, odd)).last)).toEqual({ text: "Sorry.", args: null, picks: [], trace: [] });
  });
  it("does not run a tool call that was cut short", async () => {
    const short = (): Reply => ({ status: 200, stop: "length", blocks: [{ name: "search_listings", input: '{"pet":"ca' }] });
    expect((await run({}, short)).last).toEqual({ type: "error", code: "empty" });
  });
});

describe("when the model can't be reached", () => {
  const all = async (binding: Ai) => {
    const events: AskEvent[] = [];
    for await (const e of askModel({ model: modelNamed("@cf/zai-org/glm-4.7-flash", { binding }), catalogue, request: base, signal: new AbortController().signal })) events.push(e);
    return events;
  };
  it("says it is off without a connection or credit", async () => {
    const binding = { run: () => Promise.reject(new Error("Binding AI needs to be run remotely")) } as unknown as Ai;
    const events = await all(binding);
    expect(events).toEqual([{ type: "error", code: "off" }]);
    expect((await run({}, () => ({ status: 402, message: "insufficient balance" }))).last).toEqual({ type: "error", code: "off" });
  });
  it("never lets Cloudflare log what people type", async () => {
    const options: unknown[] = [];
    const binding = { run: async (_model: string, _input: object, o: unknown) => void options.push(o) } as unknown as Ai;
    await all(binding);
    expect(options[0]).toMatchObject({ gateway: { id: "default", collectLog: false } });
  });
});

describe("the tools the model gets", () => {
  it("are the engine's and show_homes, without the drawn shape", () => {
    expect(modelTools.map((t) => t.name)).toEqual(["search_listings", "get_listing", "compare_listings", "list_options", "show_homes"]);
    expect(JSON.stringify(modelTools)).not.toContain("map_shape");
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
    ["a language we don't have", { ...base, locale: "fr" }],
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
