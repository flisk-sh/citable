# Privacy at citable.flisk.si

Citable checks whether AI assistants can read and cite a website. This page says what the code in this repository does with data. It was written from that code (`services/app/web`), not from the Cloudflare dashboard, so it says plainly what could not be read.

Flisk is an open-source GitHub organisation. This page names no company and no person.

## What you type

- **A site address.** When you check a site, Citable fetches that address, its `robots.txt`, its sitemap and `llms.txt`, as a crawler would, with the user agent `CitableBot/1.0`. It also asks for the page under the names of up to three AI crawlers, and once like a browser if one is refused, with Citable named in each. Requests to private network addresses are refused.
- **What is kept from a check.** The report: the address, the final address after redirects, the time, the score, the result of each check, which crawlers `robots.txt` lets in, the page's title, description, first heading and word count, and a line for each of the three causes (which may repeat the title, description and heading). The page itself is not saved.
- **How long.** A report is kept for one hour in the memory of the running Worker and in Cloudflare's edge cache (the Cache API, `max-age=3600`), so a shared link does not fetch the site again. Reports with an error or with files that did not answer are not cached. Edge cache entries are managed by Cloudflare; this code sets only the one-hour lifetime.
- **Your connection address.** Citable counts checks per client address to limit each client to a number of new checks per hour (30 on the live site). The counters are held in memory only and are not written to a table or file. Behind Cloudflare the address comes from the `cf-connecting-ip` header.

## Tables and storage

- **No database and no user accounts.** There is no sign-in and no table of visitors, sites or reports.
- **Durable Object `CallCounter`** (SQLite): one table, `calls`, with a tool name and a number. It counts MCP tool calls and holds nothing about the call. The total is public at `/api/count`.
- **Workers Analytics Engine dataset `citable_mcp`**: one data point per `/mcp` request with the JSON-RPC method, a client label when Anthropic's connector proxy sends one, the HTTP status, the time to answer and, for a `check_site` call, only broad classes: how it ended, a score range (0-49, 50-79 or 80-100), which journey steps are still open, whether the address was a home page or an inner page, and whether a fresh reading was asked for. No address, host or page text.
- **Logs.** `wrangler.toml` turns on Workers Logs with invocation logs. Those logs are written by Cloudflare and normally include the request URL, which for a report is the checked address. The code also writes a short line to the log for the first two MCP questions of Claude clients (kind of client, method and request id). How long Cloudflare keeps the logs is set in the dashboard, which this page could not read.

## Cookies and browser storage

- **One cookie, `flisk_lang`**, set only when you pick a language in the menu. It holds a two-letter language code, lasts one year (`Max-Age=31536000`), `SameSite=Lax`, and all flisk.si sites read it to show pages in that language.
- **No `localStorage` or `sessionStorage`**: the pages' own scripts (the language menu) do not use them.

## Outside services

- **Cloudflare** runs the site (Workers, the cache, logs, Analytics Engine) and sees every request, including your IP address, as a hosting provider does.
- **Flisk Analytics** (`https://flisk.sh/a.js`), our own tool, counts pageviews and clicks for this site. The repository describes it as cookieless. Its script is served from another repository and was not read for this page.
- **Flisk's shared header and footer scripts** (`https://flisk.si/assets/bar.js` and `footer.js`) are loaded on every page. They are served from another repository and were not read for this page, so this page cannot say what they do beyond showing a bar and footer.
- **Flisk Sans**, the typeface, loads its stylesheet from `https://flisk.si` and its font files from GitHub (`raw.githubusercontent.com`), so GitHub receives your IP address.
- **DevHunt**: the footer shows a badge image loaded from `devhunt.org`, which sees that request.
- **The sites you check** see requests from `CitableBot/1.0`, and requests under AI crawler and browser names that also say `Citable/1.0`.
- **Claude connector**: when you use Citable from Claude, requests to `/mcp` come from Anthropic's servers, so the address Citable sees is Anthropic's, and those calls share one rate limit.

## What this page does not cover

- Cloudflare's own handling of data, set in its terms and dashboard.
- Anything the scripts listed above do that is not in this repository.
- The Flisk CLI and other Flisk sites, which have their own pages.

The terms of use are at [flisk.si/terms/](https://flisk.si/terms/). Questions or corrections: open an issue at [github.com/flisk-sh/citable](https://github.com/flisk-sh/citable/issues). This page says nothing about legal compliance.
