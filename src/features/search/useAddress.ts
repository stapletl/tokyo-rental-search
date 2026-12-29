import { useRouter } from "@tanstack/react-router";
import { type Dispatch, useEffect, useRef } from "react";
import type { Engine } from "~/domain/engine/index.ts";
import type { Lang } from "~/i18n/index.ts";
import { searchPath, startPath } from "~/i18n/locale.ts";
import { backButton } from "~/ui/backButton.ts";
import { EXAMPLES } from "./examples.ts";
import type { SearchAction, SearchState } from "./state.ts";
import { readSearch, SHARED, usable } from "./url.ts";

/** Keeps the address in step with the search, and the search in step with Back and Forward. */
export function useAddress(engine: Engine, { locale, words }: Lang, { args, hero, step }: SearchState, dispatch: Dispatch<SearchAction>) {
  const router = useRouter();
  const written = useRef(JSON.stringify(args));
  const start = startPath(locale);
  const [{ question }] = words.page.examples;

  // The homes that a link brings are taken over when the page opens. Left in the address, a reload would bring them back.
  useEffect(() => {
    const { pathname, searchStr, state } = router.latestLocation;
    const has = new URLSearchParams(searchStr);
    if (!SHARED.some((key) => has.has(key))) return;
    router.history.replace(router.buildLocation({ to: pathname, search: readSearch(router.latestLocation.search) }).href, state);
  }, [router]);
  useEffect(() => {
    const now = JSON.stringify(args);
    const { pathname, state } = router.history.location;
    // The start page has its own address for as long as it shows its own example.
    if (now === written.current && (hero || pathname !== start)) return;
    written.current = now;
    // With a window open there is already an extra step for it, so the search takes that one over.
    router.navigate({ to: searchPath(locale), search: args, replace: step === "replace" || !!state.over, state: { over: state.over }, resetScroll: false });
  }, [args, hero, step, router, locale, start]);

  useEffect(
    () =>
      backButton(router.history).onVisit(() => {
        const { pathname, search } = router.history.location;
        const home = pathname === start;
        const next = home ? EXAMPLES[0] : usable(engine, readSearch(router.options.parseSearch?.(search) ?? {}));
        if (JSON.stringify(next) === written.current) return;
        written.current = JSON.stringify(next);
        dispatch({ type: "visit", args: next, hero: home, ...(home ? { question } : {}) });
      }),
    [engine, router, dispatch, start, question],
  );
}
