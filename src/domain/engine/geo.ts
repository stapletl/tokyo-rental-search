import type { Legs, Listing, MoveIn, Point } from "./types.ts";

const RAD = Math.PI / 180;
/** Streets are about a quarter longer than a straight line. */
const DETOUR = 1.27;
const WALK_M_PER_MIN = 80;
const BIKE_M_PER_MIN = 200;

/** Straight-line distance. Flat-earth sums are close enough at the size of a city. */
export function metres(a: Point, b: Point): number {
  return 6371000 * Math.hypot((b.lng - a.lng) * RAD * Math.cos(((a.lat + b.lat) / 2) * RAD), (b.lat - a.lat) * RAD);
}

export function km(a: Point, b: Point): number {
  return 6371 * Math.hypot((b.lng - a.lng) * RAD * Math.cos(((a.lat + b.lat) / 2) * RAD), (b.lat - a.lat) * RAD);
}

export const walkMinutes = (m: number) => (m * DETOUR) / WALK_M_PER_MIN;
/** Whole minutes, and never none. */
export const wholeMinutes = (m: number) => Math.max(1, Math.round(m));

export function legs(from: Point, to: Point, walk = walkMinutes(metres(from, to))): Legs {
  return { walk: wholeMinutes(walk), bike: wholeMinutes((walk * WALK_M_PER_MIN) / BIKE_M_PER_MIN) };
}

/** Counts how many edges of the shape lie to the right of the point: odd means inside. */
export function within(shape: [number, number][], { lng, lat }: Point): boolean {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [ax, ay] = shape[i];
    const [bx, by] = shape[j];
    if (ay > lat !== by > lat && lng < ((bx - ax) * (lat - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

export const monthly = (l: Listing) => l.rent + l.management_fee;

/** What it costs to get the keys. The guarantor (half a month) and locks and insurance are estimates. */
export function moveIn(l: Listing): MoveIn {
  const parts = {
    first_month: monthly(l),
    deposit: Math.round(l.rent * l.deposit_months),
    key_money: Math.round(l.rent * l.key_money_months),
    agency_fee_with_tax: Math.round(l.rent * l.agency_fee_months * 1.1),
    guarantor_estimate: Math.round(monthly(l) * 0.5),
    locks_and_insurance_estimate: 40000,
  };
  return { total: Object.values(parts).reduce((a, b) => a + b, 0), refundable_deposit: parts.deposit, parts };
}
