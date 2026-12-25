import { describe, expect, it } from "vitest";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import { YEN_PER_DOLLAR } from "~/i18n/currency.ts";
import { wordsIn } from "~/i18n/index.ts";
import { CASES, UNSEEN } from "../../../scripts/models/cases.ts";
import { dollarsInYen } from "./dollars.ts";
import { overlooked } from "./overlooked.ts";
import { readRequest } from "./request.ts";

const yen = (dollars: number) => `¥${(dollars * YEN_PER_DOLLAR).toLocaleString("en-US")}`;

describe("a price typed in dollars", () => {
  it.each([
    ["under $1,500 a month", `under ${yen(1500)} a month`],
    ["Under US$1500/month, a cat", `Under ${yen(1500)}/month, a cat`],
    ["$1.5k, near Shibuya", `${yen(1500)}, near Shibuya`],
    ["1,200 dollars or less", `${yen(1200)} or less`],
    ["max 900 USD, 30 m2", `max ${yen(900)}, 30 m2`],
    ["USD 1000", yen(1000)],
    ["$1,000-1,500", `${yen(1000)}-${yen(1500)}`],
    ["between $1,000 and $1,500", `between ${yen(1000)} and ${yen(1500)}`],
    ["700 to 900 dollars", `${yen(700)} to ${yen(900)}`],
    ["$900 and 2 bedrooms", `${yen(900)} and 2 bedrooms`],
    ["$900 to 30 min from Ueno", `${yen(900)} to 30 min from Ueno`],
    ["家賃は1,200ドル以下、猫", `家賃は${yen(1200)}以下、猫`],
    ["＄１２００まで", `${yen(1200)}まで`],
  ])("%s becomes %s", (typed, read) => {
    expect(dollarsInYen(typed)).toBe(read);
  });

  it("leaves requests without dollars as they were typed", () => {
    const { examples } = wordsIn("ja").page;
    for (const text of [...[...CASES, ...UNSEEN].map(({ ask }) => ask), ...examples.map(({ question }) => question), "１２万円以下、３０㎡"]) expect(dollarsInYen(text)).toBe(text);
  });

  it("is in yen for the model and for the check on its filters", async () => {
    const { engine } = await loadCatalogue();
    const body = JSON.stringify({ question: "a cat flat under $1,500", shape: null, view: null });
    const request = await readRequest(new Request("https://site/api/ask", { method: "POST", body }), engine);
    expect(request?.question).toBe("a cat flat under ¥243,000");
    expect(overlooked(request?.question ?? "", { pet: "cat" })).toEqual(["243000 yen"]);
  });
});
