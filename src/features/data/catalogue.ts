// The sample data and everything built from it once: the search engine, the filter options and the floor plans.
// It is the same on the server and in the browser. In the browser it loads as its own cached files.
import { createEngine, type Engine, type Listing, type Options, type Region } from "~/domain/engine/index.ts";
import { createPlan, drawPlan, modelOf, type PlanModel, type RoomRecords } from "~/domain/plans/index.ts";

export interface Catalogue {
  engine: Engine;
  region: Region;
  listings: Listing[];
  options: Options;
  home(id: string): Listing;
  /** The floor plan of a home as an SVG string. */
  drawing(home: Listing): string;
  model(home: Listing): PlanModel;
}

export function createCatalogue(listings: Listing[], region: Region, rooms: RoomRecords): Catalogue {
  const engine = createEngine({ ...region, listings });
  const drawings = new Map<string, string>();
  return {
    engine,
    region,
    listings,
    options: engine.allOptions(),
    home(id) {
      const home = engine.home(id);
      if (!home) throw new Error(`No home "${id}"`);
      return home;
    },
    drawing(home) {
      let svg = drawings.get(home.id);
      if (!svg) {
        svg = drawPlan(createPlan(home, rooms[home.id]));
        drawings.set(home.id, svg);
      }
      return svg;
    },
    model: (home) => modelOf(createPlan(home, rooms[home.id])),
  };
}

let loading: Promise<Catalogue> | undefined;

/** Loaded once and kept. */
export function loadCatalogue(): Promise<Catalogue> {
  if (!loading) {
    const started: Promise<Catalogue> = Promise.all([import("../../../data/listings.json"), import("../../../data/region.json"), import("../../../data/rooms.json")]).then(
      ([listings, region, rooms]) => {
        const catalogue = createCatalogue(listings.default as unknown as Listing[], region.default as unknown as Region, rooms.default as unknown as RoomRecords);
        // React's use() reads these, so a page rendered after loading never shows its fallback first.
        Object.assign(started, { status: "fulfilled", value: catalogue });
        return catalogue;
      },
    );
    started.catch(() => {
      loading = undefined; // so that the next visit to a route tries again
    });
    loading = started;
  }
  return loading;
}
