import { ask, asked, cards, chips, count, example, expect, LAPTOP, named, onDevice, open, openMap, PHONE, press, test } from "./page.ts";

const say = "#say";
const slim = ".page.slim";
/** Lets a test find its own requests among those of the others. */
let n = 0;
const tag = () => `#${process.pid}-${++n}`;

for (const size of [LAPTOP, PHONE])
  test.describe(named(size), () => {
    test.use(onDevice(size));

    test("a typed search, and a follow-up", async ({ page }) => {
      await open(page);
      await expect(page.locator(slim)).toHaveCount(0);
      const words = `a cat flat ${tag()}`;
      await ask(page, words);
      await expect(page.locator(say)).toHaveText(/^Done \d+\.$/);
      await expect(page.locator(slim)).toBeVisible();
      await expect(page.locator("nav #q")).toHaveValue(words);
      await expect(cards(page).first().locator(".why")).toHaveText("Good value.");
      const before = await count(page).innerText();
      await ask(page, `same but cheaper ${words}`);
      await expect(count(page)).not.toHaveText(before);
      const followUp = (await asked(`same but cheaper ${words}`))[0].messages;
      expect(followUp.map((m) => m.role)).toEqual(["system", "user", "assistant", "user"]);
      expect(followUp[2].content).toContain('Filters used: {"pet":"cat"');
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
    const cutOff = async () => ((await (await fetch("http://127.0.0.1:8127/")).json()) as { cutOff: number }).cutOff;
    const earlier = await cutOff();
    await page.locator("#reply .stop").click();
    await expect(page.locator("#reply")).toBeHidden();
    await expect(count(page)).toHaveText(before);
    await expect.poll(cutOff, { timeout: 20_000 }).toBeGreaterThan(earlier);
  });

  test("a filter set meanwhile wins over the answer", async ({ page }) => {
    await open(page);
    await ask(page, "slow");
    await page.locator(".want [data-m=cafes]").click();
    await expect(page.locator("#reply")).toBeHidden();
    await expect(page.locator(".waiting")).toHaveCount(0);
  });

  test("a reply that breaks off keeps the homes it found", async ({ page }) => {
    await open(page);
    await ask(page, "break off");
    await expect(page.locator(say)).toContainText("cut off");
    await expect(chips(page).filter({ hasText: /cat/i })).toBeVisible();
  });

  for (const [words, message] of [
    ["service down", /didn't go through/],
    ["too busy", /Wait a minute/],
    ["allowance", /typed searches for today/],
    ["refuse", /declined/],
    ["say nothing", /didn't answer/],
  ] as const)
    test(`${words}: says what happened, and can be tried again`, async ({ page }) => {
      await open(page);
      const before = await count(page).innerText();
      await ask(page, words);
      await expect(page.locator(say)).toHaveText(message);
      await expect(count(page)).toHaveText(before);
      await expect(page.locator("#go")).toHaveAttribute("aria-disabled", "false");
      await ask(page, "a cat flat");
      await expect(page.locator(say)).toHaveText(/^Done/);
    });

  test("The model hears of filters set by hand, but not of the example's", async ({ page }) => {
    await open(page);
    const [first, second] = [`dog ${tag()}`, `parks ${tag()}`];
    await ask(page, first);
    await expect(page.locator(say)).toHaveText(/^Done/);
    expect(JSON.stringify((await asked(first))[0].messages)).not.toContain("set by hand");
    await page.locator("#list [data-pin]").first().click();
    await page.locator(".want [data-m=cafes]").click();
    await ask(page, second);
    await expect(page.locator(say)).toHaveText(/^Done/);
    const told = JSON.stringify((await asked(second))[0].messages);
    expect(told).toContain("set by hand");
    expect(told).toContain("cafes");
    expect(told).toContain("They are comparing these homes: TR-");
    await expect(page.locator("#tray")).toBeVisible();
  });

  test("the wishes the model names lead the row", async ({ page }) => {
    await open(page);
    await ask(page, 'parks {"prefer":{"green":5},"commute_to":"Shibuya"}');
    await expect(page.locator(".want .pill").first()).toHaveText("Parks");
    await expect(cards(page).first()).toContainText("min trip to Shibuya");
  });

  test("from the full-screen map, with the whole answer on request", async ({ page }) => {
    await open(page);
    await openMap(page, LAPTOP);
    await page.locator("#mq").fill("service down");
    await page.locator("#m-go").click();
    await expect(page.locator("#m-say")).toHaveText(/didn't go through/);
    await expect(page.locator("#mq")).toHaveValue("service down");
    await page.locator("#mq").fill("a cat flat, at length");
    await page.locator("#mq").press("Enter");
    await expect(page.locator("#m-say")).toHaveText(/^Done/);
    await page.locator("#m-all").click();
    await expect(page.locator("#m-all")).toBeHidden();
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
