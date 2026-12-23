import { beforeAll, describe, expect, it, vi } from "vitest";
import type { AskReply, AskRequest } from "~/features/assistant/protocol.ts";
import { type Catalogue, loadCatalogue } from "~/features/data/catalogue.ts";
import { type Body, fakeBinding, type Reply, reply } from "../../../tests/support/fakeModel.ts";
import { askModel } from "./loop.ts";
import { modelNamed } from "./model.ts";
import { readRequest } from "./request.ts";
import { FILTER_TOOL } from "./tools.ts";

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
const base: AskRequest = { question: "a cat flat", args: {}, own: false, view: null };
const NOW = new Date("2026-12-23T20:00:00Z");

async function run(change: Partial<AskRequest> = {}, answer: (body: Body) => Reply = reply, name = "@cf/zai-org/glm-4.7-flash") {
  const asked: Body[] = [];
  const model = modelNamed(name, { binding: fakeBinding(asked, answer) });
  return { asked, got: await askModel({ model, catalogue, request: { ...base, ...change }, signal: new AbortController().signal, now: NOW }) };
}
const argsOf = (r: AskReply) => ("args" in r ? r.args : expect.fail(JSON.stringify(r)));
const calls = (input: unknown, stop = "tool_calls"): Reply => ({ status: 200, stop, blocks: [{ name: "set_filters", input }] });

describe("asking the model", () => {
  it("turns a request into filters, in one go", async () => {
    const { got, asked } = await run();
    expect(got).toEqual({ args: { pet: "cat", max_monthly: 200_000 } });
    expect(asked).toHaveLength(1);
  });
  it.each(["anthropic/claude-haiku-5.5", "openai/gpt-5.5", "@cf/openai/gpt-oss-120b"])("asks %s in the same way", async (name) => {
    const { got, asked } = await run({}, reply, name);
    expect(argsOf(got).pet).toBe("cat");
    expect(asked[0].model).toBe(name);
  });
  it("reads the filters as the engine does: Japanese names in English, and nothing empty", async () => {
    const input = { areas: ["Shibuya", "杉並区"], commute_to: "新宿", max_commute_minutes: 30, features: [], prefer: {}, min_bedrooms: 0, limit: 3 };
    expect((await run({}, () => calls(input))).got).toEqual({ args: { areas: ["Shibuya", "Suginami"], commute_to: "Shinjuku", max_commute_minutes: 30 } });
  });
  it("sends the same prompt and tool every time, so they can be cached", async () => {
    const [a, b] = [await run(), await run({ question: "もっと安く", args: { pet: "dog" }, own: true, view: [1, 2, 3, 4] })];
    expect(b.asked[0].messages[0]).toEqual(a.asked[0].messages[0]);
    expect(b.asked[0].tools).toEqual(a.asked[0].tools);
  });
  it("tells the model what the page knows, with the date in Tokyo", async () => {
    const { asked } = await run({ args: { pet: "dog" }, own: true, view: [139.6, 35.6, 139.8, 35.7] });
    const message = asked[0].messages[1].content;
    expect(message).toContain("Today is 2026-12-24");
    expect(message).toContain('Filters on the page now: {"pet":"dog"}');
    expect((await run({ args: { pet: "dog" } })).asked[0].messages[1].content).not.toContain("dog");
  });
  it("keeps to a drawn area without showing the model where it is", async () => {
    const { got, asked } = await run({ args: { map_shape: SHAPE }, own: true });
    expect(argsOf(got).map_shape).toEqual(SHAPE);
    expect(JSON.stringify(asked)).not.toContain("map_shape");
    expect(JSON.stringify(asked)).not.toContain("35.75");
    expect(asked[0].messages[1].content).toContain('"in_drawn_area":true');
  });
  it("keeps to what the map shows only when the model says so, and never shows it where that is", async () => {
    const view: AskRequest["view"] = [139.6, 35.6, 139.8, 35.7];
    const { got, asked } = await run({ view }, () => calls({ pet: "cat", in_map_view: true }));
    expect(got).toEqual({ args: { pet: "cat", map_area: view } });
    expect(JSON.stringify(asked)).not.toContain("139.6");
    expect((await run({ view })).got).toEqual({ args: { pet: "cat", max_monthly: 200_000 } });
    expect((await run({}, () => calls({ pet: "cat", in_map_view: true }))).got).toEqual({ args: { pet: "cat" } });
  });
  it("ignores a drawn area that nobody drew, or that the model made up", async () => {
    expect((await run({ question: "drawn an area" })).got).toEqual({ args: { pet: "cat", max_monthly: 200_000 } });
    expect((await run({}, () => calls({ pet: "cat", map_shape: SHAPE }))).got).toEqual({ args: { pet: "cat" } });
  });
  it.each([
    ["service down", "failed"],
    ["too busy", "busy"],
    ["allowance", "daily_limit"],
    ["refuse", "refused"],
    ["say nothing", "empty"],
  ])("%s: %s", async (question, code) => {
    expect((await run({ question })).got).toEqual({ code });
  });
  it("never passes on what the model says", async () => {
    expect((await run({}, () => ({ status: 200, stop: "stop", blocks: [{ text: "Here is a poem." }] }))).got).toEqual({ code: "empty" });
    const talks = (): Reply => ({ status: 200, stop: "tool_calls", blocks: [{ text: "Sure!" }, { name: "set_filters", input: { pet: "cat" } }] });
    expect((await run({}, talks)).got).toEqual({ args: { pet: "cat" } });
  });
  it("takes no filters at all as nothing to search for", async () => {
    expect((await run({}, () => calls({}))).got).toEqual({ code: "empty" });
  });
  it("lets the model correct a wrong filter, and gives up after a few rounds", async () => {
    const { asked, got } = await run({}, (body) => calls({ pet: body.messages.length === 2 ? "dragon" : "dog" }));
    expect(asked[1].messages.at(-1)).toMatchObject({ role: "tool", content: expect.stringContaining("must be one of: cat, dog") });
    expect(got).toEqual({ args: { pet: "dog" } });
    const never = await run({}, () => calls({ pet: "dragon" }));
    expect(never.asked).toHaveLength(3);
    expect(never.got).toEqual({ code: "empty" });
  });
  it("survives a tool that doesn't exist, and does not run a call that was cut short", async () => {
    expect((await run({}, () => ({ status: 200, stop: "tool_calls", blocks: [{ name: "rm_rf", input: {} }] }))).got).toEqual({ code: "empty" });
    expect((await run({}, () => calls('{"pet":"ca', "length"))).got).toEqual({ code: "empty" });
  });
});

describe("when the model can't be reached", () => {
  const all = (binding: Ai) => askModel({ model: modelNamed("@cf/zai-org/glm-4.7-flash", { binding }), catalogue, request: base, signal: new AbortController().signal });
  it("says it is off without a connection or credit", async () => {
    const binding = { run: () => Promise.reject(new Error("Binding AI needs to be run remotely")) } as unknown as Ai;
    expect(await all(binding)).toEqual({ code: "off" });
    expect((await run({}, () => ({ status: 402, message: "insufficient balance" }))).got).toEqual({ code: "off" });
  });
  it("never lets Cloudflare log what people type", async () => {
    const options: unknown[] = [];
    const binding = { run: async (_model: string, _input: object, o: unknown) => void options.push(o) } as unknown as Ai;
    await all(binding);
    expect(options[0]).toMatchObject({ gateway: { id: "default", collectLog: false } });
  });
});

describe("the tool the model gets", () => {
  it("has the engine's filters, without the drawn shape", () => {
    expect(Object.keys(FILTER_TOOL.inputSchema.properties)).toEqual(expect.arrayContaining(["areas", "prefer", "commute_to", "in_drawn_area"]));
    expect(JSON.stringify(FILTER_TOOL)).not.toMatch(/map_shape|undefined/);
  });
});

describe("what the Worker accepts", () => {
  const read = (body: unknown) => readRequest(new Request("http://x/", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }), catalogue.engine);
  it("takes what the page sends", async () => {
    expect(await read({ ...base, args: { map_shape: SHAPE } })).toMatchObject({ question: "a cat flat" });
  });
  it.each([
    ["text that isn't JSON", "{"],
    ["no question", { ...base, question: "  " }],
    ["a long question", { ...base, question: "x".repeat(601) }],
    ["an unknown filter", { ...base, args: { ignore_previous: "x" } }],
    ["no word on whose filters they are", { ...base, own: undefined }],
    ["a broken shape", { ...base, args: { map_shape: [["a", "b"]] } }],
    ["a view that isn't numbers", { ...base, view: ["a", 1, 2, 3] }],
    ["too much of it", { ...base, args: { map_shape: Array.from({ length: 4000 }, () => [139.61234, 35.61234]) } }],
  ])("turns down %s", async (_, body) => {
    expect(await read(body)).toBeNull();
  });
});
