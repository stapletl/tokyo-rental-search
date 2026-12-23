import type { Listing } from "~/domain/engine/index.ts";
import { PLAN_DEFS } from "~/domain/plans/index.ts";
import { useSearch } from "~/features/search/SearchContext.tsx";

/** Puts a drawing made by our own code on the page. Never pass it text from a person or from the model. */
export function Drawing({ html, className }: { html: string; className: string }) {
  // biome-ignore lint/security/noDangerouslySetInnerHtml: made from numbers and fixed words, see domain/plans
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** The floor plan of a home, as an SVG string. */
export function useFloorPlan(home: Listing) {
  const { catalogue, lang } = useSearch();
  return catalogue.drawing(home, lang);
}

/** The floor textures that every plan refers to. Once on the page is enough. */
export const FloorTextures = () => <Drawing className="defs" html={PLAN_DEFS} />;
