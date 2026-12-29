import { ask, cards, count, example, expect, LAPTOP, named, noSidewaysScroll, onDevice, open, PHONE, press, READ, ready, searchFor, test } from "./page.ts";

for (const size of [LAPTOP, PHONE])
  test.describe(named(size), () => {
    test.use(onDevice(size));

    test("comparing homes", async ({ page }) => {
      await open(page);
      await ask(page, 'quiet {"commute_to":"Shinjuku","max_commute_minutes":35,"prefer":{"quiet":5,"cafes":3}}');
      await expect(page.locator("#say")).toHaveText(READ);
      const pins = page.locator("#list [data-pin]");
      await press(pins.nth(0), size);
      await expect(page.locator("#t-text")).toHaveText("Pick one more");
      await expect(page.locator("#t-go")).toBeDisabled();
      const tray = await page.locator("#tray").boundingBox();
      expect(tray?.x).toBeGreaterThanOrEqual(8);
      expect((tray?.x ?? 0) + (tray?.width ?? 0)).toBeLessThanOrEqual(size.width - 8);
      for (const i of [1, 2, 3, 4]) await pins.nth(i).evaluate((b: HTMLElement) => b.click());
      await expect(page.locator("#toast")).toContainText("4 homes");
      await expect(page.locator("#t-text")).toHaveText("4 homes");
      // At the end of the page the credits can be read above the tray.
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      const edge = (of: string, side: "top" | "bottom") =>
        page
          .locator(of)
          .last()
          .evaluate((e, side) => e.getBoundingClientRect()[side], side);
      await expect.poll(async () => (await edge("#tray", "top")) - (await edge(".how p", "bottom"))).toBeGreaterThan(0);

      await press(page.locator("#t-go"), size);
      const table = page.locator("#cmp");
      await expect(table.locator("thead .link svg")).toHaveCount(4);
      const widths = await table.locator("thead .link svg").evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().width)));
      expect(new Set(widths).size, `pictures as wide as each other: ${widths}`).toBe(1);
      await expect(table).toContainText("Cycle to Shinjuku");
      expect(await table.locator("td.win").count()).toBeGreaterThan(0);
      await table.locator("[data-pin]").first().click();
      await expect(table.locator("thead .link")).toHaveCount(3);
      await table.locator("thead .link").first().click();
      await expect(page.locator("#sheet")).toBeVisible();
      await expect(page.locator("#compare")).toBeHidden();
      await page.keyboard.press("Escape");
      await press(page.locator("#t-clear"), size);
      await expect(page.locator("#tray")).toBeHidden();
      await noSidewaysScroll(page);
    });

    test("the details of a home, then its place on the map", async ({ page }) => {
      await open(page);
      await ask(page, 'quiet {"commute_to":"Shinjuku","max_commute_minutes":35,"prefer":{"quiet":5,"cafes":3}}');
      await expect(page.locator("#say")).toHaveText(READ);
      await press(cards(page).first().locator(".shot"), size);
      const body = page.locator("#s-body");
      for (const text of [
        "Paid once to the agent",
        "A one-off payment to the owner",
        "Returned when you move out",
        "Getting to Shinjuku",
        "By train",
        "On foot",
        "By bike",
        "Filters such as price don't count",
        " means ",
      ])
        await expect(body).toContainText(text);
      await press(page.locator("#sheet .dfoot [data-map]"), size);
      await expect(page.locator("#sheet")).toBeHidden();
      await expect(page.locator(".pin.hot")).toHaveCount(1);
      // It must not hide behind the controls.
      await expect
        .poll(() =>
          page.locator(".pin.hot span").evaluate((e) => {
            const r = e.getBoundingClientRect();
            return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          }),
        )
        .toBe(true);
    });

    test("a request for a viewing shows what staff would get, from a card, the details and the comparison", async ({ page }) => {
      await open(page);
      await ask(page, 'quiet, for my cat, with a sauna {"pet":"cat","max_monthly":200000,"prefer":{"quiet":5},"not_covered":["with a sauna"]}');
      await expect(page.locator("#say")).toHaveText(/We turned the rest into filters/);
      const brief = page.locator("#brief");
      const wanted = async (homes: number) => {
        await expect(brief.locator("h2")).toHaveText(homes === 1 ? "Request a viewing" : "Request viewings");
        for (const text of ["Cat allowed", "Up to ¥200,000/month", "Quiet", "with a sauna", "Nothing is sent"]) await expect(brief).toContainText(text);
        await expect(brief.locator(".brief li")).toHaveCount(homes);
        // Nobody is asked who they are.
        await expect(brief.locator("input, textarea")).toHaveCount(0);
      };
      const name = await cards(page).first().locator("h3").innerText();
      await press(cards(page).first().locator("[data-view]"), size);
      await wanted(1);
      await expect(brief).toContainText(name);
      await page.goBack();
      await expect(brief).toBeHidden();

      // Over another window: Back closes one at a time.
      await press(cards(page).first().locator(".yen"), size);
      await press(page.locator("#sheet .dfoot [data-view]"), size);
      await wanted(1);
      await noSidewaysScroll(page);
      await page.goBack();
      await expect(brief).toBeHidden();
      await expect(page.locator("#sheet")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator("#sheet")).toBeHidden();

      for (const i of [0, 1]) await press(cards(page).nth(i).locator("[data-pin]"), size);
      await press(page.locator("#t-go"), size);
      await press(page.locator("#c-view"), size);
      await wanted(2);
      // It leads to the chat that starts with such a brief, not to the first one.
      await press(brief.locator("a.go2"), size);
      await expect(page).toHaveURL(/\/staff#client$/);
      await expect(page.locator(".chatname")).toContainText("Get ready for a client");
      await expect(page.locator(".chat .brief")).toBeVisible();
      await expect(page.locator(".titlebar .back")).toHaveAttribute("aria-disabled", "true");
    });

    test("when nothing matches, staff can be asked", async ({ page }) => {
      await open(page, searchFor({ areas: ["Shibuya"], min_bedrooms: 2, pet: "dog", max_monthly: 300_000 }));
      await expect(page.locator("[data-ask]")).toHaveCount(1);
      await press(page.locator("[data-ask]"), size);
      await expect(page.locator("#brief h2")).toHaveText("Ask our staff");
      await expect(page.locator("#brief")).toContainText("Small dog allowed");
      await noSidewaysScroll(page);
    });

    test("Back closes what is open and leaves the page alone", async ({ page }) => {
      await open(page);
      const before = await count(page).innerText();
      await press(cards(page).first().locator(".yen"), size);
      await expect(page.locator("#sheet")).toBeVisible();
      await page.goBack();
      await expect(page.locator("#sheet")).toBeHidden();
      await expect(page).toHaveURL("/");
      await expect(count(page)).toHaveText(before);
    });
  });

test.describe("windows", () => {
  test.use(onDevice(LAPTOP));

  test("Back works from the moment a window opens, however busy the page is", async ({ page }) => {
    await open(page);
    const ready = await cards(page)
      .first()
      .locator(".yen")
      .evaluate(async (button: HTMLElement) => {
        button.click();
        // Lets React finish, but no timer.
        for (let i = 0; i < 50; i++) await null;
        return [!!document.querySelector("#sheet")?.checkVisibility(), !!history.state?.over];
      });
    expect(ready).toEqual([true, true]);
  });

  test("the parts of the score add up to the score", async ({ page }) => {
    await open(page, `/search?${new URLSearchParams({ prefer: '{"quiet":5,"cafes":3}' })}`);
    const weights = [5, 3];
    for (let i = 0; i < 6; i++) {
      const card = cards(page).nth(i);
      const fit = Number((await card.locator(".badge").innerText()).match(/\d+/)?.[0]);
      await card.locator(".yen").click();
      await expect(page.locator("#s-body .parts dt")).toHaveText(["Quiet", "Cafés"]);
      const values = await page.locator("#s-body .parts i").evaluateAll((all) => all.map((e) => Number((e as HTMLElement).style.getPropertyValue("--v"))));
      const average = values.reduce((sum, v, k) => sum + (v * weights[k]) / 8, 0);
      const lowest = Math.min(...values.map((v, k) => 10 - ((10 - v) * weights[k]) / 5));
      expect(Math.abs(6.5 * average + 3.5 * lowest - fit)).toBeLessThanOrEqual(1.2);
      await page.keyboard.press("Escape");
      await expect(page.locator("#sheet")).toBeHidden();
    }
  });

  test("by keyboard: compare is the next stop, and focus returns to the card", async ({ page }) => {
    await open(page);
    const pins = page.locator("#list [data-pin]");
    await pins.nth(1).focus();
    await page.keyboard.press("Enter");
    await pins.nth(0).focus();
    await page.keyboard.press("Enter");
    for (let i = 0; i < 3 && !(await page.locator("#t-go").evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press("Tab");
    await expect(page.locator("#t-go")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#compare")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#compare")).toBeHidden();
    await cards(page).first().locator(".name").press("Enter");
    await page.locator("#sheet .dfoot [data-pin]").click();
    await page.keyboard.press("Escape");
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest("#list"))).toBe(true);
  });

  test("the arrow keys, A and D go through the photos from anywhere in the details, and only there", async ({ page }) => {
    await open(page, "/search?home=TR-1330");
    const caption = page.locator("#s-body .cap");
    const small = page.locator("#s-body .thumbs button");
    await expect(caption).toHaveText("Floor plan");
    const steps = async (...all: [key: string, name: string][]) => {
      for (const [key, name] of all) {
        await page.keyboard.press(key);
        await expect(caption, key).toHaveText(name);
      }
    };
    await steps(["d", "Living room"], ["ArrowRight", "Bedroom 1"], ["a", "Living room"], ["ArrowLeft", "Floor plan"], ["a", "All floors"], ["d", "Floor plan"]);
    // A press on the text puts the focus on the window, which gets no ring around it.
    await page.locator("#s-body h4").first().click();
    await steps(["d", "Living room"]);
    await expect(page.locator("#sheet")).toHaveCSS("outline-style", "none");
    // Shortcuts of the browser stay what they are.
    await steps(["Control+a", "Living room"], ["Shift+ArrowRight", "Living room"]);
    // The focus goes along from one small picture to the next.
    await small.nth(3).click();
    await steps(["d", "Bedroom 3"]);
    await expect(small.nth(4)).toBeFocused();
    // Another window lies over the details.
    await page.locator("#sheet [data-view]").click();
    await expect(page.locator("#brief")).toBeVisible();
    await steps(["d", "Bedroom 3"], ["ArrowRight", "Bedroom 3"]);
    await page.keyboard.press("Escape");
    await expect(page.locator("#brief")).toBeHidden();
    await steps(["d", "Tatami room"]);
  });

  test("arrows scroll the small pictures, and each is there only if there is more that way", async ({ page }) => {
    await open(page, "/search?home=TR-1330");
    const [back, on] = [page.getByRole("button", { name: "Show earlier pictures" }), page.getByRole("button", { name: "Show more pictures" })];
    const small = page.locator("#s-body .thumbs button");
    await expect(back).toBeHidden();
    await expect(small.last()).not.toBeInViewport();
    await on.click();
    await expect(small.last()).toBeInViewport({ ratio: 1 });
    await expect(on).toBeHidden();
    await back.click();
    await expect(small.first()).toBeInViewport({ ratio: 1 });
    await expect(back).toBeHidden();
    // Only the row has moved.
    await expect(page.locator("#s-body .cap")).toHaveText("Floor plan");
  });

  for (const width of [320, 360, 390, 430, 820])
    test.describe(`fingers, ${width} px`, () => {
      test.use(onDevice({ width, height: 800, touch: true }));
      test("part of the next small picture shows that the row goes on", async ({ page }) => {
        await open(page, "/search?home=TR-1330");
        const shown = await page.locator("#s-body .thumbs").evaluate((row) => {
          const { right } = row.getBoundingClientRect();
          const all = [...row.children].map((e) => e.getBoundingClientRect());
          const cut = all.find((r) => r.right > right) as DOMRect;
          return { part: (right - cut.left) / cut.width, narrowest: Math.min(...all.map((r) => r.width)) };
        });
        expect(shown.part).toBeGreaterThan(0.25);
        expect(shown.part).toBeLessThan(0.6);
        expect(shown.narrowest).toBeGreaterThanOrEqual(76);
        await expect(page.locator("#s-body .strip .nav").first()).toBeHidden();
        await expect(page.locator("#s-body .strip .nav").last()).toBeHidden();
        await noSidewaysScroll(page);
      });
    });

  test("a shortlist survives a reload, and its copy opens it for someone else", async ({ page, context, browser }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page, searchFor({ pet: "cat", commute_to: "Shibuya" }));
    for (const i of [0, 1]) await page.locator("#list [data-pin]").nth(i).click();
    await page.reload();
    await ready(page);
    await expect(page.locator("#t-text")).toHaveText("2 homes");
    await page.locator("#t-go").click();
    const names = await page.locator("#cmp thead button span").allInnerTexts();
    await page.locator("#c-copy").click();
    await expect(page.locator("#toast")).toContainText("Copied");
    const lines = (await page.evaluate(() => navigator.clipboard.readText())).split("\n");
    expect(lines[0]).toContain("not real listings");
    expect(lines.slice(1, -1).map((line) => line.replace(/^• (.*?):.*/, "$1"))).toEqual(names);

    const other = await browser.newPage();
    await other.goto(lines.at(-1) ?? "");
    await expect(other.locator("#cmp thead button span")).toHaveText(names);
    await expect(other).toHaveURL(/\/search\?pet=cat&commute_to=Shibuya$/);
    // From here on it is theirs: what they take out stays out.
    await other.locator("#cmp [data-pin]").first().click();
    await expect(other.locator("#compare")).toBeHidden();
    // The window takes its step in the history back a moment after it closes, which would cut the reload short.
    await expect.poll(() => other.evaluate(() => !!history.state?.over)).toBe(false);
    await other.reload();
    await expect(other.locator("#t-text")).toHaveText("Pick one more");
    await expect(other.locator("#compare")).toBeHidden();
    await other.close();
  });

  test("the comparison survives a new list", async ({ page }) => {
    await open(page);
    await page.locator("#list [data-pin]").first().click();
    await example(page, 4);
    await expect(page.locator("#t-text")).toHaveText("Pick one more");
  });

  test.describe("dark", () => {
    test.use({ colorScheme: "dark" });
    test("the page follows the dark theme", async ({ page }) => {
      await open(page);
      const [r, g, b] = await page.evaluate(() => (getComputedStyle(document.body).backgroundColor.match(/\d+/g) ?? []).map(Number));
      expect(r + g + b).toBeLessThan(200);
    });
  });
});
