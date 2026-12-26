import { z } from "zod";
import type { Engine } from "~/domain/engine/index.ts";
import type { AskRequest } from "~/features/assistant/protocol.ts";
import { dollarsInYen } from "./dollars.ts";

/** Far more than any real request needs, drawn area included. */
const MOST_BYTES = 32_000;

// Everything here comes from a browser, so nothing in it is trusted.
const Schema = z.object({
  question: z.string().trim().min(1).max(600),
  shape: z.array(z.tuple([z.number(), z.number()])).nullable(),
  view: z.tuple([z.number(), z.number(), z.number(), z.number()]).nullable(),
});

/** `typed` is the question as it was typed: in `question` every price is in yen. */
export type Asked = AskRequest & { typed: string };

/** The request, or null if anything in it is not what the page would send. */
export async function readRequest(raw: Request, engine: Engine): Promise<Asked | null> {
  if (Number(raw.headers.get("content-length")) > MOST_BYTES) return null;
  const body = await raw.text();
  if (body.length > MOST_BYTES) return null;
  try {
    const request: AskRequest = Schema.parse(JSON.parse(body));
    if (request.shape) engine.match({ map_shape: request.shape });
    return { ...request, question: dollarsInYen(request.question), typed: request.question };
  } catch {
    return null;
  }
}
