# Citable

**Can AI answers cite your site?** Put `citable.flisk.si/` in front of any address:

```
https://stripe.com/pricing  →  https://citable.flisk.si/stripe.com/pricing
```

[![How Citable works: put citable.flisk.si/ in front of vercel.com, get a score with each check and its fix, then hand the fixes to your own AI](docs/demo.gif)](https://citable.flisk.si)

Citable reads the page the way ChatGPT search, Claude, Perplexity, Google AI Overviews and Copilot's crawlers do, scores it out of 100, and says what keeps it out of their answers, with the fix.

- **Crawler access, one engine at a time.** robots.txt is read as RFC 9309 says, for each answer crawler (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, Googlebot, Bingbot). Training crawlers (GPTBot, ClaudeBot, Google-Extended…) are listed apart and not scored: blocking them is a choice.
- **Three causes, told apart.** Whether AI crawlers are kept out (robots.txt, noindex, or a CDN rule that refuses them while a browser gets 200), whether the text exists only after JavaScript, and what a crawler reads first about who the page is for. In the report, the API (`causes`), the MCP answer and the CLI.
- **What a crawler without JavaScript sees.** noindex and nosnippet (header and meta), readable text in the server's HTML, title and description, headings, schema.org JSON-LD, canonical, sitemap, llms.txt, response time. A site whose bot protection refuses the checker gets a partial report that says so, not a score for an empty page.
- **Fixes for your AI, not ours.** Citable never calls a model. Under every report, *Ask ChatGPT* and *Ask Claude* hand the list of fixes to the visitor's own assistant.
- **An MCP server.** `https://citable.flisk.si/mcp` (Streamable HTTP, no key) gives Claude, ChatGPT, Cursor or Codex one read-only tool, `check_site`.
- **A CLI for CI.** `npx @flisk-sh/citable example.com --skip speed --min-score 90` runs the same checks from your machine or a workflow, local previews included. See [packages/citable](packages/citable/README.md).
- **A badge.** `![AI search](https://citable.flisk.si/badge/example.com.svg)`.
- **No signup, no report database, no API key.** The URL is the state. Reports live in memory for an hour, then they are gone. The one thing kept is a count of MCP tool calls (a tool name and a total in a Durable Object, `src/counter.js`); `GET /api/count` answers `{"made": N}`.

## Add it to Claude

<a href="https://mcps.flisk.si/#citable"><img width="380" height="200" src="https://mcps.flisk.si/card/citable.svg" alt="Get My Site Found by AI MCP server"></a>

Add [Citable (AI Search Checker)](https://claude.ai/directory/connectors/ai-search-checker) from the Claude connectors directory, then ask:

- "Does ChatGPT see my website example.com?"
- "Check the AI visibility of example.com/pricing"
- "I changed robots.txt on example.com, check it again"

In Claude Code, add the MCP server:

```bash
claude mcp add --transport http citable https://citable.flisk.si/mcp
```

Or install the plugin:

```
/plugin marketplace add flisk-sh/citable
/plugin install ai-search-checker@flisk-citable
```

## GitHub Action

Gate a pull request, or a weekly check, on the score. The job summary shows the table; the job fails below `min-score`.

```yaml
- uses: flisk-sh/citable@v1
  with:
    urls: https://example.com/
    min-score: 90
```

Inputs: `urls` (one per line), `min-score`, `skip` (default `speed`), `version` (the npm package, pinned), `wait` (seconds to let a sleeping host wake up, 90), `timeout`.
Outputs: `score` and `grade` of the lowest page, `passed`, and `report`, the JSON file. It runs the
[CLI](packages/citable/README.md), so a local preview works too: `urls: http://localhost:4173/`.

## Run it

Needs Docker, Tilt and the [Flisk CLI](https://github.com/flisk-sh/flisk-cli).

```bash
git clone https://github.com/flisk-sh/citable.git
cd citable
flisk project --yes
flisk up app
flisk status          # the URL, e.g. http://api.citable.localhost:8083/api/web
```

Open the URL with a trailing slash. Edits under `services/app/web/src` reload on save.

Without Flisk: `cd services/app/web && bun install && bun run dev` (port 4000).

Tests: `cd services/app/web && bun test`.

## API

| Route | What it does |
| --- | --- |
| `GET /` | The home page |
| `GET /example.com[/path]` | The report for that page (`?fresh=1` checks again) |
| `GET /api/check?url=` | The report as JSON |
| `GET /badge/example.com.svg` | The score as a badge |
| `POST /mcp` | MCP (Streamable HTTP, stateless): `check_site` |
| `GET /about` | What the checker fetches and how |

Settings, all optional: `PORT`, `CITABLE_PUBLIC_URL`, `CITABLE_PROXY` (`none`, `last-forwarded` for Render, `cloudflare`), `CITABLE_CHECKS_PER_HOUR` (30 new checks per address; cached reports are free. In `cloudflare` mode, `/mcp` calls from Anthropic's outbound IPv4 ranges, which claude.ai connectors use, share one bucket of 20 times as many), `CITABLE_MAX_CHECKS` (8 at once). See the header of [`services/app/web/src/index.ts`](services/app/web/src/index.ts).

## How a check works

GET requests only: the page, `/robots.txt`, `/llms.txt` and the sitemap, as `CitableBot/1.0 (+https://citable.flisk.si/about)`, then the page again under the names of up to three AI crawlers, and once like a browser if one is refused ([why](docs/adr/0001-tell-the-three-causes-apart.md)). Only public addresses on ports 80 and 443; every redirect hop is checked again; 8 seconds and 2 MB at most. The page is parsed with Bun's streaming HTMLRewriter. Everything is deterministic: the same site gives the same report.

## Online

citable.flisk.si is one Cloudflare Worker on the free plan ([`services/app/web/wrangler.toml`](services/app/web/wrangler.toml), entry [`src/worker.ts`](services/app/web/src/worker.ts)): the same app, with the how-it-works clip served as static assets. The root [`Dockerfile`](Dockerfile) still runs it on any container host. [DEPLOY.md](DEPLOY.md) has the steps.

Built and run with [Flisk](https://github.com/flisk-sh/flisk-cli). MIT licensed.

The film on the home page and above is made by [`video/`](video/): `bun video/shots.ts` takes screenshots of the live site, `bun video/render.ts` films them in headless Chrome (needs Chrome and ffmpeg). Scenes are in `video/film.json`.
