import {
  ask,
  cards,
  chips,
  count,
  example,
  expect,
  LAPTOP,
  leftoverEnglish,
  mapReady,
  named,
  noSidewaysScroll,
  onDevice,
  open,
  openMap,
  PHONE,
  press,
  ready,
  switchLanguage,
  test,
} from "./page.ts";

for (const size of [LAPTOP, PHONE])
  test.describe(`in Japanese, ${named(size)}`, () => {
    test.use(onDevice(size));

    test("nothing on the page is left in English", async ({ page }) => {
      await open(page, "/ja");
      await expect(page.locator("html")).toHaveAttribute("lang", "ja");
      await expect(page).toHaveTitle("東京賃貸検索デモ");
      await expect(cards(page).first()).toContainText("万円");
      if (!size.touch) await mapReady(page);
      expect(await leftoverEnglish(page)).toEqual([]);
      await noSidewaysScroll(page);

      for (const i of [0, 1]) await press(cards(page).nth(i).locator("[data-pin]"), size);
      await press(page.locator("#t-go"), size);
      await expect(page.locator("#compare")).toContainText("初期費用");
      expect(await leftoverEnglish(page)).toEqual([]);
      await page.keyboard.press("Escape");

      await press(page.locator("#tools [data-filters]"), size);
      await expect(page.locator("dialog[open]")).toContainText("間取り");
      await press(page.locator("dialog[open] .dfoot [data-clear]"), size);
      await expect(page.locator("#toast")).toHaveText("解除しました。元に戻す");
      expect(await leftoverEnglish(page)).toEqual([]);
      await page.keyboard.press("Escape");

      await press(cards(page).first().locator(".yen"), size);
      await expect(page.locator("#s-body")).toContainText("敷金");
      expect(await leftoverEnglish(page)).toEqual([]);
      await press(page.locator("#sheet .dfoot [data-view]"), size);
      await expect(page.locator("#brief")).toContainText("内見");
      expect(await leftoverEnglish(page)).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(page.locator("#brief")).toBeHidden();
      await page.keyboard.press("Escape");

      await openMap(page, size);
      await page.locator("#m-shade").selectOption("travel");
      await expect(page.locator("#m-key")).toContainText("移動時間");
      expect(await leftoverEnglish(page)).toEqual([]);
    });

    test("a typed request in Japanese, and its filters", async ({ page }) => {
      const words = `猫と暮らせる部屋 ${size.width}`;
      await open(page, "/ja");
      await ask(page, `${words} {"pet":"cat","commute_to":"Shibuya","max_commute_minutes":30,"areas":["Setagaya"]}`);
      await expect(page.locator("#say")).toHaveText(/^ご希望を絞り込み条件に置き換えました/);
      await expect(chips(page)).toHaveText(["猫可", "渋谷駅まで30分以内", "世田谷区"]);
      await expect(page).toHaveURL(/\/ja\/search\?.*pet=cat/);
      expect(await leftoverEnglish(page)).toEqual([]);
      await noSidewaysScroll(page);
    });

    test("what can't be filtered by, and the closest homes", async ({ page }) => {
      await open(page, "/ja");
      await ask(
        page,
        '眺めのいい部屋、サウナ付き {"pet":"any","prefer":{"view":5},"features":["garden"],"areas":["Minato"],"min_bedrooms":3,"max_monthly":90000,"not_covered":["サウナ"]}',
      );
      await expect(page.locator("#say")).toHaveText(/^「サウナ」では絞り込めません。/);
      await expect(page.locator("#list .part")).toHaveText("条件に近い物件");
      await expect(page.locator("#list .miss").first()).toContainText("合わない条件：");
      expect(await leftoverEnglish(page)).toEqual([]);
      await noSidewaysScroll(page);
    });

    test("the other language shows the same search and the same comparison", async ({ page }) => {
      await open(page, "/ja/search?pet=cat&max_monthly=150000");
      await expect(chips(page)).toHaveText(["猫可", "月額15万円以下"]);
      const homes = () => cards(page).evaluateAll((all) => all.map((c) => (c as HTMLElement).dataset.home));
      const before = await homes();
      for (const i of [0, 1]) await press(cards(page).nth(i).locator("[data-pin]"), size);
      await switchLanguage(page, size);
      await page.waitForURL(/\/search\?/);
      await ready(page);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(chips(page)).toHaveText(["Cat allowed", "Up to ¥150,000/month"]);
      expect(await homes()).toEqual(before);
      await expect(page.locator("#t-text")).toHaveText("2 homes");
      await expect(page.locator("#lang")).toHaveText("日本語");
    });
  });

test.describe("the page in Japanese", () => {
  test.use(onDevice(LAPTOP));
  test("takes a station in Japanese, and helps with one that is mistyped", async ({ page }) => {
    await open(page, "/ja/search?pet=cat");
    await page.locator("#tools [data-filters]").click();
    const field = page.getByRole("combobox", { name: "通勤・通学先の駅" });
    await field.fill("渋屋");
    await field.press("Enter");
    await expect(page.locator("dialog[open]")).toContainText("「渋屋」という駅は見つかりません");
    await page.locator("dialog[open]").getByRole("button", { name: "渋谷", exact: true }).click();
    await expect(field).toHaveValue("渋谷");
    await expect(page).toHaveURL(/commute_to=Shibuya/);
    await field.fill("新宿駅");
    await field.press("Enter");
    await expect(field).toHaveValue("新宿");
  });
  test.describe("at an address that doesn't exist", () => {
    test.use({ allowErrors: /404/ });
    test("says so in Japanese", async ({ page }) => {
      await page.goto("/ja/nowhere");
      await expect(page.locator("h1")).toHaveText("ページが見つかりません");
      await expect(page).toHaveTitle("東京賃貸検索デモ");
      await expect(page.getByRole("link")).toHaveAttribute("href", "/ja");
    });
  });
  test("a problem is told in Japanese", async ({ page }) => {
    await open(page, "/ja");
    await ask(page, "service down");
    await expect(page.locator("#say")).toHaveText(/検索できませんでした/);
  });
  test("Back returns to the Japanese start page", async ({ page }) => {
    await open(page, "/ja");
    const start = await count(page).innerText();
    await example(page, 3);
    await expect(page).toHaveURL(/\/ja\/search\?.*parking=true/);
    await expect(page.locator("#q")).toHaveValue(/駐車場付き/);
    await page.goBack();
    await expect(page).toHaveURL(/\/ja$/);
    await expect(count(page)).toHaveText(start);
  });
});

test.describe("a browser set to Japanese", () => {
  test.use({ ...onDevice(LAPTOP), locale: "ja-JP" });
  test("starts in Japanese, until English is chosen", async ({ page }) => {
    await page.goto("/");
    await page.waitForURL(/\/ja$/);
    await ready(page);
    await switchLanguage(page);
    await page.waitForURL((url) => url.pathname === "/");
    await ready(page);
    await expect(page.locator("h1")).toHaveText("Describe the Tokyo home you want");
    await page.goto("/");
    await ready(page);
    expect(new URL(page.url()).pathname).toBe("/");
    await switchLanguage(page);
    await page.waitForURL(/\/ja$/);
  });
  test("keeps the language of a link that someone shared", async ({ page }) => {
    await open(page, "/search?pet=cat");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});
