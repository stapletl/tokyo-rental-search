import listings from "../../data/listings.json" with { type: "json" };
import region from "../../data/region.json" with { type: "json" };
import { ask, cards, chips, count, example, expect, LAPTOP, named, noSidewaysScroll, onDevice, open, PHONE, press, READ, searchFor, test } from "./page.ts";

for (const size of [LAPTOP, PHONE])
  test.describe(named(size), () => {
    test.use(onDevice(size));

    test("every example gives its own results, and the tough one offers a way out", async ({ page }) => {
      await open(page);
      const seen = new Set<string>();
      for (let i = 0; i < 8; i++) {
        await example(page, i);
        await expect(page.locator("#q")).toHaveValue(/./);
        // The page starts with the first one. Each of the others has to change the count.
        if (i) await expect(count(page)).not.toHaveText([...seen].at(-1) ?? "", { useInnerText: true });
        seen.add(await count(page).innerText());
      }
      expect(seen.size).toBe(8);
      await expect(count(page)).toContainText("Nothing");
      await press(page.locator("#loose button").first(), size);
      await expect(count(page)).not.toContainText("Nothing");
      await noSidewaysScroll(page);
    });

    test("when nothing matches, the way out comes first, and then the closest homes with what they lack", async ({ page }) => {
      await open(page, searchFor({ prefer: { quiet: 5 }, pet: "dog", features: ["sea or river view"], min_bedrooms: 1, max_monthly: 200_000 }));
      await expect(count(page)).toContainText("Nothing");
      await expect(page.locator("#list .part")).toHaveText("Closest homes");
      await expect(cards(page)).toHaveCount(6);
      await expect(page.locator("#list .miss")).toHaveCount(6);
      await expect(page.locator("#list .miss").first()).toHaveText(/^Doesn't match: (Sea or river view|Small dog allowed|1 bedroom or more)$/);
      await expect(page.locator("#list .badge")).toHaveCount(0);
      const top = (selector: string) => page.locator(selector).evaluate((e) => e.getBoundingClientRect().top);
      expect(await top("#loose")).toBeLessThanOrEqual(await top("#map"));
      expect(await top("#loose")).toBeLessThan(size.height);
      await press(page.locator("#loose button").first(), size);
      await expect(page.locator("#list .miss")).toHaveCount(0);
      await expect(count(page)).toContainText("115");
    });

    test("clear all, then what matters most", async ({ page }) => {
      await open(page);
      await example(page, 0);
      await press(page.locator("#chips [data-clear]"), size);
      await expect(count(page)).toContainText("1,500");
      await press(page.locator(".want [data-m=quiet]"), size);
      await press(page.locator(".want [data-m=cafes]"), size);
      await expect(count(page)).toContainText("good fit");
      await expect(cards(page).first().locator(".badge")).toHaveText(/% fit/);
    });

    test("clear all can be undone, on the page and in the filters window", async ({ page }) => {
      await open(page, searchFor({ pet: "cat", max_monthly: 120_000, prefer: { quiet: 5 } }));
      const before = await count(page).innerText();
      const undo = page.locator("#toast button");
      await press(page.locator("#chips [data-clear]"), size);
      await expect(count(page)).toContainText("1,500");
      await press(undo, size);
      await expect(count(page)).toHaveText(before, { useInnerText: true });
      await expect(undo).toBeHidden();

      // Nothing beside an open window can be pressed. The message goes into it, and stays when it closes.
      await press(page.locator(".ctl [data-filters]"), size);
      await press(page.locator("#filters .dfoot [data-clear]"), size);
      await press(undo, size);
      await expect(page.locator("#f-show")).not.toContainText("1,500");
      await press(page.locator("#filters .dfoot [data-clear]"), size);
      await press(page.locator("#f-show"), size);
      await expect(page.locator("#filters")).toBeHidden();
      await press(undo, size);
      await expect(chips(page)).toHaveCount(2);

      // After the next change it is too late.
      await press(page.locator("#chips [data-clear]"), size);
      await expect(undo).toBeVisible();
      await press(page.locator(".want [data-m=cafes]"), size);
      await expect(undo).toBeHidden();
    });

    test("the filters window, and a chip for each filter", async ({ page }) => {
      await open(page, "/search");
      await press(page.locator(".ctl [data-filters]"), size);
      await page.locator("#h-beds").selectOption("2-");
      await page.locator("#h-commute_to").fill("kichijoji");
      await page.locator("#h-commute_to").press("Tab");
      await page.locator("#h-max_commute_minutes").selectOption("50");
      await page.locator("#ticks [data-k=parking]").check({ force: true });
      await expect(page.locator("#f-show")).toHaveText(/^Show/);
      expect(await page.locator("#filters .dbody").evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
      await press(page.locator("#f-show"), size);
      await expect(chips(page).filter({ hasText: "50 min to Kichijoji" })).toBeVisible();
      await expect(chips(page).filter({ hasText: "Parking" })).toBeVisible();
    });
  });

test.describe("filters", () => {
  test.use(onDevice(LAPTOP));
  const matching = (f: (l: (typeof listings)[number]) => boolean) => new RegExp(`^${listings.filter(f).length.toLocaleString("en-US")}\\b`);

  test("counts agree with the listings", async ({ page }) => {
    await open(page, "/search");
    await page.locator(".ctl [data-filters]").click();
    const lift = page.locator("#ticks [data-k='features:elevator']");
    const bikes = page.locator("#ticks [data-k='features:bike parking']");
    await lift.check({ force: true });
    await expect(count(page)).toHaveText(matching((l) => l.features.includes("elevator")));
    await bikes.check({ force: true });
    await page.locator("#h-max_floor").selectOption("3");
    await page.locator("#h-layouts").selectOption("1LDK");
    await expect(count(page)).toHaveText(matching((l) => l.features.includes("elevator") && l.features.includes("bike parking") && l.floor <= 3 && l.layout === "1LDK"));
    await expect(page.locator("#also")).toBeHidden();
    await page.keyboard.press("Escape");
    expect((await chips(page).allInnerTexts()).sort()).toEqual(["1LDK", "3rd floor or lower", "Bicycle parking", "Elevator"]);
    await expect(page.locator(".ctl .n")).toHaveText("4");
    await chips(page).filter({ hasText: "Elevator" }).click();
    await expect(count(page)).toHaveText(matching((l) => l.features.includes("bike parking") && l.floor <= 3 && l.layout === "1LDK"));
    await page.locator(".ctl [data-filters]").click();
    await expect(lift).not.toBeChecked();
    await expect(bikes).toBeChecked();
  });

  test("a train line, a lowest floor, a largest size and air conditioning", async ({ page }) => {
    await open(page, "/search");
    await page.locator(".ctl [data-filters]").click();
    const line = page.locator("#h-lines");
    await expect(line.locator("optgroup").first()).toHaveAttribute("label", "JR");
    await line.selectOption("Tokyu Toyoko");
    await page.locator("#h-min_floor").selectOption("2");
    await page.locator("#h-max_size_m2").selectOption("40");
    await page.locator("#h-min_monthly").selectOption("80000");
    await page.locator("#ticks [data-k='features:air conditioning']").check({ force: true });
    const on = new Set(region.stations.filter((s) => s.lines.includes("Tokyu Toyoko")).map((s) => s.name));
    const right = matching((l) => on.has(l.station) && l.floor >= 2 && l.size_m2 <= 40 && l.rent + l.management_fee >= 80_000 && l.features.includes("air conditioning"));
    await expect(count(page)).toHaveText(right);
    await page.keyboard.press("Escape");
    expect((await chips(page).allInnerTexts()).sort()).toEqual(["2nd floor or higher", "Air conditioning", "From ¥80,000/month", "On the Tokyu Toyoko line", "Up to 40 m²"]);
    // The address has them all.
    await page.reload();
    await expect(count(page)).toHaveText(right);
    await expect(chips(page)).toHaveCount(5);
  });

  test("the newest listings first, each with its day", async ({ page }) => {
    await open(page, "/search");
    await expect(cards(page).first().locator(".facts")).toContainText("Built");
    await page.locator("#sort").selectOption("newly_listed");
    await expect(cards(page).first().locator(".facts")).toContainText("Listed 22 Dec");
    await expect(cards(page).first().locator(".facts")).not.toContainText("Built");
    await cards(page).first().locator(".yen").click();
    await expect(page.locator("#s-body")).toContainText("22 December 2026");
  });

  test("any pet, and a good view, by hand", async ({ page }) => {
    await open(page, "/search");
    await page.locator(".ctl [data-filters]").click();
    await page.locator("#h-pet").selectOption("any");
    await page.keyboard.press("Escape");
    await expect(chips(page)).toHaveText(["Pets allowed"]);
    await expect(count(page)).toHaveText(matching((l) => l.pets !== "none"));
    await page.locator(".want [data-m=view]").click();
    await expect(count(page)).toContainText("of 368 matches");
    await expect(cards(page).first()).toContainText(/High up, on floor \d+|Sea or river view/i);
  });

  test("the station box helps with a misspelt name", async ({ page }) => {
    await open(page);
    await page.locator(".ctl [data-filters]").click();
    const box = page.locator("#h-commute_to");
    await box.fill("Heathrow");
    await box.press("Tab");
    await expect(page.locator("#h-err")).toHaveText(/./);
    await box.fill("Shinjuk");
    await box.press("Tab");
    await page.locator("#h-err [data-s]").first().click();
    await expect(box).toHaveValue(/Shinjuku/);
  });

  test("filters the model sets show in the same places", async ({ page }) => {
    await open(page);
    await ask(page, 'a lift {"layouts":["1LDK","2LDK"],"max_floor":4,"features":["elevator","sea or river view"]}');
    await expect(page.locator("#say")).toHaveText(READ);
    expect((await chips(page).allInnerTexts()).sort()).toEqual(["1LDK or 2LDK", "4th floor or lower", "Elevator", "Sea or river view"]);
    await page.locator(".ctl [data-filters]").click();
    await expect(page.locator("#ticks [data-k='features:elevator']")).toBeChecked();
    await expect(page.locator("#h-layouts option:checked")).toHaveText("1LDK or 2LDK");
    await expect(page.locator("#also-chips")).toContainText("Sea or river view");
  });

  test("the keyboard keeps its place after a chip is removed, and after more homes load", async ({ page }) => {
    await open(page);
    await example(page, 3);
    await chips(page).first().click();
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest("#chips, .ctl"))).toBe(true);
    const n = await cards(page).count();
    await page.locator("#more").click();
    await expect(cards(page).nth(n).locator(".name")).toBeFocused();
  });

  test("by keyboard, Undo is next after Clear all, and then the page goes on where it was", async ({ page }) => {
    await open(page, searchFor({ pet: "cat", max_monthly: 120_000 }));
    await page.locator("#chips [data-clear]").press("Enter");
    await expect(page.locator("#toast button")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(chips(page)).toHaveCount(2);
    await expect(page.locator(".ctl [data-filters]")).toBeFocused();
    // Without a use for it, Tab goes on as well.
    await page.locator("#chips [data-clear]").press("Enter");
    await expect(page.locator("#toast button")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.locator("#sort")).toBeFocused();
  });

  test("the number of homes is announced", async ({ page }) => {
    await open(page);
    await example(page, 1);
    await expect(page.locator("#live")).toHaveText(/^43 good fits of 1,143 matches\.$/);
  });
});

test.describe("the address", () => {
  test.use(onDevice(LAPTOP));

  test("holds the search: reload, Back and Forward", async ({ page }) => {
    await open(page);
    await expect(page).toHaveURL("/");
    await example(page, 3);
    await expect(page).toHaveURL(/\/search\?.*parking=true/);
    const house = await count(page).innerText();
    await example(page, 5);
    await expect(count(page)).not.toHaveText(house);
    const studio = await count(page).innerText();
    await page.goBack();
    await expect(count(page)).toHaveText(house);
    await page.goBack();
    await expect(page.locator("h1")).toBeVisible();
    await expect(page).toHaveURL("/");
    await page.goForward();
    await page.goForward();
    await expect(count(page)).toHaveText(studio);
    await page.reload();
    await expect(count(page)).toHaveText(studio);
  });

  test("a shared link opens with its homes already in the page", async ({ page, request }) => {
    const address = searchFor({ pet: "cat", max_monthly: 120_000, prefer: { quiet: 5 } });
    const html = await (await request.get(address)).text();
    expect(html.match(/<article/g)?.length).toBeGreaterThan(3);
    await open(page, address);
    await expect(chips(page)).toHaveCount(2);
  });

  test("a damaged link keeps the parts that make sense", async ({ page }) => {
    await open(page, `${searchFor({ pet: "cat" })}&max_monthly="lots"&rubbish=1&areas=["Atlantis"]`);
    await expect(chips(page)).toHaveCount(1);
    await expect(chips(page)).toContainText(/cat/i);
  });

  test.describe("that doesn't exist", () => {
    test.use({ allowErrors: /404/ });
    test("says so", async ({ page }) => {
      const response = await page.goto("/nowhere");
      expect(response?.status()).toBe(404);
      await expect(page.locator("body")).toContainText("Page not found");
    });
  });
});
