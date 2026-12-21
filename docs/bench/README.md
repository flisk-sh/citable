# North star: Citable

Serves the org North Star: [docs/NORTH_STAR.md](https://github.com/flisk-sh/.github/blob/main/docs/NORTH_STAR.md).
Citable promises to tell a site owner whether AI answers can cite their page. The first thing it has to get right is
which answer crawlers the site lets in, so that is the number.

- **Metric:** the share of crawler verdicts where Citable's answer matches the site's own robots.txt.
- **How it is measured:** `node docs/bench/north-star.mjs` asks the live checker (`https://citable.flisk.si/api/check?url=`) about
  24 fixed, public sites (23 answered on the first run) (`SITES` in the script: news, shops, social, developer and government sites, chosen for varied
  robots.txt files). For each site it takes Citable's allowed or blocked verdict for each of the 7 answer crawlers
  (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, Googlebot, Bingbot). It then fetches the same
  site's robots.txt itself, with the user agent Citable uses, and decides each verdict again with a small independent matcher
  written from RFC 9309 (named groups, longest rule wins, Allow wins a tie, 4xx means allow, 5xx means block). `gel north-star
  --measure` runs it and writes `docs/bench/north-star.json`.
- **Value:** verdicts where Citable and the reference agree, over all verdicts (24 x 7).
- **Baseline:** the same verdicts decided by a naive reader that only looks at the `User-agent: *` group, which is how most
  do-it-yourself checks read a robots.txt, scored against the same reference. It is measured in the same run.
- **Target:** ratio 1.25, higher is better: Citable has to agree with the reference at least 1.25 times as often as the naive
  reader. On this sample the naive reader agrees about 76% of the time, so perfect agreement gives about 1.31x and the target
  tolerates about five disagreements in a hundred. It is a regression guard more than a stretch goal: it can fail when a site
  uses a robots.txt feature Citable reads differently from RFC 9309, or when Citable changes.
- **The brief:** `docs/gel.json` "brief" answers what, who, why, how, where and when, and `node docs/bench/brief.mjs` writes the six
  numbers to `docs/brief.json`, each with the URL or file it was read from. Nothing is typed by hand.

**Limits:**
- The reference matcher is ours, not Google's or the IETF's. A disagreement means one of the two is wrong, not which one;
  read the verdict line to find out.
- It measures robots.txt access only. It does not measure whether a page's content is good enough to be cited, nor sites that
  refuse the checker by bot protection (those are left out of the count, and `skipped` in the result lists them: reddit.com did not answer within Citable's 8 seconds on the first run).
- Citable limits checks to about 30 per address per hour, so a run uses 24 and cannot be repeated more than once an hour.
- The sites' robots.txt files change; the value can move between runs without Citable changing.
- The product has no visitor counter this repository can read, so no visitor number is claimed.
