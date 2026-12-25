// The controls that stand both above the list and on the full-screen map.
import { useRef } from "react";
import type { Sort, Wish } from "~/domain/engine/index.ts";
import { ChevronIcon, FiltersIcon, RemoveIcon, SortIcon } from "~/ui/icons.tsx";
import { activeFilters, type ChipKey, filterLabel, MATTERS, SORTS, toggleWish, usualSort, wishName, without } from "./filters.ts";
import { useSearch, useWords } from "./SearchContext.tsx";
import { useKeptFocus } from "./useKeptFocus.ts";

/** The filters that are not preferences, which have switches of their own. */
export const firmFilters = (keys: ChipKey[]) => keys.filter((k) => k !== "prefer");

export function FiltersButton() {
  const { state, openFilters, lang } = useSearch();
  return (
    <button type="button" className="tool" data-filters="" onClick={() => openFilters()}>
      <FiltersIcon />
      {lang.words.filters.button}
      <i className="n">{firmFilters(activeFilters(state.args)).length || ""}</i>
    </button>
  );
}

export function SortMenu({ id }: { id?: string }) {
  const { state, results, dispatch } = useSearch();
  const { filters } = useWords();
  const { args } = state;
  return (
    <label className={`tool sort${results.sort === usualSort(args) ? "" : " on"}`}>
      <SortIcon />
      <span>
        {filters.sort}
        <b>{filters.sorts[results.sort]}</b>
      </span>
      <ChevronIcon className="v" />
      <select id={id} aria-label={filters.sortBy} value={results.sort} onChange={(e) => dispatch({ type: "sort", sort: e.target.value as Sort })}>
        {SORTS.filter((k) => k !== "best_fit" || args.prefer).map((k) => (
          <option key={k} value={k} disabled={k === "commute" && !args.commute_to}>
            {k === "commute" && !args.commute_to ? filters.needsCommute(filters.sorts[k]) : filters.sorts[k]}
          </option>
        ))}
      </select>
    </label>
  );
}

function Chip({ name, onRemove }: { name: ChipKey; onRemove(button: Element): void }) {
  const { state, lang } = useSearch();
  const label = filterLabel(name, state.args, lang);
  return (
    <button type="button" className="chip" data-k={name} aria-label={lang.words.filters.remove(label)} onClick={(e) => onRemove(e.currentTarget)}>
      {label}
      <RemoveIcon />
    </button>
  );
}

interface ChipsProps {
  id: string;
  className: string;
  keys: ChipKey[];
  /** More than this many fold into one button that opens the filters. */
  most?: number;
  clearAll?: boolean;
  /** What gets the focus once the last chip is gone. */
  fallback: string;
}
/** The filters in use. Select one to remove it. */
export function Chips({ id, className, keys, most = keys.length, clearAll, fallback }: ChipsProps) {
  const { state, filter, dispatch, openFilters } = useSearch();
  const { filters } = useWords();
  const box = useRef<HTMLDivElement>(null);
  const keepFocus = useKeptFocus(box, fallback);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would change the layout
    <div className={className} id={id} ref={box} role="group" aria-label={filters.active}>
      {keys.slice(0, most).map((k) => (
        <Chip
          key={k}
          name={k}
          onRemove={(button) => {
            keepFocus(button);
            filter(without(state.args, k));
          }}
        />
      ))}
      {keys.length > most && (
        <button type="button" className="chip" data-filters="" onClick={() => openFilters()}>
          {filters.more(keys.length - most)}
        </button>
      )}
      {clearAll && (
        <button
          type="button"
          className="link"
          data-clear=""
          onClick={(e) => {
            keepFocus(e.currentTarget);
            dispatch({ type: "clear" });
          }}
        >
          {filters.clearAll}
        </button>
      )}
    </div>
  );
}

/** "What matters most?": one switch for each wish, those of the last search first. */
export function Wishes({ className, labelledBy }: { className: string; labelledBy?: string }) {
  const { state, filter, lang } = useSearch();
  const { lead, args } = state;
  const first = Object.entries(lead ?? {})
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k as Wish)
    .filter((k) => MATTERS.includes(k));
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would change the layout
    <div className={`${className} matters`} role="group" aria-labelledby={labelledBy}>
      {[...first, ...MATTERS.filter((k) => !first.includes(k))].map((k) => (
        <button type="button" className="pill" key={k} data-m={k} aria-pressed={!!args.prefer?.[k]} onClick={() => filter(toggleWish(args, k))}>
          {wishName(k, lang)}
        </button>
      ))}
    </div>
  );
}
