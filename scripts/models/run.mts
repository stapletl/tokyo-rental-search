// npm run compare-models -- @cf/zai-org/glm-4.7-flash anthropic/claude-haiku-5.5
// npm run compare-models -- --thinking none --times 2 @cf/google/gemma-4-26b-a4b-it
// This asks the real models, so it uses up the free allowance or costs money. See docs/models.md.
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { runnerImport } from "vite";

if (existsSync(".env")) process.loadEnvFile(".env");
const { MODELS_ACCOUNT_ID: accountId, MODELS_API_TOKEN: apiToken } = process.env;
const { positionals: names, values } = parseArgs({
  allowPositionals: true,
  options: { thinking: { type: "string" }, times: { type: "string", default: "1" }, "at-once": { type: "string", default: "4" } },
});
const LEVELS = ["none", "low", "medium", "high"] as const;
const thinking = LEVELS.find((level) => level === values.thinking);
if (values.thinking && !thinking) {
  console.error(`--thinking takes one of: ${LEVELS.join(", ")}. Without it, the site's own setting is used.`);
  process.exit(1);
}
if (!names.length || !accountId || !apiToken) {
  console.error("Name one or more models, and put MODELS_ACCOUNT_ID and MODELS_API_TOKEN in .env. See docs/models.md.");
  process.exit(1);
}
const { module } = await runnerImport<typeof import("./compare.ts")>("./scripts/models/compare.ts", { configFile: false, resolve: { tsconfigPaths: true } });
for (const name of names) {
  for (let i = 0; i < Number(values.times); i++) {
    const outcomes = await module.compare(name, { accountId, apiToken }, { thinking, atOnce: Number(values["at-once"]) });
    console.log(module.report(thinking ? `${name}, thinking: ${thinking}` : name, outcomes));
  }
}
