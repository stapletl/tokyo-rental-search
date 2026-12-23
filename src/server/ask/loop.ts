import Anthropic from "@anthropic-ai/sdk";
import type { AskErrorCode, AskEvent, AskRequest } from "~/features/assistant/protocol.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { requestMessage, systemPrompt, toldFilters } from "./brief.ts";
import { claudeTools, ToolDesk } from "./tools.ts";

/**
 * Turning a sentence into filters is a small job, so little effort is enough. Compare models before changing this:
 * see docs/deploy.md. These models always think, and refuse a forced tool choice.
 */
const SETTINGS = { model: "claude-opus-5-6", max_tokens: 8000, output_config: { effort: "low" } } as const;
/** Each round is one request to Claude. A usual search takes three. */
const MOST_ROUNDS = 6;
const CUT_OFF = "Here's what matched. Claude's comments got cut off.";

type Message = Anthropic.Beta.BetaMessageParam;
type Block = Anthropic.Beta.BetaContentBlock;

const history = ({ turns }: AskRequest): Message[] =>
  turns.flatMap(({ question, answer, args, shown }): Message[] => [
    { role: "user", content: question },
    { role: "assistant", content: `${answer}\n(Filters used: ${toldFilters(args)}; shown: ${shown.join(", ") || "none"})` },
  ]);

/** If another model took over halfway through, the first one's unfinished thoughts and tool calls don't count. */
function standing(content: Block[]): Block[] {
  const handover = content.findLastIndex((b) => b.type === "fallback");
  return content.filter((b, i) => i >= handover || b.type === "text" || b.type === "fallback");
}
const textOf = (content: Block[]) =>
  content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("")
    .trim();

interface Options {
  client: Anthropic;
  catalogue: Catalogue;
  request: AskRequest;
  signal: AbortSignal;
  now?: Date;
}

/** Lets Claude search until it has an answer, and reports on the way. Ends with "done" or "error", unless it was stopped. */
export async function* askClaude({ client, catalogue, request, signal, now = new Date() }: Options): AsyncGenerator<AskEvent> {
  const desk = new ToolDesk(catalogue.engine, request.args.map_shape);
  const done = (text: string): AskEvent => ({ type: "done", answer: { text, args: desk.args, picks: desk.picks, trace: desk.trace } });
  const messages: Message[] = [...history(request), { role: "user", content: requestMessage(request, now) }];
  let text = "";
  try {
    for (let round = 0; round < MOST_ROUNDS; round++) {
      const stream = client.beta.messages.stream(
        {
          ...SETTINGS,
          // The tools and this prompt come first and never change, so they are read from the cache.
          system: [{ type: "text", text: systemPrompt(catalogue), cache_control: { type: "ephemeral" } }],
          tools: claudeTools,
          messages,
          // If a safety check turns a request down by mistake, another model answers it.
          fallbacks: "default",
          betas: ["server-side-fallback-2026-07-01"],
        },
        { signal },
      );
      let soFar = "";
      for await (const event of stream) {
        if (event.type !== "content_block_delta" || event.delta.type !== "text_delta") continue;
        soFar += event.delta.text;
        if (soFar.trim()) yield { type: "progress", notice: soFar };
      }
      const { content, stop_reason, usage } = await stream.finalMessage();
      console.log(JSON.stringify({ at: "ask", round, stop_reason, in: usage.input_tokens, cached: usage.cache_read_input_tokens, out: usage.output_tokens }));
      if (stop_reason === "refusal") return yield { type: "error", code: "refused" };

      const said = standing(content);
      text = textOf(said);
      const calls = said.filter((b) => b.type === "tool_use");
      if (stop_reason !== "tool_use" || !calls.length) break;
      const results = calls.map((call): Anthropic.Beta.BetaToolResultBlockParam => {
        try {
          return { type: "tool_result", tool_use_id: call.id, content: desk.run(call.name, call.input) };
        } catch (error) {
          return { type: "tool_result", tool_use_id: call.id, content: (error as Error).message, is_error: true };
        }
      });
      if (desk.notice) yield { type: "progress", notice: desk.notice };
      messages.push({ role: "assistant", content: said as Anthropic.Beta.BetaContentBlockParam[] }, { role: "user", content: results });
    }
    yield text || desk.args ? done(text || CUT_OFF) : { type: "error", code: "empty" };
  } catch (error) {
    if (signal.aborted) return;
    const code = codeOf(error);
    console.warn(JSON.stringify({ at: "ask failed", code, status: error instanceof Anthropic.APIError ? error.status : undefined, error: (error as Error).name }));
    // The search itself may have worked before the reply broke off. Keep what was found.
    yield desk.args ? done(CUT_OFF) : { type: "error", code };
  }
}

function codeOf(error: unknown): AskErrorCode {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return "off";
  // 529: Claude itself is overloaded.
  if (error instanceof Anthropic.APIError && (error.status === 429 || error.status === 529)) return "busy";
  return "failed";
}
