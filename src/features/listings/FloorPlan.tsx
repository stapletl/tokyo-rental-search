import type { Listing } from "~/domain/engine/index.ts";
import { PLAN_DEFS } from "~/domain/plans/index.ts";
import { useSearch } from "~/features/search/SearchContext.tsx";
import { Drawing } from "~/ui/Drawing.tsx";

/** The floor plan of a home, as an SVG string. */
export function useFloorPlan(home: Listing) {
  const { catalogue, lang } = useSearch();
  return catalogue.drawing(home, lang);
}

/** The floor textures that every plan refers to. Once on the page is enough. */
export const FloorTextures = () => <Drawing className="defs" html={PLAN_DEFS} />;
