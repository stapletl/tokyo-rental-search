# The AI model

A model turns each typed request into filters, and does nothing else. The engine finds and scores the homes. The model also names what no filter covers, such as a gym, and the page quotes those words from the request as they were typed. Nothing else it writes is shown. It runs through Cloudflare, so there is no key to keep, and changing it means changing one name.

**Now: Gemma 4 26B**, an open model on Cloudflare's own machines. It took over from GLM 4.7 Flash in December 2026. GLM did poorly when the model also picked homes and wrote about them, and has not been measured since that was dropped.

## Is it good enough?

`npm run compare-models` asks a model 134 requests with the site's own prompt, tool and loop, and lists every filter that is missing, wrong or was not asked for, and every wrong or missing quote. One wrong filter makes the whole request count as wrong, though the list says so if it finds the same homes. 74 of the 134 were never used to word the prompt or a check, so they show how a model does on something new. The requests and their right answers are in `scripts/models/cases.ts`. When a real request goes wrong, add it there.

Two runs each. The site was last measured on 25 December 2026, the other two on 23 December, when there were 115 requests:

| | Gemma 4 26B, not thinking (the site) | Gemma, thinking a little | GPT-OSS 120B, older prompt |
| --- | --- | --- | --- |
| Right | 134 and 134 of 134 | 114 and 114 of 115 | 50 and 48 of 55 |
| Usual time | 1.0 and 1.1 s | 5.5 and 5.7 s | 10.1 and 2.1 s |
| Over 5 seconds | 0 and 0 | 67 and 71 | not counted |
| Tokens for each search | 3,350 in, 34 out | 2,700 in, 330 out | 2,230 in, 110 out |

- **The test and the checks have the same author**, so expect real requests to go wrong more often than this. The 134 came after fixes for the requests it had just got wrong. Before those, it got 76 and 75 of the 78 unseen ones right, which says more about new requests. Four of the 78 have been used for a check since, so 74 are left.
- **GPT-OSS** was asked when follow-ups still got the filters on the page, and before the prompt had examples.
- Times depend on how busy Cloudflare is, so take them as rough. Earlier the same day, thinking took 8 seconds.

## How it does without thinking

Without thinking Gemma first got 75 and 76 of 87 right, against 85 with it. These were added one at a time, in this order:

| Change | Right, of 87 | What it does |
| --- | --- | --- |
| Clearer rules and seven examples in the prompt (`brief.ts`) | 84 and 85 | Most mistakes were layouts such as 1LDK where bedrooms were meant |
| At most 300 tokens, then one more try (`loop.ts`) | 85 and 85 | A reply that ran on took 80 seconds |
| Layouts and bedrooms settled by the request's own words (`rooms.ts`) | 85 and 85 | No more mistakes with layouts. What was left differed from run to run |
| A look for what was left out (`overlooked.ts`) | 87 and 87 | Prices, minutes, pets and features in the request. The model is told, and if that doesn't help it thinks after all |
| A second request after 3 seconds of silence (`twice.ts`) | 86, 87 and 87 | About 1 in 70 searches waited in line at Cloudflare for over 10 seconds, up to 66 |
| Names and numbers cleared of stray signs (`tools.ts`) | | Good filters came garbled, as in `<|"|>riverside<|"|>`, and were turned down |

- **Pets of any kind, a good view as a wish, and quotes of what no filter covers** came on 25 December 2026, after "A quiet area, pet friendly, good view" found nothing. The 11 new requests were right at once, but of the 115 old ones, which `main` still got all right, 112 and 113 were. The prompt stayed as it was, and the checks took care of the rest:
  - `uncovered.ts` sets a feature that the model says no filter covers, such as バストイレ別, and doesn't quote "big place" when the size is set.
  - `overlooked.ts` also looks for a house and for "near the water".
  - `view.ts` turns a sea or river view into a wish for a view when nobody named the water, and a view into a wish for water when they only want to be near it. The second came after the last run then, and was checked on the answers recorded in it.
- **After train lines, a lowest floor, a largest size and air conditioning** came, later on 25 December 2026, with eight new requests, 131 and 130 of 134 were right. Before, it was 126 of 126 in both runs. Five requests went wrong in one run or both. The prompt stayed as it was, and with these checks it got 134 in both runs:
  - `view.ts` also drops the filter for a sea or river view when they only want to be near the water.
  - `when.ts` moves a date that has passed to the next one: "by the 15th of January", asked in December, came back as last January.
  - `ride.ts` drops a train line that is only how they travel, as in "I take the Hibiya Line to Ginza".
  - `overlooked.ts` also looks for "near parks".
- **An extra wish is not counted as a mistake**, as many are a matter of taste. Only a view that nobody asked for is.
- **A short note before the filters** was tried too. It got 85, 84 and 84 right and took half a second longer, so it is not used.
- **Tell the model nothing that it should not use.** Told that an area was drawn on the map, Gemma kept to it unasked in 7 of 8 tries. The same happened with the part of the map in view. It is told of neither.

## Where the time goes

The Worker logs a line for each request to the model: `retryMs` lost on a failed try, `waitMs` until the first word, `writeMs` from there to the end, and the tokens. Without thinking the filters come in one piece, so nearly all of it is `waitMs`. `asked twice` means that nothing came for 3 seconds. The comparison lists the same for the three slowest.

How long the model thinks is `THINKING` in `loop.ts`. To compare another setting, add `--thinking none`, `low`, `medium` or `high`. GPT-OSS can't turn it off, so set `THINKING` to `low` for it: the limit of 300 tokens would cut it short.

To run it:

1. In the Cloudflare dashboard, create an API token with the **Workers AI Read** permission.
2. Put it in `.env`, which git ignores:

   ```
   MODELS_ACCOUNT_ID=...
   MODELS_API_TOKEN=...
   ```

3. `npm run compare-models -- @cf/google/gemma-4-26b-a4b-it`

A run takes half a minute to two minutes and costs 3 to 10 cents with the models above. Several names can go on one line. Answers vary, so add `--times 2` before deciding on a small difference. `--at-once 8` is quicker for a model that thinks. Cloudflare takes 300 requests a minute, so keep to 4 for one that doesn't.

To try a model by hand, run `npx cf auth login`, then `npm run dev:ai`. It opens the site on this computer with the real model. Plain `npm run dev` needs no account, and typed requests are off.

## Changing the model

Change `MODEL` in `cloudflare.config.ts` to another name from [Cloudflare's catalogue](https://developers.cloudflare.com/ai/models/), then deploy.

| Model | Name | About, for each search |
| --- | --- | --- |
| Gemma 4 26B | `@cf/google/gemma-4-26b-a4b-it` | 0.035¢ |
| GPT-OSS 120B | `@cf/openai/gpt-oss-120b` | 0.09¢ |
| GLM 4.7 Flash | `@cf/zai-org/glm-4.7-flash` | 0.03¢, estimated |
| Claude Haiku 5.5 | `anthropic/claude-haiku-5.5` | 0.04¢, estimated |
| Claude Sonnet 5.6 | `anthropic/claude-sonnet-5.6` | 0.8¢, estimated |

Prices are from December 2026, with nothing cached. The first two use the token counts measured above, and the estimates take 2,500 in and 250 out.

- **Names that begin with `@cf/`** run at Cloudflare. The first 10,000 neurons a day are free, which is about 320 searches with Gemma 4 26B or 130 with GPT-OSS 120B. After that they fail until 00:00 UTC on the free plan, and cost $0.011 per 1,000 on the paid plan. Some larger ones always need the paid plan.
- **The others** are paid from credits bought in advance in the dashboard, plus a 5% fee.

## What limits the cost

| Guard | Where |
| --- | --- |
| Only this site's own page may ask. This stops other websites, not scripts | `fromThisSite` in `src/server/ask/handler.ts` |
| 10 typed requests a minute for each visitor | `ASK_LIMIT` in `cloudflare.config.ts` |
| 300 typed requests a day for everyone together. After that, examples and filters still work | `ASKS_PER_DAY`, counted by the `DailyLimit` Durable Object |
| 20 of those a day for each visitor, so that one script can't use up everyone's. A new day starts at midnight in Tokyo | `ASKS_PER_VISITOR`, counted in the same place |
| 3 rounds, and 4,000 tokens in each. A usual request takes one | `src/server/ask/loop.ts` |
| Sizes, filters and home ids are checked | `src/server/ask/request.ts` |

A visitor is an IP address, or a /64 block of IPv6 addresses (`visitor.ts`). So people in one office may share the 20, and someone with many addresses gets 20 for each.

300 usual requests a day cost about $0.10 with Gemma 4 26B. That is about 9,400 neurons, so the free allowance of 10,000 only just covers it, and a longer prompt may not fit. They cost $0.26 with GPT-OSS 120B. For a model paid with credits, leave automatic top-up off, so that the balance is a limit too.

The Worker itself needs the paid Workers plan. The free one allows 10 ms of CPU per request, and the first search in a new Worker instance takes about 150 ms.

## What is kept

Requests are sent with Cloudflare's logging off (`collectLog: false` in `src/server/ask/model.ts`). For models paid with credits, Cloudflare still logs token counts and cost, but not the text. The Worker's own logs hold token counts and error codes, never what people typed.

To count each visitor's searches, `DailyLimit` keeps a hash of the IP address, not the address. The hash is made with a random key that is new each day, and both are deleted after two days.
