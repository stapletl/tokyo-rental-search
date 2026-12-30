// Shared by the browser tests: opening the page at a size, and the moves that several tests make.
import { test as base, type CDPSession, expect, type Locator, type Page } from "@playwright/test";
import { PORTS } from "../../ports.ts";
import type { SearchArgs } from "../../src/domain/engine/index.ts";

export { expect };

export interface Size {
  width: number;
  height: number;
  touch?: boolean;
}
export const LAPTOP: Size = { width: 1366, height: 768 };
export const PHONE: Size = { width: 390, height: 844, touch: true };
export const named = ({ width, height, touch }: Size) => `${width}×${height}${touch ? " touch" : ""}`;
export const onDevice = ({ width, height, touch = false }: Size) => ({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });

/** Stands in for view3d.js: it opens nothing and draws no photos. */
const NO_3D = `export const create3D = () => ({
  box: document.createElement("dialog"), stage: { lost: false }, open: null,
  show() {}, shut() {}, photos() {}, stopPhotos() {}, remove() {},
});`;

/**
 * Every test fails if the page reports an error, unless it says beforehand that it expects one.
 * The details of a home draw photos in 3D, which keeps a computer without a graphics card busy for a long time.
 * So only the tests with `draws3D` get the real thing.
 */
export const test = base.extend<{ allowErrors: RegExp | null; draws3D: boolean }>({
  allowErrors: [null, { option: true }],
  draws3D: [false, { option: true }],
  page: async ({ page, allowErrors, draws3D }, use) => {
    if (!draws3D) await page.route("**/view3d-*.js", (route) => route.fulfill({ contentType: "text/javascript", body: NO_3D }));
    const errors: string[] = [];
    const note = (text: string) => {
      if (!allowErrors?.test(text)) errors.push(text);
    };
    page.on("pageerror", (e) => note(String(e)));
    page.on("console", (m) => m.type() === "error" && note(`${m.text()} ${m.location().url}`));
    await use(page);
    expect(errors).toEqual([]);
  },
});

/** Opens the page and waits until it answers to clicks. */
export async function open(page: Page, address = "/") {
  await page.goto(address);
  await ready(page);
}
/** Of two presses before this, the page would only do the last. After a link, name something that the page before didn't have. */
export async function ready(page: Page, of = "#gear") {
  await page.waitForFunction((of) => !window.early && Object.keys(document.querySelector(of) ?? {}).some((k) => k.startsWith("__reactProps")), of);
}
export const mapReady = (page: Page) => page.locator("#map.ready").waitFor();
export const searchFor = (args: SearchArgs) => `/search?${new URLSearchParams(Object.entries(args).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]))}`;

export const cards = (page: Page) => page.locator("#list article");
export const chips = (page: Page) => page.locator("#chips .chip");
export const count = (page: Page) => page.locator("#count");
/** Examples can be picked at any time, though in the slim header they only show with the search box. */
export const example = (page: Page, i: number) => page.locator(`#eg [data-i="${i}"]`).evaluate((b: HTMLElement) => b.click());
export const press = (at: Locator, { touch }: Size) => (touch ? at.tap() : at.click());

/** Types a request and sends it. The answer comes later: wait for what the page says to it before reading or pressing a card, or it may be one of the old ones. */
export async function ask(page: Page, words: string) {
  await page.locator("#q").fill(words);
  await page.locator("#go").click();
}
/** What the page says once a typed request has become filters. */
export const READ = /^We turned your request into filters/;
/** Where the stand-in for the model tells what it was asked. */
export const FAKE_MODEL = `http://127.0.0.1:${PORTS.fakeModel}/`;
/** What the stand-in for the model was asked in requests that contain these words, oldest first. */
export async function asked(words: string): Promise<{ messages: { role: string; content: unknown }[] }[]> {
  const all = (await (await fetch(FAKE_MODEL)).json()) as { asked: { messages: { role: string; content: unknown }[] }[] };
  return all.asked.filter((body) => JSON.stringify(body.messages).includes(words));
}

/** Goes to the same page in the other language, with the link in the settings. */
export async function switchLanguage(page: Page, size: Size = LAPTOP) {
  await press(page.locator("#gear"), size);
  await press(page.locator("#lang"), size);
}

export async function openMap(page: Page, size: Size) {
  await page.evaluate(() => scrollTo(0, 0));
  await press(page.locator(size.touch ? "#m-tap" : "#m-open"), size);
  await mapReady(page);
  await expect(page.locator("#map.full")).toBeVisible();
}

/** Draws a loop on the map with the mouse. */
export async function drawArea(page: Page) {
  await page.locator("#m-draw").click();
  const box = await page.locator("#m-map").boundingBox();
  if (!box) throw new Error("The map is not on screen");
  const [x, y, r] = [box.x + box.width / 2, box.y + box.height / 2, Math.min(box.width, box.height) * 0.22];
  await page.mouse.move(x + r, y);
  await page.mouse.down();
  for (let i = 1; i < 25; i++) await page.mouse.move(x + r * Math.cos(i / 4), y + r * Math.sin(i / 4));
  await page.mouse.up();
}

/** Moves one or more fingers. Each step is where every finger is. */
export async function fingers(cdp: CDPSession, steps: [number, number][][]) {
  const send = (type: "touchStart" | "touchMove" | "touchEnd", points: [number, number][]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  await send("touchStart", steps[0]);
  for (const step of steps.slice(1)) await send("touchMove", step);
  await send("touchEnd", []);
}

/** Every text on the page with an English word in it: names of tools, sources and brands aside, and what is marked as English. */
export const leftoverEnglish = (page: Page) =>
  page.evaluate(() => {
    const fine =
      /station_database|Seo-4d696b75|(search|get|compare)_listings?|list_options|TR-\d+|MapLibre|three\.js|REINS|CC BY-SA|LDK|WIC|MCP|Cloudflare|Safari|LinkedIn|GitHub|URL|Shift|Esc|hfu/g;
    const found = new Set<string>();
    const see = (text: string | null) => /[A-Za-z]{3,}/.test((text ?? "").replace(fine, "")) && found.add((text ?? "").trim());
    const all = [...document.body.querySelectorAll("*")].filter((e) => !e.closest("script, style, pre, code, [lang=en]"));
    for (const e of all) {
      // What the person typed is their own.
      if (!e.matches("textarea")) for (const node of e.childNodes) if (node.nodeType === Node.TEXT_NODE) see(node.textContent);
      for (const name of ["aria-label", "title", "placeholder", "alt"]) see(e.getAttribute(name));
      for (const part of ["::before", "::after"]) see(getComputedStyle(e, part).content.match(/^"(.*)"$/)?.[1] ?? "");
    }
    return [...found];
  });

/** Every text on the page with an amount in yen in it, but for the settings, which name both currencies, and the search as the engine takes it. */
export const leftoverYen = (page: Page) =>
  page.evaluate(() => {
    const found = new Set<string>();
    const see = (text: string | null | undefined) => /[¥円]/.test(text ?? "") && found.add((text ?? "").trim());
    for (const e of [...document.body.querySelectorAll("*")].filter((e) => !e.closest("script, style, pre, #settings"))) {
      for (const node of e.childNodes) if (node.nodeType === Node.TEXT_NODE) see(node.textContent);
      for (const name of ["aria-label", "title"]) see(e.getAttribute(name));
      see((e as HTMLTextAreaElement).value?.toString());
    }
    return [...found];
  });

export const noSidewaysScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
