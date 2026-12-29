import { useRef } from "react";
import { AskStaff } from "~/features/brief/BriefDialog.tsx";
import { without } from "./filters.ts";
import { useSearch } from "./SearchContext.tsx";
import { useKeptFocus } from "./useKeptFocus.ts";

/** When little or nothing matches: which filter to drop, and how many homes that would bring. */
export function Loosen() {
  const { state, results, filter, dispatch, lang } = useSearch();
  const { page, filters } = lang.words;
  const { loosen, passed } = results;
  const box = useRef<HTMLDivElement>(null);
  const keepFocus = useKeptFocus(box, ".ctl [data-filters]");
  const shown = loosen.length > 0 || !passed;
  return (
    <div id="loose">
      {shown && (
        <>
          <p>{!loosen.length ? page.loosen.hopeless : passed ? page.loosen.few : page.loosen.none}</p>
          <div ref={box}>
            {loosen.map(({ key, label, homes }) => (
              <button
                type="button"
                key={key}
                data-k={key}
                onClick={(e) => {
                  keepFocus(e.currentTarget);
                  filter(without(state.args, key));
                }}
              >
                {label}
                <span>{homes}</span>
              </button>
            ))}
            {!loosen.length && (
              <button
                type="button"
                data-clear=""
                onClick={(e) => {
                  keepFocus(e.currentTarget);
                  dispatch({ type: "clear" });
                }}
              >
                {filters.clearFilters}
              </button>
            )}
          </div>
          {!passed && <AskStaff />}
        </>
      )}
    </div>
  );
}
