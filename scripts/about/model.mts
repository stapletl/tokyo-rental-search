// Takes the three pictures on the About page that show how the plan of a home becomes its 3D model, with the site's own model and
// renderer (draw3d.ts, which runs in a browser): the bare house, then one room as triangles and as it is in the 3D view.
//   node scripts/about/model.mts      Needs a graphics card
// Run it after `npm run generate`, or a change to how the 3D view looks.
import { readFileSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import type { Listing } from "../../src/domain/engine/index.ts";
import { createPlan, type RoomRecords } from "../../src/domain/plans/index.ts";
import { HOME } from "../../src/features/about/found.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (file: string) => JSON.parse(readFileSync(`${root}data/${file}.json`, "utf8"));
const home = (read("listings") as Listing[]).find(({ id }) => id === HOME);
if (!home) throw new Error(`No home ${HOME}`);
const record = (read("rooms") as RoomRecords)[HOME];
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
      const { draw } = (await import(code)) as typeof import("./draw3d.ts");
      return draw(home, record);
    },
    { home, record, code: "/scripts/about/draw3d.ts" },
  );
  for (const [name, data] of Object.entries(pictures)) writeFileSync(`${root}src/features/about/pictures/${name}.webp`, Buffer.from(data, "base64"));
} finally {
  await browser.close();
  await server.close();
}
