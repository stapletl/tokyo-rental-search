import { APICallError, isStepCount, type LanguageModel, type ModelMessage, streamText } from "ai";
import { isJapanese } from "~/domain/engine/index.ts";
import type { AskEvent, AskRequest } from "~/features/assistant/protocol.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { requestMessage, systemPrompt, toldFilters } from "./brief.ts";
import { codeOf } from "./model.ts";
import { ToolDesk } from "./tools.ts";

/** Each round is one request to the model. A usual search takes three. */
const MOST_ROUNDS = 6;
/** Thinking included. An answer is short, but some models think at length. */
const MOST_TOKENS = 4000;

const history = ({ turns }: AskRequest): ModelMessage[] =>
  turns.flatMap(({ question, answer, args, shown }): ModelMessage[] => [
    { role: "user", content: question },
    { role: "assistant", content: `${answer}\n(Filters used: ${toldFilters(args)}; shown: ${shown.join(", ") || "none"})` },
  ]);

/** What one request to the model used. */
export interface Round {
  finishReason: string;
  in: number | undefined;
  cached: number | undefined;
  out: number | undefined;
}

export interface AskOptions {
  model: LanguageModel;
  catalogue: Catalogue;
  request: AskRequest;
  signal: AbortSignal;
  now?: Date;
  onRound?: (round: Round) => void;
}

const logRound = (round: Round) => console.log(JSON.stringify({ at: "ask", ...round }));

/** Lets the model search until it has an answer, and reports on the way. Ends with "done" or "error", unless it was stopped. */
export async function* askModel({ model, catalogue, request, signal, now = new Date(), onRound = logRound }: AskOptions): AsyncGenerator<AskEvent> {
  const desk = new ToolDesk(catalogue.engine, request.args.map_shape, request.locale === "ja" || isJapanese(request.question));
  const done = (text: string): AskEvent => ({
    type: "done",
    answer: { text, args: desk.args, picks: desk.picks, trace: desk.trace },
    ...(text ? {} : { cutOff: true }),
  });
  /** What the model said in this round. Only the last round's words are the answer. */
  let text = "";
  try {
    const { stream } = streamText({
      model,
      // This and the tools come first and never change, so that a provider can keep them ready.
      instructions: systemPrompt(catalogue),
      tools: desk.tools,
      messages: [...history(request), { role: "user", content: requestMessage(request, now) }],
      // No forced tool choice: some models refuse it.
      stopWhen: isStepCount(MOST_ROUNDS),
      maxOutputTokens: MOST_TOKENS,
      reasoning: "low",
      maxRetries: 1,
      abortSignal: signal,
      // Errors also come through the stream, where they are dealt with.
      onError: () => {},
    });
    for await (const part of stream) {
      if (part.type === "error") throw part.error;
      if (part.type === "start-step") text = "";
      if (part.type === "text-delta") {
        text += part.text;
        if (text.trim()) yield { type: "words", text };
      }
      if (part.type === "tool-result" && desk.progress) yield desk.progress;
      if (part.type === "finish-step") {
        const { finishReason, usage } = part;
        onRound({ finishReason, in: usage.inputTokens, cached: usage.inputTokenDetails.cacheReadTokens, out: usage.outputTokens });
        if (finishReason === "content-filter") return yield { type: "error", code: "refused" };
        // The connection ended before the reply did.
        if (finishReason === "error") throw new Error("The reply broke off");
      }
    }
    if (signal.aborted) return;
    text = text.trim();
    yield text || desk.args ? done(text) : { type: "error", code: "empty" };
  } catch (error) {
    if (signal.aborted) return;
    const code = codeOf(error);
    console.warn(JSON.stringify({ at: "ask failed", code, status: APICallError.isInstance(error) ? error.statusCode : undefined, error: (error as Error).name }));
    // The search itself may have worked before the reply broke off. Keep what was found.
    yield desk.args ? done("") : { type: "error", code };
  }
}
