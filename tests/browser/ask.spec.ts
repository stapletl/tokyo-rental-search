import { ask, asked, cards, chips, count, example, expect, FAKE_MODEL, LAPTOP, named, onDevice, open, openMap, PHONE, press, READ, test } from "./page.ts";

const say = "#say";
const slim = ".page.slim";
/** Lets a test find its own requests among those of the others. */
let n = 0;
const tag = () => `#${process.pid}-${++n}`;

for (const size of [LAPTOP, PHONE])
  test.describe(named(size), () => {
    test.use(onDevice(size));

    test("a typed search, and then a new one", async ({ page }) => {
      await open(page);
      await expect(page.locator(slim)).toHaveCount(0);
      const words = `a cat flat ${tag()}`;
      await ask(page, words);
      await expect(page.locator(say)).toHaveText(READ);
      await expect(page.locator(slim)).toBeVisible();
      await expect(page.locator("nav #q")).toHaveValue(words);
      await expect(chips(page)).toHaveText(["Cat allowed", "Up to ¥200,000/month"]);
      const next = tag();
      await ask(page, `{"pet":"dog"} ${next}`);
      await expect(chips(page)).toHaveText(["Small dog allowed"]);
      expect((await asked(next))[0].messages.map((m) => m.role)).toEqual(["system", "user"]);
    });

    test("examples wait under the slim search box", async ({ page }) => {
      await open(page);
      await example(page, 0);
      await expect(page.locator("#eg")).toBeHidden();
      await press(page.locator("#q"), size);
      await expect(page.locator("#eg")).toBeVisible();
      await expect.poll(() => page.locator("#q").evaluate((q: HTMLTextAreaElement) => q.selectionEnd - q.selectionStart === q.value.length)).toBe(true);
      await page.keyboard.type("cheaper");
      await expect(page.locator("#eg")).toBeHidden();
      await expect(page.locator("#q")).toHaveValue("cheaper");
      await page.locator("#q").fill("");
      await press(page.locator("#eg button").nth(3), size);
      await expect(chips(page).filter({ hasText: "House" })).toBeVisible();
      await press(page.locator("#brand"), size);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator("#eg")).toBeVisible();
    });
  });

test.describe("typed searches", () => {
  test.use(onDevice(LAPTOP));

  test("Stop ends the wait and the work", async ({ page }) => {
    await open(page);
    const before = await count(page).innerText();
    await ask(page, `slow ${tag()}`);
    await expect(page.locator(say)).toHaveText("Reading your request…");
    await expect(page.locator(slim)).toBeVisible();
    await expect.poll(async () => (await asked(`-${n}`)).length).toBeGreaterThan(0);
    const cutOff = async () => ((await (await fetch(FAKE_MODEL)).json()) as { cutOff: number }).cutOff;
    const earlier = await cutOff();
    await page.locator("#reply .stop").click();
    await expect(page.locator("#reply")).toBeHidden();
    await expect(count(page)).toHaveText(before);
    await expect.poll(cutOff).toBeGreaterThan(earlier);
  });

  test("a filter set meanwhile wins over the answer", async ({ page }) => {
    await open(page);
    await ask(page, "slow");
    await page.locator(".want [data-m=cafes]").click();
    await expect(page.locator("#reply")).toBeHidden();
    await expect(page.locator(".waiting")).toHaveCount(0);
  });

  test("the message goes when the filters change", async ({ page }) => {
    await open(page);
    await ask(page, "a cat flat");
    await expect(page.locator(say)).toHaveText(READ);
    await page.locator("#list [data-pin]").first().click();
    await expect(page.locator(say)).toHaveText(READ);
    await chips(page).first().click();
    await expect(page.locator("#reply")).toBeHidden();
  });

  for (const [words, message] of [
    ["service down", /didn't go through/],
    ["too busy", /Wait a minute/],
    ["allowance", /typed searches for today/],
    ["refuse", /declined/],
    ["say nothing", /couldn't find any filters/],
  ] as const)
    test(`${words}: says what happened, and can be tried again`, async ({ page }) => {
      await open(page);
      const before = await count(page).innerText();
      await ask(page, words);
      await expect(page.locator(say)).toHaveText(message);
      await expect(count(page)).toHaveText(before);
      await expect(page.locator("#go")).toHaveAttribute("aria-disabled", "false");
      await ask(page, "a cat flat");
      await expect(page.locator(say)).toHaveText(READ);
    });

  test("quotes what no filter covers in the person's own words, until the filters change", async ({ page }) => {
    await open(page);
    await ask(page, 'A cat flat with a Sauna {"pet":"cat","not_covered":["sauna"]}');
    await expect(page.locator(say)).toHaveText(/^We can't filter by “Sauna”\. We turned the rest into filters/);
    await expect(chips(page)).toHaveText(["Cat allowed"]);
    await page.locator("#chips [data-clear]").or(chips(page)).first().click();
    await expect(page.locator("#reply")).toBeHidden();
    const before = await count(page).innerText();
    await ask(page, 'a sauna {"not_covered":["sauna"]}');
    await expect(page.locator(say)).toHaveText(/^We can't filter by “sauna”\. Try something else/);
    await expect(count(page)).toHaveText(before);
    // Staff would get the question alone. The filters on the page are still those of the search before.
    await page.locator("#reply [data-ask]").click();
    await expect(page.locator("#brief")).toContainText("a sauna");
    await expect(page.locator("#brief dt")).toHaveCount(1);
  });

  test("a visitor who has used up their searches is told so, and the examples still work", async ({ page }) => {
    await page.route("**/api/ask", (route) => route.fulfill({ json: { code: "visitor_limit" } }));
    await open(page);
    await ask(page, "a cat flat");
    await expect(page.locator(say)).toHaveText(/Your connection has used up/);
    await ask(page, "A house with parking and three bedrooms, under ¥250,000, within an hour of Tokyo Station");
    await expect(chips(page).filter({ hasText: "House" })).toBeVisible();
  });

  test("a typed search starts fresh, whatever was set by hand, but keeps the homes being compared", async ({ page }) => {
    await open(page);
    await page.locator("#list [data-pin]").first().click();
    await page.locator(".want [data-m=cafes]").click();
    const words = `a cat flat ${tag()}`;
    await ask(page, words);
    await expect(page.locator(say)).toHaveText(READ);
    await expect(chips(page)).toHaveText(["Cat allowed", "Up to ¥200,000/month"]);
    expect((await asked(words))[0].messages[1].content).toMatch(/^a cat flat #[\d-]+\n\(Today is [\d-]+\)$/);
    await expect(page.locator("#tray")).toBeVisible();
  });

  test("the wishes the model names lead the row", async ({ page }) => {
    await open(page);
    await ask(page, 'parks {"prefer":{"green":5},"commute_to":"Shibuya"}');
    await expect(page.locator(".want .pill").first()).toHaveText("Parks");
    await expect(cards(page).first()).toContainText("min trip to Shibuya");
  });

  test("from the full-screen map", async ({ page }) => {
    await open(page);
    await openMap(page, LAPTOP);
    await page.locator("#mq").fill("service down");
    await page.locator("#m-go").click();
    await expect(page.locator("#m-say")).toHaveText(/didn't go through/);
    await expect(page.locator("#mq")).toHaveValue("service down");
    await page.locator("#mq").fill("a cat flat");
    await page.locator("#mq").press("Enter");
    await expect(page.locator("#m-say")).toHaveText(READ);
    await page.locator("#m-close").click();
    await expect(page.locator(slim)).toBeVisible();
  });

  test("the examples can be reached by keyboard", async ({ page }) => {
    await open(page);
    await example(page, 0);
    await page.locator("#q").focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.locator("#eg :focus")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#eg")).toBeHidden();
  });

  test("other sites can't use the endpoint", async ({ request }) => {
    const response = await request.post("/api/ask", { headers: { "sec-fetch-site": "cross-site" }, data: {} });
    expect(response.status()).toBe(400);
  });
});
