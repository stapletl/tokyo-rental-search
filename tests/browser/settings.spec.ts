// The wheel at the top of every page: language, currency and theme.
import type { Page } from "@playwright/test";
import {
  ask,
  cards,
  chips,
  expect,
  LAPTOP,
  leftoverYen,
  mapReady,
  named,
  noSidewaysScroll,
  onDevice,
  open,
  openMap,
  PHONE,
  press,
  ready,
  type Size,
  switchLanguage,
  test,
} from "./page.ts";

const settings = (page: Page) => page.locator("#settings");
async function choose(page: Page, size: Size, choice: string) {
  await press(page.locator("#gear"), size);
  await press(settings(page).locator(choice), size);
  await expect(settings(page).locator(choice)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(settings(page)).toBeHidden();
}
const brightness = (page: Page, of = "body", part: "backgroundColor" | "color" = "backgroundColor") =>
  page.locator(of).evaluate((e, part) => (getComputedStyle(e)[part].match(/\d+/g) ?? []).slice(0, 3).reduce((sum, v) => sum + Number(v), 0), part);

for (const size of [LAPTOP, PHONE])
  test.describe(named(size), () => {
    test.use({ ...onDevice(size), colorScheme: "light" });

    for (const address of ["/", "/search?pet=cat", "/about", "/ja/staff"])
      test(`the settings open under the wheel on ${address}`, async ({ page }) => {
        await page.goto(address);
        await expect(settings(page)).toBeHidden();
        await press(page.locator("#gear"), size);
        await expect(settings(page)).toBeVisible();
        const [wheel, box] = [await page.locator("#gear").boundingBox(), await settings(page).boundingBox()];
        if (!wheel || !box) throw new Error("Not on screen");
        expect(box.y).toBeGreaterThanOrEqual(wheel.y + wheel.height);
        expect(box.y).toBeLessThan(wheel.y + wheel.height + 24);
        expect(box.x).toBeGreaterThanOrEqual(8);
        expect(Math.abs(box.x + box.width - wheel.x - wheel.width)).toBeLessThan(2);
        // No choice is cut off.
        for (const choice of await settings(page).locator("[role=group] > *").all()) expect(await choice.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
        await noSidewaysScroll(page);
        await page.keyboard.press("Escape");
        await expect(settings(page)).toBeHidden();
      });

    test("dollars reach every price, on all pages and in both languages, and yen come back", async ({ page }) => {
      await open(page);
      if (!size.touch) await mapReady(page);
      const inYen = await cards(page).locator(".yen").allInnerTexts();
      await choose(page, size, "[data-currency=usd]");
      await expect(page.locator("#q")).toHaveValue("A quiet area that is close to nightlife, under $926");
      await expect(chips(page).last()).toHaveText("Up to $926/month");
      await expect(cards(page).first().locator(".yen")).toContainText("$");
      expect(await leftoverYen(page)).toEqual([]);

      for (const i of [0, 1]) await press(cards(page).nth(i).locator("[data-pin]"), size);
      await press(page.locator("#t-go"), size);
      await expect(page.locator("#compare")).toContainText("$");
      expect(await leftoverYen(page)).toEqual([]);
      await page.keyboard.press("Escape");
      await press(cards(page).first().locator(".yen"), size);
      await expect(page.locator("#s-body")).toContainText("Key money");
      expect(await leftoverYen(page)).toEqual([]);
      await press(page.locator("#sheet .dfoot [data-view]"), size);
      await expect(page.locator("#brief")).toContainText("Up to $926/month");
      expect(await leftoverYen(page)).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(page.locator("#brief")).toBeHidden();
      await page.keyboard.press("Escape");

      // Round dollars to choose from. The address stays in yen, so that a link means the same to everyone.
      await press(page.locator("#tools [data-filters]"), size);
      expect(await leftoverYen(page)).toEqual([]);
      await page.locator("#h-max_monthly").selectOption({ label: "$1,000" });
      await expect(page).toHaveURL(/max_monthly=162000/);
      await page.keyboard.press("Escape");
      await expect(chips(page).last()).toHaveText("Up to $1,000/month");

      await openMap(page, size);
      await page.locator("#m-shade").selectOption("price");
      await expect(page.locator("#m-key")).toContainText("under $12");
      await expect(page.locator("#m-cards .mini").first()).toContainText("$");
      expect(await leftoverYen(page)).toEqual([]);
      await page.locator("#m-close").click();

      await switchLanguage(page, size);
      await page.waitForURL(/\/ja\/search/);
      await ready(page);
      await expect(chips(page).last()).toHaveText("月額1,000ドル以下");
      expect(await leftoverYen(page)).toEqual([]);
      // On the staff page, two chats with amounts in them: on the cards of homes, and in the words of a message and its reply.
      for (const [address, place] of [
        ["/about", ".wishes"],
        ["/ja/about", ".wishes"],
        ["/staff#client", ".found"],
        ["/ja/staff#update", ".ask"],
      ]) {
        await page.goto(address);
        await expect(page.locator(place)).toContainText(address.startsWith("/ja") ? "ドル" : "$");
        if (address.includes("staff")) await press(page.locator("[data-send]"), size);
        expect(await leftoverYen(page)).toEqual([]);
        await noSidewaysScroll(page);
      }

      await switchLanguage(page, size);
      await page.waitForURL(/\/staff$/);
      await open(page);
      await choose(page, size, "[data-currency=yen]");
      await expect.poll(() => cards(page).locator(".yen").allInnerTexts()).toEqual(inYen);
    });

    test("a theme that was chosen beats the system's, on the next page too", async ({ page }) => {
      await open(page);
      if (!size.touch) await mapReady(page);
      expect(await brightness(page)).toBeGreaterThan(600);
      await choose(page, size, "[data-theme-choice=dark]");
      expect(await brightness(page)).toBeLessThan(200);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await page.goto("/about");
      expect(await brightness(page)).toBeLessThan(200);
      await page.emulateMedia({ colorScheme: "dark" });
      await choose(page, size, "[data-theme-choice=light]");
      expect(await brightness(page)).toBeGreaterThan(600);
    });
  });

test.describe("on a laptop", () => {
  test.use({ ...onDevice(LAPTOP), colorScheme: "light" });

  test("the map changes its pins and colours without loading again, and keeps its view", async ({ page }) => {
    await open(page, "/search?areas=%5B%22Shibuya%22%5D");
    await mapReady(page);
    const canvas = await page.locator("#m-map canvas").elementHandle();
    const pin = page.locator(".pin.price").first();
    await expect(pin).toHaveText(/^¥\d+k$/);
    const place = () => pin.evaluate((e) => (e as HTMLElement).style.transform);
    const before = [await page.locator(".pin").count(), await place()];
    await choose(page, LAPTOP, "[data-currency=usd]");
    await expect(pin).toHaveText(/^\$[\d,]+$/);
    expect([await page.locator(".pin").count(), await place()]).toEqual(before);
    await page.locator("#m-shade").selectOption("price");
    const tint = () => page.locator("#m-key .ramp i").first().getAttribute("style");
    const light = await tint();
    await choose(page, LAPTOP, "[data-theme-choice=dark]");
    expect(await tint()).not.toBe(light);
    expect(await canvas?.evaluate((e) => e.isConnected)).toBe(true);
  });

  test("the map takes a theme and a currency that were chosen while it was still loading", async ({ page }) => {
    let go = () => {};
    const chosen = new Promise<void>((resolve) => {
      go = resolve;
    });
    await page.route("**/map/base.json", async (route) => {
      await chosen;
      await route.continue();
    });
    const asked = page.waitForRequest("**/map/base.json");
    await open(page, "/search?areas=%5B%22Shibuya%22%5D");
    await asked;
    await choose(page, LAPTOP, "[data-currency=usd]");
    await choose(page, LAPTOP, "[data-theme-choice=dark]");
    go();
    await mapReady(page);
    await expect(page.locator(".pin.price").first()).toHaveText(/^\$/);
    await page.locator("#m-shade").selectOption("price");
    // The lightest step is mostly the colour of the land.
    const tint = await page
      .locator("#m-key .ramp i")
      .first()
      .evaluate((e) => getComputedStyle(e).backgroundColor);
    expect((tint.match(/\d+/g) ?? []).reduce((sum, v) => sum + Number(v), 0)).toBeLessThan(200);
  });

  for (const address of ["/", "/about", "/staff"])
    test(`the city behind the heading and the footer go with the theme on ${address}`, async ({ page }) => {
      const city = () => page.locator(".sky").evaluate((e) => getComputedStyle(e).backgroundImage);
      await page.goto(address);
      await ready(page, "#gear");
      for (const system of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: system });
        for (const [theme, picture] of [
          ["dark", "skyline-night.svg"],
          ["light", "skyline-day.svg"],
        ] as const) {
          await choose(page, LAPTOP, `[data-theme-choice=${theme}]`);
          expect(await city()).toContain(picture);
          expect((await page.request.get(`/${picture}`)).headers()["content-type"]).toContain("image/svg");
          // Dark words on a light ground, or the other way round.
          for (const [words, ground] of [
            [".top h1", ".top"],
            ["#how .lead >> nth=0", "#how"],
          ] as const) {
            const contrast = (await brightness(page, ground)) - (await brightness(page, words, "color"));
            expect(theme === "light" ? contrast : -contrast).toBeGreaterThan(400);
          }
        }
      }
    });

  test("until someone chooses, and again with Auto, the theme follows the system", async ({ page }) => {
    await open(page);
    expect(await brightness(page)).toBeGreaterThan(600);
    await page.emulateMedia({ colorScheme: "dark" });
    expect(await brightness(page)).toBeLessThan(200);
    await page.locator("#gear").click();
    await expect(settings(page).locator("[data-theme-choice][aria-pressed=true]")).toHaveText("Auto");
    await page.keyboard.press("Escape");

    await choose(page, LAPTOP, "[data-theme-choice=light]");
    expect(await brightness(page)).toBeGreaterThan(600);
    await choose(page, LAPTOP, "[data-theme-choice=auto]");
    expect(await brightness(page)).toBeLessThan(200);
    await page.goto("/about");
    expect(await brightness(page)).toBeLessThan(200);
    await page.emulateMedia({ colorScheme: "light" });
    expect(await brightness(page)).toBeGreaterThan(600);
  });

  test.describe("while the scripts are still on their way", () => {
    test.use({ allowErrors: /ERR_FAILED/ });
    test("the page is in the chosen theme already", async ({ page }) => {
      await open(page);
      await choose(page, LAPTOP, "[data-theme-choice=dark]");
      // Only the script in the head runs.
      await page.route("**/assets/*.js", (route) => route.abort());
      await page.goto("/about");
      expect(await brightness(page)).toBeLessThan(200);
    });
  });

  test("other tabs follow", async ({ page, context }) => {
    await open(page);
    const other = await context.newPage();
    await other.goto("/about");
    await choose(page, LAPTOP, "[data-currency=usd]");
    await choose(page, LAPTOP, "[data-theme-choice=dark]");
    await expect(other.locator(".wishes")).toContainText("$1,543");
    await expect(other.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("what was typed stays when the currency changes, and a typed price in dollars is understood", async ({ page }) => {
    await open(page);
    await page.locator("#q").fill("somewhere with a garden");
    await choose(page, LAPTOP, "[data-currency=usd]");
    await expect(page.locator("#q")).toHaveValue("somewhere with a garden");
    // The stand-in for the model reads filters from the request as the Worker passes it on.
    await ask(page, 'under $1,500 {"max_monthly":243000}');
    await expect(chips(page)).toHaveText(["Up to $1,500/month"]);
    await expect(page.locator("nav #q")).toHaveValue(/^under \$1,500/);
  });

  test("works from the keyboard", async ({ page }) => {
    await open(page);
    await page.locator("#gear").focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(page.locator("#lang")).toBeFocused();
    for (let i = 0; i < 2; i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await expect(settings(page).locator("[data-currency=usd]")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(settings(page)).toBeHidden();
    await expect(page.locator("#gear")).toBeFocused();
  });
});
