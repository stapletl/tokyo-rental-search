import { useEffect, useRef, useState } from "react";
import { FiltersButton, SortMenu } from "./Controls.tsx";
import { useSearch } from "./SearchContext.tsx";

/** How many homes there are, with the filters and the order. It stays on screen while the list scrolls. */
export function ResultsBar() {
  const { heading } = useSearch().results;
  const mark = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0));
    if (mark.current) watch.observe(mark.current);
    return () => watch.disconnect();
  }, []);
  return (
    <>
      <i id="mark" ref={mark} />
      <div className={`bar${stuck ? " stuck" : ""}`} id="results">
        <h2 id="count">
          {heading.text}
          {heading.of && (
            <>
              {" "}
              <small>{heading.of}</small>
            </>
          )}
        </h2>
        <div className="ctl" id="tools">
          <FiltersButton />
          <SortMenu id="sort" />
        </div>
      </div>
    </>
  );
}
