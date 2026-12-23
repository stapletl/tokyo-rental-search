import { useSearch } from "~/features/search/SearchContext.tsx";

/** The homes picked to compare. It follows the card of the last one, and floats at the bottom of a phone. */
export function Tray() {
  const { state, openCompare, dispatch } = useSearch();
  const n = state.pinned.length;
  if (!n) return null;
  return (
    <div id="tray">
      <span id="t-text">{n === 1 ? "Pick one more" : `${n} homes`}</span>
      <button type="button" id="t-go" disabled={n < 2} onClick={openCompare}>
        Compare
      </button>
      <button type="button" id="t-clear" onClick={() => dispatch({ type: "unpin all" })}>
        Clear
      </button>
    </div>
  );
}
