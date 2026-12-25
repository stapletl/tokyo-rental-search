import type { CSSProperties } from "react";
import type { Listing } from "~/domain/engine/index.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import { dotSize, frame, inPreview, PREVIEW } from "./preview.ts";

const dots = (places: [number, number][]) => places.map(([x, y]) => `M${x} ${y}h0`).join("");

/** A still picture of the map with a dot for each home. The real map weighs over a megabyte, and most visits never open it. */
export function MapPreview({ catalogue, homes, stars }: { catalogue: Catalogue; homes: Listing[]; stars: string[] }) {
  const places = homes.map(inPreview);
  return (
    <svg
      className="m-still"
      viewBox={frame(places.length ? places : catalogue.listings.map(inPreview))}
      style={{ "--dot": `${dotSize(places.length)}px` } as CSSProperties}
      aria-hidden="true"
    >
      <image href="/map/preview.svg" width={PREVIEW.width / PREVIEW.unit} height={PREVIEW.height / PREVIEW.unit} />
      <path className="edge" d={dots(places)} />
      <path d={dots(places)} />
      <path className="best" d={dots(stars.map((id) => inPreview(catalogue.home(id))))} />
    </svg>
  );
}
