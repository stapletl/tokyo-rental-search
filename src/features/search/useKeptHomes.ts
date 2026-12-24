import { type Dispatch, useEffect } from "react";
import type { SearchAction } from "./state.ts";

const KEPT = "compared";

/** Before the page loads afresh in the other language: the filters are in the address, and the homes being compared go along here. */
export function keepHomes(pinned: string[]) {
  try {
    sessionStorage.setItem(KEPT, JSON.stringify(pinned));
  } catch {} // storage can be switched off; then the comparison starts afresh
}

/** Takes over the homes that were being compared before the language was changed. */
export function useKeptHomes(known: (id: string) => boolean, dispatch: Dispatch<SearchAction>) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: only once, when the page opens
  useEffect(() => {
    try {
      const kept: unknown = JSON.parse(sessionStorage.getItem(KEPT) ?? "[]");
      sessionStorage.removeItem(KEPT);
      const pinned = Array.isArray(kept) ? kept.filter((id): id is string => typeof id === "string" && known(id)) : [];
      if (pinned.length) dispatch({ type: "keep", pinned });
    } catch {}
  }, []);
}
