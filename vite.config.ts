import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const PAGES = ["/", "/ja", "/staff", "/ja/staff", "/about", "/ja/about"];

export default defineConfig(({ mode }) => ({
  server: { port: 8787 },
  preview: { port: 8787 },
  resolve: { tsconfigPaths: true },
  plugins: [
    // Cloudflare's models have no local copy. Only `npm run dev:ai` reaches the real ones, which takes a Cloudflare login.
    cloudflare({ viteEnvironment: { name: "ssr" }, remoteBindings: mode === "ai" }),
    // These pages are the same for everyone, so they are made once in each language at build time and served as files.
    // Written as ja.html, because Cloudflare would send /ja on to /ja/ for a file in a folder of its own.
    tanstackStart({
      pages: PAGES.map((path) => ({ path })),
      prerender: { enabled: true, crawlLinks: false, autoSubfolderIndex: false, filter: ({ path }) => PAGES.includes(path) },
    }),
    react(),
  ],
}));
