import { env, exports } from "cloudflare:workers";
import Anthropic from "@anthropic-ai/sdk";
import type { AskErrorCode, AskEvent } from "~/features/assistant/protocol.ts";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import { tokyoDate } from "./brief.ts";
import { askClaude } from "./loop.ts";
import { readRequest } from "./request.ts";

const STATUS: Record<AskErrorCode, number> = { off: 503, busy: 429, daily_limit: 429, refused: 200, empty: 200, invalid: 400, failed: 500 };
const problem = (code: AskErrorCode) => Response.json({ type: "error", code } satisfies AskEvent, { status: STATUS[code] });

/** Only this site's own page may ask. Browsers send these headers themselves, and a page can't change them. */
function fromThisSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return site ? site === "same-origin" : request.headers.get("origin") === new URL(request.url).origin;
}

/** POST /api/ask: one typed request, answered as lines of JSON (see protocol.ts). */
export async function handleAsk(request: Request): Promise<Response> {
  if (!fromThisSite(request)) return problem("invalid");
  const { ANTHROPIC_API_KEY, ANTHROPIC_BASE_URL, ASK_LIMIT, ASKS_PER_DAY } = env as Env & { ANTHROPIC_BASE_URL?: string };
  if (!ANTHROPIC_API_KEY) return problem("off");
  const { success } = await ASK_LIMIT.limit({ key: request.headers.get("cf-connecting-ip") ?? "local" });
  if (!success) return problem("busy");
  const catalogue = await loadCatalogue();
  const asked = await readRequest(request, catalogue.engine);
  if (!asked) return problem("invalid");
  if (!(await exports.DailyLimit.getByName(tokyoDate(new Date())).take(Number(ASKS_PER_DAY)))) return problem("daily_limit");

  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY, baseURL: ANTHROPIC_BASE_URL, timeout: 60_000, maxRetries: 1 });
  const stopped = new AbortController();
  const events = askClaude({ client, catalogue, request: asked, signal: stopped.signal });
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await events.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
    },
    // The person pressed Stop or left: Claude stops as well, and so does the bill.
    cancel: () => stopped.abort(),
  });
  return new Response(body, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
}
