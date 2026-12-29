// Runs the site's own model and renderer in a browser, for its graphics card, to save pictures of a home.
import { readFileSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import type { Listing } from "../src/domain/engine/index.ts";
import { createPlan, type RoomRecord, type RoomRecords } from "../src/domain/plans/index.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (file: string) => JSON.parse(readFileSync(`${root}data/${file}.json`, "utf8"));

/** What the code that draws has to export: the pictures by name, as WebP in base64. */
export type Draw = (home: Listing, record: RoomRecord) => Record<string, string>;

/** Saves the pictures that `draw` in a file such as "/scripts/about/draw3d.ts" makes of a home. */
export async function savePictures(id: string, code: string, folder: string) {
  const home = (read("listings") as Listing[]).find((listing) => listing.id === id);
  if (!home) throw new Error(`No home ${id}`);
  const record = (read("rooms") as RoomRecords)[id];
  createPlan(home, record); // Says what is wrong here and not in the browser, if the furniture is out of date.

  // A server for the model's code alone, with a folder of its own, so that it doesn't get in the way of `npm run dev`.
  const server = await createServer({
    configFile: false,
    root,
    cacheDir: `${root}node_modules/.vite-about`,
    logLevel: "warn",
    appType: "custom",
    server: { host: "127.0.0.1", port: 0, watch: null },
    resolve: { alias: { "~": `${root}src` } },
    optimizeDeps: { include: ["three"] },
    plugins: [
      {
        name: "empty-page",
        configureServer: ({ middlewares }) => {
          middlewares.use("/empty", (_, reply) => reply.setHeader("content-type", "text/html").end("<!doctype html><title>3D</title>"));
        },
      },
    ],
  });
  await server.listen();
  const address = server.httpServer?.address() as AddressInfo;
  const browser = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])] });
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${address.port}/empty`);
    const pictures = await page.evaluate(
      async ({ home, record, code }) => {
        const { draw } = (await import(code)) as { draw: Draw };
        return draw(home, record);
      },
      { home, record, code },
    );
    for (const [name, data] of Object.entries(pictures)) writeFileSync(`${root}${folder}/${name}.webp`, Buffer.from(data, "base64"));
  } finally {
    await browser.close();
    await server.close();
  }
}
