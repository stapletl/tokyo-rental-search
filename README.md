# Tokyo rental search

Describe the home you want in your own words, and search 1,500 **made-up** homes across Greater Tokyo, with a map, floor plans and 3D models. Independent prototype.

```
npm install
npm run dev
```

Open http://localhost:8787. The examples, filters, map and 3D work straight away. To type your own requests, put a Claude API key in a file called `.env` (git ignores it):

```
ANTHROPIC_API_KEY=sk-ant-...
```

- [CLAUDE.md](CLAUDE.md): how it is built, commands and rules
- [docs/deploy.md](docs/deploy.md): putting it on Cloudflare
- [docs/backlog.md](docs/backlog.md): open decisions and ideas
- [mcp/README.md](mcp/README.md): the MCP server, the data and credits
