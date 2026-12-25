// Light or dark. Until someone chooses, the page follows the system. The colours are `light-dark()` in the style sheets, and
// `data-theme` on the page picks one of the two. Pictures with a dark version of their own go by it as well.
import { useSyncExternalStore } from "react";
import { keptChoice } from "./choice.ts";

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

const KEY = "theme";
const DARK = "(prefers-color-scheme: dark)";
/** Runs in the head of every page, before anything is drawn, so that no page flashes in the other theme first. */
export const SET_THEME = `try {
  var theme = localStorage.getItem("${KEY}");
  if (${JSON.stringify(THEMES)}.indexOf(theme) >= 0) document.documentElement.dataset.theme = theme;
} catch (e) {}`;

const chosen = keptChoice(KEY, THEMES);
// Before anyone else hears of it, so that they find the page in its new colours.
chosen.watch(() => {
  const theme = chosen.get();
  if (theme) document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
});

export const themeNow = (): Theme => chosen.get() ?? (matchMedia(DARK).matches ? "dark" : "light");
export function onThemeChange(changed: () => void) {
  const system = matchMedia(DARK);
  system.addEventListener("change", changed);
  const unwatch = chosen.watch(changed);
  return () => {
    system.removeEventListener("change", changed);
    unwatch();
  };
}
/** What the settings offer. "auto" is the system's theme, as before anyone has chosen, so it is not kept. */
export const THEME_CHOICES = ["auto", ...THEMES] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];
export const chooseTheme = (choice: ThemeChoice) => chosen.set(choice === "auto" ? null : choice);
export const useThemeChoice = () =>
  useSyncExternalStore<ThemeChoice>(
    chosen.watch,
    () => chosen.get() ?? "auto",
    () => "auto",
  );
