// The language is part of the address: English at / and /search, Japanese at /ja and /ja/search.
export const LOCALES = ["en", "ja"] as const;
export type Locale = (typeof LOCALES)[number];

export const localeOf = (pathname: string): Locale => (/^\/ja(\/|$)/.test(pathname) ? "ja" : "en");
export const startPath = (locale: Locale) => (locale === "ja" ? "/ja" : "/");
export const searchPath = (locale: Locale) => (locale === "ja" ? "/ja/search" : "/search");

export const otherLocale = (locale: Locale): Locale => (locale === "ja" ? "en" : "ja");
/** The same page in the other language. */
export const inOtherLanguage = (pathname: string) => {
  const path = pathname.replace(/^\/ja(?=\/|$)/, "") || "/";
  return localeOf(pathname) === "ja" ? path : path === "/" ? "/ja" : `/ja${path}`;
};
