# Tokyo rental search

A demo of plain-language rental search across Greater Tokyo, in English and Japanese: a web app and an MCP server over the same search engine. The app is React on TanStack Start and runs as one Cloudflare Worker. Typed requests go to an AI model through Cloudflare: see `docs/models.md`. It has not been deployed yet: see `docs/deploy.md`. Open decisions and ideas are in `docs/backlog.md`.

It began as a claude.ai artifact. That version is kept under the git tag `artifact-final` and is no longer maintained.

## Rules

- **All 1,500 homes are made up.** Keep the "Sample data" and "Independent prototype" labels on the page. Do not add real listings, photos, names or logos from any rental agency without its written permission. E-Housing (e-housing.jp), whose look inspired the page, requires that even for private demos.
- Never put a key or token in code the browser gets, which is everything but `src/server/`, or in `public/`. The site needs none. The one for `compare-models` goes in `.env`.
- **Stay neutral about the model.** `MODEL` in `cloudflare.config.ts` is the only place that names one. Don't use settings that only some models take, such as a forced tool choice, and say "AI" on the page, not a brand.
- **`/api/ask` is not a message proxy.** The Worker owns the prompt, the tools and the model. Everything the browser sends is checked in `src/server/ask/request.ts`, earlier answers included.
- **Everything the page says is in `src/i18n/`, in both languages.** No words in components, `map.js`, `view3d.js` or CSS (`content` takes them from an attribute). A string missing in Japanese is a type error, and `japanese.spec.ts` looks for English left on `/ja`.
- Keep the credits in the page footer (`About.tsx`, both languages) and in `mcp/README.md`. The station data is CC BY 4.0.
- **Buttons on cards must line up** whatever the content length. The owner asked for this, and `cards.spec.ts` checks it.
- **An area drawn on the map** (`map_shape`) is never shown to the model, which only sees `in_drawn_area: true`. A shared link does hold its corners.

## Layout

| Path | What it is |
| --- | --- |
| `src/domain/engine/` | Search, scoring, rail routing and the tool definitions (`TOOLS`). No dependencies; runs in the browser, the Worker and Node |
| `src/domain/plans/` | Floor plan templates, the SVG plan and the model behind the 3D view |
| `src/features/` | The page by feature: `search`, `listings`, `compare`, `map`, `viewer3d`, `assistant` (the browser's side of typed requests), `data` |
| `src/i18n/` | The words in `en/` and `ja/`, names for stations and buildings, and the addresses of each language |
| `src/server/ask/` | The Worker's side: prompt, tools, loop, model, input checks, limits |
| `src/routes/` | `/` and `/ja` (made at build time), `/search` and `/ja/search` (made by the Worker) and `/api/ask` |
| `src/ui/`, `src/styles/` | Shared pieces, and plain CSS by feature. The order in `index.css` matters |
| `data/` | Homes, region and furniture. The only copies |
| `public/map/` | The map's ground, drawn from our own files with no tile server |
| `mcp/` | MCP server over stdio |
| `scripts/` | How the listings, furniture and map files were made, and `models/`, which compares AI models |
| `tests/` | Browser tests, `golden/` outputs of the original engine, and a stand-in for the model |
| `cloudflare.config.ts` | The Worker, its model and its limits |

## Commands

```
npm install && npx playwright install chromium

npm run dev            # http://localhost:8787
npm run dev:ai         # the same with the real model; needs `npx cf auth login`
npm test               # engine, Worker and MCP, seconds
npm run test:browser   # the page, a minute or two
npm run test:3d        # the 3D view, a minute or two
npm run check          # all of these, with types and lint
npm run format
npm run compare-models -- <model names>   # asks real models: see docs/models.md
npm run build && npm run preview
```

Browser tests make their own build and use ports 8126 and 8127, so they can run beside `npm run dev`. No test calls a real model. `tests/support/fakeModel.ts` stands in for Cloudflare's AI binding: words in the request pick what goes wrong ("service down"), and filters written into it as JSON are the ones it searches with.

## How a search works

1. `useAssistant` posts the request, the page's language, recent turns, filters, compared homes and map view to `/api/ask` (`src/features/assistant/protocol.ts`).
2. The Worker checks it, counts it against the limits, and runs `askModel`: up to 6 rounds in which the model calls the engine's tools and then `show_homes`.
3. It streams lines of JSON: progress as data, which the page words, then `done` with the text, the final filters and the picks.
4. The reducer in `src/features/search/state.ts` takes those, and the page draws cards, chips and map from the engine, not from the model's words.

A filter set by hand is one reducer action and never needs a model. The filters live in the address, so a search can be shared, reloaded and stepped back through (`useAddress.ts`).

## Two languages

- `useSearch().lang` has the `words`, the `names` and the `locale`. Plain functions take `lang` or `words` as an argument.
- **English names are the keys everywhere**: in the data, the filters, the address, the tools and the map. Turn them into Japanese only where they are shown, with `names`. Never compare a name that is shown.
- The names of stations, areas and lines are `jp` in `data/region.json`. The engine also reads them back, and the MCP server takes them too, though it replies in English.
- **The language link loads the page afresh**, because the map and 3D get their words once, when they start.
- `/` sends browsers set to Japanese to `/ja` with a script in the head (`src/i18n/choice.ts`). It can't be the Worker, because the start page is a file. A choice made with the link is remembered.
- Results for the model get Japanese names (`station_ja`) when the page or the request is in Japanese: `src/server/ask/japanese.ts`.
- A new building name in `scripts/listings/generate.js` needs its katakana in `src/i18n/ja/names.ts`. `i18n.test.ts` checks that all are there.

## Things that bite

- **The prompt and the tools must be the same for every request**, so that a provider can cache them. Whatever changes goes in `requestMessage`.
- **Map and 3D are islands outside React.** `map.js` fills in the elements with an `m-` id that `MapPanel.tsx` puts on the page, so React must not give those changing content.
- **A photo is named after where its camera stands.** `viewsOf` in `src/domain/plans/views.ts` picks the four views of a home, for the names, the camera and the 3D view alike. Long homes get two corners. Don't turn a photo's camera anywhere else.
- **On a phone the map loads only when it is opened.** Until then `MapPreview` shows a still picture. Go through `MapControls`, which waits for the map.
- **`data/rooms.json` depends on the listings and the plan templates.** After changing either, run `npm run solve-rooms` (about 10 minutes), then `npm run check-rooms`. The check prints a short list of known minor notes.
- **`npm run generate` rewrites `data/listings.json` and `data/region.json`.** The same seed gives the same homes.
- **After changing `public/map/base.json`**, run `node scripts/map/preview.mts`. The raw downloads for the map (about 650 MB) are not included.
- **Browsers keep `public/map/` for a week** (`public/_headers`). Rename a file if a change must show at once.
- **Golden tests** compare the engine, plans and 3D models with the original's output. Record them again (`tests/golden/record.ts`) only for a change that is meant.
- **Cloudflare's models have no local copy.** The binding only works in `dev:ai` mode (`remoteBindings` in `vite.config.ts`). With it on everywhere, even a build would need a login.
- **`overrides` in `package.json`** is there because `agents` asks for one exact version of the MCP SDK, for a part we don't use.
- Types for the Worker come from the build, so run `npm run build` once before `npm run typecheck` in a fresh copy.

## Not tested

Real phones, Safari, a real screen reader, a real deployment, and replies from a real model. No native speaker has read the Japanese yet. Everything was checked in simulated Chromium.
