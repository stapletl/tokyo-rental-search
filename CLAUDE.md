# Tokyo Rental Search

A demo of plain-language rental search across Greater Tokyo, in English and Japanese: a web app and an MCP server over the same search engine. The app is React on TanStack Start and runs as one Cloudflare Worker. Typed requests go to an AI model through Cloudflare: see `docs/models.md`. It is live at https://tokyo-rental-search.loganstapleton.dev, and Cloudflare deploys whatever is merged to `main`. What limits the cost is in `docs/models.md`, whose data it is in `docs/data-license.md`, who may see what in an agency in `docs/privacy.md`, and open decisions and ideas are in `docs/backlog.md`.

It began as a claude.ai artifact. That version is kept under the git tag `artifact-final` and is no longer maintained.

## Rules

These are settled. Ask before you change one.

- **None of the 1,500 homes are real.** Call them "example homes" or "examples, not real listings", never "made up". In Japanese they are 架空. Keep "Sample data" and "Independent prototype" in the footer of every page, and what they mean on the About page. Do not add real listings, photos, names or logos from any real estate agency without its written permission. The staff page speaks of "a real estate agency" (不動産会社), not "rental agency", and names none.
- Never put a key or token in code the browser gets, which is everything but `src/server/`, or in `public/`. The site needs none. The one for `compare-models` goes in `.env`.
- **Stay neutral about the model.** `MODEL` in `cloudflare.config.ts` is the only place that names one. Don't use settings that only some models take, such as a forced tool choice, and say "AI" on the page, not a brand. That goes for the chat window on the staff page too: no brand name and no logo, and "Illustration" stays. It does look like the Claude app for the desktop, on purpose.
- **The model only turns a request into filters.** It does not see or pick homes: the engine does that, and the page has its own words for the rest. Nothing it writes is shown, with one exception: it names what no filter covers, and the page quotes that. The Worker cuts the quote out of the typed request (`uncovered.ts`), so it is always the person's own words, never the model's.
- **People talk to clients, not the AI.** "Request a viewing" and "Ask our staff" lead to a person. Name what happens or say "our staff", never "agent": beside an AI search that sounds like another AI. The window shows what staff would get and says that nothing is sent. It asks for no contact details, as the homes are examples.
- **What staff's AI can reach goes by `docs/privacy.md`.** Sales sees its own clients only, managers those of the one colleague they name, all others get counts without names, and all tools only read. No contact details, nationality, age, health, income or ID, not even in examples. A new field or tool for staff needs a line there and a test in `agency.test.ts`. Don't say that it complies with the law: a lawyer hasn't looked at it.
- **Every typed search starts fresh.** The filters on the page are neither sent nor kept, so "same but cheaper" is not understood. Homes being compared do stay.
- **`/api/ask` is not a message proxy.** The Worker owns the prompt, the tool and the model. Everything the browser sends is checked in `src/server/ask/request.ts`.
- **Everything the page says is in `src/i18n/`, in both languages.** No words in components, `map.js`, `view3d.js` or CSS (`content` takes them from an attribute). A string missing in Japanese is a type error, and `japanese.spec.ts` looks for English left on `/ja`.
- **Every page says who built it:** a byline under the site's name, which leads to "Who built this" on the About page, and a line in the footer with the portfolio, LinkedIn and GitHub. It has to be easy to find. The name and links are in `src/features/site/Maker.tsx`, and the logo beside them, `public/logo.webp`, is drawn by `scripts/icon/draw.mts`. The header is full on a phone, so check it in both languages, down to 320 px, after changing a word in it.
- **US spelling** in what the page says, plural verbs after "none of" and "no" ("none of the homes are", "no homes have"), and one builder: "I" and "my" on the About page, not "our".
- Keep the credits in the footer of every page (`Credits.tsx`, both languages) and in `mcp/README.md`. The station data counts as CC BY-SA 4.0, and the MIT license covers the code only: see `docs/data-license.md`.
- **Buttons on cards must line up** whatever the content length. `cards.spec.ts` checks it.
- **An area drawn on the map** (`map_shape`) is never shown to the model, nor that there is one. It says `in_drawn_area` if the request mentions it, and the Worker fills in the shape. The same goes for where the map is looking, with `in_map_view`. Told of either, it used them unasked. A shared link does hold the corners.

## Layout

| Path | What it is |
| --- | --- |
| `src/domain/engine/` | Search, scoring, rail routing and the tool definitions (`TOOLS`). No dependencies; runs in the browser, the Worker and Node |
| `src/domain/agency/` | What staff ask beside the homes: the tools, who may use which, and the record of who looked at a client |
| `src/domain/plans/` | Floor plan templates, the SVG plan and the model behind the 3D view |
| `src/features/` | The page by feature: `search`, `listings`, `compare`, `map`, `viewer3d`, `assistant` (the browser's side of typed requests), `brief` (what staff would get), `data`. Beside the search: `staff`, `about`, and `site`, which is what all pages share |
| `src/i18n/` | The words in `en/` and `ja/`, names for stations and buildings, the addresses of each language, and the currency |
| `src/server/ask/` | The Worker's side: prompt, tool, loop, model, input checks, limits |
| `src/routes/` | `/`, `/staff` and `/about` (made at build time), `/search` (made by the Worker), all four again under `/ja`, and `/api/ask` |
| `src/ui/`, `src/styles/` | Shared pieces, and plain CSS by feature. The order in `index.css` matters |
| `data/` | Homes, region, furniture and the example agency. The only copies |
| `public/map/` | The map's ground, drawn from our own files with no tile server |
| `mcp/` | The MCP servers: `rentals.ts` for the homes, `agency.ts` for staff. `server.ts` runs either over stdio |
| `scripts/` | How the listings, the agency's data, furniture, map files, the About page's pictures, the photos in a chat on the staff page and the icon were made, and `models/`, which compares AI models |
| `tests/` | Browser tests, `golden/` outputs of the original engine, and a stand-in for the model |
| `cloudflare.config.ts` | The Worker, its model and its limits |
| `ports.ts` | The ports of this copy of the code: see "Side by side" |

## Commands

```
npm install && npx playwright install chromium

npm run dev            # http://localhost:8787, or a worktree's own port, which it prints
npm run dev:ai         # the same with the real model; needs `npx cf auth login`
npm test               # engine, Worker and MCP, seconds
npm run test:browser   # the page, a minute or two
npm run test:3d        # the 3D view, a minute or two
npm run check          # all of these, with types and lint
npm run format
npm run compare-models -- <model names>   # asks real models: see docs/models.md. `--thinking low` turns thinking on
npm run build && npm run preview
```

Browser tests make their own build and use their own ports, so they can run beside `npm run dev`. No test calls a real model. `tests/support/fakeModel.ts` stands in for Cloudflare's AI binding: words in the request pick what goes wrong ("service down"), and filters written into it as JSON are the ones it searches with.

**The browser and 3D tests run only on your own computer, never on GitHub.** Don't add them to `.github/workflows/check.yml`, which runs the build, types, lint and `npm test`. Run `npm run check` before opening a pull request. On GitHub's 2 slow cores without a graphics card they passed or failed by how fast that day's machine was.

They draw in 3D without a graphics card here too, which is slow. So the page's tests get a stand-in for `view3d.js` unless they say `draws3D`, and a build with `--mode test` averages fewer pictures (`SAMPLES` in `view3d.js`).

## Side by side

**Each piece of work gets its own git worktree and its own port**, so that several can be tried at once.

- **A new chat with something new to do makes a worktree before it changes a file**, unless it already is in one. The main copy stays on `main`. A chat that only answers questions needs none.
- **Asked for something that has nothing to do with this chat's work, offer a new chat** in a worktree of its own, and don't mix it in here.
- If the new worktree has no `node_modules`, run `npm install` in it.
- `ports.ts` has the ports. The main copy uses 8787, with 8126 and 8127 for tests. A worktree has three of its own, worked out from its path, so they stay the same. Don't write a port anywhere else, and don't stop another copy's server to get its port.
- **The preview in the Claude app picks the port itself**: 8787 or the next free one, whichever copy it is for. So give the whole address and say which branch it shows. When someone reports a problem, look at the port first, because it may be another worktree's. This prints the folder behind it:
  `lsof -a -d cwd -Fn -p "$(lsof -tiTCP:8787 -sTCP:LISTEN)"`

## How a search works

1. `useAssistant` posts the request, the map view and any area drawn on the map to `/api/ask` (`src/features/assistant/protocol.ts`).
2. The Worker checks it, turns prices typed in dollars into yen (`dollars.ts`), counts it against the limits, and runs `askModel`: the model calls `set_filters` once, without thinking first. Slips it is known for are put right in code, by the words of the request (`rooms.ts`, `view.ts`, `when.ts`, `ride.ts`). If the engine turns a filter down, or the request plainly says something that the filters leave out (`overlooked.ts`), the model is told and tries again. If that doesn't help, it is asked once more with thinking.
3. The reply is the filters, or a code for what went wrong, which the page words. With either come the words of the request that no filter covers.
4. The reducer in `src/features/search/state.ts` takes the filters, the same as if they were set by hand, and the page draws cards, chips and map from the engine.

A filter set by hand is one reducer action and never needs a model. The filters live in the address, so a search can be shared, reloaded and stepped back through (`useAddress.ts`).

**When no home matches**, the page says which filter to drop, and lists the closest homes with what each doesn't match (`nearMisses.ts` in the engine). They are not matches, so nothing counts them.

**The homes being compared are not in the address.** They stay in the tab (`useKeptHomes.ts`), because each pick would be a step for Back to undo. Only the link that "Copy shortlist" makes has them, and the page takes them out of the address when it opens. It does the same with `home`, the one home that a link opens (`SHARED` in `url.ts`).

**What wipes filters goes through `clear` or `place` in the reducer**, so that it can be undone. The message for it is `src/ui/toast.ts`, which moves into an open window, as nothing beside one can be pressed.

## The staff and About pages

- **Less is more on both.** Pictures and diagrams carry the idea, with no walls of text. Every line also has to be translated. Before adding one, take one out.
- **The staff page (`/staff`) shows an idea:** four teams of an agency (Listings, Sales, Marketing, Management) ask one source of truth from one chat app, over MCP. Each team is a project in the app. Sales and Marketing have three chats each, Listings two and Management one, written by hand in `src/i18n/*/staff.ts` (`scenes`). No model runs. What is planned next is in `docs/backlog.md`.
- **It shows the complete setup, as the art of the possible.** Don't mark single parts as real, as an idea or as not built. One line under the window says that it is an illustration and that people, homes and numbers are examples, which has to stay.
- **The window works like a real app** (`chatApp.ts` holds its state): the sidebar folds, and the arrows, the search, the projects and Share work. Share is for this page: it opens the system's own share menu, and copies the link in a browser that has none (`share.ts`). Don't add another control that does nothing. What a visitor can't use is greyed out, as "New" is.
- **A chat's first message has to stand on its own**, as whoever reads it knows nothing yet: who the client is or what is being prepared, then the question. "Get me ready to write to Emma" had neither. What a client wants stands below the message that speaks of it, and photos stand above theirs, as in the app.
- **The chat about a new home goes back and forth.** It starts with three photos, and the AI asks only for what our data really doesn't say, which a test checks. The photos are taken in the home's own 3D model, so after `npm run generate` or a change to the plans or the 3D view, run `node scripts/staff/photos.mts`, which needs a graphics card, and see whether the words still fit them.
- **The chat about updating a listing compares the page with our data.** The home's data is as it is now, and the page (`read_ad` in `exchanges.ts`) is an example of how it was before: the old rent, what moving in cost with it, and no pets. A test works out the old cost and allows no other difference.
- **The page opens with "Put a new home online".** The first chat in `SCENES` is the one that opens, and its project stands first in the sidebar. A link to another chat names it, as `/staff#client` does.
- **A chat stays where it is.** Each has three messages with their replies. The next one stands ready in the message box, and after the last the box says that the example ends, and its arrow turns into the button that restarts it. No message leads to another chat.
- **Visitors start as the manager, who sees every project,** and can switch accounts at the bottom of the sidebar. The account never changes by itself. The others see their own team's project (`PROJECTS` in `scenes.ts`). The access panel and the calls go by who is signed in, not by whose chat it is. The manager's chats differ only in saying whose clients are meant.
- **Marketing's chats stand on numbers and say the drawbacks**, as an agency's own guides and emails do. Every average has its day and how many homes are behind it, and comes from `average_rents`. An email is drawn as readers would get it (`Mail.tsx`): its words are in `staff.ts`, and the plans and facts of homes come from the data. What speaks against a home comes from `check_homes` (`ad_should_say`), and a test looks for it in the email. Don't copy a real agency's articles, subject lines or figures.
- **What the chats ask the agency's data does run.** `desk.ts` runs an MCP client and the signed-in person's server in the browser and makes the calls in `asks.ts`. The chats name the clients, homes, counts and costs that come back, so change both together: a test compares them. All other calls are examples (`exchanges.ts`). Each call opens to show what was sent and what came back, so a new one needs its example.
- **The homes in a chat lead to their details on the search page**, in a tab of their own because nothing keeps how far a chat has come. The link has the chat's search and `home`, so the details show the same fit and ride.
- **The agency's data is written by a script** (`npm run generate-agency`). The clients in the chats are in its `CAST`, and dice make the rest. It goes by the homes, so run it again after `npm run generate`.
- **The window's sizes, colours and font are measured on a screenshot of the app** (`staff.css`): the system's own font, 14 px in the sidebar and 15 px in the chat, and a serif for a project's name. It has a fixed height, never more than the screen's, and scrolls inside. Only the dark theme was measured. The light one is worked out from it.
- **The sidebar moves as the app's does.** Beside the chat, the chat pushes it out, whole and at the same pace (`--slide`), so that no text ever lies over it. On a phone it covers the chat, and an X stands where its button was. Choosing something or Escape closes it. A dot on the button points to the accounts until they were opened once. `pages.spec.ts` stops the animation halfway to check this.
- **The sales chat opens with a client's brief**, drawn by the same `Brief.tsx` as on the search page, whose window leads to this chat. A test checks that it is what the search page would make of that request.
- **The AI prepares, people talk to clients.** No chat writes to a client. Each ends with one action that a person allows or denies. The question names the action and what exactly it would make or send (`makes`), and after a yes the chat shows that call and the same thing as done. Keep it that plain: "Keep Saturday morning free?" left open what would happen. Don't let the AI send by itself, decide on an applicant or explain a contract: by law the last needs a licensed specialist. Passports and payslips stay out. Don't claim time or money saved, as nothing was measured.
- **`CLOSED` in `scenes.ts` is what an account may not open.** No call in the chats it sees may use it, which a test checks, and no chat outside of the Sales project may name a client.
- **The About page is one diagram that plays** (`Trace.tsx`): a search as a table, with a line of stops that runs into the map. `moments.ts` has the story and its timing, `usePlay.ts` starts it, and the page as built is its last picture, which is also what you get without scripts or motion.
- **Its filters and the AI's slip are set by hand, its counts are real**, and the page says so. Every number and dot is what the engine finds (`found.ts`), and a tick stands only where the real check covers the whole wish (`overlooked.ts`). A test holds both to it. The filters are those of the start page's examples. "Quiet" and "near the water" are wishes there, as the model's prompt says, so from that step on the count is of good fits.
- **`docs/about-look.md` has the rules for its look**, and what made the first sketch look generic. Read it before you change how the page looks.
- **Its pictures and counts don't update themselves.** After `npm run generate` or a change to the search, run `node scripts/about/pictures.mts`. After `npm run generate` or a change to the plans, the 3D view or where photos are taken from (`spots.ts`), run both that and `node scripts/about/model.mts`, which needs a graphics card. `photo.webp` beside them is a picture of the 3D view, saved by hand.
- **"From rectangles to a 3D home" is about one real case** (`Making.tsx`): in that home the solver did move the washing machine out of the way of a door (`washer.ts`). A test checks this, the size, the height, the triangles and how many views the search for the photo tried (`spot.ts`), so another home needs other words.
- When you change how the app is set up or how the data is made, change the About page too.
- **Every arrow is one shape from `arrows.css`**, used as a mask. Don't build one from a line and a tilted corner: the two never quite meet.
- Links between pages load the next one afresh, for the reason below.
- **All CSS loads on every page.** Keep the styles of these two pages inside `.site`, which the search page does not have. A bare `.bar i` once turned the Filters badge into window buttons.

## Two languages

- `useSearch().lang` has the `words`, the `names` and the `locale`. Plain functions take `lang` or `words` as an argument.
- **English names are the keys everywhere**: in the data, the filters, the address, the tools and the map. Turn them into Japanese only where they are shown, with `names`. Never compare a name that is shown. Two features are reworded in English too, such as "bike parking" to "bicycle parking" (`FEATURES` in `src/i18n/en/homes.ts`). "Fiber internet" was "fibre internet" in links shared before, so `featureSpelled` still takes that.
- The names of stations, areas and lines are `jp` in `data/region.json`. The engine also reads them back, and the MCP server takes them too, though it replies in English.
- **The language link loads the page afresh**, because the map and 3D get their words once, when they start.
- `/` sends browsers set to Japanese to `/ja` with a script in the head (`src/i18n/choice.ts`). It can't be the Worker, because the start page is a file. A choice made with the link is remembered.
- A new building name in `scripts/listings/generate.js` needs its katakana in `src/i18n/ja/names.ts`. `i18n.test.ts` checks that all are there.

## The settings

The wheel at the top of every page (`Settings.tsx`) has the language, the currency and the theme. The last two are kept in the browser (`keptChoice` in `src/ui/choice.ts`) and change the page at once, map included. "Auto" is the theme of the system, which is also what a new visitor gets, so it is not kept.

- **Every amount is in yen until it is shown**: in the data, the filters, the address, the tools and what the model reads. Only `format.price`, `format.exact` and `format.pin` make dollars. So never write an amount into a string, also not in an example or a story: words with one in them are functions of the formatter. `settings.spec.ts` looks for yen left on the pages.
- **The rate is fixed** (`src/i18n/currency.ts`), and the menu gives its date. Change both together.
- **Take colours from the style sheets' `light-dark()`**, or from `themeNow` in `src/ui/theme.ts`. `prefers-color-scheme` alone misses a theme that was chosen, except inside an SVG file, which goes by the page around it. That was only checked in Chromium.
- **The city behind the headings is two files**, `public/skyline-day.svg` and `skyline-night.svg`: the same shapes in other colours. After changing a shape in one, change the other. `--city` in `base.css` picks one, because the words on it are dark by day and white by night, so the two must never get out of step.
- The pages are made in yen, so with dollars chosen the prices change once the page runs. The theme is there from the start, thanks to a script in the head.

## Things that bite

- **The prompt and the tool must be the same for every request**, so that a provider can cache them. Whatever changes goes in `requestMessage`.
- **The examples in the prompt must not be in `scripts/models/cases.ts`**, or the comparison measures nothing. A unit test checks this. Nor should `overlooked.ts` object to a right answer: each false alarm costs several seconds, and a test runs it on all of them.
- **The model's tool is the engine's search with some descriptions extended** (`src/server/ask/tools.ts`). Change them there: the MCP server and a golden test use the engine's own.
- **A page can be seen before its scripts run**, on a slow phone for 1 to 2 seconds. A script in the head (`src/ui/early.ts`) holds the last press and all typing until then, and `<Early />` in the page does them. So a new page needs `<Early />`, or its buttons never answer. The map's own buttons wait for the map in the same way (`hold` in `MapPanel.tsx`). A test that presses two things right after a page has loaded waits with `ready` first, because only the last press counts.
- **Map and 3D are islands outside React.** `map.js` fills in the elements with an `m-` id that `MapPanel.tsx` puts on the page, so React must not give those changing content.
- **How many sides a round shape gets comes from its size** (`sides` in `mesh.js`), so that no corners show up close. Don't pass a number. `curve` rounds off an outline or a bent bar.
- **A photo is named after where its camera stands.** `viewsOf` in `src/domain/plans/views.ts` picks the four views of a home, for the names, the camera and the 3D view alike. Long homes get two corners. Don't turn a photo's camera anywhere else.
- **A photo of a room gets its spot from a search**, live in the browser. `roomsOf` in `views.ts` says which rooms get one, from the plan alone, so the gallery knows its slides before the 3D code loads. `spotFinder` in `viewer3d/model/spots.ts` looks around from every point where somebody can stand, scores what the picture would show, and takes the best. It has no WebGL and is tested in Node. It stops now and then, so that the page stays quick: keep the `yield`s. After changing its scores, look at photos of 60 homes or more, as a test only knows whether the view is clear, not whether it is good.
- **A room photo changes the stage** (`enter` in `stage.js`): all walls up, one floor, a camera that sees from 5 cm on. `pose` and the 3D view set all of that again, so a new setting in `enter` has to be set there too.
- **"Explore in 3D" on the photo of a room opens in that room**, at the spot of the photo (`place` in `view3d.js`). It is the same camera with nearly no distance to what it turns around, so dragging looks around. The switch at the top leads to the other rooms and to the whole home, and the way between them (`inside.ts`) goes up over the walls, never through one. From anywhere else the 3D view opens on the whole home, without the switch.
- **In a room, the moving picture has to match the one at rest**, or the windows and shadows change with every drag. So there it is drawn as light first (`fine` in `stage.js`), with the soft shadows of the averaged picture (`soften`). A test compares the two.
- **The map can't zoom out past the drawn ground** (`GROUND` in `map.js`), and a tall phone gets there soon. More padding in `fit` then changes nothing.
- **On a phone the map loads only when it is opened.** Until then `MapPreview` shows a still picture. Go through `MapControls`, which waits for the map.
- **`data/rooms.json` depends on the listings and the plan templates.** After changing either, run `npm run solve-rooms` (a minute or two), then `npm run check-rooms`. The check prints a short list of known minor notes. Both go by `scripts/rooms/swing.js` for what a door sweeps on its way, chairs included, so no door may hit anything.
- **`npm run generate` rewrites `data/listings.json` and `data/region.json`.** The same seed gives the same homes. A new detail of a home goes in `addLater`, with dice of its own: one more throw of the shared dice changes every home after it, and then the rooms have to be solved again.
- **A new feature of a home** also needs its checkbox (`TICKS` in `filters.ts`), its Japanese name (`src/i18n/ja/names.ts`) and the words people use for it (`FEATURE_WORDS` in `overlooked.ts`). Tests check all three. If the 3D view draws it, it must go by the data, as the air conditioner does.
- **"Chuo Line" is two lines in the data**, so `lines.ts` in the engine turns a name into every line it can mean. Who runs a line comes from its Japanese name, but for JR, which is a list there.
- **After changing `public/map/base.json`**, run `node scripts/map/preview.mts`. The raw downloads for the map (about 650 MB) are not included, so `build.js` and `spots.js` in `scripts/map/` only show how it was made.
- **Browsers keep `public/map/` for a week** (`public/_headers`). Rename a file if a change must show at once.
- **Link previews show a picture with words in it**, `public/share-*.jpg`, one for each language. After changing the start page's heading or `share` in `src/i18n/*/page.ts`, run `node scripts/icon/share.mts`. The tags are in `src/routes/__root.tsx`. A shared search has the text of the start page, on purpose.
- **The README's pictures**, in `docs/pictures/`, are screenshots saved by hand. Take them again when the page looks different.
- **Golden tests** compare the engine, plans and 3D models with the original's output. Record them again (`tests/golden/record.ts`) only for a change that is meant.
- **The Worker hears that a visitor has gone only when it sends them something.** So `/api/ask` sends a space every second while the model works. Without it, Stop leaves the model running for 10 seconds or more.
- **Cloudflare's models have no local copy.** The binding only works in `dev:ai` mode (`remoteBindings` in `vite.config.ts`). With it on everywhere, even a build would need a login.
- **The site's address is `SITE` in `src/i18n/locale.ts`**, for search engines and link previews. `public/sitemap.xml` and `public/robots.txt` have it too, and the sitemap lists every page: a test compares them.
- **Every search has the start page as its canonical address** (`__root.tsx`), or search engines would count each one as a page.
- **On a small screen the header has one link beside the search**, "For Agencies" (`site.css`). The line under the site's name leads to About.
- Types for the Worker come from the build, so run `npm run build` once before `npm run typecheck` in a fresh copy.

## Not tested

Real phones, Safari and a real screen reader. No native speaker has read the Japanese yet. Everything was checked in simulated Chromium.
