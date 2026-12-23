import type { Locale } from "./locale.ts";

const CHOICE = "language";
export function rememberLocale(locale: Locale) {
  try {
    localStorage.setItem(CHOICE, locale);
  } catch {} // storage can be switched off
}

/**
 * Runs in the head of the English start page, before anything is drawn, and sends browsers set to Japanese to /ja.
 * The start page is a file that is the same for everyone, so the server can't do this. A language chosen by hand counts
 * more than the browser's, and someone who comes from /ja asked for English, even where nothing can be remembered.
 */
export const TO_JAPANESE = `(function () {
  if (document.readyState !== "loading" || location.pathname !== "/") return;
  if (document.referrer.indexOf(location.origin + "/ja") === 0) return;
  var choice = null;
  try { choice = localStorage.getItem("${CHOICE}"); } catch (e) {}
  var first = (navigator.languages || [navigator.language]).map(function (l) { return l.slice(0, 2); }).filter(function (l) { return l === "ja" || l === "en"; })[0];
  if ((choice || first) === "ja") location.replace("/ja" + location.search + location.hash);
})()`;
