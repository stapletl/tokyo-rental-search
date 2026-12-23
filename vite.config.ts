import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  server: { port: 8787 },
  preview: { port: 8787 },
  resolve: { tsconfigPaths: true },
  plugins: [
    // Cloudflare's models have no local copy. Only `npm run dev:ai` reaches the real ones, which takes a Cloudflare login.
    cloudflare({ viteEnvironment: { name: "ssr" }, remoteBindings: mode === "ai" }),
    // The start page is the same for everyone, so it is made once at build time and served as a file.
    tanstackStart({ prerender: { enabled: true, crawlLinks: false, filter: ({ path }) => path === "/" } }),
    react(),
  ],
}));
