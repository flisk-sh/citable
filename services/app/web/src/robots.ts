// robots.txt the way RFC 9309 reads it: a crawler follows the group naming its product token (or `*` when none does),
// and within the group the longest matching rule wins, with Allow winning a tie.

interface Rule {
	allow: boolean;
	pattern: string;
}

interface Group {
	agents: string[];
	rules: Rule[];
}

export interface Robots {
	groups: Group[];
	sitemaps: string[];
}

export function parseRobots(text: string): Robots {
	const groups: Group[] = [];
	const sitemaps: string[] = [];
	let current: Group | undefined;
	let lastWasAgent = false;
	for (const raw of text.split(/\r?\n/)) {
		const line = raw.replace(/#.*$/, "").trim();
		const match = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
		if (!match) continue;
		const key = match[1].toLowerCase();
		const value = match[2].trim();
		if (key === "user-agent") {
			if (!current || !lastWasAgent) {
				current = { agents: [], rules: [] };
				groups.push(current);
			}
			current.agents.push(value.toLowerCase());
			lastWasAgent = true;
			continue;
		}
		if (key === "sitemap") {
			if (value) sitemaps.push(value);
			continue;
		}
		if (!current) continue;
		if (key === "allow" || key === "disallow") {
			lastWasAgent = false;
			// An empty Disallow allows everything: it is no rule at all.
			if (key === "disallow" && !value) continue;
			current.rules.push({ allow: key === "allow", pattern: value });
		}
	}
	return { groups, sitemaps };
}

/** The rules that apply to `token` (for example `GPTBot`): its own groups merged, else the `*` groups, else none. */
function rulesFor(
	robots: Robots,
	token: string,
): { rules: Rule[]; named: boolean } {
	const lower = token.toLowerCase();
	const own = robots.groups.filter((g) => g.agents.includes(lower));
	if (own.length > 0)
		return { rules: own.flatMap((g) => g.rules), named: true };
	return {
		rules: robots.groups
			.filter((g) => g.agents.includes("*"))
			.flatMap((g) => g.rules),
		named: false,
	};
}

/** Whether robots.txt has a group of its own for `token`, so the `*` group no longer applies to it. */
export const isNamed = (robots: Robots, token: string) =>
	rulesFor(robots, token).named;

/**
 * The Disallow paths a new group for `tokens` has to repeat: what applies to them now, and what `*` closes to everyone
 * else, minus whatever blocks `path`. A crawler with its own group stops reading `*`, so without these lines the advice
 * would open what the site keeps closed. Only plain paths are returned; `more` says that some lines were left out,
 * because the rest of a pattern is free text written by the site.
 */
export function disallowsToKeep(
	robots: Robots,
	tokens: string[],
	path: string,
): { keep: string[]; more: boolean } {
	const all = new Set<string>();
	for (const token of ["*", ...tokens])
		for (const rule of rulesFor(robots, token).rules)
			if (!rule.allow && !patternMatches(rule.pattern, path))
				all.add(rule.pattern);
	const safe = [...all].filter((p) =>
		/^[/*][\w\-.~!$&'()*+,;=:@%/?]{0,100}$/.test(p),
	);
	return {
		keep: safe.slice(0, 20),
		more: safe.length < all.size || safe.length > 20,
	};
}

/**
 * Whether a rule's pattern (`*` for any run of characters, `$` at the end to anchor it) matches `path`. Matched part by
 * part with indexOf rather than as a regular expression: a pattern such as /*a*a*a*a*a*a*X made of the site's own
 * robots.txt would otherwise backtrack for minutes and stall the whole server.
 */
function patternMatches(pattern: string, path: string): boolean {
	const anchored = pattern.endsWith("$");
	const parts = (anchored ? pattern.slice(0, -1) : pattern).split("*");
	if (!path.startsWith(parts[0])) return false;
	let at = parts[0].length;
	if (parts.length === 1) return !anchored || at === path.length;
	// Each middle part as early as it occurs: taking it earlier never leaves less room for the parts after it.
	for (const part of parts.slice(1, -1)) {
		const found = path.indexOf(part, at);
		if (found < 0) return false;
		at = found + part.length;
	}
	const last = parts[parts.length - 1];
	return anchored
		? path.length - last.length >= at && path.endsWith(last)
		: path.indexOf(last, at) >= 0;
}

export interface Verdict {
	allowed: boolean;
	/** Whether robots.txt names this crawler, rather than leaving it to the `*` group. */
	named: boolean;
	/** The rule that decided it, as written, when one did. */
	rule?: string;
}

/** Whether `token` may fetch `path` (a path with its query, starting with `/`). */
export function isAllowed(
	robots: Robots,
	token: string,
	path: string,
): Verdict {
	const { rules, named } = rulesFor(robots, token);
	let best: Rule | undefined;
	for (const rule of rules) {
		if (!patternMatches(rule.pattern, path)) continue;
		if (
			!best ||
			rule.pattern.length > best.pattern.length ||
			(rule.pattern.length === best.pattern.length && rule.allow && !best.allow)
		) {
			best = rule;
		}
	}
	if (!best) return { allowed: true, named };
	return {
		allowed: best.allow,
		named,
		rule: `${best.allow ? "Allow" : "Disallow"}: ${best.pattern}`,
	};
}
