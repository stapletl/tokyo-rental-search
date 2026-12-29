// A search lives in the address, so that it can be shared, bookmarked and reloaded.
import { type Engine, featureSpelled, type SearchArgs, TOOLS } from "~/domain/engine/index.ts";

const KNOWN = Object.keys(TOOLS[0].inputSchema.properties).filter((k) => k !== "limit");

/** Keeps the parts of an address that name a filter. Whether their values make sense is up to `usable`. */
export const readSearch = (raw: Record<string, unknown>): SearchArgs =>
  Object.fromEntries(
    Object.entries(raw)
      .filter(([k, v]) => KNOWN.includes(k) && v !== null && v !== undefined)
      .map(([k, v]) => [k, k === "features" && Array.isArray(v) ? v.map(featureSpelled) : v]),
  );

/** What a link can have beside the filters: the homes of a copied shortlist, or one home to open. The page takes both out of the address. */
export interface Shared {
  shortlist?: string;
  home?: string;
}
export const SHARED: readonly (keyof Shared)[] = ["shortlist", "home"];
const BETWEEN = ".";
export const shortlistOf = (ids: string[]): Shared => ({ shortlist: ids.join(BETWEEN) });
export const readShortlist = ({ shortlist }: Record<string, unknown>): string[] => (typeof shortlist === "string" ? [...new Set(shortlist.split(BETWEEN))] : []);
export const readHome = ({ home }: Record<string, unknown>): string | undefined => (typeof home === "string" ? home : undefined);
/** What an address of the search can hold. */
export const readAddress = (raw: Record<string, unknown>): SearchArgs & Shared => {
  const ids = readShortlist(raw);
  const home = readHome(raw);
  return { ...readSearch(raw), ...(ids.length ? shortlistOf(ids) : {}), ...(home ? { home } : {}) };
};

/** Addresses get cut off and edited. Whatever the engine refuses is left out, and the rest still works. */
export function usable(engine: Engine, args: SearchArgs): SearchArgs {
  const works = (a: SearchArgs) => {
    try {
      engine.match(a);
      return true;
    } catch {
      return false;
    }
  };
  if (works(args)) return args;
  let kept: SearchArgs = {};
  // Twice, because one filter can need another that comes after it.
  for (let round = 0; round < 2; round++)
    for (const [key, value] of Object.entries(args)) {
      const next = { ...kept, [key]: value };
      if (works(next)) kept = next;
    }
  return kept;
}
