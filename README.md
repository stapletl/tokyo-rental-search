# Tokyo Rental Search

[![Cloudflare Deploy](https://img.shields.io/website?url=https%3A%2F%2Ftokyo-rental-search.loganstapleton.workers.dev&style=flat&logo=cloudflare&logoColor=959da5&label=Cloudflare&labelColor=2f363d&up_message=deployed&up_color=2ebc4f&down_message=down)](https://tokyo-rental-search.loganstapleton.workers.dev) [![Check](https://github.com/stapletl/e-housing-example/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/stapletl/e-housing-example/actions/workflows/check.yml?query=branch%3Amain) [![License](https://img.shields.io/badge/License-MIT-0366d6?style=flat&labelColor=2f363d)](./LICENSE)

Describe the home you want in your own words, and search 1,500 **example** homes (none of them real listings) across Greater Tokyo, with a map, floor plans and 3D models. In English and, at `/ja`, in Japanese, with prices in yen or dollars, light or dark. An independent prototype.

Built by **Logan Stapleton**, software engineer: [LinkedIn](https://www.linkedin.com/in/stapletonlogan/), [GitHub](https://github.com/stapletl).

**Live demo: https://tokyo-rental-search.loganstapleton.workers.dev**

Two more pages: `/staff` shows an idea, a real estate agency that works from one chat app, connected to its systems over MCP, and `/about` explains with diagrams how the app and its sample data are made.

```
npm install
npm run dev
```

Open http://localhost:8787 (a git worktree has a port of its own, which it prints). The examples, filters, map and 3D work straight away. Typed requests use an AI model on Cloudflare, so they need a Cloudflare account:

```
npx cf auth login
npm run dev:ai
```

- [CLAUDE.md](CLAUDE.md): how it is built, commands and rules
- [docs/deploy.md](docs/deploy.md): putting it on Cloudflare
- [docs/models.md](docs/models.md): the AI model, what it costs, and how to compare others
- [docs/backlog.md](docs/backlog.md): open decisions and ideas
- [mcp/README.md](mcp/README.md): the MCP server, the data and credits

## License

The code is under the [MIT License](LICENSE). The station, map and statistics data come from others and keep their own terms: see the [credits](mcp/README.md#credits).
