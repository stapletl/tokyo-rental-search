# Putting it on Cloudflare

The app runs on Cloudflare Workers, at https://tokyo-rental-search.loganstapleton.workers.dev. It was first deployed on 23 December 2026, from the owner's account. To put up a new version, run `npm run deploy` on `main`. Cloudflare's tools and limits were checked that month.

## First deployment

You need a Cloudflare account. There is no key for the AI model: it runs through the same account.

1. `npx cf auth login`
2. Try the model on this computer first: see [models.md](models.md).
3. `npm run deploy`. It builds for production and uploads. The Worker's name, model and limits are in `cloudflare.config.ts`.
4. Open the address it prints. Try an example, a typed request, another one right after it, Stop, a drawn area, the 3D view, a phone, and all of it once more at `/ja`. A new address can take a minute to answer everywhere.
5. Send the link to yourself in a chat app to see its preview. Apps keep an old preview for a while.

It needs the paid Workers plan. The free one allows 10 ms of CPU per request, and the first search in a new Worker instance takes about 150 ms.

## What limits the cost

| Guard | Where |
| --- | --- |
| Only this site's own page may ask | `fromThisSite` in `src/server/ask/handler.ts` |
| 10 typed requests a minute for each visitor | `ASK_LIMIT` in `cloudflare.config.ts` |
| 300 typed requests a day for everyone together. After that, examples and filters still work | `ASKS_PER_DAY`, counted by the `DailyLimit` Durable Object |
| 3 rounds, and 4,000 tokens in each. A usual request takes one | `src/server/ask/loop.ts` |
| Sizes, filters and home ids are checked | `src/server/ask/request.ts` |

The first one stops other websites, not scripts, which can send any header. **Before sharing the address widely, add a bot check** (Cloudflare Turnstile) or put the demo behind Cloudflare Access.

300 usual requests a day cost about $0.09 with Gemma 4 26B, which the free allowance of $0.11 covers, and $0.26 with GPT-OSS 120B. If you change to a model paid with credits, leave automatic top-up off, so that the balance is a limit too. You can also set a daily cap under Policies in the dashboard's AI Gateway page. Once there is one policy, requests that match none are blocked, so make it apply to everyone and all models.

## Later

- **MCP over HTTP.** `mcp/rentals.ts` is a thin layer over the engine and could be served from the same Worker. An agency would need that, with a sign-in, because chat apps usually call a server from the cloud and not from the laptop. The staff page would then call it there too, and not in the browser.
- **Real listings.** These need a written agreement with whoever owns them, a database (D1) and a scheduled refresh. Floor plans and 3D models come from templates picked by layout, so a real home would need its own plan or no 3D view. Scores such as "quiet" need each home's distance to roads and rail.

## Decide first

- Public, or behind Cloudflare Access while it is a demo?
- A custom domain, and which Cloudflare account? Once there is one, change `SITE` in `src/i18n/locale.ts`. Search engines and link previews use it.
