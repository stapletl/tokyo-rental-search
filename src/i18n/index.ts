// Everything the page says, in one language. The words are in en/ and ja/. A string that is missing in Japanese is a type error.
import type { Engine } from "~/domain/engine/index.ts";
import * as en from "./en/index.ts";
import * as ja from "./ja/index.ts";
import type { Locale } from "./locale.ts";

export type Words = typeof en.words;
/** Names for the page, by the names in the data. */
export interface Names {
  /** On its own, as on the map and in a field. */
  station(name: string): string;
  /** Where a sentence needs it to be clear that this is a station. */
  stop(name: string): string;
  line(name: string): string;
  /** A region, a ward or a city. */
  area(name: string): string;
  /** The same as part of an address. */
  address(ward: string): string;
  building(name: string): string;
}
export interface Lang {
  locale: Locale;
  words: Words;
  names: Names;
}

export function languageFor(locale: Locale, engine: Engine): Lang {
  return locale === "ja" ? { locale, words: ja.words, names: ja.namesFrom(engine.japanese) } : { locale, words: en.words, names: en.names };
}
/** The words alone, for the few places without a search engine. */
export const wordsIn = (locale: Locale): Words => (locale === "ja" ? ja.words : en.words);
