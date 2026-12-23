# Putting it on Cloudflare

The app is built for Cloudflare Workers and runs in its local runtime, but it has not been deployed. Cloudflare's tools and limits were checked in December 2026.

## First deployment

You need a Cloudflare account. There is no key for the AI model: it runs through the same account.

1. `npx cf auth login`
2. Try the model on this computer first: see [models.md](models.md).
3. `npm run deploy`. It builds for production and uploads. The Worker's name, model and limits are in `cloudflare.config.ts`.
4. Open the address it prints. Try an example, a typed request, a follow-up ("same but cheaper"), Stop, a drawn area, the 3D view, a phone, and all of it once more at `/ja`.

Expect to need the paid Workers plan. The free one allows 10 ms of CPU per request, and the first search in a new Worker instance takes about 150 ms.

## What limits the cost

| Guard | Where |
| --- | --- |
| Only this site's own page may ask | `fromThisSite` in `src/server/ask/handler.ts` |
| 10 typed requests a minute for each visitor | `ASK_LIMIT` in `cloudflare.config.ts` |
| 300 typed requests a day for everyone together. After that, examples and filters still work | `ASKS_PER_DAY`, counted by the `DailyLimit` Durable Object |
| 6 rounds, and 4,000 tokens in each | `src/server/ask/loop.ts` |
| Sizes, filters and home ids are checked | `src/server/ask/request.ts` |

The first one stops other websites, not scripts, which can send any header. **Before sharing the address widely, add a bot check** (Cloudflare Turnstile) or put the demo behind Cloudflare Access.

At these limits, GLM 4.7 Flash costs at most about $0.30 a day beyond the free allowance, by estimate. If you change to a model paid with credits, leave automatic top-up off, so that the balance is a limit too. You can also set a daily cap under Policies in the dashboard's AI Gateway page. Once there is one policy, requests that match none are blocked, so make it apply to everyone and all models.

## Later

- **MCP over HTTP.** `mcp/server.ts` is a thin layer over the engine and could be served from the same Worker.
- **Real listings.** These need a written agreement with whoever owns them, a database (D1) and a scheduled refresh. Floor plans and 3D models come from templates picked by layout, so a real home would need its own plan or no 3D view. Scores such as "quiet" need each home's distance to roads and rail.

## Decide first

- Public, or behind Cloudflare Access while it is a demo?
- A custom domain, and which Cloudflare account? Once there is one, give the `hrefLang` links in `src/routes/__root.tsx` the full address. Search engines ignore them without it.
