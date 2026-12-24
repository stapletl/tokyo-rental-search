# Tokyo rental search

Describe the home you want in your own words, and search 1,500 **made-up** homes across Greater Tokyo, with a map, floor plans and 3D models. In English and, at `/ja`, in Japanese. Independent prototype.

Two more pages: `/staff` shows an idea, a rental agency that works from one chat app, connected to its systems over MCP, and `/about` explains with diagrams how the app and its sample data are made.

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
