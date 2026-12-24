import type { SearchArgs } from "~/domain/engine/index.ts";

/**
 * What the client in the story asks for. The scene with her enquiry runs this for real, over MCP. The scenes name the
 * homes it finds, and a test checks that they still do.
 */
export const EMMA: SearchArgs = {
  pet: "cat",
  min_bedrooms: 1,
  max_bedrooms: 1,
  max_monthly: 200000,
  commute_to: "Shibuya",
  max_commute_minutes: 35,
  prefer: { quiet: 5, short_commute: 3 },
};
