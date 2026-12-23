import type { ReactNode } from "react";
import { about as english } from "~/i18n/en/About.tsx";
import { about as japanese } from "~/i18n/ja/About.tsx";
import { useSearch } from "./SearchContext.tsx";

const SOURCES = {
  stations: "https://github.com/Seo-4d696b75/station_database",
  roads: "https://github.com/gsi-cyberjapan/experimental_rdcl",
  tiles: "https://github.com/hfu/rdcl-vt",
};

/** What stands here in one language. The credits must name every source in each of them. */
export interface AboutText {
  sections: [title: string, text: string][];
  tools: Record<"search_listings" | "get_listing" | "compare_listings" | "list_options", string>;
  calls: string;
  Credits(links: typeof SOURCES): ReactNode;
}

/** How it works, and the credits, which the data licences ask for. */
export function Footer() {
  const { state, lang } = useSearch();
  const { trace, args } = state;
  const { sections, tools, calls: title, Credits } = lang.locale === "ja" ? japanese : english;
  const calls = trace.length ? trace : [["search_listings", args] as const];
  return (
    <footer className="band how" id="how">
      <div className="in">
        <div className="cols">
          {sections.map(([title, text]) => (
            <section key={title}>
              <h2>{title}</h2>
              <p>{text}</p>
            </section>
          ))}
        </div>
        <ul>
          {Object.entries(tools).map(([name, does]) => (
            <li key={name}>
              <b>{name}</b>
              {does}
            </li>
          ))}
        </ul>
        <details>
          <summary>{title}</summary>
          <pre id="trace">{calls.map(([name, input]) => `${name} ${JSON.stringify(input)}`).join("\n")}</pre>
        </details>
        <p className="s">
          <Credits {...SOURCES} />
        </p>
      </div>
    </footer>
  );
}
