import { APICallError, isStepCount, jsonSchema, type LanguageModel, streamText, tool } from "ai";
import type { SearchArgs } from "~/domain/engine/index.ts";
import type { AskReply, AskRequest } from "~/features/assistant/protocol.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { requestMessage, systemPrompt } from "./brief.ts";
import { codeOf } from "./model.ts";
import { FILTER_TOOL, readFilters } from "./tools.ts";

/** Each round is one request to the model. It takes one, and another only if the engine turned a filter down. */
const MOST_ROUNDS = 3;
/** Thinking included. The filters are short, but some models think at length. */
const MOST_TOKENS = 4000;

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

/** Has the model turn a request into filters. The engine and the page do everything else. */
export async function askModel({ model, catalogue, request, signal, now = new Date(), onRound = logRound }: AskOptions): Promise<AskReply> {
  let args: SearchArgs | undefined;
  const { name, description, inputSchema } = FILTER_TOOL;
  const setFilters = tool({
    description,
    inputSchema: jsonSchema(inputSchema as Parameters<typeof jsonSchema>[0]),
    // The AI SDK passes an error on to the model, which can then correct the filter.
    execute: (input: unknown) => {
      args = readFilters(catalogue.engine, input, request.args.map_shape);
      return "Set.";
    },
  });
  // Without a single filter there was nothing in the request to search for.
  const reply = (): AskReply | null => (args && Object.keys(args).length ? { args } : null);
  try {
    const { stream } = streamText({
      model,
      // This and the tool come first and never change, so that a provider can keep them ready.
      instructions: systemPrompt(catalogue),
      tools: { [name]: setFilters },
      messages: [{ role: "user", content: requestMessage(request, now) }],
      // No forced tool choice: some models refuse it.
      stopWhen: [() => args !== undefined, isStepCount(MOST_ROUNDS)],
      maxOutputTokens: MOST_TOKENS,
      reasoning: "low",
      maxRetries: 1,
      abortSignal: signal,
      // Errors also come through the stream, where they are dealt with.
      onError: () => {},
    });
    for await (const part of stream) {
      if (part.type === "error") throw part.error;
      if (part.type !== "finish-step") continue;
      const { finishReason, usage } = part;
      onRound({ finishReason, in: usage.inputTokens, cached: usage.inputTokenDetails.cacheReadTokens, out: usage.outputTokens });
      if (finishReason === "content-filter") return { code: "refused" };
      // The connection ended before the reply did.
      if (finishReason === "error") throw new Error("The reply broke off");
    }
    return reply() ?? { code: "empty" };
  } catch (error) {
    const code = codeOf(error);
    if (!signal.aborted)
      console.warn(JSON.stringify({ at: "ask failed", code, status: APICallError.isInstance(error) ? error.statusCode : undefined, error: (error as Error).name }));
    // The filters may have come before the reply broke off.
    return reply() ?? { code };
  }
}
