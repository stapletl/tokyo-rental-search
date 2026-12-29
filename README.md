# Tokyo Rental Search

[![Cloudflare Deploy](https://img.shields.io/website?url=https%3A%2F%2Ftokyo-rental-search.loganstapleton.dev&style=flat&logo=cloudflare&logoColor=959da5&label=Cloudflare&labelColor=2f363d&up_message=deployed&up_color=2ebc4f&down_message=down)](https://tokyo-rental-search.loganstapleton.dev) [![Check](https://github.com/stapletl/tokyo-rental-search/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/stapletl/tokyo-rental-search/actions/workflows/check.yml?query=branch%3Amain) [![License](https://img.shields.io/badge/License-MIT-0366d6?style=flat&labelColor=2f363d)](./LICENSE)

Describe the Tokyo home you want in your own words, and see what fits on a map, with floor plans and 3D models.

**[Try the live demo](https://tokyo-rental-search.loganstapleton.dev)** or [日本語版](https://tokyo-rental-search.loganstapleton.dev/ja)

[![A search for a quiet place that allows a cat, within 40 minutes of Shibuya: homes with floor plans beside a map](docs/pictures/search.webp)](https://tokyo-rental-search.loganstapleton.dev)

An independent prototype. All 1,500 homes are examples, not real listings. Built by **Logan Stapleton**, software engineer: [Portfolio](https://loganstapleton.dev/), [LinkedIn](https://www.linkedin.com/in/stapletonlogan/), [GitHub](https://github.com/stapletl).

## What it does

- **Search in plain language.** "A quiet place for me and my cat, under ¥250,000, within 40 minutes of Shibuya" becomes filters that you can see and change.
- **Ranks by what matters.** Quiet, nightlife, cafés, water and more. Each home says why it fits.
- **Real geography.** Travel times to any station, a map shaded by travel time or price, and any area you draw on it.
- **Floor plans and 3D.** Every home has a furnished 3D model, built in your browser from its floor plan.
- **Compare and share.** Up to four homes side by side, with move-in costs. A link reopens a search or a shortlist.
- **Leads to a person.** Request a viewing, or ask staff when nothing matches. It shows what they would get, so that nobody has to say it twice. Nothing is sent.
- **English and Japanese,** yen or dollars, light or dark.

![A two-story home in the 3D view, with furniture, room names and a parked car](docs/pictures/3d.webp)

## How it works

![A request on its way through the site: you type, an AI model turns words into filters, the server checks them, and the browser finds 48 homes](docs/pictures/how-it-works.webp)

1. **The AI only writes filters.** It never sees the homes, so it can't invent one.
2. **Code checks its work.** If you mention a cat and the filters don't, the AI is asked again.
3. **Your browser does the search,** in about 20 ms for all 1,500 homes. Setting a filter by hand needs no AI at all.

It is React on TanStack Start, on one Cloudflare Worker, with MapLibre for the map and three.js for 3D. The [About page](https://tokyo-rental-search.loganstapleton.dev/about) plays this diagram step by step.

## For AI apps

The same search engine is also an MCP server, so an AI app can find and compare homes in a chat. The [agency page](https://tokyo-rental-search.loganstapleton.dev/staff) shows where that could lead: a real estate agency whose sales, listings, marketing and management teams all ask one source of truth. The AI prepares the work, and people talk to clients. The page is an illustration of the complete setup, but its chat window works, and what the chats ask the agency's data is really looked up. You start as a manager, and can switch to someone in Sales, Listings or Marketing to see what they may. Each team gets tools of its own, built around [Japan's privacy rules](docs/privacy.md). [What comes next](docs/backlog.md#next-for-the-agencies-page) is in the backlog.

![An illustration of a chat app that starts a listing from three photos of a home and asks for what is missing, with the projects of four teams on the left and the systems it uses on the right](docs/pictures/agency.webp)

To use the servers yourself, see [mcp/README.md](mcp/README.md).

## Run it

With Node 22.18 or later:

```
npm install
npm run dev
```

It prints the address to open. The examples, filters, map and 3D all work without an account. Typed requests need [an AI model on Cloudflare](docs/models.md).

## More

- [CLAUDE.md](CLAUDE.md): how the code is laid out, the commands and the rules
- [docs/models.md](docs/models.md): the AI model, how well it does and what it costs
- [mcp/README.md](mcp/README.md): the MCP servers, and how the homes were made
- [docs/privacy.md](docs/privacy.md): who in an agency may see what, and why
- [docs/backlog.md](docs/backlog.md): decisions and ideas

## License

The code is under the [MIT License](LICENSE). The data is not: stations, streets, boundaries and leasing figures come from others and [keep their own terms](docs/data-license.md).
