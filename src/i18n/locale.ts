// The language is part of the address: English at / and /search, Japanese at /ja and /ja/search.
export const LOCALES = ["en", "ja"] as const;
export type Locale = (typeof LOCALES)[number];
/** What each is called, in the language itself. */
export const LANGUAGES: Record<Locale, string> = { en: "English", ja: "日本語" };

/** Where the site is. Search engines and chat apps need the whole address of a page or picture. */
export const SITE = "https://tokyo-rental-search.loganstapleton.workers.dev";

export const localeOf = (pathname: string): Locale => (/^\/ja(\/|$)/.test(pathname) ? "ja" : "en");
export const startPath = (locale: Locale) => (locale === "ja" ? "/ja" : "/");
export const searchPath = (locale: Locale) => (locale === "ja" ? "/ja/search" : "/search");

/** The pages beside the search. Each has the same address in both languages, after /ja in Japanese. */
export const PAGES = ["staff", "about"] as const;
export type PageName = (typeof PAGES)[number];
export const pagePath = (page: PageName, locale: Locale) => `${locale === "ja" ? "/ja" : ""}/${page}`;
/** Which of them this is, or null for the search. */
export const pageAt = (pathname: string): PageName | null => PAGES.find((page) => pathname.replace(/^\/ja(?=\/)/, "").replace(/\/$/, "") === `/${page}`) ?? null;

/** The same page in the other language. */
export const inOtherLanguage = (pathname: string) => {
  const path = pathname.replace(/^\/ja(?=\/|$)/, "") || "/";
  return localeOf(pathname) === "ja" ? path : path === "/" ? "/ja" : `/ja${path}`;
};
