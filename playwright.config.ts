import { defineConfig } from "@playwright/test";

const PORT = 8126;
/** The tests use their own build and ports, so they can run beside `npm run dev`. */
export default defineConfig({
  testDir: "tests/browser",
  outputDir: "test-results",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 10,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    contextOptions: { reducedMotion: "reduce" },
    launchOptions: {
      args: [
        // Draws the map and the 3D view without a graphics card.
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--ignore-gpu-blocklist",
        // But not the text and boxes of the page: that way, opening a window takes ten times the work.
        "--disable-gpu-rasterization",
        // Linux would round the width of every letter, so that text is wider than on a phone or a Mac.
        "--font-render-hinting=none",
      ],
    },
  },
  projects: [
    { name: "page", testIgnore: /viewer3d/ },
    // Without a graphics card one browser keeps many cores busy, so these take fewer at a time and may take longer.
    { name: "3d", testMatch: /viewer3d/, workers: process.env.CI ? 1 : 4, timeout: 120_000 },
  ],
  webServer: [
    { command: "node tests/support/serveFakeModel.ts", port: 8127, reuseExistingServer: !!process.env.REUSE_SERVER },
    { command: `vite build --mode test && vite preview --mode test --port ${PORT} --strictPort`, port: PORT, timeout: 120_000, reuseExistingServer: !!process.env.REUSE_SERVER },
  ],
});
