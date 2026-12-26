import { ask, cards, chips, example, expect, named, noSidewaysScroll, onDevice, open, press, type Size, searchFor, test } from "./page.ts";

const SIZES: Size[] = [
  { width: 1440, height: 900 },
  { width: 1100, height: 900 },
  { width: 760, height: 900 },
  { width: 390, height: 844, touch: true },
  { width: 320, height: 600, touch: true },
];

/** Where the button and the edges are in each card, measured from its top. */
const measure = () =>
  [...document.querySelectorAll("#list article")].map((card) => {
    const top = card.getBoundingClientRect().top;
    const button = card.querySelector(".acts [data-tour]")?.getBoundingClientRect();
    return { height: Math.round(card.getBoundingClientRect().height), button: Math.round((button?.top ?? 0) - top) };
  });

for (const size of SIZES)
  test.describe(named(size), () => {
    test.use(onDevice(size));

    for (const address of ["/", "/ja"])
      test(`the buttons line up whatever the content, at ${address}`, async ({ page }) => {
        await open(page, address);
        for (let i = 1; i <= 3; i++) {
          await page.locator("#more").evaluate((b: HTMLElement) => b.click());
          await expect(cards(page)).toHaveCount(6 + 12 * i);
        }
        const all = await page.evaluate(measure);
        expect(new Set(all.map((c) => c.button)).size).toBe(1);
        const heights = all.map((c) => c.height);
        expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1);
        await noSidewaysScroll(page);
        // With more to say on each card: a trip, a landmark, and a fit.
        const question = 'quiet {"prefer":{"quiet":5,"nightlife":4},"commute_to":"Shinjuku","near":{"lat":35.6951,"lng":139.7029,"km":9,"place":"Kabukicho"},"max_monthly":150000}';
        await ask(page, question);
        await expect(cards(page).first()).toContainText(/Kabukicho/);
        expect(new Set((await page.evaluate(measure)).map((c) => c.button)).size).toBe(1);
        // And with what the closest homes lack, when none matches.
        await open(page, address.replace(/\/$/, "") + searchFor({ areas: ["Shibuya"], min_bedrooms: 2, pet: "dog", max_monthly: 300_000, features: ["sea or river view"] }));
        await expect(page.locator("#list .miss")).toHaveCount(6);
        expect(new Set((await page.evaluate(measure)).map((c) => c.button)).size).toBe(1);
        await noSidewaysScroll(page);
      });

    test("the bar stays on screen, and a new order starts at the first home", async ({ page }) => {
      await open(page);
      const prices = () => page.locator("#list .yen").evaluateAll((all) => all.map((e) => Number(e.textContent?.replace(/\D/g, ""))));
      const sort = page.locator("#sort");
      const first = await cards(page).first().locator("h3").innerText();
      await page.locator("#more").click();
      await expect(cards(page)).toHaveCount(18);
      await page.evaluate(() => scrollBy(0, 2600));
      const edges = () =>
        page.evaluate(() => {
          const box = (s: string) => (document.querySelector(s) as Element).getBoundingClientRect();
          return { bar: box("#results").top, below: box(".homes").top - box("#results").bottom, map: box("#map").top - box("#results").bottom };
        });
      await expect.poll(async () => Math.abs((await edges()).bar)).toBeLessThanOrEqual(1);
      if (size.width >= 1000) expect((await edges()).map).toBeGreaterThanOrEqual(0);

      await sort.selectOption("monthly_low");
      await expect.poll(async () => (await edges()).below).toBeGreaterThanOrEqual(0);
      expect((await edges()).below).toBeLessThanOrEqual(30);
      const low = await prices();
      expect(low).toHaveLength(18);
      expect(low).toEqual(low.toSorted((a, b) => a - b));
      await sort.selectOption("best_fit");
      await expect(cards(page).first().locator("h3")).toHaveText(first);
      await sort.selectOption("monthly_high");
      await page.locator(".want [data-m]").first().click();
      await expect(sort).toHaveValue("monthly_high");
      const high = await prices();
      expect(high).toEqual(high.toSorted((a, b) => b - a));
      await expect(page.locator("#sort option[value=commute]")).toBeDisabled();
    });

    test("any part of a card opens its details, except the buttons", async ({ page }) => {
      await open(page);
      const card = cards(page).first();
      const name = await card.locator("h3").innerText();
      const sheet = page.locator("#sheet");
      for (const part of ["h3", ".yen", ".foot .s", ".shot", ".addr"]) {
        await press(card.locator(part).first(), size);
        await expect(sheet.locator("#sheet-title")).toHaveText(name);
        await page.locator("#sheet-close").click();
        await expect(sheet).toBeHidden();
      }
      await press(card.locator("[data-pin]"), size);
      await expect(card.locator("[data-pin]")).toHaveAttribute("aria-pressed", "true");
      await expect(sheet).toBeHidden();
      if (size.touch) return;
      const address = await card.locator(".addr").boundingBox();
      if (!address) throw new Error("no address");
      await page.mouse.move(address.x + 2, address.y + 10);
      await page.mouse.down();
      await page.mouse.move(address.x + 90, address.y + 10, { steps: 5 });
      await page.mouse.up();
      await expect(sheet).toBeHidden();
      await card.locator(".name").focus();
      await page.keyboard.press("Enter");
      await expect(sheet).toBeVisible();
    });
  });

test.describe("cards", () => {
  test.use(onDevice({ width: 1366, height: 768 }));

  test("the badge stands beside the price, and only with wishes", async ({ page }) => {
    await open(page);
    const beside = await cards(page).evaluateAll((all) =>
      all.map((card) => {
        const box = (s: string) => (card.querySelector(s) as Element).getBoundingClientRect();
        const [badge, price, plan] = [box(".badge"), box(".yen"), box(".shot")];
        return badge.top > plan.bottom && Math.abs((badge.top + badge.bottom - price.top - price.bottom) / 2) < 4;
      }),
    );
    expect(beside).not.toContain(false);
    await example(page, 3);
    await expect(chips(page).filter({ hasText: "Parking" })).toBeVisible();
    await expect(page.locator("#list .badge")).toHaveCount(0);
  });

  test("sorting says that only the good fits are listed, and offers the rest", async ({ page }) => {
    await open(page);
    await example(page, 1);
    await page.locator("#sort").selectOption("monthly_low");
    const cheapest = async () => Number((await page.locator("#list .yen").first().innerText()).replace(/\D/g, ""));
    const among = await cheapest();
    await page.locator("#every button").click();
    await expect.poll(cheapest).toBeLessThan(among);
  });

  test("the distance to a landmark, on foot and by bike", async ({ page }) => {
    await open(page);
    await ask(page, 'home from Kabukicho {"near":{"lat":35.6951,"lng":139.7029,"km":2,"place":"Kabukicho"},"max_monthly":130000}');
    await expect(cards(page).first()).toContainText(/\d+ min walk to Kabukicho, \d+ min by bike/);
    await cards(page).first().locator(".yen").click();
    await expect(page.locator("#s-body")).toContainText("Getting to Kabukicho");
  });

  test("random use stays consistent", async ({ page }) => {
    // A hundred clicks, many of which draw the map again: most of a minute on a slow computer.
    test.slow();
    await open(page);
    // The same "random" order each time.
    let seed = 4;
    const random = (n: number) => {
      seed = (seed * 16807) % 2147483647;
      return seed % n;
    };
    const things = [".want .pill", "#chips .chip", "#more", "#list [data-pin]", "#every button", "#eg button", "#m-open", "#m-close"];
    for (let i = 0; i < 100; i++) {
      if (i % 9 === 0)
        await page.locator("#sort").evaluate((e, n) => {
          const s = e as unknown as HTMLSelectElement;
          const options = [...s.options].filter((o) => !o.disabled);
          s.value = options[n % options.length].value;
          s.dispatchEvent(new Event("change", { bubbles: true }));
        }, random(9));
      const shown = await page.evaluate(
        ([selector, n]) => {
          const found = [...document.querySelectorAll<HTMLElement>(selector as string)].filter((e) => e.offsetParent && !e.closest("[inert]"));
          found[(n as number) % Math.min(found.length, 9)]?.click();
          return new Promise<{ cards: number; count: string }>((done) =>
            setTimeout(() => done({ cards: document.querySelectorAll("#list article:not(:has(.miss))").length, count: document.querySelector("#count")?.textContent ?? "" }), 30),
          );
        },
        [things[random(things.length)], random(9)] as const,
      );
      expect(shown.cards === 0, `after ${i + 1} clicks: ${shown.count}`).toBe(shown.count.startsWith("Nothing"));
    }
  });
});
