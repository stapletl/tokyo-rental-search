# Decisions and backlog

From a review by 10 UI/UX reviewers and 10 personas, all AI agents in a simulated browser. "Raised by" is how many of the 20 reported it.

## Waiting for the owner

Do not build these without a yes.

| Decision | Raised by | Recommendation | Other options |
| --- | --- | --- | --- |
| Share or save chosen homes. The search is in the address now, but the shortlist is still lost on a refresh | 8 | "Copy shortlist" in Compare | Printable page; homes saved in the browser |
| Follow-up box. A typed search starts fresh, so a change to the last one has to be made with the filters | 6 | An "Ask for a change" field above the results, the only one that sends the filters on the page | Search field in the bar that stays on screen |
| Undo. Clear all, or a drawn area, can wipe work without warning | 3 | A "Cleared. Undo" message | Lock the chips while searching |
| Drawbacks. Pages list good points only | 2 | A "Worth knowing" line, such as "Built before the 1981 earthquake code" | Leave it to the details of each home |
| Card spacing. Level buttons leave blank space in some cards | 2 | Keep the buttons level, as the owner asked | Let cards end where their content ends |

## Backlog

| Improvement | Why | Priority |
| --- | --- | --- |
| Draw underground lines differently from surface lines | Quiet homes above a subway look noisy on the map | High |
| Show sizes in 3D, such as wall lengths | One persona could not tell whether a 160 cm desk fits | High |
| Search along a train line | Tracing a line by hand does not work | Medium |
| Mark parks on the map | Parks can be chosen, but none is drawn or named | Medium |
| Make the map one keyboard stop, with arrow keys inside | About 35 pins sit between the homes and the footer | Medium |
| Split a trip into walk, train and changes | A relocation agent needs it for clients | Medium |
| Have a native speaker read the Japanese | It was written by an AI. Words to look at first: マッチ度, ぴったり, 重視すること and the building names | High |
| Take the filters' station field in kana, such as しぶや | Only kanji and English names are known | Low |
| True sunlight in 3D | Shadows follow the viewer, so the light can mislead | Low |
| Questions to ask at the viewing | Steps, handrails and bath height are not recorded | Low |
| Floors side by side in 3D | Stacked floors hide each other | Low |
| Use more of a very wide screen | The page stops at 1,440 px | Low |

## Decided

- **The model doesn't think first** (December 2026). A search takes about 1 second instead of 6 to 8 and is as often right, thanks to examples in the prompt and checks on the filters: see [models.md](models.md).
- **Every typed search starts fresh** (December 2026). The model used to get the filters on the page, for "same but cheaper", and sometimes kept them in a new search. An area drawn on the map is kept only if the request mentions it.
- **The AI only turns a request into filters** (December 2026). Its comments and top picks added little and were slow. The page says in its own words that the request was turned into filters.
- **The page is in English and Japanese** (December 2026). Browsers set to Japanese start in Japanese, the made-up buildings have katakana names, and the MCP server replies in English.
- **A link reopens the search** (December 2026). The filters live in the address, an area drawn on the map included.
- **The claude.ai artifact version is retired** (December 2026). It is kept under the git tag `artifact-final`.
- **Typed requests go through Cloudflare, with any model** (December 2026). It started with GLM 4.7 Flash and moved to Gemma 4 26B the same month: see [models.md](models.md).
- **On a phone the map is a still picture until it is opened** (December 2026). This saves over a megabyte.
