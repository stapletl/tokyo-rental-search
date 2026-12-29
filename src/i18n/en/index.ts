import type { Currency } from "../currency.ts";
import type { Names } from "../index.ts";
import { assistant } from "./assistant.ts";
import { brief } from "./brief.ts";
import { filters } from "./filters.ts";
import { type Format, formatIn } from "./format.ts";
import { homes } from "./homes.ts";
import { map } from "./map.ts";
import { page } from "./page.ts";
import { site } from "./site.ts";
import { plan, viewer } from "./viewer.ts";

const wordsWith = (format: Format) => ({ assistant, brief, filters: filters(format), format, homes: homes(format), map: map(format), page: page(format), plan, site, viewer });
export type Words = ReturnType<typeof wordsWith>;
export const words: Record<Currency, Words> = { yen: wordsWith(formatIn("yen")), usd: wordsWith(formatIn("usd")) };

const itself = (name: string) => name;
export const names: Names = {
  station: itself,
  stop: (name) => (name === "Tokyo" ? "Tokyo Station" : name),
  line: itself,
  area: itself,
  /** "Yokohama Kohoku" as "Kohoku Ward, Yokohama". */
  address: (ward) => ward.replace(/^(Yokohama|Kawasaki|Saitama|Chiba) (\w+)$/, "$2 Ward, $1"),
  building: itself,
};
