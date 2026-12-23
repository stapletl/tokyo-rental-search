import { scrollBehavior } from "~/ui/motion.ts";
import { Finder } from "./Finder.tsx";
import { count } from "./format.ts";
import { useSearch } from "./SearchContext.tsx";

/**
 * Once something has been searched for, the big header gives way to one row, so that the homes come up the page.
 * The name brings it back.
 */
export function Header() {
  const { state, catalogue, dispatch } = useSearch();
  return (
    <>
      <nav>
        <div className="in">
          <button
            type="button"
            id="brand"
            aria-label="Tokyo rental search, back to the start page"
            onClick={() => {
              dispatch({ type: "home page" });
              scrollTo({ top: 0, behavior: scrollBehavior() });
            }}
          >
            Tokyo rental search
          </button>
          {!state.hero && <Finder />}
          <a href="#how">Sample data</a>
        </div>
      </nav>
      <header className="band top">
        <img className="sky" src="/skyline.svg" alt="" aria-hidden="true" />
        <div className="in">
          <h1>Describe the Tokyo home you want</h1>
          <p>Say it in your own words. Claude finds the matches.</p>
          {state.hero && <Finder />}
          <p className="note">Independent prototype. All {count(catalogue.listings.length)} homes are made up. Their spread, sizes and prices follow real leasing figures.</p>
        </div>
      </header>
    </>
  );
}
