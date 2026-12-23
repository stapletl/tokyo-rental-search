# Tokyo rental search

A demo of plain-language rental search across Greater Tokyo: a web page and an MCP server over the same search engine. It was built in a claude.ai chat, where the page runs as an artifact. The next goal is to host it as a normal web app on Cloudflare: see `docs/cloudflare-plan.md`. Open decisions and ideas are in `docs/backlog.md`.

## Rules

- **All 1,500 homes are made up.** Keep the "Sample data" and "Independent prototype" labels on the page. Do not add real listings, photos, names or logos from any rental agency without its written permission. E-Housing (e-housing.jp), whose look inspired the page, requires that even for private demos.
- Never put an API key in `web/`. Everything in that folder is public.
- `web/engine.js`, `web/listings.json` and `web/region.json` are the only copies. The MCP server reads them from there.
- Keep the credits in the page footer and in `mcp/README.md`. The station data is CC BY 4.0.

## Layout

| Path | What it is |
| --- | --- |
| `web/` | The page. Plain HTML, CSS and ES modules, no framework and no build step |
| `web/index.html` | Layout, styles, state, cards, dialogs, and the call to Claude |
| `web/engine.js` | Search, scoring, rail routing and the tool definitions (`TOOLS`). No dependencies; runs in the browser, Node or a Worker |
| `web/map.js`, `web/map/` | MapLibre map drawn from our own vector files, with no tile server |
| `web/plans.js` | Floor plan templates, the SVG plan and the model behind the 3D view |
| `web/rooms.json` | Furniture placement per home id, worked out ahead of time |
| `web/house.js`, `furniture.js`, `mesh.js`, `stage.js`, `view3d.js` | 3D doll-house: geometry, furniture, drawing helpers, rendering, viewer controls |
| `web/three.js`, `web/maplibre-gl.*` | Vendored libraries: three.js r188, MapLibre GL 5.24.1 |
| `mcp/` | MCP server over stdio, the sample data generator and its tests |
| `tests/` | Browser tests (Python Playwright) |
| `tools/` | Furniture solver, layout checks, and how the map files and three.js bundle were made |
| `wrangler.jsonc` | Serves `web/` as static files on Cloudflare |

## Commands

```
npm install && npm install --prefix mcp
pip install -r tests/requirements.txt && playwright install chromium

npm run dev                       # the page on http://localhost:8787
npm run test:mcp                  # 21 checks, seconds
python3 tests/run_all.py cards    # one browser test by name, 1 to 4 minutes
npm run test:web                  # all page tests, about 13 minutes on two cores
python3 tests/run_all.py --3d     # adds the 3D viewer, about 15 minutes more
npm run deploy                    # asks for a Cloudflare sign-in the first time
```

- Browser tests share port 8126, so run one at a time. Pictures go to `tests/out/`.
- `tests/helpers_strict.py` is a stand-in for Claude that enforces the real limits. No test calls a real model.

## How a search works

1. `submit()` in `web/index.html` calls `ask()`, which sends the prompt from `brief()`, the last turns, and the engine's tools to `sample()`.
2. The model calls `search_listings` (and others). Each call runs `engine.call(name, input)` in the page.
3. It finishes with `show_homes` (1 to 3 picks with reasons) and 1 to 3 sentences of text.
4. `finish()` stores the final arguments in `S.args`, and `draw()` renders cards, chips and map from the engine, not from the model's words.

Changing a filter by hand calls `set()`, which runs the engine without a model.

**`sample()` exists only inside a claude.ai artifact.** It comes from `window.claude.use("sample")`. Anywhere else, typed requests show "Claude isn't available in this view", while the examples, filters, map and 3D still work. Its shape, which a replacement should keep:

```js
const { text } = await sample(messages, {
  tools: [{ name, description, inputSchema, execute }],
  signal, onText: ({ text }) => {},   // text so far
});
// throws an error with .code: cancelled, refused, prompt_too_large, rate_limited, ... (see WHY in index.html)
```

## Things that bite

- **`search_listings` schema:** artifacts reject a tool schema over 4,096 bytes, and a test fails above 3,850. It is 3,777 now. This limit goes away once the page no longer needs to run as an artifact.
- **`web/rooms.json` depends on the listings and the plan templates.** After changing `plans.js` templates or regenerating listings, run `npm run solve-rooms` (about 10 minutes), then `node tools/check-rooms.mjs`. The check prints a short list of known minor notes.
- **`npm run generate` rewrites `web/listings.json` and `web/region.json`.** The same seed gives the same homes, so an unchanged generator gives the same data, though the key order in `region.json` can differ.
- **`tools/map-build/` is for reference.** Its raw downloads (about 650 MB) are not included, and the finished files are in `web/map/`.
- **Drawn map areas** (`map_shape`) stay in the page. The model only sees `in_drawn_area: true`.
- **Buttons on cards must line up** whatever the content length. The owner asked for this, and `test_cards.py` checks it.
- The code is written in long, dense lines. Match it in small edits; splitting `index.html` into modules is reasonable once there is a build step.

## Not tested

Real phones, Safari, a real screen reader, and live model replies outside the artifact. Everything was checked in simulated Chromium.
