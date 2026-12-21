# Deploy Citable at citable.flisk.si (free)

Merging to `main` deploys it: `.github/workflows/deploy.yml` runs the shared `flisk-sh/.github` deploy-worker workflow
(tests, `wrangler deploy` from `services/app/web`, then a check of the live URL). The command below is for a first
deploy or a manual one.

Citable online is one Cloudflare Worker on the free plan: the same Hono app as the Bun server, started from [`services/app/web/src/worker.ts`](services/app/web/src/worker.ts) and configured in [`services/app/web/wrangler.toml`](services/app/web/wrangler.toml). No database (reports live in memory for an hour) and no AI key (every check is deterministic).

It moved off Render's free plan on 2026-11-12: every free Render service in the workspace shares one pool of instance hours, and when the pool ran out, Render suspended them all until the next month.

## What the Worker does differently

- **The clip.** `demo.mp4` (1.5 MB) is too big for the Worker bundle, so `bun run worker:assets` writes it and `demo.jpg` to `public/`, and Cloudflare serves them as static assets. Cloudflare's asset server ignores `Range`, so `/demo.mp4` goes through the Worker first, which answers byte ranges for Safari.
- **Fetching sites.** Each hop is still checked against private addresses (`node:dns` with `nodejs_compat`). The Worker cannot pin the request to the checked address, because its `fetch` has no TLS server name option; it does not need to, since a Worker's `fetch` never reaches a private network.
- **Limits.** Cached reports and rate-limit counters live in memory per Worker instance, so they reset more often than on a single server.

## Deploy

From `services/app/web`, logged in with `bunx wrangler@4 login`:

```bash
bun run deploy
```

That writes `public/` and runs `bunx wrangler@4 deploy`. The custom domain `citable.flisk.si` is created by Cloudflare; the hostname must have no other DNS record in zone `flisk.si` (delete an old `CNAME` first, or the deploy stops with code 100117).

## Check it

```bash
curl -s https://citable.flisk.si/ready
```

```bash
curl -s 'https://citable.flisk.si/api/check?url=flisk.sh' | head -c 300
```

```bash
curl -s -r 0-1 -o /dev/null -D - https://citable.flisk.si/demo.mp4 | head -1
```

```bash
curl -s -X POST https://citable.flisk.si/mcp -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

The range request answers `206`.

## Limits

- 30 new checks per visitor address per hour (`CITABLE_CHECKS_PER_HOUR`); views of a report already in memory do not count. 120 MCP calls per minute per address.
- claude.ai connector calls come from [Anthropic's outbound IPv4 ranges](https://platform.claude.com/docs/en/api/ip-addresses), shared by unrelated accounts. With `CITABLE_PROXY=cloudflare`, `/mcp` counts all of them in one bucket of its own: 1200 calls per minute and 20 times `CITABLE_CHECKS_PER_HOUR` (600) new checks per hour. The website, `/api` and the badge keep the per-address limits.
- The checker reaches only public addresses on ports 80 and 443, and checks every redirect again. The checker only reads, with GET.
- Workers Free allows 100,000 requests a day and 10 ms of CPU per request; a check mostly waits on the network.

## Capacity: the 100,000-request day

Measured 2026-12-05 → 2026-12-08: ~87,600 requests in 52 h, about **40,000 a day** — 40% of the free plan, with about
two thirds of it the MCP handshake (`server/discover` alone is 44%) rather than any check. See
[docs/mcp-baseline.md](docs/mcp-baseline.md) for the split and
`node docs/bench/mcp.mjs` to regenerate it.

Decided in advance, so a bad day is not a bad decision:

- **Alarm at 60k and 85k requests a day.** Cloudflare → Notifications → Workers requests; the account's own alert that
  started this work was the 90% one, and it arrived too late to act calmly.
- **At 60k:** no change. Check that `tools/call` is still growing; handshake growth alone is not a product.
- **At 85k, or any 429 from the connector bucket:** move to Workers **Paid ($5/month, 10M requests)**, which is cheaper
  than any code change and keeps the free plan's promise to users unchanged.
- **If the paid plan is refused:** the split is `/mcp` onto its own Worker with its own quota. Do not cache POST. Do not
  rate-limit the Anthropic proxy bucket below what a real session needs.
- **What happens at the cap is unobserved.** A Worker over the free daily limit is expected to answer the Cloudflare
  error page (1015), not this app's JSON-RPC 429 — which would look like a broken connector to every client. If a day
  ever gets close, capture one request at the limit and write the answer here.

One known Cloudflare-side block: a zone security rule named **"citable GET /mcp block"** (citable.flisk.si, URI /mcp,
method GET) answers 403 before the Worker, so the app's intended 405 never reaches anyone. Delete that rule in
Security rules → Custom rules to let a human or a catalogue that GETs `/mcp` read the one-line answer.

## What people do with check_site

Each call writes one `(check)` point to the `citable_mcp` Analytics Engine data set: `blob4` how it ended, `blob5` score range, `blob6` open journey steps (1 let crawlers in, 2 text in the page, 3 say what the page is, 4 findable), `blob7` home or inner page, `blob8` first or re-check. No address is recorded. In the Analytics Engine SQL API:

```sql
SELECT blob4 AS result, blob5 AS score, blob6 AS open_steps, blob7 AS page, blob8 AS kind, SUM(_sample_interval) AS checks
FROM citable_mcp
WHERE blob1 = '(check)' AND timestamp > NOW() - INTERVAL '7' DAY
GROUP BY result, score, open_steps, page, kind
ORDER BY checks DESC
```
