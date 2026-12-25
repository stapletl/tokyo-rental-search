import { Logo } from "~/features/site/Logo.tsx";
import { Byline } from "~/features/site/Maker.tsx";
import { SiteLinks } from "~/features/site/SiteLinks.tsx";
import { scrollBehavior } from "~/ui/motion.ts";
import { Finder } from "./Finder.tsx";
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
          <div className="mark">
            <button
              type="button"
              id="brand"
              aria-label={page.brandLabel}
              onClick={() => {
                dispatch({ type: "home page" });
                scrollTo({ top: 0, behavior: scrollBehavior() });
              }}
            >
              <Logo />
              {page.brand}
            </button>
            <Byline />
          </div>
          {!state.hero && <Finder />}
          <SiteLinks />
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
