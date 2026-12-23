import { useEffect, useRef, useState } from "react";
import { ReplyIcon } from "~/ui/icons.tsx";
import { useSearch } from "./SearchContext.tsx";

function useReply() {
  const { state, stop, lang } = useSearch();
  const text = state.notice ?? state.answer;
  return { text, waiting: state.waiting, stop, words: lang.words.assistant };
}

/** The model's answer above the results. The paragraph stays in the page, so that screen readers hear it change. */
export function Reply() {
  const { text, waiting, stop, words: said } = useReply();
  return (
    <div className={`reply${waiting ? " wait" : ""}`} id="reply" hidden={!text}>
      <ReplyIcon className="spark" />
      <p id="say" role="status" aria-live="polite">
        {text}
      </p>
      <button type="button" className="stop" data-stop="" onClick={stop}>
        {said.stop}
      </button>
    </div>
  );
}

/** The same over the full-screen map, cut to a few lines until it is opened. */
export function MapReply() {
  const { text, waiting, stop, words: said } = useReply();
  const words = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another answer starts folded
  useEffect(() => setOpen(false), [text]);
  useEffect(() => {
    const p = words.current;
    if (!p) return;
    const watch = new ResizeObserver(() => setCut(p.scrollHeight > p.clientHeight + 2));
    watch.observe(p);
    return () => watch.disconnect();
  }, []);
  return (
    <div className={`reply${waiting ? " wait" : ""}${open ? " open" : ""}`} id="m-reply" hidden={!text}>
      <ReplyIcon className="spark" />
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: "Show all" does the same for the keyboard */}
      <p id="m-say" role="status" ref={words} onClick={() => setOpen(!open)}>
        {text}
      </p>
      <button type="button" className="link" id="m-all" hidden={open || !cut} onClick={() => setOpen(true)}>
        {said.showAll}
      </button>
      <button type="button" className="stop" data-stop="" onClick={stop}>
        {said.stop}
      </button>
    </div>
  );
}
