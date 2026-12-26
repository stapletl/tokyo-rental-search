import { type Currency, toDollars } from "../currency.ts";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const count = (n: number) => n.toLocaleString("en-US");
const yen = (n: number) => `¥${count(Math.round(n))}`;
const dollars = (n: number) => `$${count(toDollars(n))}`;

/** Every amount is given in yen, whatever it is shown in. */
interface Money {
  /** In full, as in a bill. */
  exact(yen: number): string;
  /** A price people compare. In Japanese these are given in units of 10,000 yen. */
  price(yen: number): string;
  /** On a pin of the map. */
  pin(yen: number): string;
}
const money: Record<Currency, Money> = {
  yen: { exact: yen, price: yen, pin: (n) => `¥${Math.round(n / 1000)}k` },
  usd: { exact: dollars, price: dollars, pin: dollars },
};

/** Figures that are the same in every currency. */
export const format = {
  count,
  size: (m2: number | string) => `${m2} m²`,
  minutes: (n: number) => `${n} min`,
  duration: (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`),
  /** "2027-01-15" as "15 January 2027". */
  date(date: string) {
    const [y, m, d] = date.split("-").map(Number);
    return `${d} ${MONTHS[m - 1]} ${y}`;
  },
  /** The same without the year. */
  day(date: string) {
    const [, m, d] = date.split("-").map(Number);
    return `${d} ${MONTHS[m - 1].slice(0, 3)}`;
  },
  sentence: (text: string) => `${text}.`,
};
export type Format = typeof format & Money;
export const formatIn = (currency: Currency): Format => ({ ...format, ...money[currency] });

export const plural = (n: number, word: string) => `${count(n)} ${word}${n === 1 ? "" : "s"}`;
export const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
export const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
