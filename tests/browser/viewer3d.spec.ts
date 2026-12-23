// The 3D view. Drawn without a graphics card, so these are the slow ones: npx playwright test --project 3d
import type { Locator } from "@playwright/test";
import listings from "../../data/listings.json" with { type: "json" };
import { cards, expect, fingers, LAPTOP, leftoverEnglish, named, onDevice, open, PHONE, press, type Size, searchFor, test } from "./page.ts";

type Page = Parameters<typeof open>[0];
interface Pose {
  /** Turn, tilt, distance, and the point looked at. */
  th: number;
  ph: number;
  r: number;
  x: number;
  y: number;
  z: number;
  fit: number;
}
/** Where the camera is going. */
const pose = (page: Page): Promise<Pose> =>
  page.evaluate(() => {
    const { state } = (document.querySelector("#tour") as unknown as { view: { state: { goal: Pose; fit: number } } }).view;
    return { ...state.goal, fit: state.fit };
  });
const inView = (page: Page) => page.locator("#tour.on").waitFor({ timeout: 40_000 });
const pressed = (at: Locator) => expect(at).toHaveAttribute("aria-pressed", "true");
const photos = (page: Page) => page.locator("#s-body figure canvas");
/** Homes with more than one floor, and a flat. */
const [TWO_FLOORS, THREE_FLOORS, FLAT] = ["TR-1330", "TR-1378", "TR-1007"];

async function visit(page: Page, id: string, size: Size) {
  const { lat, lng } = listings.find((l) => l.id === id) as (typeof listings)[number];
  await open(page, searchFor({ near: { lat, lng, km: 0.05 } }));
  await press(page.locator(`[data-home=${id}] [data-tour]`), size);
  await inView(page);
}
const nameInView = async (page: Page, i = 0) => {
  const box = await page.locator(".names button:not(.off)").nth(i).boundingBox();
  if (!box) throw new Error("no name in view");
  return [box.x + box.width / 2, box.y + box.height / 2] as const;
};

for (const size of [LAPTOP, PHONE])
  test.describe(named(size), () => {
    test.use(onDevice(size));

    test("from the card, to the details, and back", async ({ page }) => {
      await open(page);
      await press(cards(page).first().locator("[data-tour]"), size);
      await inView(page);
      for (const side of ["n", "e", "s", "w"]) {
        await press(page.locator(`#tour [data-side=${side}]`), size);
        await pressed(page.locator(`#tour [data-side=${side}]`));
      }
      const names = page.locator(".names button:not(.off)");
      await expect(names.first()).toBeVisible();
      await press(page.locator("[data-do=names]"), size);
      await expect(names).toHaveCount(0);
      const before = await pose(page);
      await press(page.locator("[data-do=spin]"), size);
      await expect.poll(async () => (await pose(page)).th).not.toBe(before.th);
      await press(page.locator("[data-do=home]"), size);
      await expect(page.locator("[data-do=spin]")).toHaveAttribute("aria-pressed", "false");

      await press(page.locator("[data-do=details]"), size);
      await expect(page.locator("#sheet")).toBeVisible();
      await expect.poll(() => photos(page).count(), { timeout: 40_000 }).toBeGreaterThanOrEqual(4);
      // Real pictures have many colours.
      const colours = await photos(page).evaluateAll((all) =>
        (all as HTMLCanvasElement[]).map((c) => {
          const seen = new Set<number>();
          const { data } = (c.getContext("2d") as CanvasRenderingContext2D).getImageData(0, 0, c.width, c.height);
          for (let i = 0; i < data.length; i += 404) seen.add((data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4));
          return seen.size;
        }),
      );
      expect(Math.min(...colours)).toBeGreaterThan(12);
      await press(page.locator("#s-body [data-at='2']"), size);
      await expect(page.locator("#s-body .cap")).toHaveText("From the east");
      await press(page.locator("#s-body .go3"), size);
      await inView(page);
      await pressed(page.locator("#tour [data-side=e]"));
      await page.keyboard.press("Escape");
      await expect(page.locator("#tour")).toBeHidden();
      await expect(page.locator("#sheet")).toBeVisible();
      await page.goBack();
      await expect(page.locator("#sheet")).toBeHidden();
      await expect(page).toHaveURL("/");
    });

    test("no control covers another", async ({ page }) => {
      await visit(page, TWO_FLOORS, size);
      const clashes = await page.evaluate(() => {
        const all = [...document.querySelectorAll("#tour .bar3>*, #tour .deck>*, #tour .side>*, #tour .storeys:not([hidden])")]
          .map((e) => [e.className, e.getBoundingClientRect()] as const)
          .filter(([, r]) => r.width);
        const out = all.filter(([, r]) => r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5).map(([name]) => `${name} is off the screen`);
        for (const [i, [name, a]] of all.entries())
          for (const [other, b] of all.slice(i + 1))
            if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) out.push(`${name} covers ${other}`);
        return out;
      });
      expect(clashes).toEqual([]);
    });
  });

test.describe("with a mouse and keys", () => {
  test.use(onDevice({ width: 1280, height: 720 }));
  const laptop = { width: 1280, height: 720 };

  test("drag, wheel, right-drag and double click", async ({ page }) => {
    await visit(page, FLAT, laptop);
    const [x, y] = [640, 330];
    let was = await pose(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 160, y + 40, { steps: 6 });
    await page.mouse.up();
    let now = await pose(page);
    expect(Math.abs(now.th - was.th)).toBeGreaterThan(0.3);
    expect(Math.abs(now.ph - was.ph)).toBeGreaterThan(0.05);
    was = await pose(page);
    await page.mouse.wheel(0, -500);
    await expect.poll(async () => (await pose(page)).r).toBeLessThan(was.r * 0.75);
    was = await pose(page);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(x + 100, y, { steps: 4 });
    await page.mouse.up({ button: "right" });
    now = await pose(page);
    expect(Math.hypot(now.x - was.x, now.z - was.z)).toBeGreaterThan(0.2);
    expect(now.th).toBeCloseTo(was.th, 5);
    await page.keyboard.press("0");
    await page.waitForTimeout(1500);
    was = await pose(page);
    await page.mouse.dblclick(x + 80, y + 40);
    await expect.poll(async () => (await pose(page)).r).toBeLessThan(was.r * 0.7);
  });

  test("the names of rooms: wheel, drag and click go through them", async ({ page }) => {
    await visit(page, FLAT, laptop);
    let was = await pose(page);
    await page.mouse.move(...(await nameInView(page)));
    await page.mouse.wheel(0, -300);
    await expect.poll(async () => (await pose(page)).r).toBeLessThan(was.r * 0.8);
    await page.keyboard.press("0");
    await page.waitForTimeout(1500);
    const [x, y] = await nameInView(page);
    was = await pose(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 120, y, { steps: 5 });
    await page.waitForTimeout(700);
    const held = await pose(page);
    expect(held.th).not.toBe(was.th);
    await page.mouse.up();
    await page.waitForTimeout(300);
    expect((await pose(page)).th).toBeCloseTo(held.th, 2);
    await page.keyboard.press("0");
    await page.waitForTimeout(1800);
    was = await pose(page);
    await page.mouse.click(...(await nameInView(page, 1)));
    await expect.poll(async () => (await pose(page)).r).toBeLessThan(was.r * 0.8);
    expect(
      await page.locator(".names button").evaluateAll((all) => (all as HTMLButtonElement[]).every((b) => (b.classList.contains("off") ? b.tabIndex < 0 : b.tabIndex === 0))),
    ).toBe(true);
  });

  test("every key does its work, and zooming stops at its limits", async ({ page }) => {
    await visit(page, FLAT, laptop);
    const keys: [string, (was: Pose, now: Pose) => boolean][] = [
      ["ArrowLeft", (a, b) => a.th !== b.th],
      ["ArrowUp", (a, b) => a.ph !== b.ph],
      ["+", (a, b) => b.r < a.r],
      ["-", (a, b) => b.r > a.r],
      ["Shift+ArrowRight", (a, b) => a.x !== b.x || a.z !== b.z],
      ["e", (a, b) => a.th !== b.th],
      ["t", (_, b) => b.ph < 0.05],
    ];
    for (const [key, works] of keys) {
      const was = await pose(page);
      await page.keyboard.press(key);
      await expect.poll(async () => works(was, await pose(page)), `key ${key}`).toBe(true);
    }
    for (let i = 0; i < 12; i++) await page.keyboard.press("+");
    await expect(page.locator("[data-do=in]")).toHaveAttribute("aria-disabled", "true");
    for (let i = 0; i < 22; i++) await page.keyboard.press("-");
    await expect(page.locator("[data-do=out]")).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("?");
    await expect(page.locator(".help")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".help")).toBeHidden();
    await expect(page.locator("#tour .deck")).toBeVisible();
  });

  test("floors keep the angle", async ({ page }) => {
    await visit(page, THREE_FLOORS, laptop);
    await page.mouse.move(640, 300);
    await page.mouse.down();
    await page.mouse.move(760, 300, { steps: 4 });
    await page.waitForTimeout(120);
    await page.mouse.up();
    await page.waitForTimeout(300);
    const was = await pose(page);
    await page.locator("[data-floor='1']").click();
    await pressed(page.locator("[data-floor='1']"));
    await expect.poll(async () => Math.abs((await pose(page)).th - was.th)).toBeLessThan(0.01);
    await page.keyboard.press("a");
    await pressed(page.locator("[data-floor=null]"));
    expect(Math.abs((await pose(page)).r / was.r - 1)).toBeLessThan(0.02);
  });

  test("Back right after closing 3D closes the details below it", async ({ page }) => {
    await open(page);
    await cards(page).first().locator(".yen").click();
    await page.locator("#s-body .go3").click({ timeout: 40_000 });
    await inView(page);
    await page.evaluate(() => {
      document.querySelector<HTMLElement>("#tour [data-do=close]")?.click();
      history.back();
    });
    await expect(page.locator("#tour")).toBeHidden();
    await expect(page.locator("#sheet")).toBeHidden();
    await expect(page).toHaveURL("/");
  });

  test("graphics that are lost come back, with the same view", async ({ page }) => {
    await visit(page, FLAT, laptop);
    const was = await pose(page);
    const graphics = await page.evaluateHandle(() => {
      const { stage } = (document.querySelector("#tour") as unknown as { view: { stage: { r: { getContext(): WebGL2RenderingContext } } } }).view;
      return stage.r.getContext().getExtension("WEBGL_lose_context") as WEBGL_lose_context;
    });
    await graphics.evaluate((g) => g.loseContext());
    await expect(page.locator("#tour .wait")).toContainText("Reloading");
    await graphics.evaluate((g) => g.restoreContext());
    await inView(page);
    expect((await pose(page)).r).toBeCloseTo(was.r, 1);
  });
});

test.describe("with fingers", () => {
  test.use(onDevice(PHONE));

  test("swipe, pinch and two fingers", async ({ page }) => {
    await visit(page, TWO_FLOORS, PHONE);
    const cdp = await page.context().newCDPSession(page);
    const [x, y] = [195, 380];
    // Few, because each waits until the last one is drawn.
    const steps = [0, 2, 5, 7];
    let was = await pose(page);
    await fingers(
      cdp,
      steps.map((i) => [[x + i * 15, y]]),
    );
    await expect.poll(async () => Math.abs((await pose(page)).th - was.th)).toBeGreaterThan(0.2);
    was = await pose(page);
    await fingers(
      cdp,
      steps.map((i) => [
        [x - 40 - i * 8, y],
        [x + 40 + i * 8, y],
      ]),
    );
    await expect.poll(async () => (await pose(page)).r).toBeLessThan(was.r * 0.7);
    was = await pose(page);
    await fingers(
      cdp,
      steps.map((i) => [
        [x - 40, y + i * 10],
        [x + 40, y + i * 10],
      ]),
    );
    await expect
      .poll(async () => {
        const now = await pose(page);
        return Math.hypot(now.x - was.x, now.z - was.z);
      })
      .toBeGreaterThan(0.2);
    // Pinching a control must not zoom the page itself.
    const box = await page.locator("#tour [data-side=e]").boundingBox();
    if (!box) throw new Error("no button");
    await fingers(
      cdp,
      steps.map((i) => [
        [box.x - i * 9, box.y + 10],
        [box.x + 30 + i * 9, box.y + 10],
      ]),
    );
    expect(await page.evaluate(() => visualViewport?.scale)).toBeCloseTo(1, 1);
  });

  test("help speaks of touch, and the start view restores floors and walls", async ({ page }) => {
    await visit(page, TWO_FLOORS, PHONE);
    await page.locator(".deck [data-do=help]").tap();
    await expect(page.locator(".help h3").first()).toHaveText("Touch");
    await page.locator(".help .shut").tap();
    await expect(page.locator(".help")).toBeHidden();
    await page.locator("[data-floor='1']").tap();
    await page.locator("[data-walls=low]").tap();
    await page.locator("[data-do=home]").tap();
    for (const at of ["[data-floor=null]", "[data-walls=cut]", "[data-side=s]"]) await pressed(page.locator(`#tour ${at}`));
  });
});

test.describe("in Japanese", () => {
  test.use(onDevice(LAPTOP));
  test("the rooms, the controls and the help are too", async ({ page }) => {
    await open(page, "/ja");
    await cards(page).first().locator("[data-tour]").click();
    await inView(page);
    await expect(page.locator("#tour .names")).toContainText("洋室");
    await page.locator(".deck [data-do=help]").click();
    await expect(page.locator(".help h3").first()).toHaveText("マウス");
    expect(await leftoverEnglish(page)).toEqual([]);
  });
});

test.describe("when it can't load", () => {
  test.use({ ...onDevice(LAPTOP), allowErrors: /ERR_FAILED/ });

  test("a failed download says so, and the next try works", async ({ page }) => {
    await open(page);
    await page.route("**/view3d*.js", (route) => route.abort());
    const button = cards(page).first().locator("[data-tour]");
    await button.click();
    await expect(page.locator("#toast")).toContainText("didn't load");
    await page.unroute("**/view3d*.js");
    await button.click();
    await inView(page);
  });

  test("a late 3D view does not open over something else", async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((done) => {
      release = done;
    });
    await page.route("**/view3d*.js", async (route) => {
      await held;
      await route.continue();
    });
    await open(page);
    await cards(page).first().locator("[data-tour]").click();
    await expect(page.locator("[data-tour][aria-busy=true]")).toHaveCount(1);
    await cards(page).nth(1).locator(".yen").click();
    release();
    await expect.poll(() => photos(page).count(), { timeout: 40_000 }).toBeGreaterThan(0);
    await expect(page.locator("#sheet")).toBeVisible();
    await expect(page.locator("#tour")).toBeHidden();
  });

  test("without 3D graphics the plan stands alone", async ({ page }) => {
    await page.addInitScript(() => Reflect.deleteProperty(window, "WebGL2RenderingContext"));
    await open(page);
    await cards(page).first().locator(".yen").click();
    await expect(page.locator("#s-body figure")).toHaveCount(1);
    await expect(page.locator("#s-body .go3")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(
      cards(page)
        .first()
        .getByRole("button", { name: /^Details of/ }),
    ).toBeVisible();
    await expect(page.locator("[data-tour]")).toHaveCount(0);
  });
});
