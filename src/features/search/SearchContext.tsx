import { createContext, type Dispatch, useContext } from "react";
import type { SearchArgs } from "~/domain/engine/index.ts";
import type { Catalogue } from "~/features/data/catalogue.ts";
import type { From } from "~/features/viewer3d/viewer.ts";
import type { Lang } from "~/i18n/index.ts";
import type { FieldKey } from "./filters.ts";
import type { Results } from "./results.ts";
import type { SearchAction, SearchState } from "./state.ts";

export interface Search {
  catalogue: Catalogue;
  /** What everything is called, in the language of the page. */
  lang: Lang;
  state: SearchState;
  results: Results;
  dispatch: Dispatch<SearchAction>;
  /** Replaces the filters, without asking the model. */
  filter(args: SearchArgs): void;
  /** Sends a request in the person's own words. */
  ask(question: string): void;
  stop(): void;
  pin(id: string): void;
  openHome(id: string): void;
  openFilters(field?: FieldKey): void;
  openCompare(): void;
  /** Shows what staff would get: a request to view these homes, or a question if there are none. */
  askStaff(homes: string[]): void;
  showOnMap(id: string): void;
  /** Opens the 3D view, looking from one side if given. */
  tour(id: string, from: From, button: HTMLElement): void;
}

const SearchContext = createContext<Search | null>(null);
export const SearchProvider = SearchContext.Provider;

export function useSearch(): Search {
  const search = useContext(SearchContext);
  if (!search) throw new Error("useSearch needs a SearchProvider around it");
  return search;
}
/** The wording of the page. */
export const useWords = () => useSearch().lang.words;
