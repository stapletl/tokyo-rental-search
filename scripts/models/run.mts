// npm run compare-models -- @cf/zai-org/glm-4.7-flash anthropic/claude-haiku-5.5
// This asks the real models, so it uses up the free allowance or costs money. See docs/models.md.
import { existsSync } from "node:fs";
import { runnerImport } from "vite";

if (existsSync(".env")) process.loadEnvFile(".env");
const { MODELS_ACCOUNT_ID: accountId, MODELS_API_TOKEN: apiToken } = process.env;
const names = process.argv.slice(2);
if (!names.length || !accountId || !apiToken) {
  console.error("Name one or more models, and put MODELS_ACCOUNT_ID and MODELS_API_TOKEN in .env. See docs/models.md.");
  process.exit(1);
}
const { module } = await runnerImport<typeof import("./compare.ts")>("./scripts/models/compare.ts", { configFile: false, resolve: { tsconfigPaths: true } });
for (const name of names) console.log(module.report(name, await module.compare(name, { accountId, apiToken })));
