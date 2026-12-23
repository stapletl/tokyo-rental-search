import { z } from "zod";
import type { Engine, SearchArgs } from "~/domain/engine/index.ts";
import type { AskRequest } from "~/features/assistant/protocol.ts";
import { LOCALES } from "~/i18n/locale.ts";

/** Far more than any real request needs, drawn area included. */
const MOST_BYTES = 32_000;

// Everything here comes from a browser, earlier answers included, so nothing in it is trusted.
const Schema = z.object({
  question: z.string().trim().min(1).max(600),
  locale: z.enum(LOCALES),
  turns: z.array(z.object({ question: z.string().max(600), answer: z.string().max(3000), args: z.record(z.string(), z.unknown()), shown: z.array(z.string()).max(3) })).max(3),
  args: z.record(z.string(), z.unknown()),
  byHand: z.boolean(),
  pinned: z.array(z.string()).max(4),
  view: z.tuple([z.number(), z.number(), z.number(), z.number()]).nullable(),
});

/** The request, or null if anything in it is not what the page would send. */
export async function readRequest(raw: Request, engine: Engine): Promise<AskRequest | null> {
  if (Number(raw.headers.get("content-length")) > MOST_BYTES) return null;
  const body = await raw.text();
  if (body.length > MOST_BYTES) return null;
  try {
    const request = Schema.parse(JSON.parse(body));
    for (const args of [request.args, ...request.turns.map((t) => t.args)]) engine.match(args as SearchArgs);
    if (![...request.pinned, ...request.turns.flatMap((t) => t.shown)].every((id) => engine.home(id))) return null;
    return request as AskRequest;
  } catch {
    return null;
  }
}
