# The AI model

A model turns each typed request into a search and picks up to three homes. The engine does the searching, scoring and sums. The model runs through Cloudflare, so there is no key to keep, and changing it means changing one name.

**Now: GLM 4.7 Flash**, an open model on Cloudflare's own machines. It has not been tried with real requests yet.

## Is it good enough?

`npm run compare-models` asks a model 40 requests with the site's own prompt, tools and loop. It checks the filters the model chose and lists what it got wrong. Twelve are in Japanese, and it also checks that those are answered in Japanese. The requests and their right answers are in `scripts/models/cases.ts`. When a real request goes wrong, add it there.

1. In the Cloudflare dashboard, create an API token with the **Workers AI Read** permission.
2. Put it in `.env`, which git ignores:

   ```
   MODELS_ACCOUNT_ID=...
   MODELS_API_TOKEN=...
   ```

3. `npm run compare-models -- @cf/zai-org/glm-4.7-flash`

One run should use a little under half of a day's free allowance with GLM 4.7 Flash. Several names can go on one line. Answers vary, so run it twice before deciding on a small difference.

To try a model by hand, run `npx cf auth login`, then `npm run dev:ai`. It opens the site on this computer with the real model. Plain `npm run dev` needs no account, and typed requests are off.

## Changing the model

Change `MODEL` in `cloudflare.config.ts` to another name from [Cloudflare's catalogue](https://developers.cloudflare.com/ai/models/), then deploy.

| Model | Name | About, for each search |
| --- | --- | --- |
| GLM 4.7 Flash | `@cf/zai-org/glm-4.7-flash` | 0.1¢ |
| Gemma 4 26B | `@cf/google/gemma-4-26b-a4b-it` | 0.2¢ |
| Claude Haiku 5.5 | `anthropic/claude-haiku-5.5` | 0.2¢ |
| GPT-OSS 120B | `@cf/openai/gpt-oss-120b` | 0.6¢ |
| Claude Sonnet 5.6 | `anthropic/claude-sonnet-5.6` | 4¢ |

These are estimates from December 2026 prices: three rounds, about 14,500 tokens in and 900 out, nothing cached. The comparison prints the real token counts.

- **Names that begin with `@cf/`** run at Cloudflare. The first 10,000 neurons a day are free, which is about 90 searches with GLM 4.7 Flash. After that they fail until 00:00 UTC on the free plan, and cost $0.011 per 1,000 on the paid plan. Some larger ones always need the paid plan.
- **The others** are paid from credits bought in advance in the dashboard, plus a 5% fee.
- Claude and GPT models lose their thinking between rounds, because Cloudflare's shared format has no place for it. If that shows in the comparison, the adapter also takes a provider's own format: see "Call a vendor's model object" in [its documentation](https://developers.cloudflare.com/agents/models/ai-sdk/).

## What is kept

Requests are sent with Cloudflare's logging off (`collectLog: false` in `src/server/ask/model.ts`). For models paid with credits, Cloudflare still logs token counts and cost, but not the text. The Worker's own logs hold token counts and error codes, never what people typed.
