import { useRouterState } from "@tanstack/react-router";
import type { MouseEventHandler } from "react";
import { rememberLocale } from "~/i18n/choice.ts";
import { wordsIn } from "~/i18n/index.ts";
import { inOtherLanguage, localeOf, otherLocale, PAGES, pageAt, pagePath } from "~/i18n/locale.ts";

/**
 * The links at the top of every page. They load the next page afresh: the map and the 3D view, which React does not
 * draw, get their words once, when they start.
 */
export function SiteLinks({ onLanguage }: { onLanguage?: MouseEventHandler }) {
  const { pathname, searchStr } = useRouterState({ select: (s) => s.location });
  const locale = localeOf(pathname);
  const other = otherLocale(locale);
  const { page, site } = wordsIn(locale);
  return (
    <div className="links">
      {PAGES.map((name) => (
        <a key={name} className={name} href={pagePath(name, locale)} aria-current={pageAt(pathname) === name ? "page" : undefined}>
          {site[name].link}
        </a>
      ))}
      <a
        id="lang"
        href={inOtherLanguage(pathname) + searchStr}
        lang={other}
        hrefLang={other}
        onClick={(e) => {
          rememberLocale(other);
          onLanguage?.(e);
        }}
      >
        {page.switchTo}
      </a>
    </div>
  );
}
