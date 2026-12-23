import { type Dispatch, type RefObject, useEffect, useRef } from "react";
import type { MapControls } from "~/features/map/handle.ts";
import { EXAMPLES } from "~/features/search/examples.ts";
import type { SearchAction, SearchState } from "~/features/search/state.ts";
import type { AskErrorCode, AskEvent, AskRequest } from "./protocol.ts";

/** What went wrong, in words. */
const WHY: Record<AskErrorCode, string> = {
  off: "The AI search isn't switched on here, so typed requests won't work. The examples, the map and the filters still do.",
  busy: "Too many searches at once. Wait a minute and try again.",
  daily_limit: "This demo has used up its typed searches for today. The examples, the map and the filters still work.",
  refused: "The AI declined that request. Try wording it another way.",
  empty: "The AI didn't answer that one. Try wording it another way.",
  invalid: "That request couldn't be read. Reload the page and try again.",
  failed: "That search didn't go through. Try again, or set filters by hand.",
};

/** The reply, event by event as it arrives. */
async function* send(request: AskRequest, signal: AbortSignal): AsyncGenerator<AskEvent> {
  const response = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request), signal });
  const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
  let rest = "";
  for (;;) {
    const { value, done } = (await reader?.read()) ?? { done: true, value: undefined };
    rest += value ?? "";
    const lines = rest.split("\n");
    rest = done ? "" : (lines.pop() ?? "");
    for (const line of lines) if (line.trim()) yield JSON.parse(line) as AskEvent;
    if (done) return;
  }
}

/** Sends typed requests to the model by way of the Worker, and puts the answers on the page. */
export function useAssistant(state: SearchState, dispatch: Dispatch<SearchAction>, map: RefObject<MapControls | null>) {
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
    dispatch({ type: "asking", question, notice: "Reading your request…" });
    const { turns, args, byHand, pinned } = state;
    let result: AskEvent = { type: "error", code: "failed" };
    try {
      for await (const event of send({ question, turns, args, byHand, pinned, view: map.current?.view() ?? null }, mine.signal)) {
        if (event.type === "progress" && !mine.signal.aborted) dispatch(event);
        result = event;
      }
    } catch (error) {
      if (!mine.signal.aborted) console.warn("Typed search failed", error);
    }
    if (mine.signal.aborted) return;
    running.current = null;
    if (result.type === "done") return dispatch({ type: "answered", answer: result.answer });
    const code = result.type === "error" ? result.code : "failed";
    const example = EXAMPLES.findIndex((x) => x.question === question);
    // The examples come with their filters, so they work without a model.
    if (example >= 0 && (code === "off" || code === "daily_limit")) dispatch({ type: "example", index: example });
    else dispatch({ type: "failed", notice: WHY[code] });
  }
  return { ask, stop: () => dispatch({ type: "stopped" }) };
}
