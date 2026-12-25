import { bindings, defineConfig, exports } from "cf/config";
import { PORTS } from "./ports.ts";
import * as entrypoint from "./src/server.ts" with { type: "cf-worker" };

/**
 * The model that turns typed requests into filters, by its name in https://developers.cloudflare.com/ai/models/.
 * Before changing it, compare: `npm run compare-models` (see docs/models.md).
 */
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
/** The browser tests build with `--mode test`: they talk to a stand-in for the model on this computer, and nothing is billed. */
const STAND_IN = `http://127.0.0.1:${PORTS.fakeModel}`;

export default defineConfig(({ mode }) => ({
  worker: {
    name: "tokyo-rental-search",
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    env: {
      AI: mode !== "test" && bindings.ai(),
      AI_MODEL: bindings.text(MODEL),
      AI_STAND_IN: mode === "test" && bindings.text(STAND_IN),
      /** Typed searches by one visitor in a minute. */
      ASK_LIMIT: bindings.rateLimit({ namespace: "1001", simple: { limit: mode === "test" ? 1000 : 10, period: 60 } }),
      /** Typed searches by everyone together. After that, filters and examples still work. */
      ASKS_PER_DAY: bindings.text(mode === "test" ? "100000" : "300"),
      /** Typed searches by one visitor in a day, so that nobody can use up everyone's. People who share an IP address share these. */
      ASKS_PER_VISITOR: bindings.text(mode === "test" ? "100000" : "20"),
    },
    exports: { DailyLimit: exports.durableObject({ storage: "sqlite" }) },
    observability: { logs: { enabled: true } },
  },
}));
