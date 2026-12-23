// Everything the page remembers, and each thing that can happen to it.
import type { SearchArgs, Sort } from "~/domain/engine/index.ts";
import { EXAMPLES } from "./examples.ts";
import { samePlace, sortedBy } from "./filters.ts";

export interface SearchState {
  args: SearchArgs;
  /** What stands in the search box after a search. */
  question: string;
  /** What the model is doing, or what went wrong. */
  notice: string | null;
  /** The filters are what the model made of a typed request. The page says so until they change. */
  fromWords: boolean;
  waiting: boolean;
  /** Homes to compare. These survive a new search. */
  pinned: string[];
  limit: number;
  /** List the homes that fit less well too. */
  everything: boolean;
  /** The filters are the person's own, typed or set by hand, and not an example's. The model is told about them. */
  own: boolean;
  /** The wishes of the last search, heaviest first: they lead the row of switches. */
  lead: SearchArgs["prefer"];
  /** The big header, before anything has been searched for. */
  hero: boolean;
  /** Goes up each time the map should move to the results. */
  moves: number;
  /** The map may keep its view, because the place did not change. */
  stay: boolean;
  /** Whether the last change gets its own step in the browser's history. */
  step: "push" | "replace";
  /** Where to scroll once the change is on screen. `n` tells one request from the next. */
  scroll: { to: "list" | "results"; n: number } | null;
}

export type SearchAction =
  /** `still`: chosen on the map, which then keeps its view. */
  | { type: "filter"; args: SearchArgs; scroll?: boolean; still?: boolean }
  | { type: "example"; index: number; question: string }
  | { type: "asking"; question: string; notice: string }
  | { type: "read"; args: SearchArgs }
  | { type: "failed"; notice: string }
  | { type: "stopped" }
  | { type: "sort"; sort: Sort }
  | { type: "pin"; id: string }
  | { type: "unpin all" }
  | { type: "more" }
  | { type: "everything"; more: boolean }
  | { type: "home page" }
  | { type: "visit"; args: SearchArgs; hero: boolean; question?: string }
  /** Homes that were being compared before the language was changed. */
  | { type: "keep"; pinned: string[] };

const PAGE = 6;
const MORE = 12;
export const MAX_COMPARED = 4;

/** `question` is the first example's, which the start page has already searched for. */
export function firstState(args: SearchArgs | null, question: string): SearchState {
  return {
    args: args ?? EXAMPLES[0],
    question: args ? "" : question,
    notice: null,
    fromWords: false,
    waiting: false,
    pinned: [],
    limit: PAGE,
    everything: false,
    own: !!args,
    lead: undefined,
    hero: !args,
    moves: 1,
    stay: false,
    step: "replace",
    scroll: null,
  };
}

/** A new set of homes: whatever belonged to the last one goes. */
const fresh = (state: SearchState, args: SearchArgs): SearchState => ({
  ...state,
  args,
  notice: null,
  fromWords: false,
  waiting: false,
  limit: PAGE,
  everything: false,
  moves: state.moves + 1,
  stay: samePlace(state.args, args),
  own: Object.keys(args).length > 0,
  step: "replace",
  scroll: null,
});
let scrolls = 0;
const scrollTo = (to: "list" | "results") => ({ to, n: ++scrolls });

/** A message goes away with the next thing the person does, unless the model is still at work. */
const settled = (state: SearchState): SearchState => (state.waiting || state.notice === null ? state : { ...state, notice: null });

export function reduce(state: SearchState, action: SearchAction): SearchState {
  switch (action.type) {
    case "filter":
      return { ...fresh(state, action.args), ...(action.still ? { moves: state.moves } : {}), scroll: action.scroll ? scrollTo("list") : null };
    case "example": {
      const args = EXAMPLES[action.index];
      return { ...fresh(state, args), question: action.question, lead: args.prefer, hero: false, step: "push", own: false, scroll: scrollTo("results") };
    }
    case "asking":
      return { ...state, question: action.question, notice: action.notice, waiting: true, hero: false, scroll: scrollTo("results") };
    case "failed":
      return { ...state, notice: action.notice, waiting: false };
    case "stopped":
      return { ...state, notice: null, waiting: false };
    case "read":
      return { ...fresh(state, action.args), fromWords: true, stay: false, lead: action.args.prefer, step: "push", scroll: scrollTo("results") };
    case "sort":
      return { ...settled(state), args: sortedBy(state.args, action.sort), step: "replace", scroll: scrollTo("list") };
    case "pin":
      return { ...settled(state), pinned: state.pinned.includes(action.id) ? state.pinned.filter((id) => id !== action.id) : [...state.pinned, action.id].slice(0, MAX_COMPARED) };
    case "unpin all":
      return { ...settled(state), pinned: [] };
    case "more":
      return { ...settled(state), limit: state.limit + MORE };
    case "everything":
      return { ...settled(state), everything: true, limit: action.more ? state.limit + MORE : state.limit };
    case "home page":
      return { ...state, hero: true };
    case "visit":
      return { ...fresh(state, action.args), hero: action.hero, question: action.question ?? state.question };
    case "keep":
      return { ...state, pinned: action.pinned.slice(0, MAX_COMPARED) };
  }
}
