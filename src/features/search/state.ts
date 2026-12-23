// Everything the page remembers, and each thing that can happen to it.
import type { SearchArgs, Sort } from "~/domain/engine/index.ts";
import { EXAMPLES } from "./examples.ts";
import { samePlace, sortedBy, sortOf } from "./filters.ts";

export interface Pick {
  id: string;
  /** The model's reason, in its own words. */
  why: string;
}
/** One earlier request, for follow-ups such as "same but cheaper". */
export interface Turn {
  question: string;
  answer: string;
  args: SearchArgs;
  shown: string[];
}
export type ToolCall = [name: string, input: unknown];
export interface Answer {
  text: string;
  args: SearchArgs | null;
  picks: Pick[];
  trace: ToolCall[];
}

export interface SearchState {
  args: SearchArgs;
  /** What stands in the search box after a search. */
  question: string;
  answer: string;
  /** What the model is doing, or what went wrong. Shown in place of the answer. */
  notice: string | null;
  waiting: boolean;
  picks: Pick[];
  turns: Turn[];
  trace: ToolCall[];
  /** Homes to compare. These survive a new search. */
  pinned: string[];
  limit: number;
  /** List the homes that fit less well too. */
  everything: boolean;
  /** The filters were set by hand, so the model is told about them. */
  byHand: boolean;
  /** The wishes of the last search, heaviest first: they lead the row of switches. */
  lead: SearchArgs["prefer"];
  /** The order before the person changed it. Going back to it brings the model's picks back to the top. */
  firstSort: Sort | null;
  resorted: boolean;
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
  | { type: "progress"; notice: string }
  | { type: "answered"; answer: Answer }
  | { type: "failed"; notice: string; forget?: boolean }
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
/** Follow-ups see this many earlier requests. */
const MAX_TURNS = 3;

/** `question` is the first example's, which the start page has already searched for. */
export function firstState(args: SearchArgs | null, question: string): SearchState {
  return {
    args: args ?? EXAMPLES[0],
    question: args ? "" : question,
    answer: "",
    notice: null,
    waiting: false,
    picks: [],
    turns: [],
    trace: [],
    pinned: [],
    limit: PAGE,
    everything: false,
    byHand: !!args,
    lead: undefined,
    firstSort: null,
    resorted: false,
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
  answer: "",
  notice: null,
  waiting: false,
  picks: [],
  turns: [],
  trace: [],
  limit: PAGE,
  everything: false,
  firstSort: null,
  resorted: false,
  moves: state.moves + 1,
  stay: samePlace(state.args, args),
  byHand: Object.keys(args).length > 0,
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
      return { ...fresh(state, args), question: action.question, lead: args.prefer, hero: false, step: "push", byHand: false, scroll: scrollTo("results") };
    }
    case "asking":
      return { ...state, question: action.question, notice: action.notice, waiting: true, hero: false, scroll: scrollTo("results") };
    case "progress":
      return state.waiting ? { ...state, notice: action.notice } : state;
    case "failed":
      return { ...state, notice: action.notice, waiting: false, turns: action.forget ? [] : state.turns };
    case "stopped":
      return { ...state, notice: null, waiting: false };
    case "answered": {
      const { answer } = action;
      // The model may answer without searching again, for example about the homes being compared.
      const found: SearchState = answer.args
        ? { ...fresh(state, answer.args), stay: false, byHand: false, lead: answer.args.prefer, picks: answer.picks, trace: answer.trace, step: "push" }
        : { ...state, notice: null, waiting: false };
      const turn: Turn = { question: state.question, answer: answer.text, args: found.args, shown: answer.picks.map((p) => p.id) };
      return { ...found, answer: answer.text, turns: [...state.turns, turn].slice(-MAX_TURNS), scroll: scrollTo("results") };
    }
    case "sort": {
      const firstSort = state.firstSort ?? sortOf(state.args);
      return { ...settled(state), firstSort, resorted: action.sort !== firstSort, args: sortedBy(state.args, action.sort), trace: [], step: "replace", scroll: scrollTo("list") };
    }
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
