import "@fontsource-variable/dm-sans/wght.css";
import latin from "@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?url";
import { createRootRoute, HeadContent, Outlet, Scripts, useRouterState } from "@tanstack/react-router";
import { wordsIn } from "~/i18n/index.ts";
import { LOCALES, pageAt, pagePath, startPath } from "~/i18n/locale.ts";
import { useLocale } from "~/i18n/useLocale.ts";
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
  return (
    <html lang={locale}>
      <head>
        <title>{title}</title>
        <meta name="description" content={description} />
        {LOCALES.map((other) => (
          <link key={other} rel="alternate" hrefLang={other} href={name ? pagePath(name, other) : startPath(other)} />
        ))}
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
