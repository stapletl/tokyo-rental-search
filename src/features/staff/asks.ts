// What the chats really ask the homes for, over MCP. Their words name what comes back, and a test checks that they still do.
import type { SearchArgs } from "~/domain/engine/index.ts";

/** Sales: what the client in the story is looking for, as her brief says it. */
export const EMMA: SearchArgs = {
  pet: "cat",
  min_bedrooms: 1,
  max_bedrooms: 1,
  max_monthly: 200_000,
  commute_to: "Shibuya",
  max_commute_minutes: 35,
  prefer: { quiet: 5, short_commute: 3 },
};
/** Listings: the home that gets its ad. Winter Orange Park Residence, the only one in that building. */
export const NEW_HOME = "TR-1444";
/** Marketing: what many look for in Shibuya and don't find, and how far they would have to look. */
const WITH_A_DOG: SearchArgs = { min_bedrooms: 2, pet: "dog", max_monthly: 300_000 };
export const IN_SHIBUYA: SearchArgs = { ...WITH_A_DOG, areas: ["Shibuya"] };
export const NEAR_SHIBUYA: SearchArgs = { ...WITH_A_DOG, commute_to: "Shibuya", max_commute_minutes: 40 };
