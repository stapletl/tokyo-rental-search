// Prices typed in dollars. The model and the check on its filters know only yen, and a model is not to be trusted with sums.
import { toYen } from "~/i18n/currency.ts";

const AMOUNT = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?k?`;
/** The end of a range that has no sign of its own, as in "$1,000-1,500". From 100 up, for "$900 and 2 bedrooms" is no range. */
const BARE = String.raw`(?:\d{1,3}(?:,\d{3})+|\d{3,}|\d+(?:\.\d+)?k)`;
const TO = String.raw`\s?(?:[-–—~]|to|and|から)\s?`;
const DOLLARS = new RegExp(
  [
    String.raw`(?:US ?\$|\$|\bUSD) ?${AMOUNT}(?:${TO}${BARE}(?![\d,.]*[\d%]|k| ?(?:m2|m²|yen|円|万|sq|min|分)))?`,
    String.raw`(?<![\d.,¥])(?:${BARE}${TO})?${AMOUNT} ?(?:(?:US )?dollars?\b|USD\b|bucks\b|米?ドル)`,
  ].join("|"),
  "gi",
);

const inYen = (amount: string) => `¥${toYen(Number(amount.replace(/[,k]/gi, "")) * (/k$/i.test(amount) ? 1000 : 1)).toLocaleString("en-US")}`;

/** The request with its dollars turned into yen, at the rate the page shows them at. Everything else stays as it was typed. */
export function dollarsInYen(question: string): string {
  const text = question.normalize("NFKC");
  // Nothing in it: not even its wide letters change.
  if (text.search(DOLLARS) < 0) return question;
  return text.replace(DOLLARS, (price) =>
    price
      .replace(new RegExp(AMOUNT, "gi"), inYen)
      .replace(/US ?\$|\$|USD ?|(?:US )?dollars?|bucks|米?ドル/gi, "")
      .trim(),
  );
}
