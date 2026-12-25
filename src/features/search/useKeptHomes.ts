import { type Dispatch, useEffect } from "react";
import type { SearchAction } from "./state.ts";

const KEPT = "compared";

/** What this tab was comparing before it was loaded again, be it afresh or in the other language. */
function kept(): string[] {
  try {
    const ids: unknown = JSON.parse(sessionStorage.getItem(KEPT) ?? "[]");
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Keeps the homes being compared for as long as the tab is open. They are not in the address, where each one picked would
 * be a change to step back through. Only a copied shortlist has them in its link (`shared`), and those come first.
 */
export function useKeptHomes(pinned: string[], shared: string[], known: (id: string) => boolean, dispatch: Dispatch<SearchAction>, onShared: () => void) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: only once, when the page opens
  useEffect(() => {
    const sent = shared.filter(known);
    const ids = sent.length ? sent : kept().filter(known);
    if (ids.length) dispatch({ type: "keep", pinned: ids });
    if (sent.length > 1) onShared();
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(KEPT, JSON.stringify(pinned));
    } catch {} // storage can be switched off; then a reload starts afresh
  }, [pinned]);
}
