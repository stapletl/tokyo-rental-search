import "@fontsource-variable/dm-sans/wght.css";
import latin from "@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?url";
import { createRootRoute, HeadContent, Outlet, Scripts, useRouterState } from "@tanstack/react-router";
import { MAKER } from "~/features/site/Maker.tsx";
import { wordsIn } from "~/i18n/index.ts";
import { LOCALES, type Locale, pageAt, pagePath, SITE, startPath } from "~/i18n/locale.ts";
import { useLocale } from "~/i18n/useLocale.ts";
import { HOLD_EARLY } from "~/ui/early.ts";
import { SET_THEME } from "~/ui/theme.ts";
import "~/styles/index.css";

export const Route = createRootRoute({
  head: () => ({
    meta: [{ charSet: "utf-8" }, { name: "viewport", content: "width=device-width,initial-scale=1" }],
    links: [
      { rel: "preload", href: latin, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
      // Both drawn by scripts/icon/draw.mts
      { rel: "icon", href: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
    scripts: [{ children: SET_THEME }, { children: HOLD_EARLY }],
  }),
  component: Root,
  notFoundComponent: NotFound,
});

function NotFound() {
  const locale = useLocale();
  const { page } = wordsIn(locale);
  return (
    <main className="band">
      <h1>{page.notFound}</h1>
      <p>
        <a href={startPath(locale)}>{page.toSearch}</a>
      </p>
    </main>
  );
}

function Root() {
  const locale = useLocale();
  const name = useRouterState({ select: (s) => pageAt(s.location.pathname) });
  const { page, site } = wordsIn(locale);
  const { title, description } = name ? site[name] : page;
  const addressIn = (other: Locale) => SITE + (name ? pagePath(name, other) : startPath(other));
  return (
    // The script in the head may have put the chosen theme on it, which the server knows nothing of.
    <html lang={locale} suppressHydrationWarning>
      <head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta name="author" content={MAKER.name} />
        {/* For search engines: one address for each page, so that they don't list every search on its own, and the same page in each language */}
        <link rel="canonical" href={addressIn(locale)} />
        {LOCALES.map((other) => (
          <link key={other} rel="alternate" hrefLang={other} href={addressIn(other)} />
        ))}
        <link rel="alternate" hrefLang="x-default" href={addressIn("en")} />
        {/* What chat apps show with a link. There is no og:url: it would send every shared search to the start page. */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content={page.brand} />
        <meta property="og:locale" content={locale === "ja" ? "ja_JP" : "en_US"} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        {/* Drawn by scripts/icon/share.mts */}
        <meta property="og:image" content={`${SITE}/share-${locale}.jpg`} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content={page.share.picture} />
        <meta name="twitter:card" content="summary_large_image" />
        {/* The bar beside it in Discord. Some phones also colour the browser's toolbar with it. */}
        <meta name="theme-color" content="#ff5c0a" />
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
