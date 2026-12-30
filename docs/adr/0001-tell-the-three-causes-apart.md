# 1. Tell the three causes apart

Status: accepted (2026-12-30)

## Context

A reader of Flisk's launch post wrote that AI answers rarely miss a page because it is badly written. The content
only exists after JavaScript runs, a CDN rule returns 403 to AI crawlers while people pass, or the page never says who
it is for and what it does. Citable gave one score. It saw a refusal only when its own crawler was refused.

## Decision

Every report carries `causes`: access, JavaScript, and what the page says.

- To see a rule aimed at AI crawlers, Citable asks for the page under the names of OAI-SearchBot, Claude-SearchBot and
  PerplexityBot (only those robots.txt lets in), and like a browser when one is refused. Each request also names
  Citable.
- A refusal seen only this way is `likely`, not `found`: a firewall that verifies crawler IP addresses refuses a copy
  and lets the real crawler in.
- The causes do not change the score, so scores and CI thresholds stay comparable.
- Citable calls no model. It shows what a crawler reads first and leaves "does this say who it is for" to the owner.

## Consequences

A check makes up to four more GET requests.
