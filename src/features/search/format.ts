import type { Listing } from "~/domain/engine/index.ts";

export const yen = (n: number) => `¥${Math.round(n).toLocaleString("en-US")}`;
export const count = (n: number) => n.toLocaleString("en-US");
export const plural = (n: number, word: string) => `${count(n)} ${word}${n === 1 ? "" : "s"}`;
export const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
export const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
export const duration = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2027-01-15" as "15 January 2027". */
export function longDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export const stationName = (name: string) => (name === "Tokyo" ? "Tokyo Station" : name);
/** "Yokohama Kohoku" as "Kohoku Ward, Yokohama". */
export const areaName = (area: string) => area.replace(/^(Yokohama|Kawasaki|Saitama|Chiba) (\w+)$/, "$2 Ward, $1");
export const layoutName = (home: Pick<Listing, "bedrooms" | "layout">) => (home.bedrooms ? `${home.bedrooms} bed (${home.layout})` : `Studio (${home.layout})`);
/** Reasons that count against a home are marked differently. */
export const isDrawback = (reason: string) => /^not |^fairly/.test(reason);

export function join(names: (string | number)[]) {
  return names.length > 3 ? `${names[0]} and ${names.length - 1} more` : names.join(" or ");
}
