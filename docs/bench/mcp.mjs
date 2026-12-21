#!/usr/bin/env node
// Writes docs/bench/mcp.json: the MCP funnel behind docs/mcp-baseline.md — how requests split by JSON-RPC method, how many
// are real check_site calls per day, and which client labels made them.
//
// The numbers come from the Workers Analytics Engine dataset `citable_mcp`, which the Worker writes one point to per
// /mcp request (services/app/web/src/metrics.ts). Reading it needs a Cloudflare API token with "Account Analytics:Read"
// (My Profile → API Tokens) and the account id:
//
//   CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... node docs/bench/mcp.mjs
//
// Analytics Engine keeps a rolling window, not history: run this weekly (or before any decision that cites it), or the
// baseline is gone. Nothing here is written by hand; the file is regenerated whole.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!account || !token) {
  console.error(
    "Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (Account Analytics:Read), then run again.",
  );
  process.exit(2);
}

/** Runs one SQL query against the dataset and returns its rows. */
const sql = async (query) => {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "text/plain" },
      body: query,
      signal: AbortSignal.timeout(30000),
    },
  );
  if (!res.ok) throw new Error(`Analytics Engine: HTTP ${res.status} ${await res.text()}`);
  const body = await res.json();
  return body.data ?? [];
};

const methods = await sql(
  "SELECT blob1 AS method, count() AS n FROM citable_mcp GROUP BY method ORDER BY n DESC",
);
const dailyCalls = await sql(
  "SELECT toDate(timestamp) AS day, count() AS calls FROM citable_mcp WHERE blob1 = 'tools/call' GROUP BY day ORDER BY day",
);
const callsByClient = await sql(
  "SELECT blob2 AS client, count() AS calls FROM citable_mcp WHERE blob1 = 'tools/call' GROUP BY client ORDER BY calls DESC",
);
const total = methods.reduce((sum, row) => sum + row.n, 0);
const calls = methods.find((row) => row.method === "tools/call")?.n ?? 0;

const out = {
  measuredAt: new Date().toISOString(),
  dataset: "citable_mcp",
  requests: total,
  toolCalls: calls,
  toolCallShare: total ? Number((calls / total).toFixed(4)) : 0,
  methods,
  dailyCalls,
  callsByClient,
};
writeFileSync(join(root, "docs/bench/mcp.json"), `${JSON.stringify(out, null, 2)}\n`);
// Static on purpose: the counts are in the file, and a log line built from API data trips Sonar's log-injection rule.
console.log("Wrote docs/bench/mcp.json.");
