import { type CloudflareLanguageModelId, createAI } from "agents/models/ai-sdk";
import { APICallError, type LanguageModel, RetryError } from "ai";
import type { AskErrorCode } from "~/features/assistant/protocol.ts";
import { askTwice } from "./twice.ts";

type Settings = Parameters<typeof createAI>[0];
/** What reaches the models: the Worker's AI binding, or an account and a token for scripts outside a Worker. */
export type Connection = Pick<Settings, "binding" | "accountId" | "apiToken">;

const logTwice = () => console.log(JSON.stringify({ at: "asked twice" }));

/**
 * The model by its name in Cloudflare's catalogue, open or not: https://developers.cloudflare.com/ai/models/.
 * Cloudflare turns the one format we send into that of each provider, so changing the model is changing the name.
 */
export function modelNamed(name: string, connection: Connection, onTwice = logTwice): LanguageModel {
  const ai = createAI({
    ...connection,
    gateway: {
      id: "default",
      // What people type is not kept in Cloudflare's logs. Our own hold token counts.
      collectLog: false,
    },
  } as Settings);
  // The rounds of one search go to the same machine, which may still know the prompt. The spare is on another.
  const machine = () => ai(name as CloudflareLanguageModelId, { sessionAffinity: crypto.randomUUID() });
  return askTwice(machine(), machine(), onTwice);
}

/** Stands in for the AI binding in the browser tests: the same calls, sent to a server on this computer. */
export const bindingAt = (url: string) =>
  ({
    run: (model: string, input: object, { signal }: { signal?: AbortSignal } = {}) => fetch(url, { method: "POST", body: JSON.stringify({ model, ...input }), signal }),
  }) as unknown as Ai;

/** What to tell the person when the model can't be reached. */
export function codeOf(error: unknown): AskErrorCode {
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  if (!APICallError.isInstance(cause)) return "failed";
  // The free plan's allowance for the day is used up. It comes with the same status as "too busy", but waiting a minute won't help.
  if (/\b3036\b|daily free allocation/i.test(`${cause.message} ${cause.responseBody ?? ""}`)) return "daily_limit";
  // Development without `npm run dev:ai`.
  if (/needs to be run remotely/.test(cause.message)) return "off";
  if (cause.statusCode === 429) return "busy";
  // Not signed in, not allowed, or no credit left.
  return [401, 402, 403].includes(cause.statusCode ?? 0) ? "off" : "failed";
}
