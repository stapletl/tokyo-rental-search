import type { ReactNode } from "react";
import { Credits as English } from "~/i18n/en/Credits.tsx";
import { wordsIn } from "~/i18n/index.ts";
import { Credits as Japanese } from "~/i18n/ja/Credits.tsx";
import { pagePath } from "~/i18n/locale.ts";
import { useLocale } from "~/i18n/useLocale.ts";
import { MAKER, MakerLinks } from "./Maker.tsx";

const SOURCES = {
  stations: "https://github.com/Seo-4d696b75/station_database",
  roads: "https://github.com/gsi-cyberjapan/experimental_rdcl",
  tiles: "https://github.com/hfu/rdcl-vt",
};
/** The credits in one language. They must name every source in each of them. */
export type CreditsText = (links: typeof SOURCES) => ReactNode;

/** On every page: who built this, what it is, where to read more, and the credits, which the data licences ask for. */
export function Footer({ children }: { children?: ReactNode }) {
  const locale = useLocale();
  const { site } = wordsIn(locale);
  const Credits = locale === "ja" ? Japanese : English;
  return (
    <footer className="band how" id="how">
      <div className="in">
        <p className="lead">
          <span>
            {site.builtBy}
            <b lang="en">{MAKER.name}</b>
          </span>
          <span className="links-to">
            <MakerLinks />
          </span>
        </p>
        <p className="lead">
          {site.footer} <a href={pagePath("about", locale)}>{site.aboutLong}</a> <a href={pagePath("staff", locale)}>{site.staffLong}</a>
        </p>
        {children}
        <p className="s">
          <Credits {...SOURCES} />
        </p>
      </div>
    </footer>
  );
}
