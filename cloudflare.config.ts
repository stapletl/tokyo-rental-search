import { defineConfig } from "cf/config";
import * as entrypoint from "./src/server.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "tokyo-rental-search",
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
  },
});
