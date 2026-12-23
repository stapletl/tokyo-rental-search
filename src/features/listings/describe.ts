// What a home is, in the words the cards and the details use.
import type { HomeType, Layout, Listing, MoveIn, Summary } from "~/domain/engine/index.ts";
import { plural, yen } from "~/features/search/format.ts";

const PETS: Record<Listing["pets"], string> = { none: "", "small dog or cat": "Small dog or cat OK", "small dog only": "Small dog only", "cat only": "Cats, no dogs" };
const PARKING: Partial<Record<Listing["parking"], string>> = {
  "space included": "Parking included",
  "carport included": "Carport included",
  "built-in garage": "Garage included",
};

/** `full` has room for longer words. */
export function tagsOf(home: Summary, full = false): string[] {
  const pets = !full && home.pets === "small dog or cat" ? "Small pet OK" : PETS[home.pets];
  const parking = home.parking === "none" ? "" : home.parking_fee ? `Parking +${yen(home.parking_fee)}${full ? "/month" : ""}` : (PARKING[home.parking] ?? "");
  return [pets, home.furnished ? "Furnished" : "", parking].filter(Boolean);
}

export function termsOf({ key_money_months: key, deposit_months: deposit }: Summary): string {
  if (key) return deposit ? "Includes deposit and key money" : "Includes key money, no deposit";
  return deposit ? "No key money" : "No deposit or key money";
}

export function layoutMeaning(layout: Layout): string {
  const rooms = Number(layout[0]);
  const kind = layout.slice(1);
  if (kind === "R") return `${layout} means one room with the kitchen in it`;
  if (kind === "K") return `${layout} means one room and a separate kitchen`;
  return `${layout} means ${plural(rooms, "bedroom")} and ${kind === "DK" ? "a kitchen big enough to eat in" : "one room for living, dining and cooking"}`;
}

export const MOVE_IN: Record<keyof MoveIn["parts"], [name: string, note: string]> = {
  first_month: ["First month", "Rent and management fee"],
  deposit: ["Deposit (refundable)", "Returned when you leave, less cleaning and repairs"],
  key_money: ["Key money (not returned)", "A one-off payment to the owner"],
  agency_fee_with_tax: ["Agency fee with tax", "Paid once to the agent who arranges the lease"],
  guarantor_estimate: ["Guarantor (estimate)", "A company that covers the rent if you can't"],
  locks_and_insurance_estimate: ["Locks and insurance (estimate)", "New locks, and cover for fire and water damage"],
};

export const isHouse = (type: HomeType | string) => type === "house";
export const hasFeature = (home: Pick<Listing, "features">, feature: string) => home.features.includes(feature);

export const furnitureNote = (home: Listing) =>
  home.furnished
    ? "Shown with sample furniture. Heights of steps, baths and furniture are not measured."
    : "Furniture is for scale only: this home comes unfurnished. Heights of steps and baths are not measured.";
