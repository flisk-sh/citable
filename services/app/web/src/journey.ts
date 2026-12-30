// The MCP answer, written as one leg of a journey: what an AI crawler gets from the page today, four steps with what is
// left, and how to prove the change. Pure Report -> text: no I/O, no model, nothing stored.
//
// Text only. A result that also carries `structuredContent` reaches Claude Code's model as that JSON, without the text.
// What a site controls is shown quoted and clipped (title, description, heading) or as an address.
import { type Check, list, type Report } from "./checks";
import { clip } from "./html";
import { SITE } from "./site";

const ENGINES: [name: string, search: string, user?: string][] = [
	["ChatGPT", "OAI-SearchBot", "ChatGPT-User"],
	["Claude", "Claude-SearchBot", "Claude-User"],
	["Perplexity", "PerplexityBot"],
	["Google", "Googlebot"],
	["Copilot", "Bingbot"],
];

/** Titles that frameworks and builders ship with: some pass the length check and still say nothing. */
const PLACEHOLDER_TITLE =
	/^(home|home page|document|untitled|vite app|vite \+ (react|vue|svelte)( \+ ts)?|react app|create next app)$/i;

type State = "done" | "partly done" | "to do" | "not checked";

const quoted = (s: string) => (s ? JSON.stringify(clip(s, 160)) : "none");

const byId = (report: Report, id: string) =>
	report.checks.find((c) => c.id === id) as Check;

const robotsDown = (report: Report) =>
	report.crawlers.some((c) => c.rule?.startsWith("robots.txt "));

function access(report: Report) {
	const allowed = (token: string) =>
		report.crawlers.find((c) => c.token === token)?.allowed ?? true;
	return ENGINES.map(([name, search, user]) => {
		const s = allowed(search);
		const u = user ? allowed(user) : s;
		const may =
			s && u
				? "yes"
				: !s && !u
					? "no"
					: s
						? "search only"
						: "only when a user asks";
		return { name, may };
	});
}

function letsIn(report: Report): string {
	if (robotsDown(report))
		return "robots.txt: could not be read, so crawlers stay away until it can.";
	return `robots.txt lets in: ${access(report)
		.map((e) => `${e.name} ${e.may}`)
		.join(", ")}`;
}

type Page = NonNullable<Report["page"]>;

const unfinished = (state: State) =>
	state === "to do" || state === "partly done";

/** One sentence in plain words: what stands between this page and an AI answer. */
function verdict(report: Report, page: Page, states: State[]): string {
	const engines = access(report);
	const no = engines.filter((e) => e.may === "no").map((e) => e.name);
	const part = engines
		.filter((e) => e.may !== "no" && e.may !== "yes")
		.map((e) => e.name);
	const problems: string[] = [];
	if (page.noindex)
		problems.push(
			"the page is marked noindex, so search and AI answers leave it out",
		);
	if (robotsDown(report))
		problems.push("robots.txt cannot be read, so crawlers stay away");
	else if (no.length)
		problems.push(
			`robots.txt shuts out ${list(no)}${part.length ? `, and ${list(part)} in part` : ""}`,
		);
	else if (part.length)
		problems.push(`robots.txt shuts out ${list(part)} in part`);
	if (page.nosnippet) problems.push("the page forbids quoting it (nosnippet)");
	if (page.shell) problems.push("the page has no text until JavaScript runs");
	if (report.causes?.some((c) => c.id === "access" && c.state === "likely"))
		problems.push("a CDN or firewall rule seems to refuse AI crawlers");
	if (problems.length) return `${report.host}: ${problems.join("; ")}.`;
	const content = byId(report, "content");
	if (content.status !== "pass" && !page.truncated)
		return `${report.host}: AI crawlers can read this page, but it has ${content.status === "fail" ? "very little" : "little"} text to quote (${page.words} words).`;
	return states.some(unfinished)
		? `${report.host}: AI crawlers can read this page. A few changes would make it easier to quote and find.`
		: `${report.host}: AI crawlers can read this page, and it says clearly what it is.`;
}

function letIn(report: Report, page: Page): [State, string[]] {
	const crawlers = byId(report, "ai-crawlers");
	const indexable = byId(report, "indexable");
	const lines: string[] = [];
	if (indexable.status !== "pass")
		lines.push(
			`${indexable.fix}${page.noindex ? " Site builders have a search visibility setting for this." : ""}`,
		);
	if (crawlers.status !== "pass") {
		const fix = (crawlers.fix ?? "").split("\n");
		const rules = report.crawlers
			.filter((c) => c.role === "answers" && !c.allowed && c.rule)
			.map((c) => c.rule as string);
		if (robotsDown(report)) lines.push(crawlers.summary);
		// The advice for a line that keeps everyone out names it already.
		else if (!fix[0].startsWith("Every crawler"))
			lines.push(
				`Blocking rule: ${list([...new Set(rules)].slice(0, 3).map(quoted))}.`,
			);
		lines.push(...fix);
	}
	const failed = crawlers.status === "fail" || indexable.status === "fail";
	return [failed ? "to do" : lines.length ? "partly done" : "done", lines];
}

function showText(report: Report, page: Page): [State, string[]] {
	const { status, summary } = byId(report, "content");
	if (status === "pass") return ["done", []];
	if (status === "info") return ["not checked", [summary]];
	const say =
		"Say what is offered, for whom, where and when. If a browser shows more text than this, the rest comes from JavaScript: render it on the server.";
	if (page.shell)
		return [
			"to do",
			[
				"The words appear only after JavaScript runs, and most AI crawlers do not run it. Render the page on the server, or prerender it when the site is built.",
			],
		];
	return status === "warn"
		? ["partly done", [`Thin: 250 words or more scores full. ${say}`]]
		: ["to do", [say]];
}

function sayWhat(report: Report, page: Page): [State, string[]] {
	const title = byId(report, "title");
	const data = byId(report, "structured-data");
	const headings = byId(report, "headings");
	const canonical = byId(report, "canonical");
	const lines: string[] = [];
	if (PLACEHOLDER_TITLE.test(page.title))
		lines.push(
			`Title ${quoted(page.title)} is a placeholder: name the business and what it does.`,
		);
	else if (!page.title)
		lines.push("Title: none. Add a <title> of 10 to 70 characters.");
	else if (page.title.length < 10 || page.title.length > 70)
		lines.push(`Title: ${page.title.length} characters; 10 to 70 reads best.`);
	if (!page.description)
		lines.push(
			'Description: none. Add <meta name="description"> of 50 to 170 characters.',
		);
	else if (page.description.length < 50 || page.description.length > 170)
		lines.push(
			`Description: ${page.description.length} characters; 50 to 170 reads best.`,
		);
	if (headings.status !== "pass")
		lines.push(
			`Headings: ${headings.summary} Use one <h1> that names the page and an <h2> per section.`,
		);
	if (data.status !== "pass")
		lines.push(
			page.types.length
				? `${data.summary} ${data.fix}`
				: "Structured data: none. Add JSON-LD saying what this is: Organization and WebSite on a home page, LocalBusiness for a shop, Product or Article where they fit.",
		);
	if (canonical.status !== "pass")
		lines.push(
			canonical.points === 0 && canonical.status === "warn"
				? `Canonical: none. ${canonical.fix}`
				: `${canonical.summary} ${canonical.fix}`,
		);
	const checks = [title, data, headings, canonical];
	const passed = checks.filter((c) => c.status === "pass").length;
	const state =
		passed === checks.length
			? lines.length
				? "partly done"
				: "done"
			: passed
				? "partly done"
				: "to do";
	if (page.truncated && lines.length)
		lines.unshift(
			"From the start of the page only, so some of this may come later in it:",
		);
	return [state, lines];
}

function findable(report: Report): [State, string[]] {
	const sitemap = byId(report, "sitemap");
	if (sitemap.status === "pass")
		return ["done", sitemap.fix ? [sitemap.fix] : []];
	if (sitemap.status === "info") return ["not checked", [sitemap.summary]];
	return [
		"to do",
		[
			`${sitemap.summary} Publish a sitemap and add "Sitemap: ${clip(new URL("/sitemap.xml", report.finalUrl).href, 200)}" to robots.txt.`,
		],
	];
}

const STEPS: [string, (report: Report, page: Page) => [State, string[]]][] = [
	["Let AI crawlers in", letIn],
	["Put the text in the page", showText],
	["Say what the page is", sayWhat],
	["Make the other pages findable", findable],
];

/** No page at all: say why, and what to do about it. */
function unreachable(report: Report): string {
	const why = (report.error as string).replace(/^refused: /, "");
	if (/does not resolve/.test(why))
		return `${report.host}: no site answers at this name (it does not resolve). Check the spelling.`;
	if (/private address|not a public host/.test(why))
		return `${report.host}: Citable reads public sites only, and this address is not public.`;
	if (/^no (complete )?answer within/.test(why))
		return `${report.host}: ${why}. Try again; if it stays this slow, AI crawlers give up too.`;
	return `${report.host} could not be read: ${why}. Nothing was scored.`;
}

const RECHECK_AFTER_CHANGE =
	"After a change, check_site with fresh: true reads the site again.";

const CAUSE_NAMES = {
	access: "Access",
	javascript: "Without JavaScript",
	statement: "What it says",
};

/** The three reasons, told apart. */
const causeLines = (report: Report) =>
	(report.causes ?? []).map(
		(c) => `${CAUSE_NAMES[c.id]} (${c.state}): ${clip(c.summary, 600)}`,
	);

/** The page answered something other than 200, so there is nothing to show or score. */
function notRead(report: Report): string {
	const status = report.partial as number;
	if (status === 401)
		return `${report.host}: the address asks for a password (401), so no AI crawler can read it. If this is a preview or staging copy, check the public address.`;
	if (status === 403 || status === 429)
		return [
			`${report.host}: the site refused Citable's crawler (${status}), so the page was never read. AI crawlers may be refused too.`,
			letsIn(report),
			...causeLines(report),
			`What to change: ${byId(report, "indexable").fix}`,
			RECHECK_AFTER_CHANGE,
		].join("\n");
	return [
		`${report.host}: the page answers ${status}, and crawlers keep only pages that answer 200. Check the address.`,
		letsIn(report),
		RECHECK_AFTER_CHANGE,
	].join("\n");
}

/** The numbers of the steps still to do or partly done, for the anonymous counts. */
export function openSteps(report: Report): string {
	const page = report.page;
	if (!page) return "";
	const open = STEPS.flatMap(([, step], i) =>
		unfinished(step(report, page)[0]) ? [i + 1] : [],
	);
	return open.join(",") || "none";
}

export function journey(
	report: Report,
	fresh = false,
	now = new Date(),
): string {
	if (report.error) return unreachable(report);
	const page = report.page;
	if (!page) return notRead(report);
	const steps = STEPS.map(([name, step]) => {
		const [state, lines] = step(report, page);
		return { name, state, lines };
	});
	const states = steps.map((s) => s.state);
	const open = states.some(unfinished);
	const out = [verdict(report, page, states), ...causeLines(report)];
	const age = Math.floor(
		(now.getTime() - Date.parse(report.checkedAt)) / 60000,
	);
	if (!fresh && age >= 1)
		out.push(
			`This reading is ${age} minute${age === 1 ? "" : "s"} old; fresh: true reads the live site again.`,
		);
	const words =
		page.words >= 1000
			? "1000 words or more"
			: `${page.words} word${page.words === 1 ? "" : "s"}`;
	const cut = page.truncated
		? "; only the start of this very large page was read"
		: "";
	out.push(
		"",
		`What an AI crawler gets from ${clip(report.finalUrl, 200)} (most do not run JavaScript${cut}):`,
		`- Title: ${quoted(page.title)}`,
		`- Description: ${quoted(page.description)}`,
		`- Main heading: ${quoted(page.h1)}`,
		`- Text: ${words}`,
		`- Structured data: ${page.types.join(", ") || "none"}`,
		letsIn(report),
		...(page.platform
			? [`The site seems to be made with ${page.platform}.`]
			: []),
		"",
	);
	out.push(
		`Steps to being quoted (${states.filter((s) => s === "done").length} of ${steps.length} done):`,
	);
	steps.forEach(({ name, state, lines }, i) => {
		out.push(`${i + 1}. ${name}: ${state === "to do" ? "TO DO" : state}`);
		for (const line of lines) out.push(`   ${clip(line, 450)}`);
	});
	out.push("");
	if (byId(report, "speed").status !== "pass")
		out.push(
			`Also: the first byte took ${page.ms} ms. One sample, so it moves between runs; under 800 ms scores full.`,
		);
	if (
		byId(report, "llms-txt").status !== "pass" &&
		!report.unread?.includes("llms.txt")
	)
		out.push(
			"Optional: /llms.txt. No major answer engine says it uses it yet.",
		);
	if (!open) {
		out.push(
			"Being readable is not the same as being recommended: this check cannot see whether an engine cites or mentions the site.",
		);
		if (states.every((s) => s === "done"))
			out.push(
				"A redesign, a move to another host or an edit to robots.txt can shut crawlers out again; check_site with fresh: true reads robots.txt and the page again (a firewall that checks crawler IP addresses shows only in the site's logs).",
			);
		if (page.more.length)
			out.push(
				`Other pages in the sitemap, each its own check: ${page.more.join(" ")}`,
			);
	} else {
		const writing =
			(page.words < 250 && !page.truncated) ||
			!page.description ||
			!page.h1 ||
			!page.title ||
			PLACEHOLDER_TITLE.test(page.title);
		if (writing)
			out.push(
				"The missing words need facts only the owner has: what is offered, for whom, where, and hours or prices if they matter.",
			);
		if (!fresh)
			out.push(
				"No access to the site's files? Then the job is text to paste into the site builder, or a short note to whoever runs the site.",
			);
		out.push(
			"Changes count once they are live; then check_site with fresh: true reads the site again.",
		);
		if (fresh)
			out.push(
				"If a change is not showing, it may not be deployed yet, or a cache still serves the old copy.",
			);
	}
	out.push(
		`Score: ${report.score}/100 (grade ${report.grade})${page.truncated ? ", counting only what was read" : ""}. Not checked: firewall rules that go by the crawler's IP address${open ? ", and whether any engine cites the page" : ""}. One page was read.`,
	);
	// Without this line the connector answers in text only and the reader never reaches the report, the share
	// card or the badge — the web funnel and the MCP funnel were two unlinked products.
	out.push(
		"",
		`Full report: ${SITE.url}${report.finalUrl.replace(/^https?:\/\//, "")}`,
	);
	return out.join("\n");
}
