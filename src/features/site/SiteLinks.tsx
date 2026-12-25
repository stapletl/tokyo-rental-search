import { useRouterState } from "@tanstack/react-router";
import { wordsIn } from "~/i18n/index.ts";
import { localeOf, PAGES, pageAt, pagePath } from "~/i18n/locale.ts";
import { Settings } from "./Settings.tsx";

/**
 * The links at the top of every page, and the settings. The links load the next page afresh: the map and the 3D view, which React does not
 * draw, get their words once, when they start.
 */
export function SiteLinks() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const locale = localeOf(pathname);
  const { site } = wordsIn(locale);
  return (
    <div className="links">
      {PAGES.map((name) => (
        <a key={name} className={name} href={pagePath(name, locale)} aria-current={pageAt(pathname) === name ? "page" : undefined}>
          {site[name].link}
        </a>
      ))}
      <Settings />
    </div>
  );
}
