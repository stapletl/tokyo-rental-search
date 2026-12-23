import { useRouterState } from "@tanstack/react-router";
import { type Dispatch, useEffect } from "react";
import { rememberLocale } from "~/i18n/choice.ts";
import { inOtherLanguage, otherLocale } from "~/i18n/locale.ts";
import { useSearch } from "./SearchContext.tsx";
import type { SearchAction } from "./state.ts";

const KEPT = "compared";

/**
 * The same search in the other language. It loads the page afresh, so that the map and the 3D view, which React
 * does not draw, start again with the right words. The filters are in the address, and the homes being compared go along.
 */
export function LanguageLink() {
  const { lang, state } = useSearch();
  const { pathname, searchStr } = useRouterState({ select: (s) => s.location });
  const other = otherLocale(lang.locale);
  return (
    <a
      id="lang"
      href={inOtherLanguage(pathname) + searchStr}
      lang={other}
      hrefLang={other}
      onClick={() => {
        rememberLocale(other);
        try {
          sessionStorage.setItem(KEPT, JSON.stringify(state.pinned));
        } catch {} // storage can be switched off; then the comparison starts afresh
      }}
    >
      {lang.words.page.switchTo}
    </a>
  );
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
