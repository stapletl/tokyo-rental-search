import { createFileRoute } from "@tanstack/react-router";
import type { SearchArgs } from "~/domain/engine/index.ts";
import { readSearch } from "~/features/search/url.ts";

/** A search in Japanese. Its filters are written as in the English address. */
export const Route = createFileRoute("/_finder/ja/search")({
  validateSearch: (raw): SearchArgs => readSearch(raw),
});
