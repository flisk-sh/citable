#!/usr/bin/env node
// North star: how often Citable's verdict on the seven AI answer crawlers agrees with the site's own robots.txt.
//   node docs/bench/north-star.mjs
// For each site in SITES it asks the live checker (https://citable.flisk.si/api/check) which of the seven answer
// crawlers may fetch the page, then reads the same site's robots.txt itself with an independent RFC 9309 matcher
// (below, not Citable's code) and counts the crawlers where both say "allowed" or both say "blocked".
//   value    share of verdicts where Citable agrees with the reference reading (0 to 1)
//   baseline share where a naive reader agrees: it looks only at the "User-agent: *" group, which is how most
//            do-it-yourself checks read a robots.txt. Both are scored against the same reference.
// The last line printed is the JSON that `gel north-star --measure` stores. No login, no key, public sites only.
const API = "https://citable.flisk.si/api/check?url=";
const UA = "CitableBot/1.0 (+https://citable.flisk.si/about)"; // the user agent Citable itself uses, so both read the same file
// 24 sites: Citable allows about 30 checks per address per hour, so a run must stay under that.
export const SITES = [
  "https://www.nytimes.com/", "https://www.reddit.com/", "https://medium.com/", "https://www.bbc.com/news",
  "https://www.theguardian.com/", "https://www.amazon.com/", "https://www.linkedin.com/", "https://www.cnn.com/",
  "https://stripe.com/pricing", "https://github.com/", "https://nodejs.org/", "https://www.mozilla.org/",
  "https://www.wikipedia.org/", "https://www.facebook.com/", "https://www.instagram.com/", "https://www.pinterest.com/",
  "https://www.quora.com/", "https://stackoverflow.com/", "https://www.nasa.gov/", "https://www.usa.gov/",
  "https://www.nih.gov/", "https://www.harvard.edu/", "https://www.mit.edu/", "https://www.washingtonpost.com/",
];
// product token as it appears in robots.txt -> the label Citable prints
export const CRAWLERS = ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Googlebot", "Bingbot"];

// Parses robots.txt into groups: [{ agents: [lowercase tokens], rules: [{ allow, path }] }]
export function parseRobots(text) {
  const groups = [];
  let cur = null, lastWasAgent = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (cur && (key === "allow" || key === "disallow")) cur.rules.push({ allow: key === "allow", path: val });
    }
  }
  return groups;
}

function pathToRegex(p) {
  const anchored = p.endsWith("$");
  const body = (anchored ? p.slice(0, -1) : p).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp("^" + body + (anchored ? "$" : ""));
}

// RFC 9309: use the groups that name the crawler (all of them, merged); else the "*" groups. The longest matching rule
// wins, Allow wins a tie, an empty Disallow allows everything, no matching rule means allowed.
export function allowed(groups, token, path, { starOnly = false } = {}) {
  const t = token.toLowerCase();
  let g = starOnly ? [] : groups.filter((x) => x.agents.some((a) => a === t));
  if (!g.length) g = groups.filter((x) => x.agents.includes("*"));
  let best = null;
  for (const grp of g) for (const r of grp.rules) {
    if (!r.path) continue;
    if (!pathToRegex(r.path).test(path)) continue;
    if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
  }
  return best ? best.allow : true;
}

// Citable's verdicts, read from the check "ai-crawlers": "allowed: Token (...)" or "blocked: Token (...), Disallow: /"
export function citableVerdicts(report) {
  const check = (report.checks ?? []).find((c) => c.id === "ai-crawlers");
  const out = {};
  for (const line of check?.details ?? []) {
    const m = /^(allowed|blocked): ([A-Za-z-]+)/.exec(line);
    if (m && CRAWLERS.includes(m[2])) out[m[2]] = m[1] === "allowed";
  }
  return out;
}

async function robotsFor(url) {
  const u = new URL(url);
  const res = await fetch(`${u.origin}/robots.txt`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000), redirect: "follow" });
  // RFC 9309: a 4xx means no rules (everything allowed); a 5xx means "assume disallow all"
  if (res.status >= 500) return parseRobots("User-agent: *\nDisallow: /");
  if (!res.ok) return [];
  return parseRobots(await res.text());
}

export async function measure(sites = SITES) {
  let total = 0, agree = 0, naiveAgree = 0, seconds = [], skipped = [], failing = 0, checks = 0, reports = 0;
  for (const site of sites) {
    try {
      const t0 = performance.now();
      const res = await fetch(API + encodeURIComponent(site), { signal: AbortSignal.timeout(60000) });
      seconds.push((performance.now() - t0) / 1000);
      const report = await res.json();
      if (!res.ok || report.error) { skipped.push(`${site}: ${report.error ?? res.status}`); continue; }
      const verdicts = citableVerdicts(report);
      if (CRAWLERS.some((c) => !(c in verdicts))) { skipped.push(`${site}: report lists ${Object.keys(verdicts).length} of 7 crawlers`); continue; }
      const final = new URL(report.finalUrl ?? site);
      const groups = await robotsFor(final.href);
      const path = final.pathname + final.search;
      reports++;
      checks += report.checks.length;
      if (report.checks.some((c) => c.status === "fail")) failing++;
      for (const c of CRAWLERS) {
        const ref = allowed(groups, c, path);
        total++;
        if (verdicts[c] === ref) agree++;
        if (allowed(groups, c, path, { starOnly: true }) === ref) naiveAgree++;
      }
    } catch (e) { skipped.push(`${site}: ${e.message}`); }
  }
  if (!total) throw new Error("no site could be checked: " + skipped.join("; "));
  const r4 = (x) => Math.round(x * 10000) / 10000;
  return {
    value: r4(agree / total), baseline: r4(naiveAgree / total), unit: "share of crawler verdicts matching robots.txt",
    verdicts: total, sites: reports, skipped, medianSeconds: Math.round(seconds.sort((a, b) => a - b)[Math.floor(seconds.length / 2)] * 100) / 100,
    sitesFailingACheck: failing, checksPerReport: Math.round((checks / reports) * 10) / 10,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify(await measure()));
