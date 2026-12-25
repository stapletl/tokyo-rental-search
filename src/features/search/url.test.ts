import { expect, it } from "vitest";
import { readSearch } from "./url.ts";

it("reads a link shared before a feature was renamed", () => {
  expect(readSearch({ features: ["fibre internet", "balcony"], max_monthly: 150_000 })).toEqual({ features: ["fiber internet", "balcony"], max_monthly: 150_000 });
  expect(readSearch({ features: [5], nonsense: 1 })).toEqual({ features: [5] });
});
