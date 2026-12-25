// Draws the picture that chat apps show with a link to the site, in each language: the building of the icon, the heading of the
// start page and a request in its search box. The words are in src/i18n/*/page.ts.
//   node scripts/icon/share.mts    both, into public/. Takes a few minutes and needs a graphics card and a Mac's Japanese font
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { formatIn as english } from "../../src/i18n/en/format.ts";
import { page as en } from "../../src/i18n/en/page.ts";
import { formatIn as japanese } from "../../src/i18n/ja/format.ts";
import { page as ja } from "../../src/i18n/ja/page.ts";

const [WIDTH, HEIGHT] = [1200, 630];
const inRoot = (file: string) => fileURLToPath(new URL(`../../${file}`, import.meta.url));
const inline = (file: string, type: string) => `data:${type};base64,${readFileSync(file).toString("base64")}`;

const folder = mkdtempSync(join(tmpdir(), "share-"));
const drawn = join(folder, "building.png");
execFileSync(process.execPath, [inRoot("scripts/icon/draw.mts"), String(HEIGHT), drawn], { stdio: "inherit" });
const building = inline(drawn, "image/png");
rmSync(folder, { recursive: true });
const font = inline(inRoot("node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2"), "font/woff2");

const style = `
@font-face { font-family: "DM Sans"; src: url(${font}); font-weight: 100 1000; }
* { box-sizing: border-box; margin: 0; }
body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; position: relative; color: #14181d; font-family: "DM Sans", "Hiragino Sans", sans-serif; }
canvas { position: absolute; }
h1 { position: absolute; left: 64px; bottom: 268px; width: 540px; font-size: 76px; line-height: 1.04; letter-spacing: -.03em; font-weight: 750; text-wrap: balance; }
:lang(ja) h1 { font-size: 58px; line-height: 1.3; letter-spacing: 0; font-weight: 700; word-break: auto-phrase; }
p { position: absolute; left: 64px; top: 430px; width: 640px; height: 92px; padding: 0 12px 0 28px; display: flex; align-items: center; justify-content: space-between; border-radius: 24px; background: #fff; box-shadow: 0 14px 40px #1b4a6440; font-size: 30px; font-weight: 500; }
svg { width: 68px; height: 68px; padding: 17px; border-radius: 18px; background: #ff5c0a; fill: none; stroke: #fff; stroke-width: 2.4; stroke-linecap: round; }`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
for (const [locale, { heading, share }] of Object.entries({ en: en(english("yen")), ja: ja(japanese("yen")) })) {
  await page.setContent(
    `<!doctype html><html lang="${locale}"><style>${style}</style><canvas width="${WIDTH}" height="${HEIGHT}"></canvas><h1>${heading}</h1><p>${share.request}<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg></p></html>`,
  );
  await page.evaluate(async (source) => {
    const picture = new Image();
    picture.src = source;
    await Promise.all([picture.decode(), document.fonts.ready]);
    const canvas = document.querySelector("canvas");
    const left = (canvas?.width ?? 0) - picture.width;
    const context = canvas?.getContext("2d");
    // The sky is the same all the way across, so its first column can be drawn out to the left edge
    context?.drawImage(picture, 0, 0, 1, picture.height, 0, 0, left, picture.height);
    context?.drawImage(picture, left, 0);
  }, building);
  await page.screenshot({ path: inRoot(`public/share-${locale}.jpg`), type: "jpeg", quality: 90 });
}
await browser.close();
