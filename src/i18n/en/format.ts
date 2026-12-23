const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const count = (n: number) => n.toLocaleString("en-US");
const yen = (n: number) => `¥${count(Math.round(n))}`;

export const format = {
  count,
  /** To the yen, as in a bill. */
  yen,
  /** A price people compare. In Japanese these are given in units of 10,000. */
  price: yen,
  /** On a pin of the map. */
  pin: (n: number) => `¥${Math.round(n / 1000)}k`,
  size: (m2: number | string) => `${m2} m²`,
  minutes: (n: number) => `${n} min`,
  duration: (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`),
  /** "2027-01-15" as "15 January 2027". */
  date(date: string) {
    const [y, m, d] = date.split("-").map(Number);
    return `${d} ${MONTHS[m - 1]} ${y}`;
  },
  sentence: (text: string) => `${text}.`,
};

export const plural = (n: number, word: string) => `${count(n)} ${word}${n === 1 ? "" : "s"}`;
export const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
export const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
