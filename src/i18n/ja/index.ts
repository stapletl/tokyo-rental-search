import type { Words } from "../index.ts";
import { assistant } from "./assistant.ts";
import { filters } from "./filters.ts";
import { format } from "./format.ts";
import { homes } from "./homes.ts";
import { map } from "./map.ts";
import { page } from "./page.ts";
import { site } from "./site.ts";
import { plan, viewer } from "./viewer.ts";

export { namesFrom } from "./names.ts";
export const words: Words = { assistant, filters, format, homes, map, page, plan, site, viewer };
