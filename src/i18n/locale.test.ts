import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { LOCALES, PAGES, pagePath, SITE, startPath } from "./locale.ts";

const inPublic = (file: string) => readFileSync(`public/${file}`, "utf8");

it("tells search engines about every page in each language", () => {
  const listed = [...inPublic("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address);
  const pages = LOCALES.flatMap((locale) => [startPath(locale), ...PAGES.map((page) => pagePath(page, locale))]);
  expect(listed.toSorted()).toEqual(pages.map((page) => SITE + page).toSorted());
  expect(inPublic("robots.txt")).toContain(`Sitemap: ${SITE}/sitemap.xml`);
});
