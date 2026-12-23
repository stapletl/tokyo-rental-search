# Putting it on Cloudflare

The app is built for Cloudflare Workers and runs in its local runtime, but it has not been deployed. Cloudflare's tools and limits were checked in December 2026.

## First deployment

You need a Cloudflare account and a Claude API key.

1. **Set a monthly spend limit** on the key's workspace in the Claude Console. It is the last line of defence.
2. `npx cf auth login`
3. `npm run deploy`. It builds for production and uploads. The Worker's name is in `cloudflare.config.ts`. The key is declared there as a required secret, and `cf deploy --secrets-file <file>` can send it along. Keep that file out of git.
4. Open the address it prints. Try an example, a typed request, a follow-up ("same but cheaper"), Stop, a drawn area, the 3D view, and a phone.

Expect to need the paid Workers plan. The free one allows 10 ms of CPU per request, and the first search in a new Worker instance takes about 150 ms.

## What protects the key

| Guard | Where |
| --- | --- |
| Only this site's own page may ask | `fromThisSite` in `src/server/ask/handler.ts` |
| 10 typed requests a minute for each visitor | `ASK_LIMIT` in `cloudflare.config.ts` |
| 300 typed requests a day for everyone together. After that, examples and filters still work | `ASKS_PER_DAY`, counted by the `DailyLimit` Durable Object |
| 6 rounds and 8,000 tokens a reply | `src/server/ask/loop.ts` |
| Sizes, filters and home ids are checked | `src/server/ask/request.ts` |

The first one stops other websites, not scripts, which can send any header. **Before sharing the address widely, add a bot check** (Cloudflare Turnstile) or put the demo behind Cloudflare Access.

Logs hold token counts, rounds and error codes, never what people typed.

## Choosing the model

It uses Claude Opus 5.6 at low effort. Turning a sentence into filters is a small job, so a cheaper model may do as well: Sonnet 5.6 costs half as much per token, and Haiku 5.5 far less. Before switching, compare the filters they produce on a fixed list of about 30 requests. The model and effort are in `SETTINGS` in `src/server/ask/loop.ts`. Request rules differ between models, so read the migration guide too.

If a safety check declines a request, the API may answer it with another Claude model (`fallbacks`). Opus 5.6 needs an organization with 30-day data retention.

## Later

- **MCP over HTTP.** `mcp/server.ts` is a thin layer over the engine and could be served from the same Worker.
- **Real listings.** These need a written agreement with whoever owns them, a database (D1) and a scheduled refresh. Floor plans and 3D models come from templates picked by layout, so a real home would need its own plan or no 3D view. Scores such as "quiet" need each home's distance to roads and rail.

## Decide first

- Public, or behind Cloudflare Access while it is a demo?
- A custom domain, and which Cloudflare account?
