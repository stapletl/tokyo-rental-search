import type { SearchArgs } from "~/domain/engine/index.ts";

export interface Example {
  name: string;
  question: string;
  /** Used when the model can't be reached, and for the first page. */
  args: SearchArgs;
}

export const EXAMPLES: Example[] = [
  {
    name: "Quiet, near nightlife",
    question: "A quiet area that is close to nightlife, under ¥150,000",
    args: { prefer: { quiet: 5, nightlife: 4 }, close_to: { nightlife: 20 }, max_monthly: 150000 },
  },
  {
    name: "Village feel",
    question: "Somewhere that feels like an old village, with good cafés, for under ¥130,000",
    args: { prefer: { "old-town": 4, quiet: 4, cafes: 3 }, max_monthly: 130000 },
  },
  {
    name: "Quiet, with a cat",
    question: "A quiet place for me and my cat, under ¥250,000 a month, within 40 minutes of Shibuya",
    args: { pet: "cat", vibes: ["quiet"], max_monthly: 250000, commute_to: "Shibuya", max_commute_minutes: 40 },
  },
  {
    name: "Family house",
    question: "A house with parking and three bedrooms, under ¥250,000, within an hour of Tokyo Station",
    args: { home_types: ["house"], parking: true, min_bedrooms: 3, max_monthly: 250000, commute_to: "Tokyo", max_commute_minutes: 60 },
  },
  {
    name: "Yokohama waterfront",
    question: "A one-bedroom or bigger in Yokohama near the water, up to ¥180,000",
    args: { areas: ["Yokohama"], vibes: ["riverside"], min_bedrooms: 1, max_monthly: 180000 },
  },
  {
    name: "Short trip to Otemachi",
    question: "A studio under ¥90,000 with the shortest possible trip to Otemachi",
    args: { max_bedrooms: 0, max_monthly: 90000, commute_to: "Otemachi", sort: "commute" },
  },
  {
    name: "Low upfront cost",
    question: "I can only pay ¥250,000 up front and I don't want to pay key money",
    args: { max_move_in_cost: 250000, no_key_money: true },
  },
  {
    name: "A tough one",
    question: "Two bedrooms in Shibuya that take a dog, under ¥300,000",
    args: { areas: ["Shibuya"], min_bedrooms: 2, pet: "dog", max_monthly: 300000 },
  },
];
