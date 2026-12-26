import { ReplyIcon } from "~/ui/icons.tsx";
import { useSearch } from "./SearchContext.tsx";

/**
 * How a typed search is going, in the page's own words. The model's are never shown, but what no filter covers is quoted from the request.
 * It stands above the results and over the full-screen map. The paragraph stays in the page, so that screen readers hear it change.
 */
export function Reply({ onMap = false }: { onMap?: boolean }) {
  const { state, stop, lang } = useSearch();
  const { assistant } = lang.words;
  const text = state.notice ?? (state.fromWords ? assistant.read(state.fromWords.uncovered) : "");
  return (
    <div className={`reply${state.waiting ? " wait" : ""}`} id={onMap ? "m-reply" : "reply"} hidden={!text}>
      <ReplyIcon className="spark" />
      <p id={onMap ? "m-say" : "say"} role="status" aria-live="polite">
        {text}
      </p>
      <button type="button" className="stop" data-stop="" onClick={stop}>
        {assistant.stop}
      </button>
    </div>
  );
}
