import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/server.ts" with { type: "cf-worker" };

/** The browser tests build with `--mode test`: they talk to a stand-in for Claude on this computer, and nothing is billed. */
const FAKE_CLAUDE = "http://127.0.0.1:8127";

export default defineConfig(({ mode }) => ({
  worker: {
    name: "tokyo-rental-search",
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    env: {
      ANTHROPIC_API_KEY: mode === "test" ? bindings.text("test") : bindings.secret(),
      ANTHROPIC_BASE_URL: mode === "test" && bindings.text(FAKE_CLAUDE),
      /** Typed searches by one visitor. */
      ASK_LIMIT: bindings.rateLimit({ namespace: "1001", simple: { limit: mode === "test" ? 1000 : 10, period: 60 } }),
      /** Typed searches by everyone together. After that, filters and examples still work. */
      ASKS_PER_DAY: bindings.text(mode === "test" ? "100000" : "300"),
    },
    exports: { DailyLimit: exports.durableObject({ storage: "sqlite" }) },
    observability: { logs: { enabled: true } },
  },
}));
