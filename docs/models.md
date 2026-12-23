# The AI model

A model turns each typed request into filters, and does nothing else. The engine finds and scores the homes, and nothing the model writes is shown. It runs through Cloudflare, so there is no key to keep, and changing it means changing one name.

**Now: Gemma 4 26B**, an open model on Cloudflare's own machines. It took over from GLM 4.7 Flash in December 2026. GLM did poorly when the model also picked homes and wrote about them, and has not been measured since that was dropped.

## Is it good enough?

`npm run compare-models` asks a model 58 requests with the site's own prompt, tool and loop, and lists every filter that is missing, wrong or was not asked for. One wrong filter makes the whole request count as wrong. 15 of the 58 were never used to word the prompt, so they show how a model does on something new. The requests and their right answers are in `scripts/models/cases.ts`. When a real request goes wrong, add it there.

Two runs each, on 23 December 2026:

| | Gemma 4 26B | GPT-OSS 120B |
| --- | --- | --- |
| Right | 57 and 57 of 58 | 50 and 48 of 55 |
| Right, of the 15 new ones | 14 and 14 | 12 and 12 |
| Usual time | 7 to 9 s | 10.1 and 2.1 s |
| Slowest | 28 s | 37 s |
| Tokens for each search | 2,750 in, 390 out | 2,230 in, 110 out |

- **Gemma** went wrong on one request, the same one both times: asked for something new, it kept two filters from the search before.
- **GPT-OSS** left out a filter that was asked for ("house", "studio", "top floor"), took "the 15th of January" as the one already past, and found nothing to search for in "I work nights and sleep all day".
- **GPT-OSS was asked before the map was part of the comparison**, so its runs lack the 3 requests about it. Gemma used to add the area on the map to about 1 request in 9, until the model was no longer shown where that is.
- Times depend on how busy Cloudflare is, so take them as rough. The first searches on the live site took 9 to 23 seconds.

To run it:

1. In the Cloudflare dashboard, create an API token with the **Workers AI Read** permission.
2. Put it in `.env`, which git ignores:

   ```
   MODELS_ACCOUNT_ID=...
   MODELS_API_TOKEN=...
   ```

3. `npm run compare-models -- @cf/google/gemma-4-26b-a4b-it`

A run takes one to three minutes and costs 2 to 5 cents with the models above. Several names can go on one line. Answers vary, so run it twice before deciding on a small difference.

To try a model by hand, run `npx cf auth login`, then `npm run dev:ai`. It opens the site on this computer with the real model. Plain `npm run dev` needs no account, and typed requests are off.

## Changing the model

Change `MODEL` in `cloudflare.config.ts` to another name from [Cloudflare's catalogue](https://developers.cloudflare.com/ai/models/), then deploy.

| Model | Name | About, for each search |
| --- | --- | --- |
| Gemma 4 26B | `@cf/google/gemma-4-26b-a4b-it` | 0.04¢ |
| GPT-OSS 120B | `@cf/openai/gpt-oss-120b` | 0.09¢ |
| GLM 4.7 Flash | `@cf/zai-org/glm-4.7-flash` | 0.03¢, estimated |
| Claude Haiku 5.5 | `anthropic/claude-haiku-5.5` | 0.04¢, estimated |
| Claude Sonnet 5.6 | `anthropic/claude-sonnet-5.6` | 0.8¢, estimated |

Prices are from December 2026, with nothing cached. The first two use the token counts measured above, and the estimates take 2,500 in and 250 out.

- **Names that begin with `@cf/`** run at Cloudflare. The first 10,000 neurons a day are free, which is about 280 searches with Gemma 4 26B or 130 with GPT-OSS 120B. After that they fail until 00:00 UTC on the free plan, and cost $0.011 per 1,000 on the paid plan. Some larger ones always need the paid plan.
- **The others** are paid from credits bought in advance in the dashboard, plus a 5% fee.

## What is kept

Requests are sent with Cloudflare's logging off (`collectLog: false` in `src/server/ask/model.ts`). For models paid with credits, Cloudflare still logs token counts and cost, but not the text. The Worker's own logs hold token counts and error codes, never what people typed.
