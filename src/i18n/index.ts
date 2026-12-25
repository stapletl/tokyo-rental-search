// Everything the page says, in one language. The words are in en/ and ja/. A string that is missing in Japanese is a type error.
import type { Engine } from "~/domain/engine/index.ts";
import type { Currency } from "./currency.ts";
import * as en from "./en/index.ts";
import * as ja from "./ja/index.ts";
import type { Locale } from "./locale.ts";

export type Words = en.Words;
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
  /** What the words give amounts in. The filters and the data stay in yen. */
  currency: Currency;
  words: Words;
  names: Names;
}

/** The words alone, for the few places without a search engine. The same object each time. */
export const wordsIn = (locale: Locale, currency: Currency = "yen"): Words => (locale === "ja" ? ja.words : en.words)[currency];
export function languageFor(locale: Locale, engine: Engine, currency: Currency = "yen"): Lang {
  return { locale, currency, words: wordsIn(locale, currency), names: locale === "ja" ? ja.namesFrom(engine.japanese) : en.names };
}
