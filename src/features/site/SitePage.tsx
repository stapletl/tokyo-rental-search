import type { ReactNode } from "react";
import { wordsIn } from "~/i18n/index.ts";
import { type PageName, startPath } from "~/i18n/locale.ts";
import { useLocale } from "~/i18n/useLocale.ts";
import { Early } from "~/ui/early.ts";
import { Footer } from "./Footer.tsx";
import { Logo } from "./Logo.tsx";
import { Byline } from "./Maker.tsx";
import { SiteLinks } from "./SiteLinks.tsx";

/** What the pages beside the search share: the header, the heading over the city, as on the start page, and the footer. */
export function SitePage({ name, heading, lead, children }: { name: PageName; heading: string; lead: string; children: ReactNode }) {
  const locale = useLocale();
  const { page, site } = wordsIn(locale);
  return (
    <div className={`site ${name}`}>
      <a className="skip" href="#content">
        {site.skip}
      </a>
      <nav aria-label={site.pages}>
        <div className="in">
          <div className="mark">
            <a id="brand" href={startPath(locale)} aria-label={page.brandLabel}>
              <Logo />
              {page.brand}
            </a>
            <Byline />
          </div>
          <SiteLinks />
        </div>
      </nav>
      <header className="band top">
        <div className="sky" />
        <div className="in">
          <h1>{heading}</h1>
          <p>{lead}</p>
        </div>
      </header>
      <main className="band" id="content">
        <div className="in">{children}</div>
      </main>
      <Footer />
      <Early />
    </div>
  );
}
