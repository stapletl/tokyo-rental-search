import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { PORTS } from "./ports.ts";

const PAGES = ["/", "/ja", "/staff", "/ja/staff", "/about", "/ja/about"];

export default defineConfig(({ mode }) => ({
  // The preview in the Claude app picks a free port and says which in PORT. It would show another copy's page if we took a different one.
  server: {
    port: Number(process.env.PORT) || PORTS.dev,
    strictPort: !!process.env.PORT,
    // Worktrees are kept inside the main copy, whose server would otherwise follow every change in them.
    watch: { ignored: [`${import.meta.dirname}/.claude/worktrees/**`] },
  },
  preview: { port: Number(process.env.PORT) || PORTS.dev, strictPort: !!process.env.PORT },
  resolve: { tsconfigPaths: true },
  plugins: [
    // Cloudflare's models have no local copy. Only `npm run dev:ai` reaches the real ones, which takes a Cloudflare login.
    // With `inspectorPort: 0` the system gives the debugger a free port. The plugin's own search gave two copies that start together the same one.
    cloudflare({ viteEnvironment: { name: "ssr" }, remoteBindings: mode === "ai", inspectorPort: 0 }),
    // These pages are the same for everyone, so they are made once in each language at build time and served as files.
    // Written as ja.html, because Cloudflare would send /ja on to /ja/ for a file in a folder of its own.
    tanstackStart({
      pages: PAGES.map((path) => ({ path })),
      prerender: { enabled: true, crawlLinks: false, autoSubfolderIndex: false, filter: ({ path }) => PAGES.includes(path) },
    }),
    react(),
  ],
}));
