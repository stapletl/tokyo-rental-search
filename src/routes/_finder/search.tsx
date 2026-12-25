import { createFileRoute } from "@tanstack/react-router";
import { readAddress } from "~/features/search/url.ts";

/** A search with its filters in the address. The page itself is in ../_finder.tsx. */
export const Route = createFileRoute("/_finder/search")({
  validateSearch: readAddress,
});
