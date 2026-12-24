// The pages beside the search: the staff page and the About page.
import { expect, LAPTOP, leftoverEnglish, named, noSidewaysScroll, onDevice, PHONE, press, test } from "./page.ts";

for (const size of [LAPTOP, PHONE])
  test.describe(named(size), () => {
    test.use(onDevice(size));

    test("the staff page runs a real search, asks before it sends and goes on with the story", async ({ page }) => {
      await page.goto("/staff");
      const app = page.locator(".chatapp");
      await expect(app.locator(".found svg")).toHaveCount(3);
      await press(app.locator(".calls summary"), size);
      await expect(app.locator(".calls pre")).toContainText('"search_listings"');
      await noSidewaysScroll(page);
      await press(app.locator(".no"), size);
      await expect(app.locator(".done")).toHaveText("Nothing was sent.");

      await press(app.locator("[data-next]"), size);
      await expect(app.locator(".list .gone")).toContainText("Drifting Cloud Gardens");
      await expect(app).toBeInViewport();
      await press(app.locator(".yes"), size);
      await expect(app.locator(".done")).toHaveText("Both viewings are requested.");
      await noSidewaysScroll(page);
    });

    test("both pages in Japanese have no English left, and link to each other", async ({ page }) => {
      await page.goto("/ja/about");
      await expect(page).toHaveTitle(/^このデモについて/);
      expect(await leftoverEnglish(page)).toEqual([]);
      await noSidewaysScroll(page);
      await press(page.locator("footer a[href='/ja/staff']"), size);
      for (const scene of [0, 1, 2]) {
        await press(page.locator(`[data-scene='${scene}']`), size);
        await expect(page.locator(".approval")).toBeVisible();
        expect(await leftoverEnglish(page)).toEqual([]);
      }
      await noSidewaysScroll(page);
      await press(page.locator("#lang"), size);
      await expect(page).toHaveURL(/\/staff$/);
      await expect(page.locator("h1")).toHaveText(/^From enquiry to application/);
    });
  });
