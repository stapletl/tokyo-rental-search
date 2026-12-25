// Amounts are in yen everywhere: in the data, the filters, the address and the tools. Dollars are only a way to show them.
export const CURRENCIES = ["yen", "usd"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** What a dollar cost on RATE_DATE. It stays the same, as none of the homes are real either, and the settings menu says from when it is. */
export const YEN_PER_DOLLAR = 162;
export const RATE_DATE = "2026-12-25";

/** Whole dollars. Whole dollars turned into yen and back are the same again, which the filters rely on. */
export const toDollars = (yen: number) => Math.round(yen / YEN_PER_DOLLAR);
export const toYen = (dollars: number) => Math.round(dollars * YEN_PER_DOLLAR);
