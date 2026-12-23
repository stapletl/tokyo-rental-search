import { env, exports } from "cloudflare:workers";
import type { AskErrorCode, AskReply } from "~/features/assistant/protocol.ts";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import { tokyoDate } from "./brief.ts";
import { askModel } from "./loop.ts";
import { bindingAt, modelNamed } from "./model.ts";
import { readRequest } from "./request.ts";

const STATUS: Record<AskErrorCode, number> = { off: 503, busy: 429, daily_limit: 429, refused: 200, empty: 200, invalid: 400, failed: 500 };
const problem = (code: AskErrorCode) => Response.json({ code } satisfies AskReply, { status: STATUS[code] });

/** Only this site's own page may ask. Browsers send these headers themselves, and a page can't change them. */
function fromThisSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return site ? site === "same-origin" : request.headers.get("origin") === new URL(request.url).origin;
}

/** POST /api/ask: one typed request, answered with its filters (see protocol.ts). */
export async function handleAsk(request: Request): Promise<Response> {
  if (!fromThisSite(request)) return problem("invalid");
  const { AI, AI_MODEL, AI_STAND_IN, ASK_LIMIT, ASKS_PER_DAY } = env as Env & { AI?: Ai; AI_STAND_IN?: string };
  const binding = AI_STAND_IN ? bindingAt(AI_STAND_IN) : AI;
  if (!binding) return problem("off");
  const { success } = await ASK_LIMIT.limit({ key: request.headers.get("cf-connecting-ip") ?? "local" });
  if (!success) return problem("busy");
  const catalogue = await loadCatalogue();
  const asked = await readRequest(request, catalogue.engine);
  if (!asked) return problem("invalid");
  if (!(await exports.DailyLimit.getByName(tokyoDate(new Date())).take(Number(ASKS_PER_DAY)))) return problem("daily_limit");

  const stopped = new AbortController();
  const model = modelNamed(AI_MODEL, { binding });
  // A stream, though it is one piece of JSON: that is how the Worker hears that the page has gone.
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const reply = await askModel({ model, catalogue, request: asked, signal: stopped.signal });
      if (stopped.signal.aborted) return;
      controller.enqueue(new TextEncoder().encode(JSON.stringify(reply)));
      controller.close();
    },
    // The person pressed Stop or left: the model stops as well, and so does the bill.
    cancel: () => stopped.abort(),
  });
  return new Response(body, { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
