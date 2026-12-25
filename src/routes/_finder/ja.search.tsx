import { createFileRoute } from "@tanstack/react-router";
import { readAddress } from "~/features/search/url.ts";

/** A search in Japanese. Its filters are written as in the English address. */
export const Route = createFileRoute("/_finder/ja/search")({
  validateSearch: readAddress,
});
