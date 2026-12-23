// A stand-in for Cloudflare's models, so that no test costs money. It searches for a cat flat whatever it is asked,
// and refuses requests that a strict provider would refuse. Words in the request choose what goes wrong (see `mood`), and
// filters written into it as JSON are the ones it searches with.
import { createServer } from "node:http";

interface Call {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}
export interface Message {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: Call[];
  tool_call_id?: string;
}
/** A request in the chat format, which Cloudflare takes for every model. */
export interface Body {
  model: string;
  messages: Message[];
  tools: { type: string; function: { name: string; description: string; parameters: { type: string } } }[];
  stream: boolean;
  /** Open models take the first, OpenAI and the model the second. */
  max_tokens?: number;
  max_completion_tokens?: number;
  tool_choice?: unknown;
}
type Block = { text: string } | { name: string; input: unknown };
export type Reply = { status: number; message?: string } | { status: 200; blocks: Block[]; stop: string; hang?: boolean };

export const FAKE_PORT = 8127;
/** A short and a long one, because cards must line up with either. */
export const REASONS = ["Good value.", "A calm back street 180 m from the main road, yet only 11 minutes from the bars of Shinsen, and well under your budget."];
const LONG =
  "I read this as somewhere green that takes a dog, with one bedroom, and measured the trip to Shibuya. The first two are the closest to a large park, and both keep the monthly cost low. Neither listing records noise inside the flat, so ask about that when you visit, and check the walk home from the station after dark too.";

/** What is wrong with the request. */
function complaint(body: Body): string | null {
  const { messages, tools = [] } = body;
  if (!body.stream || !(body.max_tokens ?? body.max_completion_tokens) || !body.model) return "model, max_tokens and stream are needed";
  if ("temperature" in body || (body.tool_choice ?? "auto") !== "auto") return "a setting that not every model accepts";
  if (messages[0]?.role !== "system" || messages[1]?.role !== "user") return "the prompt comes first, then the user";
  if (new Set(tools.map((t) => t.function.name)).size !== tools.length) return "tool names must differ";
  for (const { type, function: f } of tools) if (type !== "function" || f.parameters.type !== "object" || !/^[\w-]{1,64}$/.test(f.name)) return "a malformed tool";
  for (const [i, m] of messages.entries()) {
    if (typeof m.content !== "string" || !(m.content.trim() || m.tool_calls)) return `message ${i} is empty`;
    const calls = m.tool_calls ?? [];
    const results = messages.slice(i + 1, i + 1 + calls.length).map((r) => r.tool_call_id);
    if (calls.map((c) => c.id).join() !== results.join()) return `message ${i}: every tool call needs its result`;
  }
  return null;
}

const mood = (question: string) => ["slow", "break off", "service down", "too busy", "allowance", "refuse", "say nothing"].find((m) => question.includes(m));

export function reply(body: Body): Reply {
  const wrong = complaint(body);
  if (wrong) return { status: 400, message: wrong };
  const start = body.messages.findLastIndex((m) => m.role === "user");
  const question = body.messages[start].content;
  const results = body.messages
    .slice(start + 1)
    .filter((m) => m.role === "tool")
    .map((m) => m.content);
  const now = mood(question.split("\n")[0]);
  if (now === "slow") return { status: 200, blocks: [], stop: "stop", hang: true };
  if (now === "service down" || (now === "break off" && results.length)) return { status: 500, message: "down" };
  if (now === "too busy") return { status: 429, message: "slow down" };
  if (now === "allowance") return { status: 429, message: "3036: you have used up your daily free allocation of 10,000 neurons" };
  if (now === "refuse") return { status: 200, blocks: [], stop: "content_filter" };
  if (now === "say nothing") return { status: 200, blocks: [], stop: "stop" };
  if (!results.length) {
    const drawn = question.includes("drawn an area") ? { in_drawn_area: true } : {};
    const written = question.split("\n")[0].match(/{.*}/)?.[0];
    const input = { ...(written ? JSON.parse(written) : { pet: "cat", max_monthly: question.includes("cheaper") ? 90_000 : 200_000 }), ...drawn, limit: 20 };
    return { status: 200, blocks: [{ name: "search_listings", input }], stop: "tool_calls" };
  }
  const found = JSON.parse(results[0]) as { total_matches: number; results: { id: string }[] };
  if (results.length === 1 && found.results.length)
    return {
      status: 200,
      blocks: [{ name: "show_homes", input: { homes: found.results.slice(0, 2).map(({ id }, i) => ({ id, why: REASONS[i] })) } }],
      stop: "tool_calls",
    };
  return { status: 200, blocks: [{ text: `Done ${found.total_matches}.${question.includes("at length") ? ` ${LONG}` : ""}` }], stop: "stop" };
}

/** The reply as it is streamed, with some thinking first, and a tool call in two pieces. */
function* chunks({ blocks, stop, hang }: Extract<Reply, { blocks: Block[] }>, model: string) {
  const chunk = (delta: object, finish_reason: string | null = null) => ({
    id: "test",
    object: "chat.completion.chunk",
    created: 1,
    model,
    choices: [{ index: 0, delta, finish_reason }],
  });
  yield chunk({ role: "assistant", content: "", reasoning_content: "Hm." });
  if (hang) return;
  let index = 0;
  for (const block of blocks) {
    if ("text" in block) yield chunk({ content: block.text });
    else {
      // As written, if it is text: a call that was cut short.
      const input = typeof block.input === "string" ? block.input : JSON.stringify(block.input);
      const half = Math.ceil(input.length / 2);
      yield chunk({ tool_calls: [{ index, id: `call_${crypto.randomUUID()}`, type: "function", function: { name: block.name, arguments: input.slice(0, half) } }] });
      yield chunk({ tool_calls: [{ index: index++, function: { arguments: input.slice(half) } }] });
    }
  }
  yield chunk({}, stop);
  yield { ...chunk({}), choices: [], usage: { prompt_tokens: 1000, completion_tokens: 100, total_tokens: 1100 } };
}
function* lines(answer: Extract<Reply, { blocks: Block[] }>, model: string) {
  for (const chunk of chunks(answer, model)) yield `data: ${JSON.stringify(chunk)}\n\n`;
  if (!answer.hang) yield "data: [DONE]\n\n";
}
const problem = (message = "") => JSON.stringify({ success: false, result: null, errors: [{ message }] });

/** For unit tests: takes the place of the Worker's AI binding. Every request is kept in `asked`. */
export function fakeBinding(asked: Body[] = [], answer = reply) {
  const run = async (model: string, input: Omit<Body, "model">) => {
    const body = structuredClone({ model, ...input });
    asked.push(body);
    const r = answer(body);
    if (!("blocks" in r)) return new Response(problem(r.message), { status: r.status, headers: { "content-type": "application/json" } });
    return new Response([...lines(r, model)].join(""), { headers: { "content-type": "text/event-stream" } });
  };
  return { run } as unknown as Ai;
}

/** For browser tests: the same over HTTP. GET / tells what was asked, and how many requests were cut off by the other side. */
export function startFakeModel(port = FAKE_PORT) {
  const asked: Body[] = [];
  let cutOff = 0;
  const server = createServer(async (req, res) => {
    if (req.method === "GET") return void res.end(JSON.stringify({ asked, cutOff }));
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw) as Body;
    asked.push(body);
    const r = reply(body);
    if (!("blocks" in r)) return void res.writeHead(r.status, { "content-type": "application/json" }).end(problem(r.message));
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.on("close", () => {
      if (!res.writableEnded) cutOff++;
    });
    for (const line of lines(r, body.model)) res.write(line);
    if (!r.hang) res.end();
  });
  return new Promise<typeof server>((done) => server.listen(port, "127.0.0.1", () => done(server)));
}
