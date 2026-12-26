import type { Engine, Listing, Options, Region, SearchArgs } from "~/domain/engine/index.ts";
import type { Lang } from "~/i18n/index.ts";

/** What the map draws. */
export interface Places {
  args: SearchArgs;
  hits: Listing[];
  dest?: string;
  picks: { id: string }[];
  pinned: string[];
  /** None match, and these are the homes that come closest. */
  none: boolean;
  /** Every home on the map fits well. */
  allGood: boolean;
  total: string;
  /** What a star on a pin means. */
  best: string;
  loosen: [key: string, label: string, homes: string][];
}

/** The map as the rest of the page sees it. On a phone it may not have loaded yet, and does so when it is needed. */
export interface MapControls {
  /** Goes to one home. On a phone this opens the full-screen map. */
  show(id: string): void;
  hover(id: string | null): void;
  /** The part in view as [west, south, east, north], or null while it is only a preview. */
  view(): [number, number, number, number] | null;
  setFull(on: boolean): void;
  isFull(): boolean;
}
/** The map itself. It is drawn by map.js, outside React. */
export interface MapHandle extends MapControls {
  /** `move`: go to the results. `stay`: unless the person moved the map and some are already in view. */
  update(places: Places, move: boolean, stay: boolean): void;
  /** Shows amounts in the currency of these words from now on. */
  say(lang: Lang): void;
}

export interface MapEvents {
  open(id: string): void;
  area(box: [number, number, number, number]): void;
  shape(points: [number, number][]): void;
  clear(): void;
  commute(station: string): void;
  station(name: string): void;
  drop(key: string): void;
  chooseStation(): void;
  full(on: boolean): void;
}

export interface MapSetup {
  data: Region & { listings: Listing[] };
  engine: Engine;
  opt: Options;
  esc(text: unknown): string;
  lang: Lang;
  /** The small card of a home in the strip under the map, as HTML. */
  mini(home: Listing): string;
  placeless(args: SearchArgs): SearchArgs;
  on: MapEvents;
}
