import { type Dispatch, type RefObject, useEffect, useRef } from "react";
import type { MapControls } from "~/features/map/handle.ts";
import type { SearchAction, SearchState } from "~/features/search/state.ts";
import type { Lang } from "~/i18n/index.ts";
import type { AskReply, AskRequest } from "./protocol.ts";

async function send(request: AskRequest, signal: AbortSignal): Promise<AskReply> {
  const response = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request), signal });
  return response.json();
}

/** Sends typed requests to the model by way of the Worker, and puts the filters it gives on the page. */
export function useAssistant(state: SearchState, dispatch: Dispatch<SearchAction>, map: RefObject<MapControls | null>, { words }: Lang) {
  const { assistant, page } = words;
  const running = useRef<AbortController | null>(null);
  // Anything else the person does meanwhile, such as changing a filter, ends the wait. So does leaving the page.
  useEffect(() => {
    if (!state.waiting) running.current?.abort();
  }, [state.waiting]);
  useEffect(() => () => running.current?.abort(), []);

  async function ask(question: string) {
    if (state.waiting && question === state.question) return;
    running.current?.abort();
    const mine = new AbortController();
    running.current = mine;
    dispatch({ type: "asking", question, notice: assistant.reading });
    let reply: AskReply = { code: "failed" };
    try {
      reply = await send({ question, shape: state.args.map_shape ?? null, view: map.current?.view() ?? null }, mine.signal);
    } catch (error) {
      if (!mine.signal.aborted) console.warn("Typed search failed", error);
    }
    if (mine.signal.aborted) return;
    running.current = null;
    const { uncovered = [] } = reply;
    if ("args" in reply) return dispatch({ type: "read", args: reply.args, uncovered });
    const { code } = reply;
    const example = page.examples.findIndex((x) => x.question === question);
    // The examples come with their filters, so they work without a model.
    if (example >= 0 && (code === "off" || code === "daily_limit" || code === "visitor_limit")) dispatch({ type: "example", index: example, question });
    else if (uncovered.length) dispatch({ type: "failed", notice: assistant.nothingLeft(uncovered), unanswered: uncovered });
    else dispatch({ type: "failed", notice: assistant.problems[code] });
  }
  return { ask, stop: () => dispatch({ type: "stopped" }) };
}
