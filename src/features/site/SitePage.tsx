import type { ReactNode } from "react";
import { wordsIn } from "~/i18n/index.ts";
import { type PageName, startPath } from "~/i18n/locale.ts";
import { useLocale } from "~/i18n/useLocale.ts";
import { Footer } from "./Footer.tsx";
import { SiteLinks } from "./SiteLinks.tsx";

/** What the pages beside the search share: the header, the heading and the footer. */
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
          <a id="brand" href={startPath(locale)} aria-label={page.brandLabel}>
            {page.brand}
          </a>
          <SiteLinks />
        </div>
      </nav>
      <main className="band" id="content">
        <div className="in">
          <header>
            <h1>{heading}</h1>
            <p>{lead}</p>
          </header>
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
}
