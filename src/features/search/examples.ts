import type { SearchArgs } from "~/domain/engine/index.ts";

/**
 * The filters of each example, used for the first page and when the model can't be reached.
 * They are what the AI should make of the questions: "quiet" is a wish, which ranks homes and rules none out.
 * Their names and questions are `page.examples` in src/i18n, in the same order.
 */
export const EXAMPLES: SearchArgs[] = [
  { prefer: { quiet: 5, nightlife: 4 }, close_to: { nightlife: 20 }, max_monthly: 150000 },
  { prefer: { "old-town": 4, quiet: 4, cafes: 3 }, max_monthly: 130000 },
  { pet: "cat", prefer: { quiet: 5 }, max_monthly: 250000, commute_to: "Shibuya", max_commute_minutes: 40 },
  { home_types: ["house"], parking: true, min_bedrooms: 3, max_monthly: 250000, commute_to: "Tokyo", max_commute_minutes: 60 },
  { areas: ["Yokohama"], prefer: { riverside: 5 }, min_bedrooms: 1, max_monthly: 180000 },
  { max_bedrooms: 0, max_monthly: 90000, commute_to: "Otemachi", sort: "commute" },
  { max_move_in_cost: 250000, no_key_money: true },
  { areas: ["Shibuya"], min_bedrooms: 2, pet: "dog", max_monthly: 300000 },
];
