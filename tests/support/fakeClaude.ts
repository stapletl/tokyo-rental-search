// A stand-in for the Claude API, so that no test costs money. It searches for a cat flat whatever it is asked,
// and refuses requests that the real API would refuse. Words in the request choose what goes wrong (see `mood`), and
// filters written into it as JSON are the ones it searches with.
import { createServer } from "node:http";
import type Anthropic from "@anthropic-ai/sdk";

type Body = Anthropic.Beta.Messages.MessageCreateParamsStreaming;
type Block = { type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown };
export type Reply = { status: number; message?: string } | { status: 200; blocks: Block[]; stop: string; hang?: boolean };

export const FAKE_PORT = 8127;
/** A short and a long one, because cards must line up with either. */
export const REASONS = ["Good value.", "A calm back street 180 m from the main road, yet only 11 minutes from the bars of Shinsen, and well under your budget."];
const LONG =
  "I read this as somewhere green that takes a dog, with one bedroom, and measured the trip to Shibuya. The first two are the closest to a large park, and both keep the monthly cost low. Neither listing records noise inside the flat, so ask about that when you visit, and check the walk home from the station after dark too.";

const asBlocks = (content: string | unknown[] = []) =>
  (typeof content === "string" ? [{ type: "text", text: content }] : content) as { type: string; text?: string; id?: string; tool_use_id?: string; content?: string }[];

/** What is wrong with the request, by the documented rules for the Claude 5.6 models. */
function complaint(body: Body): string | null {
  const { messages, tools = [] } = body;
  if (!body.stream || !body.max_tokens || !body.model) return "model, max_tokens and stream are needed";
  if ("temperature" in body || "tool_choice" in body || (body.thinking && body.thinking.type !== "adaptive")) return "a setting this model does not accept";
  if (messages[0]?.role !== "user" || messages.at(-1)?.role !== "user") return "the conversation must begin and end with the user";
  const names = new Set(tools.map((t) => ("name" in t ? t.name : "")));
  if (names.size !== tools.length) return "tool names must differ";
  for (const t of tools) if (!("input_schema" in t) || t.input_schema.type !== "object" || !/^[\w-]{1,128}$/.test(t.name)) return "a malformed tool";
  for (const [i, m] of messages.entries()) {
    const blocks = asBlocks(m.content);
    if (!blocks.length || blocks.some((b) => b.type === "text" && !b.text?.trim())) return `message ${i} is empty`;
    const calls = blocks.filter((b) => b.type === "tool_use").map((b) => b.id);
    const results =
      i + 1 < messages.length
        ? asBlocks(messages[i + 1].content)
            .filter((b) => b.type === "tool_result")
            .map((b) => b.tool_use_id)
        : [];
    if (calls.join() !== results.join()) return `message ${i}: every tool call needs its result`;
  }
  return null;
}

const mood = (question: string) => ["slow", "break off", "service down", "too busy", "refuse", "say nothing"].find((m) => question.includes(m));

export function reply(body: Body): Reply {
  const wrong = complaint(body);
  if (wrong) return { status: 400, message: wrong };
  const start = body.messages.findLastIndex((m) => m.role === "user" && typeof m.content === "string");
  const question = body.messages[start].content as string;
  const results = body.messages
    .slice(start + 1)
    .filter((m) => m.role === "user")
    .map((m) => asBlocks(m.content as unknown[])[0].content as string);
  const now = mood(question.split("\n")[0]);
  if (now === "slow") return { status: 200, blocks: [], stop: "end_turn", hang: true };
  if (now === "service down" || (now === "break off" && results.length)) return { status: 500, message: "down" };
  if (now === "too busy") return { status: 429, message: "slow down" };
  if (now === "refuse") return { status: 200, blocks: [], stop: "refusal" };
  if (now === "say nothing") return { status: 200, blocks: [], stop: "end_turn" };
  if (!results.length) {
    const drawn = question.includes("drawn an area") ? { in_drawn_area: true } : {};
    const written = question.split("\n")[0].match(/{.*}/)?.[0];
    const input = { ...(written ? JSON.parse(written) : { pet: "cat", max_monthly: question.includes("cheaper") ? 90_000 : 200_000 }), ...drawn, limit: 20 };
    return { status: 200, blocks: [{ type: "tool_use", id: "toolu_1", name: "search_listings", input }], stop: "tool_use" };
  }
  const found = JSON.parse(results[0]) as { total_matches: number; results: { id: string }[] };
  if (results.length === 1 && found.results.length)
    return {
      status: 200,
      blocks: [{ type: "tool_use", id: "toolu_2", name: "show_homes", input: { homes: found.results.slice(0, 2).map(({ id }, i) => ({ id, why: REASONS[i] })) } }],
      stop: "tool_use",
    };
  return { status: 200, blocks: [{ type: "text", text: `Done ${found.total_matches}.${question.includes("at length") ? ` ${LONG}` : ""}` }], stop: "end_turn" };
}

/** The reply as the API streams it. */
function* events(answer: Extract<Reply, { blocks: Block[] }>, model: string) {
  const usage = { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
  yield { type: "message_start", message: { id: "msg_test", type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage } };
  if (answer.hang) return;
  for (const [index, block] of answer.blocks.entries()) {
    const text = block.type === "text";
    yield { type: "content_block_start", index, content_block: text ? { type: "text", text: "" } : { ...block, input: {} } };
    yield { type: "content_block_delta", index, delta: text ? { type: "text_delta", text: block.text } : { type: "input_json_delta", partial_json: JSON.stringify(block.input) } };
    yield { type: "content_block_stop", index };
  }
  yield { type: "message_delta", delta: { stop_reason: answer.stop, stop_sequence: null }, usage: { output_tokens: 1 } };
  yield { type: "message_stop" };
}
const lines = (event: { type: string }) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
const problem = (status: number, message = "") => ({
  body: JSON.stringify({ type: "error", error: { type: status === 429 ? "rate_limit_error" : status === 400 ? "invalid_request_error" : "api_error", message } }),
  headers: { "content-type": "application/json", "x-should-retry": "false" },
});

/** For unit tests: hand this to the SDK as its `fetch`. Every request is kept in `asked`. */
export function fakeFetch(asked: Body[] = [], answer = reply): typeof fetch {
  return async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as Body;
    asked.push(body);
    const r = answer(body);
    if (!("blocks" in r)) {
      const p = problem(r.status, r.message);
      return new Response(p.body, { status: r.status, headers: p.headers });
    }
    return new Response([...events(r, String(body.model))].map(lines).join(""), { headers: { "content-type": "text/event-stream" } });
  };
}

/** For browser tests: the same over HTTP. GET / tells what was asked, and how many requests were cut off by the other side. */
export function startFakeClaude(port = FAKE_PORT) {
  const asked: Body[] = [];
  let cutOff = 0;
  const server = createServer(async (req, res) => {
    if (req.method === "GET") return void res.end(JSON.stringify({ asked, cutOff }));
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw) as Body;
    asked.push(body);
    const r = reply(body);
    if (!("blocks" in r)) {
      const p = problem(r.status, r.message);
      return void res.writeHead(r.status, p.headers).end(p.body);
    }
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.on("close", () => {
      if (!res.writableEnded) cutOff++;
    });
    for (const event of events(r, String(body.model))) res.write(lines(event));
    if (!r.hang) res.end();
  });
  return new Promise<typeof server>((done) => server.listen(port, "127.0.0.1", () => done(server)));
}

if (import.meta.main) await startFakeClaude();
