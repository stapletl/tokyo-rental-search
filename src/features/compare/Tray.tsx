import { useSearch } from "~/features/search/SearchContext.tsx";

/** The homes picked to compare. It follows the card of the last one, and floats at the bottom of a phone. */
export function Tray() {
  const { state, openCompare, dispatch, lang } = useSearch();
  const { compare } = lang.words.homes;
  const n = state.pinned.length;
  if (!n) return null;
  return (
    <div id="tray">
      <span id="t-text">{n === 1 ? compare.pickOne : compare.homes(n)}</span>
      <button type="button" id="t-go" disabled={n < 2} onClick={openCompare}>
        {compare.button}
      </button>
      <button type="button" id="t-clear" onClick={() => dispatch({ type: "unpin all" })}>
        {compare.clear}
      </button>
    </div>
  );
}
