import { z } from "zod";
import type { Engine, SearchArgs } from "~/domain/engine/index.ts";
import type { AskRequest } from "~/features/assistant/protocol.ts";

/** Far more than any real request needs, drawn area included. */
const MOST_BYTES = 32_000;

// Everything here comes from a browser, so nothing in it is trusted.
const Schema = z.object({
  question: z.string().trim().min(1).max(600),
  args: z.record(z.string(), z.unknown()),
  own: z.boolean(),
  view: z.tuple([z.number(), z.number(), z.number(), z.number()]).nullable(),
});

/** The request, or null if anything in it is not what the page would send. */
export async function readRequest(raw: Request, engine: Engine): Promise<AskRequest | null> {
  if (Number(raw.headers.get("content-length")) > MOST_BYTES) return null;
  const body = await raw.text();
  if (body.length > MOST_BYTES) return null;
  try {
    const request = Schema.parse(JSON.parse(body));
    engine.match(request.args as SearchArgs);
    return request as AskRequest;
  } catch {
    return null;
  }
}
