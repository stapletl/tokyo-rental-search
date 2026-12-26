import type { HomeType, Vibe, Wish } from "./types.ts";

/** Wishes about the home itself, next to the vibes of its surroundings. */
export const HOME_WISHES: Wish[] = ["cheap", "spacious", "view", "new", "short_commute", "short_walk"];

/** Vibes measured by the time to the closest area known for them, and what to call that area. */
export const PLACE_NOUN: Partial<Record<Wish, string>> = {
  nightlife: "nightlife",
  cafes: "cafés",
  green: "parks",
  shopping: "shops",
  "old-town": "old town",
  international: "international area",
};

export const HOME_TYPES: Record<HomeType, string> = {
  concrete: "apartment in a concrete building",
  wood: "apartment in a small wood or light-steel building",
  house: "house",
};

/** The one feature about what can be seen from the windows. */
export const WATER_VIEW = "sea or river view";

/** Every surrounding worth describing. */
export const AROUND = ["quiet", "riverside", ...Object.keys(PLACE_NOUN)] as Vibe[];

/** Compares names however they are written: "Meguro-ku", "Meguro Ward" and "meguro" are one. */
export const plain = (s: unknown) =>
  String(s)
    .normalize("NFD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(station|sta|ward|city)\b\.?/g, "")
    .replace(/-(ku|shi)\b/g, "")
    .replace(/[^a-z0-9\u3040-\u9fff]/g, "");

export const isJapanese = (text: string) => /[\u3040-\u30ff\u4e00-\u9fff]/.test(text);

/** The same for Japanese names: full-width letters, spaces and the three ways to write "ga" (霞ヶ関, 霞ケ関, 霞が関) are one. */
export const plainJapanese = (text: string) =>
  text
    .normalize("NFKC")
    .replace(/\s/g, "")
    .replace(/[ヶケ]/g, "が");

/** A feature in the data's own spelling. Links shared up to December 2026 say "fibre internet", and so do people. */
export const featureSpelled = <T>(name: T) => (typeof name === "string" ? name.replace(/\bfibre\b/i, "fiber") : name) as T;

/** An error whose message a person or a model can act on. */
export function fail(message: string): never {
  throw new Error(message);
}
