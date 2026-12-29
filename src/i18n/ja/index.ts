import type { Currency } from "../currency.ts";
import type { Format } from "../en/format.ts";
import type { Words } from "../index.ts";
import { assistant } from "./assistant.ts";
import { brief } from "./brief.ts";
import { filters } from "./filters.ts";
import { formatIn } from "./format.ts";
import { homes } from "./homes.ts";
import { map } from "./map.ts";
import { page } from "./page.ts";
import { site } from "./site.ts";
import { plan, viewer } from "./viewer.ts";

export { namesFrom } from "./names.ts";

const wordsWith = (format: Format): Words => ({
  assistant,
  brief,
  filters: filters(format),
  format,
  homes: homes(format),
  map: map(format),
  page: page(format),
  plan,
  site,
  viewer,
});
export const words: Record<Currency, Words> = { yen: wordsWith(formatIn("yen")), usd: wordsWith(formatIn("usd")) };
