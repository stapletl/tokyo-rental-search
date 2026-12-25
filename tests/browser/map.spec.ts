import { ask, asked, chips, count, drawArea, example, expect, fingers, LAPTOP, mapReady, named, onDevice, open, openMap, PHONE, READ, type Size, searchFor, test } from "./page.ts";

const drawn = /Area you drew/;

for (const size of [LAPTOP, { width: 1024, height: 700 }, PHONE, { width: 320, height: 600, touch: true }] as Size[])
  test.describe(named(size), () => {
    test.use(onDevice(size));

    test("draw an area, move away, draw again and clear it", async ({ page }) => {
      await open(page);
      if (size.touch) await openMap(page, size);
      else {
        await mapReady(page);
        await page.locator(".split").evaluate((e) => e.scrollIntoView());
      }
      const clear = page.locator("#m-clear");
      const area = page.locator(size.touch ? "#m-chips" : "#chips");
      await expect(clear).toBeHidden();
      await drawArea(page);
      await expect(clear).toBeVisible();
      await expect(area).toContainText(drawn);
      // Once the map has moved, "homes in this area" joins it. The two must not overlap.
      if (size.touch) {
        const box = await page.locator("#m-map").boundingBox();
        if (!box) throw new Error("no map");
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 60, y + 30, { steps: 6 });
        await page.mouse.up();
      } else await page.locator("#m-in").click();
      await expect(page.locator("#m-here")).toBeVisible();
      const [here, gone] = [await page.locator("#m-here").boundingBox(), await clear.boundingBox()];
      if (!here || !gone) throw new Error("a button is missing");
      expect(here.x + here.width <= gone.x || here.y + here.height <= gone.y || gone.y + gone.height <= here.y).toBe(true);
      expect(gone.x + gone.width).toBeLessThanOrEqual(size.width);
      await page.locator("#m-draw").click();
      await expect(clear).toBeHidden();
      await page.locator("#m-draw").click();
      await expect(clear).toBeVisible();
      // For half a second it ignores clicks, so that a double click on the button before it doesn't undo the area.
      await page.waitForTimeout(600);
      await clear.click();
      await expect(clear).toBeHidden();
      await expect(area).not.toContainText(drawn);
    });
  });

test.describe("on a laptop", () => {
  test.use(onDevice(LAPTOP));
  test.beforeEach(async ({ page }) => {
    await open(page);
    await mapReady(page);
    await page.locator("#results").evaluate((e) => e.scrollIntoView());
  });

  test("a typed search keeps to the drawn area only if it says so", async ({ page }) => {
    await drawArea(page);
    await expect(chips(page).filter({ hasText: drawn })).toBeVisible();
    const words = `cat in the area I drew ${process.pid}`;
    await ask(page, words);
    await expect(page.locator("#say")).toHaveText(READ);
    await expect(chips(page).filter({ hasText: drawn })).toBeVisible();
    expect(JSON.stringify(await asked(words))).not.toContain("map_shape");
    await ask(page, "a cat flat");
    await expect(chips(page)).toHaveText(["Cat allowed", "Up to ¥200,000/month"]);
  });

  test("an area drawn over a place that was chosen, or cleared, can be undone", async ({ page }) => {
    await open(page, searchFor({ areas: ["Yokohama"] }));
    await mapReady(page);
    await page.locator(".split").evaluate((e) => e.scrollIntoView());
    await drawArea(page);
    await expect(page.locator("#chips")).toContainText("Area you drew");
    await page.locator("#toast button").click();
    await expect(page.locator("#chips")).toHaveText("Yokohama");
    await drawArea(page);
    await page.locator("#toast button").waitFor();
    await page.waitForTimeout(600);
    await page.locator("#m-clear").click();
    await expect(page.locator("#toast")).toContainText("Cleared.");
    await page.locator("#toast button").click();
    await expect(page.locator("#chips")).toContainText("Area you drew");
  });

  test("a straight stroke is not an area", async ({ page }) => {
    await page.locator("#m-draw").click();
    const box = await page.locator("#map").boundingBox();
    if (!box) throw new Error("no map");
    await page.mouse.move(box.x + 140, box.y + 150);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 160, box.y + box.height - 140, { steps: 12 });
    await page.mouse.up();
    await expect(page.locator("#m-hint")).toContainText("loop");
    await expect(page.locator("#map.drawing")).toBeVisible();
  });

  test("the homes in view, by button and by keyboard", async ({ page }) => {
    await page.locator("#m-in").click();
    await page.locator("#m-here").dblclick();
    await expect(page.locator("#m-clear")).toBeVisible();
    await expect(page.locator("#m-here")).toBeHidden();
    await page.waitForTimeout(600);
    await page.locator("#m-clear").focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#m-clear")).toBeHidden();
    await expect(page.locator("#toast button")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("#toast")).toBeHidden();
    await expect(page.locator("#m-draw")).toBeFocused();
  });

  test("a price on the map shows its home, and the scale follows the zoom", async ({ page }) => {
    const free = await page.evaluate(() => {
      const map = (document.querySelector("#map") as Element).getBoundingClientRect();
      for (const pin of document.querySelectorAll("#map .pin.price span")) {
        const r = pin.getBoundingClientRect();
        const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
        if (x > map.x + 30 && x < map.right - 90 && y > map.y + 80 && y < map.bottom - 40 && document.elementFromPoint(x, y) === pin) return [x, y];
      }
      return null;
    });
    if (!free) throw new Error("no price in clear space");
    await page.mouse.click(free[0], free[1]);
    await expect(page.locator("#m-strip")).toBeVisible();
    await page.locator("#m-x").click();
    await expect(page.locator("#m-strip")).toBeHidden();
    const metresPerPixel = () =>
      page.locator("#m-scale").evaluate((s) => {
        const text = s.textContent?.trim() ?? "";
        return (Number.parseFloat(text) * (text.endsWith("km") ? 1000 : 1)) / Number.parseFloat((s.querySelector("i") as HTMLElement).style.width);
      });
    const before = await metresPerPixel();
    await page.locator("#m-in").click();
    await expect.poll(async () => before / (await metresPerPixel())).toBeGreaterThan(1.95);
  });

  test("full screen: its order, its strip, and a way out of an empty map", async ({ page }) => {
    await openMap(page, LAPTOP);
    const sort = page.locator(".m-row .sort select");
    await sort.selectOption("newest");
    await expect(page.locator("#sort")).toHaveValue("newest");
    await page.locator("#m-cards").hover();
    await page.mouse.wheel(0, 400);
    await expect.poll(() => page.locator("#m-cards").evaluate((e) => e.scrollLeft)).toBeGreaterThan(200);
    await example(page, 7);
    await page.locator("[data-drop]").first().click();
    await expect(page.locator("#m-cards [data-home]").first()).toBeVisible();
    await page.goBack();
    await expect(page.locator("#map.full")).toHaveCount(0);
    await expect(count(page)).toBeVisible();
  });

  test("shading, and choosing a station for travel times", async ({ page }) => {
    await page.locator("#m-shade").selectOption("price");
    await expect(page.locator("#m-key")).toBeVisible();
    await page.locator("#m-shade").selectOption("travel");
    await page.locator("#m-key button").click();
    await expect(page.locator("#filters")).toBeVisible();
    await expect(page.locator("#h-commute_to")).toBeFocused();
  });
});

test.describe("on a phone", () => {
  test.use({ ...onDevice(PHONE), allowErrors: /ERR_FAILED|The map didn't load/ });

  test("draw with a finger, ask from the map, and come back to the list", async ({ page }) => {
    await open(page);
    await openMap(page, PHONE);
    await page.locator("#m-draw").tap();
    const box = await page.locator("#m-map").boundingBox();
    if (!box) throw new Error("no map");
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const loop = Array.from({ length: 32 }, (_, i): [number, number][] => [[x + 90 * Math.cos(i / 5), y + 80 * Math.sin(i / 5)]]);
    await fingers(await page.context().newCDPSession(page), loop);
    await expect(page.locator("#m-chips")).toContainText(drawn);
    await page.locator("#mq").fill("a cat flat in the area I drew");
    await page.locator("#m-go").tap();
    await expect(page.locator("#m-say")).toHaveText(READ);
    await expect(page.locator("#m-chips")).toContainText(drawn);
    await page.locator("#m-close").tap();
    await expect(page.locator(".page.slim")).toBeVisible();
    await expect(page.locator("#map.full")).toHaveCount(0);
  });

  test("the map loads only when it is opened, and a failed download can be tried again", async ({ page }) => {
    const loaded: string[] = [];
    page.on("request", (r) => /map-|\/map\//.test(r.url()) && loaded.push(new URL(r.url()).pathname));
    await open(page);
    await page.locator("#map").scrollIntoViewIfNeeded();
    await expect(page.locator(".m-still")).toBeVisible();
    await page.waitForTimeout(500);
    expect(loaded).toEqual(["/map/preview.svg"]);
    await page.route("**/map/base.json", (route) => route.abort());
    await page.locator("#m-tap").tap();
    await expect(page.locator("#toast")).toContainText("didn't load");
    await page.unroute("**/map/base.json");
    await openMap(page, PHONE);
    await page.locator("#m-close").tap();
    await expect(page.locator(".m-still")).toHaveCount(0);
  });

  test("the floating Map button gives way while scrolling down", async ({ page }) => {
    await open(page);
    const cdp = await page.context().newCDPSession(page);
    const swipe = (yDistance: number) => cdp.send("Input.synthesizeScrollGesture", { x: 195, y: 500, yDistance, speed: 1400 });
    const away = () => page.locator("#float").evaluate((f: HTMLElement) => f.hidden || getComputedStyle(f).opacity === "0" || f.getBoundingClientRect().top > innerHeight);
    await swipe(-1300);
    await expect.poll(away).toBe(true);
    await swipe(160);
    await expect.poll(away).toBe(false);
    await page.locator("#float").tap();
    await expect(page.locator("#map.full")).toBeVisible();
  });
});

for (const size of [
  { width: 740, height: 360, touch: true },
  { width: 683, height: 384 },
  { width: 360, height: 740, touch: true },
  { width: 820, height: 1180, touch: true },
] as Size[])
  test.describe(`full screen at ${named(size)}`, () => {
    test.use(onDevice(size));
    test("most prices can be pressed", async ({ page }) => {
      await open(page);
      await page.locator("#m-open").evaluate((b: HTMLElement) => b.click());
      await mapReady(page);
      await expect
        .poll(() =>
          page.evaluate(() => {
            const pins = [...document.querySelectorAll(".pin span")];
            const free = pins.filter((e) => {
              const r = e.getBoundingClientRect();
              return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e;
            });
            return pins.length ? free.length / pins.length : 0;
          }),
        )
        .toBeGreaterThanOrEqual(0.6);
    });
  });

// Tall phones can't zoom out far enough to leave room at the side, because the ground ends.
for (const size of [{ width: 360, height: 740, touch: true }, { width: 375, height: 812, touch: true }, PHONE, { width: 412, height: 915, touch: true }] as Size[])
  test.describe(`all homes at ${named(size)}`, () => {
    test.use(onDevice(size));
    test("every home is in view, and no pin is under a button", async ({ page }) => {
      await open(page, "/search");
      await openMap(page, size);
      await expect(page.locator("#m-count")).toHaveText("1,500 homes");
      const covered = () =>
        page.evaluate(() => {
          const boxes = (of: string) => [...document.querySelectorAll(of)].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
          const pins = boxes(".pin > span");
          const buttons = boxes(".m-tools button");
          if (!pins.length || !buttons.length) return "nothing to compare";
          return pins.filter((p) => p.left < 0 || buttons.some((b) => p.right > b.left && p.left < b.right && p.bottom > b.top && p.top < b.bottom)).length;
        });
      await expect.poll(covered).toBe(0);
    });
  });

test.describe("a slow map", () => {
  test.use(onDevice(LAPTOP));
  test("does not hold up the list", async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((done) => {
      release = done;
    });
    await page.route("**/map/base.json", async (route) => {
      await held;
      await route.continue();
    });
    await open(page);
    await example(page, 3);
    await expect(chips(page).filter({ hasText: "House" })).toBeVisible();
    await expect(page.locator("#map.ready")).toHaveCount(0);
    release();
    await mapReady(page);
    expect(await page.locator(".pin").count()).toBeGreaterThan(3);
  });
});
