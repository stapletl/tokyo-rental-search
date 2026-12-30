# Decisions and backlog

Most of these come from a review by 20 AI agents in a simulated browser, as designers and as people looking for a home.

## Open decisions

Ask before you build one of these.

| Decision | Recommendation | Other options |
| --- | --- | --- |
| Follow-up box. A typed search starts fresh, so a change to the last one has to be made with the filters | An "Ask for a change" field above the results, the only one that sends the filters on the page | Search field in the bar that stays on screen |
| Drawbacks. Pages list good points only | A "Worth knowing" line, such as "Built before the 1981 earthquake code" | Leave it to the details of each home |

## Next for the agencies page

**Still to do.** `/staff` shows a complete setup, as an illustration. What its chats ask the agency's data runs, in the page and over stdio. These two would make more of it run. Each is a piece of work of its own, with its own worktree and branch.

### 1. Put the MCP server online, with a sign-in

Today it only runs on your own computer (`mcp/server.ts`, over stdio). Online, anyone could connect their own AI app to it and try it. The roles are there already: `createAgencyServer` in `mcp/agency.ts` takes a team and a member of staff. What is missing is a sign-in that says who that is.

Done when:
- An AI app connects to an address of the site, over HTTP (`createMcpHandler`, as in `src/features/staff/desk.ts`).
- People sign in first. The sign-in sets the team and the member of staff, never the AI and never an argument.
- It has a simple limit per minute, against scripts that run away. It needs no daily one, as typed searches have: the visitor's own AI app pays for the AI, and an answer costs the server a few milliseconds.
- The record of looks at a client is kept somewhere, for a time that is decided.
- `/staff` and `mcp/README.md` say how to connect, and replies still say that all of it are examples.

Decide first: who may sign in, and with what. Signing in with Google is recommended, as visitors need no new account for it. No key or token goes into code that the browser gets. Before real data goes in, see [privacy.md](privacy.md#before-real-data-goes-in).

### 2. One real pipeline: the text of a listing

The Listings chat on `/staff` as something that runs: from the data of a home to its text in English and Japanese, with every fact checked by code, and a person who approves it.

Done when:
- A model writes both texts from the data of a home (`get_listing`), through Cloudflare like typed searches.
- Code compares every fact in them with the data: rent, size, layout, year, walk, pets. A wrong or missing one is shown, not corrected without a word. Texts with planted mistakes test the check.
- Nothing counts as published until a person approves it, and what they change is kept.
- The chat on `/staff` leads to it, or runs it.

Decide first: "Nothing the model writes is shown" is a settled rule in `CLAUDE.md`. This needs an exception to it.

## Backlog

| Improvement | Why | Priority |
| --- | --- | --- |
| Draw underground lines differently from surface lines | Quiet homes above a subway look noisy on the map | High |
| Show sizes in 3D, such as wall lengths | It is hard to tell whether a 160 cm desk fits | High |
| Add a bot check to typed searches | Each visitor gets 20 a day, but a script with 15 IP addresses could still use up the daily limit for everyone | High |
| Highlight the chosen train line on the map | The homes along it show, but the line itself looks like all others | Medium |
| Mark parks on the map | Parks can be chosen, but none are drawn or named | Medium |
| Make the map one keyboard stop, with arrow keys inside | About 35 pins sit between the homes and the footer | Medium |
| Give each home an address of its own | A link can open a home over a search, as those on the staff page do, but the page has no button to copy one, and search engines can't list homes | Medium |
| Take a visitor's own request along to `/staff` | "See what staff do with it" leads to the request of the client in the story, not to theirs | Medium |
| Count visits and requests for a viewing | Marketing can't tell what works without it. Decide on privacy first | Medium |
| Split a trip into walk, train and changes | A relocation agent needs it for clients | Medium |
| Have a native speaker read the Japanese | It was written by an AI. Words to look at first: マッチ度, ぴったり, 重視すること and the building names | High |
| Take the filters' station field in kana, such as しぶや | Only kanji and English names are known | Low |
| True sunlight in 3D | Shadows follow the viewer, so the light can mislead | Low |
| Questions to ask at the viewing | Steps, handrails and bath height are not recorded | Low |
| Floors side by side in 3D | Stacked floors hide each other | Low |
| Use more of a very wide screen | The page stops at 1,440 px | Low |

## Decided

- **Every main room has a photo** (December 2026), drawn in the browser from the 3D model, so there are no picture files to store or to update. The search for the spot takes a fifth of a second for a home on a phone four times slower than a laptop, so the spots are not worked out ahead either. In a sample of 85 homes, 10 of 305 photos were poor, mostly of small bedrooms. "Explore in 3D" opens in the room of the photo, and a list leads from there to the other rooms.
- **People, not only the AI, are one press away** (December 2026). Cards, details, the comparison and searches that find nothing lead to staff. The button names what happens, "Request a viewing" or "Ask our staff", and never says "agent", which beside an AI search sounds like another AI. As the homes are examples, it shows what staff would get, sends nothing and asks for no contact details.
- **The agencies page is about four teams** (December 2026): Sales, Listings, Marketing and Management ask one source of truth. It was one client's story in three chats, in which the AI wrote to the client and passed on a passport. Now the AI prepares, and people talk to clients.
- **Marketing writes with numbers** (December 2026). Agencies fill their guides and emails with average rents and say what speaks against a home, and our chats did neither. So there is a tool for averages, the guides have topics and the day of their last check, and `check_homes` gives what an ad should say. A guide about what a budget rents, a weekly email of guides and an email with four homes took the place of a guide about dogs, the ad budget and a newsletter with three homes. The emails are shown as readers would get them.
- **Sales and Marketing have three chats each** (December 2026), Listings two and Management one. The clients, counts and costs in them come from `data/agency.json`, through the tools that staff would use.
- **The chat window works like a real app** (December 2026): the sidebar folds, the arrows, the search, the projects and Share work, and each chat goes on for three messages and then says that it ends. A message used to lead to the next chat. What did nothing was taken out: the switch between chat and code, the library, the plugins, the plus, the microphone, the three dots, two icons beside Share and the choice of a model.
- **An approval says what it does** (December 2026), before the yes and after it. "Keep Saturday morning free for viewings?" became a calendar event with its title, time and calendar, and all chats got the same. Events are private and invite no client.
- **On a phone the sidebar covers the chat** (December 2026), as in the app that it is drawn after. It was a row of chats above an open-ended window, which hid the accounts and made the page long.
- **The agencies page opens with a new home going online** (December 2026), as photos say at a glance what it is about. It was a client's request, which the search page still leads to.
- **Visitors start as a manager and can switch accounts** (December 2026). The manager sees every project, and the others see their own team's. Before, the name in the corner changed with the chat.
- **Managers can open the clients of a colleague they name** (December 2026). Before, they got counts only, but then the Sales chats couldn't have been theirs. They supervise Sales, and each look is on record.
- **Each team has tools of its own, and Sales sees its own clients only** (December 2026). Contact details, nationality, income and ID are not in the server at all. Counts under 5 are hidden, which is our own choice of number. The reasons are in [privacy.md](privacy.md).
- **The MCP servers use version 2 of the official library** (December 2026), for the MCP of July 2026. Older apps still work.
- **On a small screen the header has "For Agencies" and not "About"** (December 2026). The line under the site's name leads to the About page anyway.
- **Search engines get one address for each page** (December 2026), with a sitemap. Searches point to the start page, or each would count as a page of its own.
- **More filters by hand** (December 2026): train line, lowest floor, largest size, lowest cost, year built and 13 features, most of which only a typed request could set. They were chosen by how many of ten large rental sites have them. "Sea or river view" has no checkbox, because 9 homes have one.
- **Air conditioning and the day a home was listed** were added to the data (December 2026), for a filter and for "Newest listing". A home without air conditioning has no unit in its 3D view either.
- **What no filter covers is said, in the person's own words** (December 2026), such as “gym in the building”. It used to be left out without a word. The model only points at the words, and the Worker cuts them out of the request.
- **An empty search shows the closest homes** (December 2026), each with what it doesn't match, below the filter to drop.
- **"Pet friendly" is any pet, and "good view" is a wish** (December 2026). The model used to guess a dog, and took a good view for a sea or river view, which 9 of the 1,500 homes have.
- **Prices can be shown in dollars** (December 2026), at a fixed rate with its date in the settings. Live rates would need another service, and none of the homes are real anyway. Filters and links stay in yen.
- **The model doesn't think first** (December 2026). A search takes about 1 second instead of 6 to 8 and is as often right, thanks to examples in the prompt and checks on the filters: see [models.md](models.md).
- **Every typed search starts fresh** (December 2026). The model used to get the filters on the page, for "same but cheaper", and sometimes kept them in a new search. An area drawn on the map is kept only if the request mentions it.
- **The AI only turns a request into filters** (December 2026). Its comments and top picks added little and were slow. The page says in its own words that the request was turned into filters.
- **The page is in English and Japanese** (December 2026). Browsers set to Japanese start in Japanese, the example buildings have katakana names, and the MCP server replies in English.
- **A link reopens the search** (December 2026). The filters live in the address, an area drawn on the map included.
- **The claude.ai artifact version is retired** (December 2026). It is kept under the git tag `artifact-final`.
- **Typed requests go through Cloudflare, with any model** (December 2026). It started with GLM 4.7 Flash and moved to Gemma 4 26B the same month: see [models.md](models.md).
- **On a phone the map is a still picture until it is opened** (December 2026). This saves over a megabyte.
