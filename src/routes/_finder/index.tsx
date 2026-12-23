import { createFileRoute } from "@tanstack/react-router";
import { TO_JAPANESE } from "~/i18n/choice.ts";

/** The start page, with an example already searched for. The page itself is in ../_finder.tsx. */
export const Route = createFileRoute("/_finder/")({
  head: () => ({ scripts: [{ children: TO_JAPANESE }] }),
});
