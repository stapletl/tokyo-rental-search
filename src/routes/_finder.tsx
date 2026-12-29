import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { Suspense, use } from "react";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import { SearchPage } from "~/features/search/SearchPage.tsx";
import { readHome, readSearch, readShortlist } from "~/features/search/url.ts";
import { localeOf, startPath } from "~/i18n/locale.ts";

// The start page and /search, and the same two under /ja, are one page, so that the map stays in place when one turns into the other.
export const Route = createFileRoute("/_finder")({
  // The data is the same for everyone and the browser loads its own copy, so nothing is sent along with the page.
  loader: async () => {
    await loadCatalogue();
  },
  staleTime: Number.POSITIVE_INFINITY,
  component: () => (
    <Suspense>
      <Finder />
    </Suspense>
  ),
});

function Finder() {
  const catalogue = use(loadCatalogue());
  const { pathname, search } = useRouterState({ select: (s) => s.location });
  const locale = localeOf(pathname);
  const start = pathname === startPath(locale) ? null : readSearch(search);
  return <SearchPage catalogue={catalogue} locale={locale} start={start} shared={readShortlist(search)} linked={readHome(search)} />;
}
