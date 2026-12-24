import type { Names } from "../index.ts";
import { assistant } from "./assistant.ts";
import { filters } from "./filters.ts";
import { format } from "./format.ts";
import { homes } from "./homes.ts";
import { map } from "./map.ts";
import { page } from "./page.ts";
import { site } from "./site.ts";
import { plan, viewer } from "./viewer.ts";

export const words = { assistant, filters, format, homes, map, page, plan, site, viewer };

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
