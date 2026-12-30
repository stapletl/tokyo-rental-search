// The pages beside the search: the staff page and the About page.
import type { Page } from "@playwright/test";
import { expect, LAPTOP, leftoverEnglish, named, noSidewaysScroll, onDevice, open, PHONE, press, ready, searchFor, switchLanguage, test } from "./page.ts";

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

    // On a phone the sidebar of the chat app covers the chat, once its button is pressed.
    const sidebar = async (page: Page) => {
      if (size.touch) await press(page.locator(".fold"), size);
    };

    test("a chat on the staff page goes on where it is, for real, and asks a person before it acts", async ({ page }) => {
      await open(page, "/staff#client");
      const app = page.locator(".chatapp");
      const send = app.locator("[data-send]");
      await expect(app.locator(".found svg")).toHaveCount(3);
      await expect(app.locator(".brief")).toContainText("a gym nearby");
      // Every call can be opened, the last one too.
      await press(app.locator(".calls > summary"), size);
      for (const [i, tool] of ["get_client", "search_listings", "check_homes"].entries()) {
        const call = app.locator(".calls li").nth(i);
        await press(call.locator("summary"), size);
        await expect(call.locator("pre").first()).toContainText(tool);
        await expect(call.locator("pre").last()).toBeVisible();
      }
      await noSidewaysScroll(page);

      // The next message and its reply come into view, below the ones before.
      await press(send, size);
      const last = app.locator(".message").last();
      await expect(last.locator(".ask")).toHaveText("What do they cost to move into?");
      await expect(last.locator(".list li")).toHaveCount(3);
      await expect(last.locator(".list")).toBeInViewport();
      await expect(app.locator(".approval")).toHaveCount(0);
      await press(send, size);
      await expect(app.locator(".message")).toHaveCount(3);
      await expect(app.locator(".chatname")).toContainText("Get ready for a client");
      await expect(app.locator(".composer")).toHaveText("This example ends here.");
      await expect(send).toHaveAccessibleName("Restart the chat");
      await expect(send.locator("[data-glyph=restart]")).toBeVisible();
      await expect(page.locator(".servers .on")).toHaveText(["Homes", "Listing network", /^\s*Requests/, "Calendar"]);
      // It says what it would do before the yes, and what it did after it.
      const event = ["Viewings with Emma", "Saturday 9 January, 10:00 to 13:00, Aiko's calendar"];
      await expect(app.locator(".approval b")).toHaveText("Create a calendar event for the viewings?");
      for (const text of event) await expect(app.locator(".approval p")).toContainText(text);
      await press(app.locator(".yes"), size);
      await expect(app.locator(".done")).toContainText("The time is blocked in Aiko's calendar.");
      await expect(app.locator(".done")).toBeInViewport();
      for (const text of event) await expect(last.locator(".list li")).toContainText(text);
      await press(last.locator(".calls summary", { hasText: "Created the event" }), size);
      await expect(last.locator("pre", { hasText: "create_event" })).toBeVisible();
      await noSidewaysScroll(page);

      const chat = async (id: string, name: string) => {
        await sidebar(page);
        await press(app.locator(`[data-scene=${id}]`), size);
        await expect(app.locator(".chatname")).toContainText(name);
        await expect(app.locator(".message").last()).toBeInViewport();
      };
      // The longest bar fills its row, and the others are as long as their share.
      const bars = async (chart: number, count = 4) => {
        const all = app.locator(".sources").nth(chart).locator("i");
        await expect(all).toHaveCount(count);
        const widths = await all.evaluateAll((bars) => bars.map((e) => e.getBoundingClientRect().width));
        return widths.map((width) => Math.round((width / Math.max(...widths)) * 120));
      };
      // Photos that come with a message stand above it, next to each other.
      await chat("ad", "Put a new home online");
      const photos = app.locator(".photos img");
      await expect(photos).toHaveCount(3);
      await expect.poll(() => photos.evaluateAll((all) => all.every((img) => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
      const boxes = await photos.evaluateAll((all) => all.map((e) => e.getBoundingClientRect()).map(({ top, width }) => [Math.round(top), Math.round(width)]));
      expect(new Set(boxes.map(String)).size).toBe(1);
      await noSidewaysScroll(page);
      await chat("guide", "Write the next guide");
      expect(await bars(0, 5)).toEqual([47, 54, 64, 86, 120]);
      // An email is shown as readers would get it, and nothing in it is wider than its sheet.
      for (const [id, name, inside] of [
        ["weekly", "Fill the weekly email", 3],
        ["fourHomes", "Email four homes", 4],
      ] as const) {
        await chat(id, name);
        await press(send, size);
        await press(send, size);
        const mail = app.locator(".mail");
        await expect(mail.locator("section")).toHaveCount(inside);
        await expect(mail.locator("section svg")).toHaveCount(inside);
        expect(await mail.evaluate((e) => [...e.querySelectorAll("*")].filter((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 0.5).length)).toBe(0);
        await noSidewaysScroll(page);
        await press(app.locator(".yes"), size);
        await expect(app.locator(".done")).toBeInViewport();
      }
      await chat("report", "See what brings clients");
      await press(send, size);
      expect([await bars(0), await bars(1)]).toEqual([
        [120, 80, 40, 32],
        [120, 110, 85, 64],
      ]);
      await press(send, size);
      await press(app.locator(".no"), size);
      await expect(app.locator(".done")).toHaveText("OK, I won't.");
      await noSidewaysScroll(page);
      // Each chat is as it was left, until it is started again.
      await chat("client", "Get ready for a client");
      await expect(app.locator(".message")).toHaveCount(3);
      await expect(app.locator(".done")).toContainText("The time is blocked in Aiko's calendar.");
      await press(send, size);
      await expect(app.locator(".message")).toHaveCount(1);
      await expect(app.locator(".brief")).toBeInViewport();
      await expect(send).toHaveAccessibleName("Send: What do they cost to move into?");
      // A press anywhere in the box sends what stands in it.
      await app.locator(".composer").click({ position: { x: 40, y: 20 } });
      await expect(last.locator(".ask")).toHaveText("What do they cost to move into?");
      // A double click sends the last message and doesn't restart the chat with its second click.
      await send.dblclick();
      await expect(app.locator(".approval")).toBeVisible();
      await expect(app.locator(".message")).toHaveCount(3);
    });

    for (const [staff, scene, commute] of [
      ["/staff", "client", "Getting to Shibuya"],
      ["/ja/staff", "fourHomes", "新宿駅"],
    ])
      test(`a home in a chat on ${staff} leads to its details on the search page`, async ({ page, context }) => {
        await page.goto(staff);
        await sidebar(page);
        await press(page.locator(`[data-scene=${scene}]`), size);
        const card = page.locator(".found a").nth(1);
        const name = await card.locator("b").innerText();
        const [search] = await Promise.all([context.waitForEvent("page"), press(card, size)]);
        await expect(search.locator("#sheet")).toBeVisible();
        await expect(search.locator("#sheet")).toContainText(name);
        // What the chat searched for is there too, so the details say how long the client's ride is.
        await expect(search.locator("#sheet")).toContainText(commute);
        await expect(search).toHaveURL(/\/search\?.*commute_to=/);
        // From here on it is a search like any other, and the home isn't opened a second time.
        await expect(search).not.toHaveURL(/home=/);
        await search.goBack();
        await expect(search.locator("#sheet")).toBeHidden();
        await expect(search.locator("#list")).toContainText(name);
        await search.reload();
        await expect(search.locator("#list")).toContainText(name);
        await expect(search.locator("#sheet")).toBeHidden();
        // The chat is still where it was.
        await expect(card).toBeVisible();
      });

    test("on the staff page one account stays signed in, and the others see what their role may", async ({ page }) => {
      await open(page, "/staff");
      const user = page.locator(".user");
      const groups = page.locator(".side .folder");
      // On a phone a dot on the button leads to the account, which is behind it.
      if (size.touch) await expect(page.locator(".fold[data-new]")).toBeVisible();
      await sidebar(page);
      await expect(user).toContainText("Hiro");
      await expect(user.locator(".tip")).toHaveText("See what other roles see");
      await expect(groups).toHaveText(["Listings", "Sales", "Marketing", "Management"]);
      await expect(page.locator(".chatname")).toContainText("Put a new home online");
      await press(page.locator("[data-scene=guide]"), size);
      await sidebar(page);
      await expect(user).toContainText("Hiro");
      await expect(page.locator(".servers .closed")).toHaveCount(0);

      const become = async (account: string) => {
        await press(user, size);
        await expect(page.locator("#accounts")).toBeInViewport({ ratio: 1 });
        await press(page.locator(`[data-account=${account}]`), size);
        await expect(page.locator("#accounts")).toHaveCount(0);
      };
      await become("marketing");
      await expect(user).toContainText("Maria");
      await expect(page.locator(".tip")).toHaveCount(0);
      await expect(groups).toHaveText(["Marketing"]);
      // She has the chat that was open too, and can't open what names clients.
      await expect(page.locator(".chatname")).toContainText("Write the next guide");
      await expect(page.locator(".sources")).toContainText("15 homes");
      await expect(page.locator(".servers .closed")).toHaveText([/Requests\s*No access/, /Contracts\s*No access/]);

      await become("sales");
      await expect(page.locator(".chatname")).toContainText("Get ready for a client");
      await expect(page.locator(".ask > p").last()).toContainText("I have a new client, Emma");
      await expect(page.locator(".found svg")).toHaveCount(3);
      await expect(page.locator(".servers .on", { hasText: "Requests" })).toContainText("Own clients");
      // A press beside it closes the list of accounts, and so does Escape.
      await press(user, size);
      await page.locator(".side").click({ position: { x: 3, y: 60 } });
      await expect(page.locator("#accounts")).toHaveCount(0);
      await press(user, size);
      await page.keyboard.press("Escape");
      await expect(page.locator("#accounts")).toHaveCount(0);
      await expect(user).toBeFocused();
      await expect(page.locator(".fold[data-new]")).toHaveCount(0);
      await noSidewaysScroll(page);
    });

    test("projects and the search work in the window on the staff page", async ({ page }) => {
      await open(page, "/staff");
      const name = page.locator(".chatname");
      await sidebar(page);
      await press(page.locator("[data-project=marketing]"), size);
      await expect(page.locator(".project h2")).toHaveText("Marketing");
      await expect(page.locator(".project .send")).toBeDisabled();
      await expect(page.locator(".rows li")).toHaveText([/Write the next guide\s*7 Jan/, /Fill the weekly email\s*5 Jan/, /Email four homes\s*4 Jan/]);
      await noSidewaysScroll(page);
      await press(name.locator(".up"), size);
      await expect(page.locator(".rows li")).toHaveCount(4);
      await noSidewaysScroll(page);
      await press(page.locator(".rows button").first(), size);
      await expect(page.locator(".rows li")).toHaveText([/Put a new home online\s*6 Jan/, /Update a listing\s*5 Jan/]);
      await press(page.locator(".rows button").first(), size);
      await expect(name).toContainText("Put a new home online");

      await sidebar(page);
      await press(page.locator(".find"), size);
      const field = page.locator(".finder input");
      await expect(field).toBeFocused();
      await field.fill("zebra");
      await expect(page.locator(".finder p")).toHaveText("Nothing found for “zebra”");
      await field.fill("emma");
      await expect(page.locator(".finder li")).toHaveCount(2);
      await noSidewaysScroll(page);
      await field.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(page.locator(".finder")).toHaveCount(0);
      await expect(name).toContainText("Follow up with clients");
      await sidebar(page);
      await press(page.locator(".find"), size);
      await field.press("Escape");
      await expect(page.locator(".finder")).toHaveCount(0);
      await expect(page.locator(".find")).toBeFocused();
    });

    test("Share on the staff page opens the system's own menu, or copies the link", async ({ page, context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      // Stands in for the menu, which a test can't press: `ends` is how it closes.
      const menu = (ends?: string) =>
        page.evaluate((ends) => {
          const share = async (what: ShareData) => {
            Object.assign(window, { shared: what });
            if (ends) throw new DOMException("", ends);
          };
          Object.defineProperty(navigator, "share", { value: ends === "none" ? undefined : share, configurable: true });
        }, ends);
      const button = page.locator(".chatname .share");
      const copied = page.locator("#toast");
      await open(page, "/ja/staff?from=somewhere");
      const address = new URL("/ja/staff", page.url()).href;
      for (const ends of [undefined, "AbortError"]) {
        await menu(ends);
        await press(button, size);
        await expect.poll(() => page.evaluate(() => (window as { shared?: ShareData }).shared)).toEqual({ title: await page.title(), url: address });
        await page.evaluate(() => Object.assign(window, { shared: undefined }));
        await expect(copied).toBeHidden();
      }
      for (const ends of ["none", "NotAllowedError"]) {
        await page.evaluate(() => navigator.clipboard.writeText(""));
        await menu(ends);
        await press(button, size);
        await expect(copied).toHaveText("このページのリンクをコピーしました");
        await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(address);
      }
    });

    /** Where the parts of the chat app are at one moment of the sidebar's way, from the left edge of the app. */
    const frozen = (page: Page, ms: number) =>
      page.locator(".chatapp").evaluate((app, ms) => {
        for (const animation of app.getAnimations({ subtree: true }))
          if (animation instanceof CSSTransition) {
            animation.pause();
            animation.currentTime = ms;
          }
        const box = (of: string) => (app.querySelector(of) as Element).getBoundingClientRect();
        const { left } = app.getBoundingClientRect();
        return { side: box(".side").right - left, pane: box(".pane").left - left, name: box(".chatname b").left - left, buttons: box(".titlebar").right - left };
      }, ms);

    if (size.touch)
      test("the sidebar on the staff page covers the chat, until something is chosen in it", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await open(page, "/staff");
        const fold = page.locator(".fold");
        const side = page.locator(".side");
        await expect(side).toBeHidden();
        await press(fold, size);
        // It comes in from the left.
        const [early, late] = [await frozen(page, 60), await frozen(page, 160)];
        expect(early.side).toBeLessThan(late.side);
        await page.reload();
        await press(fold, size);
        const app = await page.locator(".chatapp").boundingBox();
        await expect.poll(async () => Math.round((await side.boundingBox())?.x ?? 0)).toBe(Math.round((app?.x ?? 0) + 1));
        expect(Math.round((await side.boundingBox())?.width ?? 0)).toBe(Math.round((app?.width ?? 0) - 2));
        await expect(page.locator(".pane")).toHaveAttribute("inert");
        await expect(fold.locator("[data-glyph=close]")).toBeVisible();
        await press(fold, size);
        await expect(side).toBeHidden();
        await press(fold, size);
        await press(page.locator("[data-scene=weekly]"), size);
        await expect(side).toBeHidden();
        await expect(page.locator(".chatname")).toContainText("Fill the weekly email");
        await expect(fold).toBeFocused();
        // Escape closes one thing at a time.
        await press(fold, size);
        await press(page.locator(".user"), size);
        await page.keyboard.press("Escape");
        await expect(page.locator("#accounts")).toHaveCount(0);
        await expect(side).toBeVisible();
        await press(page.locator(".find"), size);
        await page.keyboard.press("Escape");
        await expect(page.locator(".finder")).toHaveCount(0);
        await expect(side).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(side).toBeHidden();
        await expect(fold).toBeFocused();
        // The window fits on the screen, with the message box in it.
        await page.locator(".chatapp").scrollIntoViewIfNeeded();
        expect(app?.height ?? 0).toBeLessThan(size.height);
      });
    else
      test("the sidebar on the staff page folds away, and the arrows go back and forward", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await open(page, "/staff");
        const name = page.locator(".chatname b");
        const side = page.locator(".side");
        // On its way the chat pushes the sidebar out: they never lie over each other, nor does the name over the buttons.
        await page.locator(".fold").click();
        for (const ms of [30, 80, 140, 200]) {
          const at = await frozen(page, ms);
          expect(at.side).toBeCloseTo(at.pane, 0);
          expect(at.pane).toBeLessThan(236);
          expect(at.name).toBeGreaterThan(at.buttons + 4);
        }
        await page.reload();
        const pane = async () => Math.round((await page.locator(".pane").boundingBox())?.width ?? 0);
        const wide = await pane();
        await page.locator(".fold").click();
        await expect(side).toBeHidden();
        await expect.poll(pane).toBe(wide + 236);
        await expect(page.locator(".fold[data-new]")).toBeVisible();
        await page.locator(".fold").click();
        await expect.poll(pane).toBe(wide);

        const [back, forward] = [page.locator(".titlebar .back"), page.locator(".titlebar .forward")];
        await expect(back).toHaveAttribute("aria-disabled", "true");
        await page.locator("[data-scene=client]").click();
        await page.locator(".side .all").click();
        await back.click();
        await expect(name).toHaveText("Get ready for a client");
        await back.click();
        await expect(name).toHaveText("Put a new home online");
        await expect(back).toHaveAttribute("aria-disabled", "true");
        await forward.click();
        await expect(name).toHaveText("Get ready for a client");

        await page.locator(".pinned").click();
        await expect(page.locator("[data-scene=ad]")).toBeHidden();
        await page.locator(".pinned").click();
        await expect(page.locator("[data-scene=ad]")).toBeVisible();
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
      await open(page, "/ja/about");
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
      await ready(page, "[data-send]");
      const clean = async () => {
        await noSidewaysScroll(page);
        expect(await leftoverEnglish(page)).toEqual([]);
      };
      for (const scene of ["ad", "update", "client", "followUps", "newHome", "guide", "weekly", "fourHomes", "report"]) {
        await sidebar(page);
        await press(page.locator(`[data-scene=${scene}]`), size);
        for (const messages of [2, 3]) {
          await press(page.locator("[data-send]"), size);
          await expect(page.locator(".message")).toHaveCount(messages);
        }
        await press(page.locator(".approval button").first(), size);
        await clean();
      }
      await sidebar(page);
      await press(page.locator(".find"), size);
      await clean();
      await page.keyboard.press("Escape");
      await sidebar(page);
      for (const project of ["listings", "sales", "marketing", "management"]) {
        await sidebar(page);
        await press(page.locator(`[data-project=${project}]`), size);
        await clean();
      }
      await press(page.locator(".chatname .up"), size);
      await sidebar(page);
      await press(page.locator(".user"), size);
      await clean();
      await page.keyboard.press("Escape");
      await noSidewaysScroll(page);
      await switchLanguage(page, size);
      await expect(page).toHaveURL(/\/staff$/);
      await expect(page.locator("h1")).toHaveText(/^One source of truth/);
    });
  });
