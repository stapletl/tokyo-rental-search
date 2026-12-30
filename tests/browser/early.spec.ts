// What people press or type before the scripts of a page run, as on a slow connection. A press must be done later, and no word be lost.
import type { Page } from "@playwright/test";
import { asked, cards, chips, count, expect, LAPTOP, named, onDevice, PHONE, press, ready, type Size, searchFor, test } from "./page.ts";

/** Opens a page whose scripts don't come until they are let in. */
async function openEarly(page: Page, address: string) {
  let letIn = () => {};
  const gate = new Promise<void>((resolve) => {
    letIn = resolve;
  });
  await page.route(/\/assets\/.*\.js/, async (route) => {
    await gate;
    await route.fallback();
  });
  await page.goto(address, { waitUntil: "commit" });
  await page.locator("footer").waitFor();
  return async () => {
    expect(await page.evaluate(() => !!window.early)).toBe(true);
    letIn();
    await ready(page);
  };
}

/** Goes into the search box. The example in it is selected, so that the first letter takes its place. */
async function enterBox(page: Page, size: Size) {
  const box = page.locator("#q");
  await press(box, size);
  await expect.poll(() => box.evaluate((e: HTMLTextAreaElement) => e.selectionEnd - e.selectionStart === e.value.length)).toBe(true);
}

for (const size of [LAPTOP, PHONE])
  for (const ja of ["", "/ja"])
    test.describe(`${named(size)} ${ja || "/"}`, () => {
      test.use(onDevice(size));
      const start = ja || "/";
      const search = ja + searchFor({ pet: "cat" });

      for (const address of [start, search])
        test(`${address}: an early press on a home opens it, and one on a button does what it says`, async ({ page }) => {
          let run = await openEarly(page, address);
          const card = cards(page).first();
          await press(card.locator(".yen"), size);
          await expect(page.locator("#sheet")).toBeHidden();
          await run();
          await expect(page.locator("#sheet")).toBeVisible();

          run = await openEarly(page, address);
          await press(card.locator("[data-pin]"), size);
          await run();
          await expect(card.locator("[data-pin]")).toHaveAttribute("aria-pressed", "true");

          // By the next visit it is being compared, which the page only learns when it runs. The press asked for that, not for the opposite.
          run = await openEarly(page, address);
          await expect(card.locator("[data-pin]")).toHaveAttribute("aria-pressed", "false");
          await press(card.locator("[data-pin]"), size);
          await run();
          await expect(card.locator("[data-pin]")).toHaveAttribute("aria-pressed", "true");
        });

      for (const [address, how] of [
        [start, "the button"],
        [search, "Enter"],
      ])
        test(`${address}: an early search with ${how} is asked in the words that were typed`, async ({ page }) => {
          const words = `early ${size.width}${ja} by ${how}, round ${test.info().repeatEachIndex} {"pet":"dog"}`;
          const run = await openEarly(page, address);
          await enterBox(page, size);
          await page.keyboard.type(words);
          if (how === "Enter") await page.keyboard.press("Enter");
          else await press(page.locator("#go"), size);
          await expect(page.locator("#q")).toHaveValue(words);
          expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(address);
          await run();
          await expect(page).toHaveURL(/pet=dog/);
          expect(await asked(words.slice(0, words.indexOf("{")))).toHaveLength(1);
          // From here on nothing is held, also when the start page has turned into a search.
          expect(await page.evaluate(() => "early" in window)).toBe(false);
          await press(cards(page).first().locator("[data-pin]"), size);
          await expect(cards(page).first().locator("[data-pin]")).toHaveAttribute("aria-pressed", "true");
        });

      for (const address of [start, search])
        test(`${address}: early typing stays, and goes on where it was`, async ({ page }) => {
          const run = await openEarly(page, address);
          await enterBox(page, size);
          await page.keyboard.type("near a ark");
          for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowLeft");
          await page.keyboard.type("p");
          await run();
          await expect(page.locator("#q")).toHaveValue("near a park");
          await expect(page.locator("#q")).toBeFocused();
          await page.keyboard.type("...");
          await expect(page.locator("#q")).toHaveValue("near a p...ark");
        });

      test("an early choice in the menu sorts the homes, and a home that was pressed after it isn't lost", async ({ page }) => {
        const run = await openEarly(page, search);
        const menu = page.locator("#sort");
        const first = cards(page).first();
        const before = (await first.getAttribute("data-home")) ?? "";
        await menu.selectOption("monthly_low");
        await press(first.locator("[data-pin]"), size);
        await run();
        await expect(menu).toHaveValue("monthly_low");
        await expect(first).not.toHaveAttribute("data-home", before);
        await expect(page.locator("#tray")).toBeVisible();
        expect(await page.evaluate(() => sessionStorage.getItem("compared"))).toBe(JSON.stringify([before]));
      });

      test("the staff page sends a message once, however often it was pressed early", async ({ page }) => {
        let run = await openEarly(page, `${ja}/staff`);
        for (let i = 0; i < 3; i++) await press(page.locator("[data-send]"), size);
        await expect(page.locator(".message")).toHaveCount(1);
        await run();
        await expect(page.locator(".message")).toHaveCount(2);
        await page.waitForTimeout(300);
        await expect(page.locator(".message")).toHaveCount(2);

        // The link leads to another chat, where the button would send another message than the one that was read.
        run = await openEarly(page, `${ja}/staff?again#client`);
        const label = await page.locator("[data-send]").getAttribute("aria-label");
        await press(page.locator("[data-send]"), size);
        await run();
        await expect(page.locator("[data-send]")).not.toHaveAttribute("aria-label", label ?? "");
        await page.waitForTimeout(300);
        await expect(page.locator(".message")).toHaveCount(1);
      });

      test("the About page shows the request that was pressed early", async ({ page }) => {
        const run = await openEarly(page, `${ja}/about`);
        const second = page.locator(".requests button").nth(1);
        await expect(second).toHaveAttribute("aria-pressed", "false");
        await press(second, size);
        await run();
        await expect(second).toHaveAttribute("aria-pressed", "true");
      });

      test("links and the settings don't wait for the scripts", async ({ page }) => {
        for (const address of [start, search, `${ja}/staff`, `${ja}/about`]) {
          await openEarly(page, address);
          await press(page.locator("#gear"), size);
          await expect(page.locator("#settings")).toBeVisible();
          await press(page.locator("#settings #lang"), size);
          await page.waitForURL((url) => url.pathname.startsWith("/ja") !== !!ja, { waitUntil: "commit" });
        }
      });
    });

test("a filter is dropped by an early press although its price turns into dollars", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("currency", "usd"));
  const run = await openEarly(page, searchFor({ pet: "cat", max_monthly: 150000 }));
  const chip = page.locator("#chips [data-k=max_monthly]");
  await expect(chip).toContainText("¥150,000");
  await chip.click();
  await run();
  await expect(chip).toHaveCount(0);
  await expect(chips(page).first()).toBeVisible();
  await expect(count(page)).not.toBeEmpty();
});

test("the map's own buttons do what was pressed before the map was there", async ({ page }) => {
  let letIn = () => {};
  const gate = new Promise<void>((resolve) => {
    letIn = resolve;
  });
  await page.route("**/map/base*.json", async (route) => {
    await gate;
    await route.fallback();
  });
  await page.goto("/");
  await ready(page);
  await page.locator("#m-in").click();
  await page.locator("#m-draw").click();
  await expect(page.locator("#m-draw")).toHaveAttribute("aria-pressed", "false");
  letIn();
  await expect(page.locator("#m-draw")).toHaveAttribute("aria-pressed", "true");
});
