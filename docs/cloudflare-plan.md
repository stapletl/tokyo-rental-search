# Moving to Cloudflare

Facts about Cloudflare below were read from its docs in December 2026. Check limits and package names again before relying on them.

## Target

One Worker that serves `web/` as static assets and answers `/api/search`. Use Workers, not Pages, since Cloudflare's new work goes into Workers.

| Part | Now | Hosted |
| --- | --- | --- |
| Page, map, 3D | Static files in an artifact | The same files, as Workers static assets |
| Search engine | In the browser | The same file in the browser (filters by hand) and in the Worker (typed requests) |
| Claude | The viewer's own Claude account, through the artifact | Our API key, held by the Worker |
| MCP server | Local, over stdio | Optional `/mcp` route |
| Listings | `listings.json` | The same at first, then D1 |

## Steps

### 1. Host the page as it is

`wrangler.jsonc` is ready, and it has been run locally with `wrangler dev`. It has not been deployed. Done when the examples, filters, map, compare and 3D work on the deployed address. Typed requests will not work yet.

### 2. Add the search endpoint

- `src/worker.js` with `POST /api/search`. In `wrangler.jsonc`, add `"main": "src/worker.js"`, and in `assets` add `"binding": "ASSETS"` and `"run_worker_first": ["/api/*"]`.
- The Worker owns the system prompt (move `brief()` there), the tools, the model name and the key (`wrangler secret put ANTHROPIC_API_KEY`). The page sends only the request, recent turns, current filters, compared home ids, map view and any drawn shape.
- **Do not build a general message proxy.** An endpoint that forwards whatever messages it receives lets strangers use the key for anything.
- Run the tool loop with `engine.js`, cap it at about 6 rounds, and stream events: status, tool call, text so far, then a final event with the text, arguments and picks.
- Check every input: length of the request, number and size of past turns, known filter names, home ids that exist, and points in a drawn shape. Past assistant turns come from the browser, so treat them as untrusted.
- Build the engine once per Worker instance, outside the request handler. Measured here in Node: about 150 ms of CPU for the first search, then about 3 ms. The free plan allows 10 ms of CPU per request, so expect to need the paid plan.
- In the page, replace the body of `ask()` that calls `sample()` with a call to the endpoint. Keep `finish()`, `tell()` and the error messages in `WHY`.
- Send the fixed part of the prompt and the tools first and use prompt caching, because the area list makes the prompt long.

Done when the examples typed by hand, a follow-up ("same but cheaper"), a vague wish ("a quiet area close to nightlife"), an impossible request, a drawn area, and Stop all behave as they do in the artifact.

### 3. Protect it

- Rate limit per visitor, a bot check (Turnstile) before the first search, and a daily spending cap that turns typed search off while filters keep working.
- A monthly spend limit on the API key itself, in the Claude Console.
- Log counts, timing, tokens and error codes. Do not log people's requests unless the page says so.
- Compare models on a fixed list of about 30 requests, scoring the filters they produce. Start with a mid-size model, and drop to a smaller one if the filters match.

### 4. MCP over HTTP, if wanted

`createMcpHandler` from the Cloudflare Agents SDK serves a stateless server without a Durable Object. `mcp/server.js` uses version 1 of the MCP SDK, and Cloudflare's docs point new work to version 2, so expect to rewrite that thin file. `TOOLS` and `engine.call` stay the same.

### 5. Real listings

- Needs a written agreement with whoever owns them.
- D1 for listings, saved homes and share links, with a scheduled job to refresh the feed.
- Two pieces depend on made-up data: floor plans and 3D models come from templates picked by layout, so a real home would need its own plan or no 3D view, and scores such as "quiet" need each home's distance to roads and rail.

## Decide first

- Keep the artifact version alive as well? If yes, pick the client at start-up: `window.claude` when present, otherwise the endpoint.
- Public, or behind Cloudflare Access while it is a demo? Access is the quickest protection before step 3 is done.
- Custom domain, and which Cloudflare account.
