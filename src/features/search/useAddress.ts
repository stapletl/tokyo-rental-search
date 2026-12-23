import { useRouter } from "@tanstack/react-router";
import { type Dispatch, useEffect, useRef } from "react";
import type { Engine } from "~/domain/engine/index.ts";
import { backButton } from "~/ui/backButton.ts";
import { EXAMPLES } from "./examples.ts";
import type { SearchAction, SearchState } from "./state.ts";
import { readSearch, usable } from "./url.ts";

/** Keeps the address in step with the search, and the search in step with Back and Forward. */
export function useAddress(engine: Engine, { args, hero, step }: SearchState, dispatch: Dispatch<SearchAction>) {
  const router = useRouter();
  const written = useRef(JSON.stringify(args));

  useEffect(() => {
    const now = JSON.stringify(args);
    const { pathname, state } = router.history.location;
    // The start page has its own address for as long as it shows its own example.
    if (now === written.current && (hero || pathname !== "/")) return;
    written.current = now;
    // With a window open there is already an extra step for it, so the search takes that one over.
    router.navigate({ to: "/search", search: args, replace: step === "replace" || !!state.over, state: { over: state.over }, resetScroll: false });
  }, [args, hero, step, router]);

  useEffect(
    () =>
      backButton(router.history).onVisit(() => {
        const { pathname, search } = router.history.location;
        const home = pathname === "/";
        const next = home ? EXAMPLES[0].args : usable(engine, readSearch(router.options.parseSearch?.(search) ?? {}));
        if (JSON.stringify(next) === written.current) return;
        written.current = JSON.stringify(next);
        dispatch({ type: "visit", args: next, hero: home });
      }),
    [engine, router, dispatch],
  );
}
