import type { Dispatch } from "react";
import { EXAMPLES } from "~/features/search/examples.ts";
import type { SearchAction } from "~/features/search/state.ts";

/** Sends requests to Claude. The server side comes in the next phase, so for now only the examples work. */
export function useAssistant({ dispatch }: { dispatch: Dispatch<SearchAction> }) {
  return {
    ask(question: string) {
      const example = EXAMPLES.findIndex((x) => x.question === question);
      if (example >= 0) dispatch({ type: "example", index: example });
      else dispatch({ type: "failed", notice: "Claude isn't available in this view, so typed requests won't work here. The examples, the map and the filters still do." });
    },
    stop: () => dispatch({ type: "stopped" }),
  };
}
