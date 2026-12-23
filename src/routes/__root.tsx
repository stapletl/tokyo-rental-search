import "@fontsource-variable/dm-sans/wght.css";
import latin from "@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?url";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { wordsIn } from "~/i18n/index.ts";
import { LOCALES, localeOf, startPath } from "~/i18n/locale.ts";
import { useLocale } from "~/i18n/useLocale.ts";
import "~/styles/index.css";

export const Route = createRootRoute({
  head: ({ matches }) => {
    const { pathname } = matches[matches.length - 1];
    const { title, description } = wordsIn(localeOf(pathname)).page;
    return {
      meta: [{ charSet: "utf-8" }, { name: "viewport", content: "width=device-width,initial-scale=1" }, { title }, { name: "description", content: description }],
      links: [
        { rel: "preload", href: latin, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
        ...LOCALES.map((hrefLang) => ({ rel: "alternate", hrefLang, href: startPath(hrefLang) })),
      ],
    };
  },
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
  return (
    <html lang={useLocale()}>
      <head>
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
