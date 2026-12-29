# Tokyo rentals MCP (prototype)

Two servers. One is for anyone who looks for a home, and most of this page is about it. The other is [for an agency's staff](#for-staff).

An MCP server that lets Claude search rentals across Greater Tokyo from a plain-language request, such as "a quiet place for me and my cat, under ¥250,000, within 40 minutes of Shibuya".

**All 1,500 homes are examples, not real listings.** Stations and rail lines are real. How many homes each area has, their sizes and their prices follow real averages. Nothing here was copied from a property site.

## Run it

From the top of the project, with Node 22.18 or later:

```
npm install
npm run mcp
```

Inside this project it is already set up for Claude Code, in `.mcp.json`. Claude Code asks you to approve it the first time. To use it elsewhere:

```
claude mcp add tokyo-rentals -- node /full/path/to/this/project/mcp/server.ts
```

Claude desktop app, in `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "tokyo-rentals": { "command": "node", "args": ["/full/path/to/this/project/mcp/server.ts"] }
  }
}
```

## Tools

| Tool | What it does |
| --- | --- |
| `search_listings` | Ranks homes by what matters to the person, and filters by 30 things, including layout, lowest and highest floor, train lines, the commute to any station, an area of the map, a distance from a landmark, total move-in cost, pets, parking and whole houses. With fewer than 3 matches, it says which one filter to loosen and what that opens up |
| `get_listing` | One home in full, with an itemized move-in cost and travel times |
| `compare_listings` | 2 to 5 homes, with one-off fees spread over the length of stay |
| `list_options` | Regions, wards and cities with home counts and typical prices, or the stations in one area |

Areas, stations and train lines can be written in English or Japanese (`Setagaya` or `世田谷区`). A loose name takes in every line it can mean: `Chuo Line` is two lines, and `Tokyu` is all of theirs. Replies are in English.

## For staff

The agency's own server is an internal tool. It has the four tools above, and what one team may see beside the homes. All clients and numbers in it are examples too.

```
claude mcp add agency-sales -- node /full/path/to/this/project/mcp/server.ts --team sales --staff Aiko
claude mcp add agency-marketing -- node /full/path/to/this/project/mcp/server.ts --team marketing
```

`--team` is `sales`, `listings`, `marketing` or `management`, and `--staff` for Sales is Aiko, Daichi or Mei. Then ask what the chats on [the agency page](https://tokyo-rental-search.loganstapleton.dev/staff) ask, such as "Who should I follow up with today?".

| Tool | What it does | Who has it |
| --- | --- | --- |
| `list_follow_ups` | Your own clients who need something today, the most urgent first | Sales, Management |
| `get_client` | What one of your own clients looks for, as filters for `search_listings` | Sales, Management |
| `match_clients` | Which of your own clients a home suits, among those who agreed to hear about new homes | Sales, Management |
| `check_homes` | Whether homes are still open, may be advertised, and what an ad should say openly, such as an older earthquake standard | All |
| `average_rents` | Average rent, size and move-in cost by area and layout, with how many homes are behind each and the day. Fewer than 5 homes give none | Marketing, Management |
| `most_wanted` | What people searched for most last month, and how many homes match it now | Marketing, Management |
| `compare_guides` | Each guide on the website: topics, visits, inquiries, when the weekly email last had it, and whether its facts are due for a check | Marketing, Management |
| `compare_sources` | Cost, inquiries, viewings and contracts of each source, and the cost of one contract | Marketing, Management |

They only read. For Management the first three take one more argument, `staff`: whose clients are meant. Who sees what, what stays out and why is in [docs/privacy.md](../docs/privacy.md). Each look at a client is recorded on stderr, without what was in it.

`npm run generate-agency` writes the data, `data/agency.json`. Run it after `npm run generate`, as its clients are matched with the homes.

## Vague wishes

Not every request is a filter. `prefer` ranks homes by weighted wishes and never rules one out, and `close_to` limits the time to an area known for something:

```json
{ "prefer": { "quiet": 5, "nightlife": 4 }, "close_to": { "nightlife": 20 } }
```

Each home scores 0 to 10 for quiet, nightlife, cafes, green, riverside, family, shopping, old-town and international. The fit (0 to 100) is a weighted average, pulled toward the weakest point, so one great score can't hide a poor one. Every result says why: "quiet spot, 300 m from a main road", "11 min by train to Takadanobaba (nightlife)".

- **Quiet** starts at 10 and loses points for expressways, main roads, surface railways and busy stations nearby.
- **Riverside** is the distance to a main river, the harbour or the sea.
- **View**, only in `prefer`, is best for a sea or river view and otherwise goes by the floor. What the windows really look out on is not recorded.
- **The rest** mostly depend on the time, on foot or by train, to the closest area known for it. Those areas are a hand-made list in `scripts/listings/data/rail.js`.

These are estimates, not measurements. Counts of real bars, cafes and parks would improve them without changing how the search works.

## Searching by map

`search_listings` takes three kinds of place on a map, and every result comes with `lat` and `lng`:

- `map_area`: a box, `[west, south, east, north]`
- `near`: a point and a distance, such as `{"lat": 35.7148, "lng": 139.7737, "km": 1.5, "place": "Ueno Park"}`
- `map_shape`: the corners of a drawn shape, each `[longitude, latitude]`

## How the homes are generated

1. **Homes per area** follow the number of rentals actually leased in early and mid 2026 (REINS). Western Tokyo, Saitama and Chiba only have regional totals, so those are split by population and travel time to the center.
2. **Homes per station** follow the people living within walking distance (population density over the land nearest to each station), the number of lines and express service, with some random variation. Office, port and airport stops get none.
3. **Sizes** match each area's average, by shifting the mix of layouts from studios toward family homes.
4. **Prices** start at the area's average per m², then move with travel time, size, age, walk, floor and furnishing. `generate.js` prints the averages of these homes beside the real ones.
5. **Houses and maisonettes** are about 5% of homes, more common further out. **Parking** also gets more common and cheaper with distance. These shares are assumptions, not measured figures.
6. **Positions**: each building stands beside a real street, at about the right walk from its station, in the station's own ward and off the rivers. They are not real addresses.
7. **Air conditioning and the day a home was listed** came later, with dice of their own (`addLater`), so that adding them left everything else as it was. About 4 in 5 homes have air conditioning, and older ones less often. These are assumptions too.

`npm run generate` runs `generate.js`, then `tidy.js`, which gives each home its closest station. `node scripts/listings/generate.js 3000` makes 3,000 homes instead.

## Files

- `src/domain/engine/`: all the search and rail routing, with no dependencies. The web app runs the same code.
- `src/domain/agency/`: the tools for staff, and who may use which.
- `mcp/rentals.ts`: the server for the homes, a thin layer over the engine.
- `mcp/agency.ts`: the one for staff. The staff page of the web app (`/staff`) runs it too, in the browser.
- `mcp/server.ts`: runs either over stdio, for apps that speak the MCP of July 2026 and for older ones.
- `tests/mcp.test.js` and `tests/agency.mcp.test.ts`: start the real servers and check them as an MCP client.
- `scripts/agency/generate.mts`: writes `data/agency.json`.
- `scripts/listings/generate.js`: writes `data/listings.json` and `data/region.json`. The same seed gives the same homes.
- `scripts/listings/prepare.js`: builds `scripts/listings/data/model.json` from the station database and the figures. Only needed to change the region.
- `scripts/listings/data/areas.js`: population, density and leasing figures, with sources.
- `scripts/listings/data/spots.json`: the places homes can stand, worked out from official street data.
- `scripts/listings/data/rail.js`: line names, speeds, express patterns and what areas are known for.

## Limits

- **Travel times** are modeled from distance, speeds and stops, not timetables. The six routes in the tests come within 7 minutes of usual times.
- **Prices in the outer areas** rest on regional averages, so a single suburb can be off.
- **Scores** are estimates. The list of areas known for nightlife, cafes and so on is hand-made.
- **Move-in cost** assumes half a month for the guarantor and ¥40,000 for locks and insurance.

## Credits

These keep their own terms, which are in [docs/data-license.md](../docs/data-license.md).

- Stations and lines: [station_database](https://github.com/Seo-4d696b75/station_database) by Seo-4d696b75, CC BY-SA 4.0. Adapted: English names, travel times and services added.
- Streets and rivers (used for the homes' positions and the map): [Geospatial Information Authority of Japan](https://github.com/gsi-cyberjapan/experimental_rdcl) vector tile experiment, by way of [hfu/rdcl-vt](https://github.com/hfu/rdcl-vt) and [hfu/rvrcl-vt](https://github.com/hfu/rvrcl-vt), processed.
- Ward boundaries: MLIT National Land Numerical Information, by way of [JapanCityGeoJson](https://github.com/niiyz/JapanCityGeoJson), simplified.
- Leasing figures: based on reports by REINS (East Japan Real Estate Information Network), January to March and July to September 2026.
- Population: Tokyo, Saitama and Chiba prefectures; Yokohama and Kawasaki cities.

## Connecting real listings

Replace `data/listings.json` with an authorized feed in the same shape. Get written permission from the listing owner first, link each result to its live page, and keep `last_checked` accurate.
