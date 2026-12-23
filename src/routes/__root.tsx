import "@fontsource-variable/dm-sans/wght.css";
import latin from "@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?url";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import "~/styles/index.css";

const TITLE = "Tokyo rental search demo";
const DESCRIPTION =
  "Describe the Tokyo home you want in your own words, and see matches on a map with floor plans, move-in costs and commute times. A prototype: all 1,500 homes are made up.";

export const Route = createRootRoute({
  head: () => ({
    meta: [{ charSet: "utf-8" }, { name: "viewport", content: "width=device-width,initial-scale=1" }, { title: TITLE }, { name: "description", content: DESCRIPTION }],
    links: [{ rel: "preload", href: latin, as: "font", type: "font/woff2", crossOrigin: "anonymous" }],
  }),
  component: Root,
  notFoundComponent: () => (
    <main className="band">
      <h1>There is nothing here</h1>
      <p>
        <a href="/">Go to the search</a>
      </p>
    </main>
  ),
});

function Root() {
  return (
    <html lang="en">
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
