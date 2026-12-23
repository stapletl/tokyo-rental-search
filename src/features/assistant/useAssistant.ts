import { type Dispatch, type RefObject, useEffect, useRef } from "react";
import type { MapControls } from "~/features/map/handle.ts";
import type { SearchAction, SearchState } from "~/features/search/state.ts";
import type { Lang } from "~/i18n/index.ts";
import type { AskEvent, AskRequest, Progress } from "./protocol.ts";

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
export function useAssistant(state: SearchState, dispatch: Dispatch<SearchAction>, map: RefObject<MapControls | null>, { locale, words }: Lang) {
  const { assistant, page } = words;
  const running = useRef<AbortController | null>(null);
  // Anything else the person does meanwhile, such as changing a filter, ends the wait. So does leaving the page.
  useEffect(() => {
    if (!state.waiting) running.current?.abort();
  }, [state.waiting]);
  useEffect(() => () => running.current?.abort(), []);

  const noticeOf = (event: Progress) => {
    if (event.type === "words") return event.text;
    return event.type === "found" ? assistant.found(event.homes, event.good) : assistant.nothing;
  };

  async function ask(question: string) {
    if (state.waiting && question === state.question) return;
    running.current?.abort();
    const mine = new AbortController();
    running.current = mine;
    dispatch({ type: "asking", question, notice: assistant.reading });
    const { turns, args, byHand, pinned } = state;
    let result: AskEvent = { type: "error", code: "failed" };
    try {
      for await (const event of send({ question, locale, turns, args, byHand, pinned, view: map.current?.view() ?? null }, mine.signal)) {
        if (event.type !== "done" && event.type !== "error" && !mine.signal.aborted) dispatch({ type: "progress", notice: noticeOf(event) });
        result = event;
      }
    } catch (error) {
      if (!mine.signal.aborted) console.warn("Typed search failed", error);
    }
    if (mine.signal.aborted) return;
    running.current = null;
    if (result.type === "done") return dispatch({ type: "answered", answer: result.cutOff ? { ...result.answer, text: assistant.cutOff } : result.answer });
    const code = result.type === "error" ? result.code : "failed";
    const example = page.examples.findIndex((x) => x.question === question);
    // The examples come with their filters, so they work without a model.
    if (example >= 0 && (code === "off" || code === "daily_limit")) dispatch({ type: "example", index: example, question });
    else dispatch({ type: "failed", notice: assistant.problems[code] });
  }
  return { ask, stop: () => dispatch({ type: "stopped" }) };
}
