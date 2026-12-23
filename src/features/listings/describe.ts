// What a home is, in the words the cards and the details use.
import type { HomeType, Listing, Reason, Summary } from "~/domain/engine/index.ts";
import { isDrawback } from "~/domain/engine/index.ts";
import type { Way } from "~/features/search/results.ts";
import type { Lang } from "~/i18n/index.ts";

/** `full` has room for longer words. */
export function tagsOf(home: Summary, { homes }: Lang["words"], full = false): string[] {
  const parking = home.parking !== "none" && home.parking_fee ? homes.parkingFee(home.parking_fee, full) : homes.parking[home.parking];
  return [homes.pets[home.pets][full ? "full" : "card"], home.furnished ? homes.furnished : "", parking].filter(Boolean);
}

export const layoutName = (home: Pick<Listing, "bedrooms" | "layout">, { homes }: Lang["words"]) => homes.layout(home).join("");

/** Something said about a home. Drawbacks are marked differently. */
export interface Fact {
  text: string;
  drawback?: boolean;
}
/** The engine's reasons and the ways to get about, less what is said elsewhere on the card. */
export function reasonsFor(reasons: Reason[], ways: Way[], { words, names }: Lang, why?: string): Fact[] {
  const facts = (list: Reason[]) => list.map((r): Fact => ({ text: words.homes.reason(r, names), drawback: isDrawback(r) }));
  const routes = (list: Way[]) => list.map((w): Fact => ({ text: words.homes.way(w, names) }));
  if (!why) return [...facts(reasons.filter((r) => r.kind !== "commute")), ...routes(ways)];
  // The model's own reason leads. Next to it stand only the drawbacks, and times it did not mention.
  const mentions = ({ minutes }: Way) => new RegExp(`(?<!\\d)${minutes}(?:[ -]?min| ?分)`).test(why);
  return [...facts(reasons.filter(isDrawback)), ...routes(ways.filter((w) => !mentions(w)))];
}

export const isHouse = (type: HomeType | string) => type === "house";
export const hasFeature = (home: Pick<Listing, "features">, feature: string) => home.features.includes(feature);
export const furnitureNote = (home: Listing, { homes }: Lang["words"]) => homes.furnitureNote[home.furnished ? "furnished" : "empty"];
