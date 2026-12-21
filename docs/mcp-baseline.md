# The MCP baseline: what the connector traffic actually is

The Worker counts every `/mcp` request in the Analytics Engine dataset `citable_mcp` (one point per request: the
JSON-RPC method, the `x-anthropic-client` label, the HTTP status and the time to answer — see
`services/app/web/src/metrics.ts`). This file says how to read those numbers, what the baseline was when the counter was
turned on, and which thresholds are pre-registered: decided now, so a later week cannot be read as a win or a loss after
the fact.

## Run it

```bash
CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... node docs/bench/mcp.mjs
```

It writes `docs/bench/mcp.json` (method totals, `tools/call` per day, calls per client label). The token is a Cloudflare API
token with **Account → Analytics → Read**; nothing else is needed. The dataset also opens in
Workers & Pages → Analytics Engine → Studio if a person just wants to look.

Analytics Engine keeps a rolling window, not history. Run this at least weekly, or the baseline disappears and every
future comparison starts from nothing.

## The baseline (2026-12-05 deploy → 2026-12-08, ~52 h)

| method | requests | share |
| --- | ---: | ---: |
| `server/discover` | 38,166 | 44% |
| `tools/list` | 19,553 | 22% |
| `initialize` | 9,592 | 11% |
| `notifications/initialized` | 9,592 | 11% |
| `prompts/list` | 9,201 | 11% |
| `notifications/roots/list_changed` | 1,271 | 1.5% |
| **`tools/call`** | **216** | **0.25%** |

`tools/call` per day: **3** (Dec 5, deploy evening) → **59** (Dec 6) → **154** (Dec 7). All HTTP 200.
Calls by client label: Cowork 143, unlabelled 47, ClaudeCode 14, PersonalAgent 11, ClaudeAI 1.

Claude's own directory metrics for the listing (AI Search Checker) say 1,132 accounts finished connecting in 30 days and
**250 distinct accounts used the tool**; 16.7 accounts/day over the last 7 days, up 18% week over week, disconnect rate
1.1%.

## How to read it

- **The 0.25% share is a denominator artifact.** About two thirds of all traffic is the connector handshake
  (`server/discover` alone is 44%), which no user asked for. Never plan against the share; plan against
  **`tools/call` per connected account per week.**
- **Activation, not connection, is the number.** 250 of 1,132 connected accounts used the tool in 30 days (22%). The
  Worker's client labels do not map cleanly onto the directory's account counts (Cowork's 143 may be team or internal
  use), so until that is reconciled treat both as ranges, not truth.
- **Growth is confounded.** Dec 6–7 shipped the stateless 2026-07-28 revision, the journey rewrite and the Claude
  directory funnel (#95–#100). Only days segmented after 2026-12-07 are a clean baseline.

## Pre-registered thresholds

Decided 2026-12-08, before the data exists to judge them:

| question | threshold | if it is missed |
| --- | --- | --- |
| Is the connector used? | ≥ 0.5 `tools/call` per connected account per week by 2027-01-08 | Activation is the bottleneck; change the listing (one variable), not the server |
| Does anyone come back? | `fresh: true` share of calls ≥ 10% by 2027-01-08 | The re-check loop failed; the report/Action path needs the work |
| Is the handshake noise falling? | `initialize` + `notifications/initialized` < 15% of requests by 2027-01-08 | Clients are not honoring the stateless revision or `ttlMs`; investigate before adding surfaces |
| Is the free plan still enough? | total Worker requests < 60k/day | See "Capacity" in DEPLOY.md; the paid plan or a split `/mcp` Worker is already costed |

## Known unknowns

- Whether the Claude directory's "used a tool" number and the Worker's client labels describe the same surface.
- What a client receives when the Workers Free daily cap is exhausted (an HTML 1015 page is the suspicion; not observed).
- How long Analytics Engine retains `citable_mcp`; export before a decision that needs older data.
