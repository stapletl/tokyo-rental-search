import { type FormEvent, useEffect, useRef, useState } from "react";
import { SearchIcon } from "~/ui/icons.tsx";
import { useSearch } from "./SearchContext.tsx";

/** The search box and its examples. In the slim header the examples wait under the box until something is typed. */
export function Finder() {
  const { state, dispatch, ask, lang } = useSearch();
  const { page } = lang.words;
  const [text, setText] = useState(state.question);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setText(state.question), [state.question]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const question = text.trim();
    if (!question) return box.current?.focus();
    box.current?.blur();
    ask(question);
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only watches the keyboard and focus of the fields inside
    <div id="finder" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <form id="ask" onSubmit={submit}>
        <textarea
          id="q"
          ref={box}
          aria-label={page.question}
          placeholder={page.question}
          maxLength={600}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(!e.target.value.trim());
          }}
          onFocus={(e) => {
            setOpen(true);
            // The box starts with an example in it: select it on the first tap, so typing replaces it.
            const field = e.currentTarget;
            if (text === state.question || page.examples.some((x) => x.question === text)) setTimeout(() => document.activeElement === field && field.select());
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            submit();
          }}
        />
        {/* Marked as busy, not switched off: a button that is switched off loses the keyboard's place. */}
        <button type="submit" id="go" aria-label={page.search} aria-disabled={state.waiting}>
          <SearchIcon size={24} />
        </button>
      </form>
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would change the layout */}
      <div className={`eg row${open ? " open" : ""}`} id="eg" role="group" aria-label={page.examplesLabel} data-or={page.orTry} data-try={page.try}>
        {page.examples.map(({ name, question }, i) => (
          <button
            type="button"
            key={name}
            data-i={i}
            onMouseDown={(e) => !state.hero && e.preventDefault()}
            onClick={() => {
              box.current?.blur();
              setOpen(false);
              setText(question);
              dispatch({ type: "example", index: i, question });
            }}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
