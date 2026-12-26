import { APICallError, isStepCount, jsonSchema, type LanguageModel, streamText, tool } from "ai";
import type { SearchArgs } from "~/domain/engine/index.ts";
import type { AskReply, AskRequest } from "~/features/assistant/protocol.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { requestMessage, systemPrompt } from "./brief.ts";
import { codeOf } from "./model.ts";
import { overlooked } from "./overlooked.ts";
import { FILTER_TOOL, readFilters } from "./tools.ts";
import { uncovered, withFeatures } from "./uncovered.ts";

/** Each round is one request to the model. It takes one, and another if the engine turned a filter down or something was left out. */
const MOST_ROUNDS = 3;
/** Thinking included, for some models think at length. */
const MOST_TOKENS = 4000;
/** Without thinking. Filters take about 40 and rarely over 100, but a model can go on and on, at about 50 a second. */
const MOST_TOKENS_QUICK = 300;
/** How often it may start over after a reply that was cut short. */
const MOST_TRIES = 2;

export type Thinking = NonNullable<Parameters<typeof streamText>[0]["reasoning"]>;
/**
 * How long the model thinks first. Without thinking Gemma takes 1 second instead of 8, and the examples in the prompt and
 * the checks on its filters make up for it. Use "low" for a model that can't turn thinking off, such as GPT-OSS.
 */
export const THINKING: Thinking = "none";

/** What one request to the model used, and where its time went, in milliseconds. */
export interface Round {
  finishReason: string;
  in: number | undefined;
  cached: number | undefined;
  out: number | undefined;
  /** Lost on a try that failed, before the one that worked. */
  retryMs: number;
  /**
   * Until the first word of its thinking or its reply: waiting in line at the provider, and reading the prompt.
   * Filters can come in one piece, so for a model that doesn't think this is nearly all of the time.
   */
  waitMs: number;
  /** From there to the end: the rest of the thinking, and the filters. */
  writeMs: number;
}

export interface AskOptions {
  model: LanguageModel;
  catalogue: Catalogue;
  /** `typed`: as in `Asked`. */
  request: AskRequest & { typed?: string };
  signal: AbortSignal;
  now?: Date;
  thinking?: Thinking;
  onRound?: (round: Round) => void;
}

const logRound = (round: Round) => console.log(JSON.stringify({ at: "ask", ...round }));

/** Has the model turn a request into filters. The engine and the page do everything else. */
export async function askModel({ model, catalogue, request, signal, now = new Date(), thinking = THINKING, onRound = logRound }: AskOptions): Promise<AskReply> {
  /** The last filters that the engine took, and whether to leave it at that. */
  let args: SearchArgs | undefined;
  /** What the request asks for that they don't cover, in its own words. */
  let rest: string[] = [];
  let done = false;
  let told = false;
  const start = Date.now();
  const { name, description, inputSchema } = FILTER_TOOL;
  const setFilters = tool({
    description,
    inputSchema: jsonSchema(inputSchema as Parameters<typeof jsonSchema>[0]),
    // The AI SDK passes an error on to the model, which can then correct the filter.
    execute: (input: unknown) => {
      args = withFeatures(request.question, input, readFilters(catalogue, input, request, now));
      rest = uncovered(request.typed ?? request.question, input, args);
      const missed = overlooked(request.question, args);
      if (missed.length && !told) {
        told = true;
        throw new Error(`The request also says: ${missed.join(", ")}. Set all the filters again, with these where it asks for them.`);
      }
      done = true;
      return "Set.";
    },
  });
  // Without a single filter there was nothing in the request to search for, but it may be worth saying why.
  const reply = (): AskReply | null => {
    const left = rest.length ? { uncovered: rest } : {};
    if (args && Object.keys(args).length) return { args, ...left };
    return rest.length ? { code: "empty", ...left } : null;
  };
  /** Asks once, and says how the last round ended. */
  async function attempt(thinking: Thinking) {
    done = false;
    let ended = "";
    const { stream } = streamText({
      model,
      // This and the tool come first and never change, so that a provider can keep them ready.
      instructions: systemPrompt(catalogue),
      tools: { [name]: setFilters },
      messages: [{ role: "user", content: requestMessage(request, now) }],
      // No forced tool choice: some models refuse it.
      // After a reply that was cut short it starts over instead: the model would only be told that its call was broken.
      stopWhen: [() => done, ({ steps }) => steps.at(-1)?.finishReason === "length", isStepCount(MOST_ROUNDS)],
      maxOutputTokens: thinking === "none" ? MOST_TOKENS_QUICK : MOST_TOKENS,
      reasoning: thinking,
      maxRetries: 1,
      abortSignal: signal,
      // Errors also come through the stream, where they are dealt with.
      onError: () => {},
    });
    for await (const part of stream) {
      if (part.type === "error") throw part.error;
      if (part.type !== "finish-step") continue;
      const { finishReason, usage, performance: took } = part;
      const waitMs = Math.round(took.timeToFirstOutputMs ?? took.responseTimeMs);
      onRound({
        finishReason,
        in: usage.inputTokens,
        cached: usage.inputTokenDetails.cacheReadTokens,
        out: usage.outputTokens,
        retryMs: Math.round(took.stepTimeMs - took.responseTimeMs),
        waitMs,
        writeMs: Math.round(took.responseTimeMs) - waitMs,
      });
      ended = finishReason;
      // The connection ended before the reply did.
      if (ended === "error") throw new Error("The reply broke off");
    }
    return ended;
  }
  try {
    let ended = "";
    for (let tries = 1; tries <= MOST_TRIES; tries++) {
      ended = await attempt(thinking);
      if (ended === "content-filter") return { code: "refused" };
      if (args || ended !== "length") break;
    }
    // Still not all of it: thinking takes several seconds, but finds what is missing. If it doesn't, the filters stay as they are.
    // A model that gave none and just stopped has said that there is nothing to search for, as in "a poem about cats".
    // So has one that was told of the cats, and still had none.
    const gaveUp = args ? !Object.keys(args).length && ended !== "length" : ended === "stop";
    if (thinking === "none" && !gaveUp && overlooked(request.question, args ?? {}).length) await attempt("low");
    return reply() ?? { code: "empty" };
  } catch (error) {
    const code = codeOf(error);
    if (!signal.aborted)
      console.warn(
        JSON.stringify({ at: "ask failed", code, ms: Date.now() - start, status: APICallError.isInstance(error) ? error.statusCode : undefined, error: (error as Error).name }),
      );
    // The filters may have come before the reply broke off.
    return reply() ?? { code };
  }
}
