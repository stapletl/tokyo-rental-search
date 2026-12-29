// The pages beside the search: the staff page and the About page.
import { expect, LAPTOP, leftoverEnglish, named, noSidewaysScroll, onDevice, PHONE, press, searchFor, switchLanguage, test } from "./page.ts";

// Chat apps read the page as it is sent and run no scripts.
for (const [address, title, picture] of [
  ["/", "Tokyo Rental Search demo", "share-en.jpg"],
  [searchFor({ pet: "cat" }), "Tokyo Rental Search demo", "share-en.jpg"],
  ["/about", "About the Tokyo Rental Search demo", "share-en.jpg"],
  ["/ja", "東京賃貸検索デモ", "share-ja.jpg"],
  ["/ja/staff", "チャットアプリで仕事を進める不動産会社｜東京賃貸検索デモ", "share-ja.jpg"],
] as const)
  test(`a link to ${address} has a title and a picture for chat apps`, async ({ page, request }) => {
    const html = await (await request.get(address)).text();
    const tag = (name: string) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1] ?? "";
    expect(tag("og:title")).toBe(title);
    expect(tag("og:description")).toBe(tag("description"));
    expect(tag("twitter:card")).toBe("summary_large_image");
    // The whole address, or no app can fetch it
    const { protocol, pathname } = new URL(tag("og:image"));
    expect([protocol, pathname]).toEqual(["https:", `/${picture}`]);
    await page.goto(pathname);
    expect(await page.locator("img").evaluate((e: HTMLImageElement) => [e.naturalWidth, e.naturalHeight].map(String))).toEqual([tag("og:image:width"), tag("og:image:height")]);
  });

test("search engines are told one address for each page, however it is searched", async ({ request }) => {
  const site = "https://tokyo-rental-search.loganstapleton.dev";
  for (const [address, canonical] of [
    ["/", "/"],
    [searchFor({ pet: "cat" }), "/"],
    ["/ja/search?pet=cat", "/ja"],
    ["/ja/staff", "/ja/staff"],
  ]) {
    const html = await (await request.get(address)).text();
    expect(html.match(/<link rel="canonical" href="([^"]*)"/)?.[1]).toBe(site + canonical);
  }
  expect(await (await request.get("/robots.txt")).text()).toContain(`${site}/sitemap.xml`);
  expect((await request.get("/sitemap.xml")).ok()).toBe(true);
});

for (const size of [LAPTOP, PHONE])
  test.describe(named(size), () => {
    test.use(onDevice(size));

    test("the page for agencies can be reached from the top of the search", async ({ page }) => {
      for (const address of ["/", searchFor({ pet: "cat" }), "/ja"]) {
        await page.goto(address);
        await expect(page.locator("nav .links .staff")).toBeInViewport();
      }
      await press(page.locator("nav .links .staff"), size);
      await expect(page).toHaveURL(/\/ja\/staff$/);
    });

    test("every page says who built it, and leads to who that is", async ({ page }) => {
      for (const address of ["/", searchFor({ pet: "cat" }), "/staff", "/about", "/ja"]) {
        await page.goto(address);
        await expect(page.locator("nav .by")).toBeInViewport();
        await expect.poll(() => page.locator("nav .logo").evaluate((e: HTMLImageElement) => e.naturalWidth)).toBe(120);
        await expect(page.locator("nav .by")).toContainText("Logan Stapleton");
        for (const [name, href] of [
          [address === "/ja" ? "ポートフォリオ" : "Portfolio", "https://loganstapleton.dev/"],
          ["LinkedIn", "https://www.linkedin.com/in/stapletonlogan/"],
          ["GitHub", "https://github.com/stapletl"],
        ])
          await expect(page.locator("footer").getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
      }
      await press(page.locator("nav .by"), size);
      await expect(page).toHaveURL(/\/ja\/about#maker$/);
      await expect(page.locator("#maker")).toBeInViewport();
      await expect(page.locator("#maker")).toContainText("Logan Stapleton");
    });

    test("the staff page asks the homes for real, asks a person before it acts and goes on to the next team", async ({ page }) => {
      await page.goto("/staff");
      const app = page.locator(".chatapp");
      await expect(app.locator(".found svg")).toHaveCount(3);
      // Every call can be opened, the last one too.
      await press(app.locator(".calls > summary"), size);
      for (const [i, tool] of ["get_request", "search_listings", "check_availability", "find_free_times"].entries()) {
        const call = app.locator(".calls li").nth(i);
        await press(call.locator("summary"), size);
        await expect(call.locator("pre").first()).toContainText(tool);
        await expect(call.locator("pre").last()).toBeVisible();
      }
      await expect(app.locator(".brief")).toContainText("a gym nearby");
      await noSidewaysScroll(page);
      await press(app.locator(".no"), size);
      await expect(app.locator(".done")).toHaveText("OK, I won't.");

      await press(app.locator("[data-next]"), size);
      await expect(app.locator(".chatname")).toContainText("Put a new home online");
      await expect(app).toBeInViewport();
      await expect(page.locator(".servers .closed")).toHaveText([/Requests\s*No access/, /Contracts\s*No access/]);
      await press(app.locator(".yes"), size);
      await expect(app.locator(".done")).toHaveText("Online in both languages.");

      await press(app.locator("[data-next]"), size);
      await expect(app.locator(".list")).toContainText("11 homes");
      await press(app.locator("[data-next]"), size);
      await expect(app.locator(".sources li")).toHaveCount(4);
      // The longest bar fills its row, and the others are as long as their share.
      const bars = await app.locator(".sources i").evaluateAll((all) => all.map((e) => e.getBoundingClientRect().width));
      expect(bars.map((width) => Math.round((width / bars[0]) * 30))).toEqual([30, 20, 10, 8]);
      await noSidewaysScroll(page);
      await press(app.locator("[data-next]"), size);
      await expect(app.locator(".found svg")).toHaveCount(3);
    });

    test("the About page plays a search: the check catches what the AI forgot, and without it wrong homes stay", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto("/about");
      const trace = page.locator(".trace");
      const count = trace.locator(".count:visible");
      await expect(count).toContainText("1,500 homes");
      // It starts by itself, and on a phone the homes wait until the map can be seen.
      await expect(trace.locator(".missing .ok")).toHaveText("a cat?", { timeout: 10_000 });
      await trace.locator(".ground").evaluate((e) => e.scrollIntoView({ block: "end" }));
      await expect(count).toContainText("48 good fits", { timeout: 15_000 });
      await expect(trace.locator(".say p")).toHaveText("The AI forgot the cat, but the check noticed.");

      await press(trace.locator(".say .pill"), size);
      await expect(count).toContainText("289 good fits");
      await expect(count).toContainText("241 don’t allow cats");
      await expect(trace.locator("[data-stop='3'] button")).toBeDisabled();
      await noSidewaysScroll(page);

      // Another request brings the check back. Any moment can be opened from the line.
      await press(trace.locator(".requests button").nth(1), size);
      await expect(trace.locator(".wishes")).toContainText("A house with parking");
      await press(trace.locator("[data-stop='4'] button"), size);
      await expect(count).toContainText("16 homes");
      await press(trace.locator("[data-stop='2'] button"), size);
      await expect(trace.locator(".say p")).toHaveText("The AI picks the filters. It never sees the homes.");

      await press(trace.locator(".views button").nth(1), size);
      await expect(trace.locator(".route li")).toHaveCount(3);
      await noSidewaysScroll(page);
    });

    test("the About page is a finished picture for those who want no motion", async ({ page }) => {
      await page.goto("/about");
      const trace = page.locator(".trace.live");
      await expect(trace).toHaveAttribute("data-moment", "end");
      await expect(trace.locator(".count:visible")).toContainText("48 good fits");
      await press(trace.locator(".requests button").nth(2), size);
      await expect(trace).toHaveAttribute("data-moment", "end");
      await expect(trace.locator(".count:visible")).toContainText("8 good fits");
    });

    test("both pages in Japanese have no English left, and link to each other", async ({ page }) => {
      await page.goto("/ja/about");
      await expect(page).toHaveTitle(/^このデモについて/);
      // The small print was once squeezed by a rule for the cards.
      await page.locator(".print summary").evaluate((e: HTMLElement) => e.click());
      expect(await page.locator(".print dd").evaluateAll((all) => Math.min(...all.map((e) => e.getBoundingClientRect().width)))).toBeGreaterThan(200);
      for (const view of [0, 1]) {
        await press(page.locator(".views button").nth(view), size);
        for (const request of [0, 1, 2]) {
          await press(page.locator(".requests button").nth(request), size);
          await press(page.locator("[data-stop='4'] button"), size);
          expect(await leftoverEnglish(page)).toEqual([]);
        }
      }
      await noSidewaysScroll(page);
      await press(page.locator("footer a[href='/ja/staff']"), size);
      for (const scene of [0, 1, 2, 3]) {
        await press(page.locator(`[data-scene='${scene}']`), size);
        await expect(page.locator(".approval")).toBeVisible();
        expect(await leftoverEnglish(page)).toEqual([]);
      }
      await noSidewaysScroll(page);
      await switchLanguage(page, size);
      await expect(page).toHaveURL(/\/staff$/);
      await expect(page.locator("h1")).toHaveText(/^One source of truth/);
    });
  });
