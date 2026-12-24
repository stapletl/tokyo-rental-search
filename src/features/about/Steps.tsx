import type { ReactNode } from "react";
import { Figure, type Kind } from "~/features/site/Diagram.tsx";
import { SearchIcon } from "~/ui/icons.tsx";
import type { AboutWords } from "./AboutPage.tsx";
import { CHECK, GAUGE, HOUSE, SPARK, TALK } from "./icons.tsx";

/** Where each step happens, and whether the AI or the search engine does it. */
const STEPS: [place: "browser" | "server" | "ai", icon: ReactNode, kind?: Kind][] = [
  ["browser", TALK],
  ["server", GAUGE],
  ["ai", SPARK, "ai"],
  ["server", CHECK],
  ["browser", <SearchIcon key="search" />, "engine"],
  ["browser", HOUSE],
];
/** The step that can send the search back to the one before. */
const CHECKED = 3;

/** A typed search, step by step. */
export function Steps({ words: { places, steps, again, caption } }: { words: AboutWords["search"] }) {
  return (
    <Figure caption={caption}>
      <ol className="chain">
        {STEPS.map(([place, icon, kind], i) => (
          <li key={steps[i]}>
            <div className={`step ${kind ?? ""}`}>
              {icon}
              <b>{steps[i]}</b>
              <small>{places[place]}</small>
            </div>
            {i === CHECKED && <p className="again">{again}</p>}
          </li>
        ))}
      </ol>
    </Figure>
  );
}
