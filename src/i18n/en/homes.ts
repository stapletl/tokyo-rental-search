import type { HomeType, Layout, Listing, MoveIn } from "~/domain/engine/index.ts";
import { sayReason } from "~/domain/engine/index.ts";
import type { Way } from "~/features/search/results.ts";
import type { Names } from "../index.ts";
import { capital, type Format, format, plural } from "./format.ts";

const { duration, size } = format;

/** Features whose name in the data is not what the page says. */
const FEATURES: Record<string, string> = { "home office nook": "room for a desk", "bike parking": "bicycle parking", "auto-lock": "auto-lock entrance" };
const pets: Record<Listing["pets"], { card: string; full: string; compare: string }> = {
  none: { card: "", full: "", compare: "No" },
  "small dog or cat": { card: "Small pet OK", full: "Small dog or cat OK", compare: "Small dog or cat" },
  "small dog only": { card: "Small dog only", full: "Small dog only", compare: "Small dog" },
  "cat only": { card: "Cats, no dogs", full: "Cats, no dogs", compare: "Cat" },
};
const parking: Record<Listing["parking"], string> = {
  none: "",
  "space for a fee": "",
  "space included": "Parking included",
  "carport included": "Carport included",
  "built-in garage": "Garage included",
};
const about: Record<HomeType, string> = {
  concrete: "Apartment in a concrete building",
  wood: "Apartment in a small wood or light-steel building",
  house: "House",
};
const moveIn: Record<keyof MoveIn["parts"], [name: string, note: string]> = {
  first_month: ["First month", "Rent and management fee"],
  deposit: ["Deposit (refundable)", "Returned when you move out, minus cleaning and repairs"],
  key_money: ["Key money (not returned)", "A one-off payment to the owner"],
  agency_fee_with_tax: ["Agency fee with tax", "Paid once to the agent who arranges the lease"],
  guarantor_estimate: ["Guarantor (estimate)", "A company that covers the rent if you can't"],
  locks_and_insurance_estimate: ["Locks and insurance (estimate)", "New locks, and cover for fire and water damage"],
};

function layoutMeaning(layout: Layout): string {
  const kind = layout.slice(1);
  if (kind === "R") return `${layout} means one room with the kitchen in it`;
  if (kind === "K") return `${layout} means one room and a separate kitchen`;
  return `${layout} means ${plural(Number(layout[0]), "bedroom")} and ${kind === "DK" ? "a kitchen big enough to eat in" : "one room for living, dining and cooking"}`;
}

/** How to get to a place. `short` leaves out the other way. */
function way({ to, how, minutes, or }: Way, names: Names, short = false): string {
  const name = "station" in to ? names.stop(to.station) : (to.place.place ?? "the point you chose");
  const first = how === "bike" ? `${duration(minutes)} by bike to ${name}` : `${minutes} min ${how} to ${name}`;
  return or && !short ? `${first}, ${or.minutes} min ${or.how === "walk" ? "on foot" : "by bike"}` : first;
}

export const features = (list: string[]) => capital(list.map((f) => FEATURES[f] ?? f).join(", "));

export const homes = ({ exact, price }: Format) => ({
  fit: (percent: number) => `${percent}% fit`,
  reason: (reason: Parameters<typeof sayReason>[0], _names: Names) => sayReason(reason),
  way,
  /** The layout, and its Japanese code where the first part does not say it. */
  layout: ({ bedrooms, layout }: Pick<Listing, "bedrooms" | "layout">): [name: string, code: string] => [bedrooms ? `${bedrooms} bed` : "Studio", ` (${layout})`],
  /** On the small cards under the map. */
  layoutAndSize: (layout: string, m2: number) => `${layout}, ${size(m2)}`,
  layoutMeaning: (layout: Layout) => `${layoutMeaning(layout)}.`,
  built: (year: number) => `Built ${year}`,
  listed: (date: string) => `Listed ${format.day(date)}`,
  walkTo: (minutes: number, station: string) => `${minutes} min walk to ${station}`,
  /** The same after the area. The station in the middle is kept on one line. */
  address: (area: string, minutes: number, station: string): [string, string, string] => [`${area}, ${minutes} min walk to `, station, ""],
  /** After a monthly price, where there is room and where there isn't. */
  month: { wide: " a month", thin: "/mo" },
  aMonth: (cost: number) => `${price(cost)} a month`,
  toMoveIn: (cost: number) => `${exact(cost)} to move in`,
  terms(key: number, deposit: number): string {
    if (key) return deposit ? "Includes deposit and key money" : "Includes key money, no deposit";
    return deposit ? "No key money" : "No deposit or key money";
  },
  rent: (rent: number, fee: number) => `Rent ${exact(rent)} plus ${exact(fee)} management fee.`,
  pets,
  furnished: "Furnished",
  parking,
  parkingFee: (fee: number, full: boolean) => `Parking +${exact(fee)}${full ? "/month" : ""}`,
  about,
  features,
  feature: (name: string) => capital(FEATURES[name] ?? name),
  lines: (station: string, lines: string[]) => `${lines.length === 1 ? "One line" : `${lines.length} lines`} at ${station}: ${lines.join(", ")}`,
  /** Sentences one after the other. */
  sentences: (list: string[]) => list.map((s) => `${s}. `).join(""),

  buttons: { view3d: "3D view", compare: "Compare", comparing: "Comparing", map: "Show on the map" },
  view3dOf: (building: string) => `3D view of ${building}`,
  compareOf: (building: string, on: boolean) => `${on ? "Comparing" : "Compare"} ${building}`,
  mapOf: (building: string) => `Show ${building} on the map`,

  whyFit: (percent: number) => `Why ${percent}% fit`,
  ofTen: (n: number) => `${n} of 10`,
  /** `most`: the wishes that count most. `relative`: those judged against the other matches. */
  fitNote: (most: string[], relative: string[]) =>
    `Scored only on what is chosen under “What matters most?”. Filters such as price don't count, and one weak point pulls the total down.${
      most.length ? ` ${most.join(" and ")} ${most.length > 1 ? "count" : "counts"} most here.` : ""
    }${relative.length ? ` ${relative.join(" and ")} ${relative.length > 1 ? "are" : "is"} judged against the other matches.` : ""}`,

  gettingTo: (place: string) => `Getting to ${place}`,
  point: "the point you chose",
  byTrain: "By train",
  byTrainNote: "Door to station, waiting included",
  onFoot: "On foot",
  byBike: "By bike",
  estimates: "All times are estimates.",
  moveInCost: "Move-in cost",
  moveIn,
  total: "Total",
  floorsInside: (n: number, _house: boolean) => `${n} floors`,
  theHome: "The home",
  floors: "Floors",
  floorsIn: (n: number) => `${n}`,
  floor: "Floor",
  floorOf: (floor: number, floors: number) => `${floor} of ${floors}`,
  elevator: "Elevator",
  yes: "Yes",
  no: "No",
  bath: "Bath and toilet",
  bathSeparate: "Separate",
  bathTogether: "In the same room",
  availableFrom: "Available from",
  listedOn: "Listed on",
  nearby: "What's nearby",
  goodToKnow: "Also good to know",
  sample: (id: string) => `Sample home ${id}.`,
  furnitureNote: {
    furnished: "Shown with sample furniture. Heights of steps, baths and furniture are not measured.",
    empty: "Furniture is for scale only: this home comes unfurnished. Heights of steps and baths are not measured.",
  },

  gallery: {
    label: "Pictures of this home",
    plan: ["Floor plan", "Plan"],
    n: ["From the north", "North"],
    ne: ["From the northeast", "Northeast"],
    e: ["From the east", "East"],
    se: ["From the southeast", "Southeast"],
    s: ["From the south", "South"],
    sw: ["From the southwest", "Southwest"],
    w: ["From the west", "West"],
    nw: ["From the northwest", "Northwest"],
    all: ["All floors", "All"],
    /** The rooms by kind. `studio` is the only room beside the kitchen and the bath, and `eatIn` the kitchen of a 1DK. */
    rooms: {
      l: ["Living room", "Living"],
      eatIn: ["Eat-in kitchen", "Kitchen"],
      studio: ["Main room", "Room"],
      r: ["Bedroom", "Bedroom"],
      t: ["Tatami room", "Tatami"],
      k: ["Kitchen", "Kitchen"],
      b: ["Bathroom", "Bath"],
      u: ["Bathroom", "Bath"],
    },
    numbered: (room: string, n: number) => `${room} ${n}`,
    previous: "Previous picture",
    next: "Next picture",
    before: "Show earlier pictures",
    after: "Show more pictures",
    explore: "Explore in 3D",
    no3d: "This browser can't show 3D pictures, so here is the floor plan.",
    note: (furniture: string) => `Pictures of a 3D model made from the floor plan. ${furniture}`,
  },

  /** The message that "Copy shortlist" makes. It leaves the page, so it says itself that the homes are not real. */
  shortlist: {
    copy: "Copy shortlist",
    copied: "Copied. Paste it into a message.",
    failed: "Your browser didn't allow copying.",
    heading: (n: number) => `My shortlist of ${n} rental homes (from a demo: examples, not real listings):`,
    home: (name: string, layout: string, monthly: number, station: string) => `• ${name}: ${layout}, ${price(monthly)} a month, near ${station} station`,
  },
  compare: {
    title: "Compare homes",
    button: "Compare",
    clear: "Clear",
    remove: "Remove",
    house: (layout: string) => `House, ${layout}`,
    onFloor: (floor: number, layout: string) => `Floor ${floor}, ${layout}`,
    pickOne: "Pick one more",
    homes: (n: number) => `${n} homes`,
    announce: (n: number) => (!n ? "Nothing to compare." : n < 2 ? "Pick one more home to compare." : `${n} homes to compare.`),
    full: (most: number) => `You can compare up to ${most} homes. Remove one first.`,
    note: "A check mark shows the best in each row. The real monthly cost spreads the fees you don't get back over two years. It assumes the deposit is returned in full and there are no renewal fees.",
    where: "Where",
    place: (area: string, station: string) => `${area}, ${station}`,
    fit: "Fit",
    percent: (n: number) => `${n}%`,
    monthly: "Monthly",
    moveIn: "Move-in cost",
    real: "Real monthly cost over 2 years",
    size: "Size",
    layout: "Layout",
    built: "Built",
    year: (year: number) => `${year}`,
    bathTogether: "Same room",
    pets: "Pets",
    available: "Available",
    walkToStation: "Walk to station",
    to: (station: string) => `To ${station}`,
    walkTo: (place: string) => `Walk to ${place}`,
    cycleTo: (place: string) => `Cycle to ${place}`,
  },
});
