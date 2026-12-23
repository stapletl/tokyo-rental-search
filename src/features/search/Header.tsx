import { scrollBehavior } from "~/ui/motion.ts";
import { Finder } from "./Finder.tsx";
import { LanguageLink } from "./LanguageLink.tsx";
import { useSearch } from "./SearchContext.tsx";

/**
 * Once something has been searched for, the big header gives way to one row, so that the homes come up the page.
 * The name brings it back.
 */
export function Header() {
  const { state, catalogue, dispatch, lang } = useSearch();
  const { page } = lang.words;
  return (
    <>
      <nav>
        <div className="in">
          <button
            type="button"
            id="brand"
            aria-label={page.brandLabel}
            onClick={() => {
              dispatch({ type: "home page" });
              scrollTo({ top: 0, behavior: scrollBehavior() });
            }}
          >
            {page.brand}
          </button>
          {!state.hero && <Finder />}
          <div className="links">
            <a href="#how">{page.sampleData}</a>
            <LanguageLink />
          </div>
        </div>
      </nav>
      <header className="band top">
        <img className="sky" src="/skyline.svg" alt="" aria-hidden="true" />
        <div className="in">
          <h1>{page.heading}</h1>
          <p>{page.lead}</p>
          {state.hero && <Finder />}
          <p className="note">{page.prototype(catalogue.listings.length)}</p>
        </div>
      </header>
    </>
  );
}
