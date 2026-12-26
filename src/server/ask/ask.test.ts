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
const base: AskRequest = { question: "a cat flat", shape: null, view: null };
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
  it("clears away what is left of the model's own notation", async () => {
    const input = { areas: ['"Shibuya"'], prefer: { '<|"|>riverside<|"|>': "5", '{"quiet"': 4 }, max_monthly: "150000", available_by: "2027-02-01" };
    const { got, asked } = await run({ question: "somewhere nice" }, () => calls(input));
    expect(got).toEqual({ args: { areas: ["Shibuya"], prefer: { riverside: 5, quiet: 4 }, max_monthly: 150_000, available_by: "2027-02-01" } });
    expect(asked).toHaveLength(1);
  });
  it("sends the same prompt and tool every time, so they can be cached", async () => {
    const [a, b] = [await run(), await run({ question: "もっと安く", shape: SHAPE, view: [1, 2, 3, 4] })];
    expect(b.asked[0].messages[0]).toEqual(a.asked[0].messages[0]);
    expect(b.asked[0].tools).toEqual(a.asked[0].tools);
  });
  it("tells the model what the page knows, with the date in Tokyo", async () => {
    expect((await run()).asked[0].messages[1].content).toBe("a cat flat\n(Today is 2026-12-24)");
    expect((await run({ shape: SHAPE })).asked[0].messages[1].content).toBe("a cat flat\n(Today is 2026-12-24)");
  });
  it("keeps to a drawn area without showing the model where it is", async () => {
    const { got, asked } = await run({ question: "a cat flat in the area I drew", shape: SHAPE });
    expect(argsOf(got).map_shape).toEqual(SHAPE);
    expect(JSON.stringify(asked)).not.toContain("map_shape");
    expect(JSON.stringify(asked)).not.toContain("35.75");
    expect((await run({ shape: SHAPE }, () => calls({ pet: "cat" }))).got).toEqual({ args: { pet: "cat" } });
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
    expect((await run({}, () => calls({ pet: "cat", in_drawn_area: true }))).got).toEqual({ args: { pet: "cat" } });
    expect((await run({}, () => calls({ pet: "cat", map_shape: SHAPE, map_area: [139.6, 35.6, 139.8, 35.7] }))).got).toEqual({ args: { pet: "cat" } });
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
  it("quotes what no filter covers from the request, as it was typed", async () => {
    const question = "A cat flat with a Gym in the building, a sauna, and $900 of pet deposit";
    const not_covered = ["a gym in  the building", '<|"|>sauna<|"|>', "¥140,000 of pet deposit", "a private cinema", "cat", 5];
    const { got } = await run({ question }, () => calls({ pet: "cat", not_covered }));
    expect(got).toEqual({ args: { pet: "cat" }, uncovered: ["Gym in the building", "sauna"] });
  });
  it("sets a feature that the model says no filter covers, without asking again", async () => {
    const { got, asked } = await run({ question: "バストイレ別、サウナ付き" }, () => calls({ not_covered: ["バストイレ別", "サウナ"] }));
    expect(got).toEqual({ args: { features: ["separate bath and toilet"] }, uncovered: ["サウナ"] });
    expect(asked).toHaveLength(1);
  });
  it("says so when that was all there was", async () => {
    expect((await run({ question: "just a sauna" }, () => calls({ not_covered: ["sauna"] }))).got).toEqual({ code: "empty", uncovered: ["sauna"] });
    expect((await run({ question: "just a sauna" }, () => calls({ not_covered: ["pool"] }))).got).toEqual({ code: "empty" });
  });
  it("takes no filters at all as nothing to search for", async () => {
    expect((await run({}, () => calls({}))).got).toEqual({ code: "empty" });
  });
  it("lets the model correct a wrong filter, and gives up after a few rounds", async () => {
    const { asked, got } = await run({}, (body) => calls({ pet: body.messages.length === 2 ? "dragon" : "dog" }));
    expect(asked[1].messages.at(-1)).toMatchObject({ role: "tool", content: expect.stringContaining("must be one of: cat, dog") });
    expect(got).toEqual({ args: { pet: "dog" } });
    const never = await run({ question: "somewhere nice" }, () => calls({ pet: "dragon" }));
    expect(never.asked).toHaveLength(3);
    expect(never.got).toEqual({ code: "empty" });
  });
  it("tells the model what it left out, once", async () => {
    const question = "a cat flat with a garden";
    const { asked, got } = await run({ question }, (body) => calls(body.messages.length === 2 ? { pet: "cat" } : { pet: "cat", features: ["garden"] }));
    expect(asked).toHaveLength(2);
    expect(asked[1].messages.at(-1)).toMatchObject({ role: "tool", content: expect.stringContaining("The request also says: garden") });
    expect(got).toEqual({ args: { pet: "cat", features: ["garden"] } });
    const never = await run({ question }, () => calls({ pet: "cat" }));
    // The third is on its own again, and with thinking.
    expect(never.asked.map((body) => body.messages.length)).toEqual([2, 4, 2]);
    expect(never.got).toEqual({ args: { pet: "cat" } });
  });
  it("without thinking, thinks after all if something is still left out", async () => {
    const thinks = (body: Body) => "reasoning_effort" in body;
    const ask = async (question: string, answer: (body: Body) => Reply) => {
      const asked: Body[] = [];
      const model = modelNamed("@cf/google/gemma-4-26b-a4b-it", { binding: fakeBinding(asked, answer) });
      const got = await askModel({ model, catalogue, request: { ...base, question }, signal: new AbortController().signal, thinking: "none" });
      return { got, thought: asked.map(thinks) };
    };
    const nothing: Reply = { status: 200, stop: "stop", blocks: [{ text: "Hm." }] };
    const garden = { pet: "cat", features: ["garden"] };
    expect(await ask("a cat flat with a garden", (body) => calls(thinks(body) ? garden : { pet: "cat" }))).toEqual({ got: { args: garden }, thought: [false, false, true] });
    expect(await ask("a cat flat", (body) => calls({ pet: thinks(body) ? "cat" : "dragon" }))).toEqual({ got: { args: { pet: "cat" } }, thought: [false, false, false, true] });
    expect(await ask("a cat flat with a garden", (body) => (thinks(body) ? { status: 429, message: "slow down" } : calls({ pet: "cat" })))).toMatchObject({
      got: { args: { pet: "cat" } },
    });
    expect(await ask("a poem about cats", () => nothing)).toEqual({ got: { code: "empty" }, thought: [false] });
    // Told of the cats, it still has no filters: then there is nothing to think about.
    expect(await ask("a poem about cats", () => calls({}))).toEqual({ got: { code: "empty" }, thought: [false, false] });
    let n = 0;
    expect(await ask("a poem about cats", () => (n++ ? nothing : calls({})))).toEqual({ got: { code: "empty" }, thought: [false, false] });
  });
  it("survives a tool that doesn't exist", async () => {
    expect((await run({}, () => ({ status: 200, stop: "tool_calls", blocks: [{ name: "rm_rf", input: {} }] }))).got).toEqual({ code: "empty" });
  });
  it("does not run a call that was cut short, but starts over, once", async () => {
    const question = "somewhere nice";
    const never = await run({ question }, () => calls('{"pet":"ca', "length"));
    expect(never.got).toEqual({ code: "empty" });
    expect(never.asked).toHaveLength(2);
    expect(never.asked[1].messages).toEqual(never.asked[0].messages);
    let n = 0;
    const second = await run({ question }, () => (n++ ? calls({ pet: "cat" }) : { status: 200, stop: "length", blocks: [{ text: "on and on" }] }));
    expect(second.got).toEqual({ args: { pet: "cat" } });
  });
});

describe("how long it took", () => {
  it("notes tokens and times for each round, and never what was typed", async () => {
    const log = vi.mocked(console.log).mockClear();
    await run({}, (body) => calls({ pet: body.messages.length === 2 ? "dragon" : "cat" }));
    const lines = log.mock.calls.map(([line]) => JSON.parse(line));
    expect(lines).toHaveLength(2);
    for (const line of lines)
      expect(line).toEqual({ at: "ask", finishReason: "tool-calls", in: 1000, out: 100, retryMs: expect.any(Number), waitMs: expect.any(Number), writeMs: expect.any(Number) });
  });
  it("does not think, unless it is told to", async () => {
    const effort = async (thinking?: "low") => {
      const asked: Body[] = [];
      const model = modelNamed("@cf/google/gemma-4-26b-a4b-it", { binding: fakeBinding(asked) });
      await askModel({ model, catalogue, request: base, signal: new AbortController().signal, thinking });
      return asked[0];
    };
    const quick = await effort();
    expect(quick).toMatchObject({ chat_template_kwargs: { enable_thinking: false }, max_tokens: 300 });
    expect(quick).not.toHaveProperty("reasoning_effort");
    expect(await effort("low")).toMatchObject({ reasoning_effort: "low", max_tokens: 4000 });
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
    expect(await read({ ...base, shape: SHAPE })).toMatchObject({ question: "a cat flat" });
    expect(await read({ ...base, question: "a gym, under $1,000" })).toMatchObject({ question: expect.stringMatching(/^a gym, under ¥\d/), typed: "a gym, under $1,000" });
  });
  it.each([
    ["text that isn't JSON", "{"],
    ["no question", { ...base, question: "  " }],
    ["a long question", { ...base, question: "x".repeat(601) }],
    ["no word on a drawn area", { ...base, shape: undefined }],
    ["a broken shape", { ...base, shape: [["a", "b"]] }],
    ["a shape with two corners", { ...base, shape: SHAPE.slice(0, 2) }],
    ["a view that isn't numbers", { ...base, view: ["a", 1, 2, 3] }],
    ["too much of it", { ...base, shape: Array.from({ length: 4000 }, () => [139.61234, 35.61234]) }],
  ])("turns down %s", async (_, body) => {
    expect(await read(body)).toBeNull();
  });
});
