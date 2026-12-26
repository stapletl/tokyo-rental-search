import { type Currency, toDollars } from "../currency.ts";
import type { Format } from "../en/format.ts";

const count = (n: number) => n.toLocaleString("ja-JP");
const yen = (n: number) => `${count(Math.round(n))}円`;
const man = (n: number) => `${count(+(n / 10_000).toFixed(1))}万`;
const dollars = (n: number) => `${count(toDollars(n))}ドル`;

const money: Record<Currency, Pick<Format, "exact" | "price" | "pin">> = {
  yen: {
    exact: yen,
    // Homes and filters go in steps of 1,000 yen. Anything finer is given in full, so that nothing is rounded.
    price: (n) => (n >= 10_000 && n % 1000 === 0 ? `${man(n)}円` : yen(n)),
    pin: man,
  },
  usd: { exact: dollars, price: dollars, pin: (n) => `$${count(toDollars(n))}` },
};

export const format: Omit<Format, "exact" | "price" | "pin"> = {
  count,
  size: (m2) => `${m2}㎡`,
  minutes: (n) => `${n}分`,
  duration: (m) => (m < 60 ? `${m}分` : `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ""}`),
  date(date) {
    const [y, m, d] = date.split("-").map(Number);
    return `${y}年${m}月${d}日`;
  },
  day(date) {
    const [, m, d] = date.split("-").map(Number);
    return `${m}月${d}日`;
  },
  sentence: (text) => `${text}。`,
};
export const formatIn = (currency: Currency): Format => ({ ...format, ...money[currency] });

/** The station sign's own way: 渋谷 as 渋谷駅, with a line in brackets left at the end. */
export const eki = (name: string) => name.replace(/(?=（|$)/, "駅");
