// The three plain reasons an AI answer leaves a page out, told apart so nobody rewrites copy when the real trouble is
// access: crawlers cannot get in, the words only exist after JavaScript, or the page does not say what it is.
// Reading the crawler requests is checks.ts's job; this turns what they found into one line per cause.
import type { Fetched, Fetcher } from "./net";

/**
 * `found`: this keeps the page out. `likely`: it looks so from outside, and only the site's logs can say.
 * `clear`: not the reason. `yours`: the words are there and only a person can say whether they are the right ones.
 */
export type CauseState = "found" | "likely" | "clear" | "yours" | "unknown";

export interface Cause {
	id: "access" | "javascript" | "statement";
	state: CauseState;
	summary: string;
}

const ME = "Citable/1.0 (+https://citable.flisk.si/about)";

/** A person's browser, to compare with. It names Citable too, so a site's logs say who asked. */
const BROWSER_AGENT = `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 ${ME}`;

/** The answer crawlers a firewall rule most often names, each as it introduces itself, plus who is really asking. */
export const PROBE_AGENTS: Record<string, string> = {
	"OAI-SearchBot": `Mozilla/5.0 (compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot) ${ME}`,
	"Claude-SearchBot": `Mozilla/5.0 (compatible; Claude-SearchBot/1.0; +https://www.anthropic.com) ${ME}`,
	PerplexityBot: `Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot) ${ME}`,
};

const REFUSALS = new Set([401, 403, 406, 429, 503]);

export interface Probes {
	/** The crawler names that were refused, with the status each got. */
	refused: { token: string; status: number }[];
	/** How many crawlers were asked as, and how many of those got the page (a 2xx). */
	asked: number;
	passed: number;
	/** The status a browser got; only asked when something was refused. */
	browser?: number;
}

/**
 * Asks for the page again as each crawler robots.txt lets in, and, when one of them (or Citable) was refused, as a
 * browser. A crawler robots.txt keeps out is not asked: that is already the answer.
 */
export async function probe(
	url: string,
	fetcher: Fetcher,
	tokens: string[],
	pageRefused: boolean,
): Promise<Probes> {
	const ask = (userAgent: string): Promise<Fetched> =>
		fetcher(url, { userAgent, maxBytes: 1, timeoutMs: 4000, maxRedirects: 3 });
	const answers = await Promise.all(
		tokens
			.filter((t) => Object.hasOwn(PROBE_AGENTS, t))
			.map(async (token) => ({
				token,
				status: (await ask(PROBE_AGENTS[token])).status,
			})),
	);
	const refused = answers.filter((a) => REFUSALS.has(a.status));
	return {
		refused,
		asked: answers.length,
		passed: answers.filter((a) => a.status >= 200 && a.status < 300).length,
		...(refused.length || pageRefused
			? { browser: (await ask(BROWSER_AGENT)).status }
			: {}),
	};
}

export interface Seen {
	/** The status Citable's own request got. */
	status: number;
	blockedByRobots: string[];
	robotsDown: boolean;
	noindex: boolean;
	probes: Probes;
	/** The page as read; only when it answered 200. */
	page?: {
		title: string;
		description: string;
		h1: string;
		words: number;
		shell: boolean;
		truncated: boolean;
	};
}

const quoted = (s: string) =>
	JSON.stringify(s.length > 120 ? `${s.slice(0, 119)}…` : s);

function accessCause(seen: Seen): Cause {
	const { status, probes } = seen;
	const is = (state: CauseState, summary: string): Cause => ({
		id: "access",
		state,
		summary,
	});
	if (seen.robotsDown)
		return is("found", "robots.txt cannot be read, so crawlers stay away.");
	if (seen.blockedByRobots.length)
		return is(
			"found",
			`robots.txt keeps ${seen.blockedByRobots.join(", ")} out.`,
		);
	const allPassed = probes.asked > 0 && probes.passed === probes.asked;
	const people =
		probes.browser === 200 ? " A request like a browser's got 200." : "";
	if (status !== 200 && allPassed)
		return is(
			"clear",
			`Citable's own crawler got ${status}, but requests under the AI crawlers' names got the page: the rule looks aimed at other bots.`,
		);
	if (status !== 200) {
		// A 404 or a 500 is a broken address for everybody, not a rule about crawlers.
		return is(
			"found",
			`Citable's crawler got ${status}, so the page was not read.${people}`,
		);
	}
	if (seen.noindex)
		return is("found", "The page asks not to be indexed (noindex).");
	if (probes.refused.length) {
		const got = probes.refused.map((r) => `${r.token} ${r.status}`).join(", ");
		if (probes.browser === 200)
			return is(
				"likely",
				`A CDN or firewall rule refuses requests that name an AI crawler (${got}) while a browser gets 200. A firewall that checks the crawler's IP address refuses only copies like Citable's, so confirm in your server logs.`,
			);
		return is(
			"unknown",
			`Requests that name an AI crawler were refused (${got}), and so was one like a browser's: this may be a rate limit, not a rule about crawlers. Check again in a minute.`,
		);
	}
	if (!allPassed)
		return is(
			"unknown",
			"robots.txt lets the answer crawlers in. Not every request under their names got the page, so firewall rules were not fully checked.",
		);
	return is(
		"clear",
		"robots.txt lets the answer crawlers in, and requests under their names were not refused.",
	);
}

function javascriptCause(page: Seen["page"]): Cause {
	const is = (state: CauseState, summary: string): Cause => ({
		id: "javascript",
		state,
		summary,
	});
	if (!page) return is("unknown", "Not checked: the page was not read.");
	if (page.shell)
		return is(
			"found",
			`The server's HTML has ${page.words} words: the content only appears after JavaScript runs.`,
		);
	if (page.words >= 80)
		return is(
			"clear",
			`${page.words} words are in the server's HTML, with no JavaScript needed.`,
		);
	if (page.truncated)
		return is("unknown", "Only the start of this very large page was read.");
	return is(
		"unknown",
		`The server's HTML has only ${page.words} words. If a browser shows more, the rest needs JavaScript.`,
	);
}

function statementCause(page: Seen["page"]): Cause {
	const is = (state: CauseState, summary: string): Cause => ({
		id: "statement",
		state,
		summary,
	});
	if (!page) return is("unknown", "Not checked: the page was not read.");
	const missing = [
		page.title ? "" : "a title",
		page.description ? "" : "a description",
		page.h1 ? "" : "a main heading",
	].filter(Boolean);
	if (missing.length)
		return is(
			"found",
			`The page has no ${missing.join(" and no ")}, so it does not state plainly what it is.`,
		);
	return is(
		"yours",
		`A crawler reads first: title ${quoted(page.title)}, description ${quoted(page.description)}, heading ${quoted(page.h1)}. Do they say who the page is for and what it does? Citable calls no model, so that is yours to judge.`,
	);
}

export const causesOf = (seen: Seen): Cause[] => [
	accessCause(seen),
	javascriptCause(seen.page),
	statementCause(seen.page),
];
