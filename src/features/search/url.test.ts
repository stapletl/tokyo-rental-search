import { expect, it } from "vitest";
import { readAddress, readSearch } from "./url.ts";

it("reads a link shared before a feature was renamed", () => {
  expect(readSearch({ features: ["fibre internet", "balcony"], max_monthly: 150_000 })).toEqual({ features: ["fiber internet", "balcony"], max_monthly: 150_000 });
  expect(readSearch({ features: [5], nonsense: 1 })).toEqual({ features: [5] });
});

it("keeps the home that a link opens, beside the filters", () => {
  expect(readAddress({ pet: "cat", home: "TR-2297", limit: 3 })).toEqual({ pet: "cat", home: "TR-2297" });
  expect(readAddress({ home: 5 })).toEqual({});
});
