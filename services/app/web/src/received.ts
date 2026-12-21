// The visitor's own page as an answer engine's crawler receives it: the title, the address, the description, the
// heading and the count of words, with a numbered mark wherever something is missing. A mark leads to its fix.
import type { CrawlerVerdict, PageSummary } from "./checks";
import { COPY, checkTitle, type Lang } from "./i18n";
import { esc } from "./seo";

/** The number of the fix a check has in the list below the drawing; a check without one has nothing to fix. */
export type Marks = Record<string, number>;

export interface Received {
	address: string;
	page?: Pick<PageSummary, "title" | "description" | "h1" | "words">;
	/** The page's status when it was not 200: there is nothing to draw then, only that. */
	status?: number;
	crawlers: Pick<CrawlerVerdict, "token" | "owner" | "allowed">[];
	marks: Marks;
	/** The title check found fault with the description alone. */
	descriptionAtFault?: boolean;
}

/** What a crawler looks for besides the text, in the order a visitor would check them. */
const EXTRAS: [id: string, title: string][] = [
	["indexable", "The page can be indexed and quoted"],
	["structured-data", "Structured data (schema.org)"],
	["canonical", "Canonical address"],
	["sitemap", "Sitemap"],
	["llms-txt", "llms.txt"],
	["speed", "Response time"],
];

const clip = (s: string, max: number) =>
	s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;

/** `linked` is false for the sample on the home page, which has no list of fixes to lead to. */
export function received(r: Received, lang: Lang, linked = true): string {
	const t = COPY[lang];
	const mark = (id: string) => {
		const n = r.marks[id];
		if (!n) return "";
		return linked
			? `<a class="mk" href="#fix-${n}" aria-label="${esc(t.seeFix(n))}">${n}</a>`
			: `<span class="mk">${n}</span>`;
	};
	const field = (id: string, name: string, text: string, max: number) =>
		`<div class="f ${name}${text ? "" : " gap"}${r.marks[id] ? " hit" : ""}"><span>${text ? esc(clip(text, max)) : t.missing[name as "title" | "description" | "h1"]}</span>`;
	const p = r.page;
	// The title and the description are one check: its mark sits on the one that is missing or named in the finding.
	const onDescription =
		p !== undefined &&
		p.title !== "" &&
		(!p.description || r.descriptionAtFault === true);
	const words = p
		? `<div class="f words${r.marks.content ? " hit" : ""}"><span>${t.wordsReceived(p.words)}</span>${mark("content")}</div>`
		: "";
	const text = p
		? `<div class="snip"><p class="from">${esc(clip(r.address, 90))}</p>
${field(onDescription ? "" : "title", "title", p.title, 90)}${onDescription ? "" : mark("title")}</div>
${field(onDescription ? "title" : "", "description", p.description, 190)}${onDescription ? mark("title") : ""}</div></div>
<div class="text">${field("headings", "h1", p.h1, 90)}${mark("headings")}</div>${words}</div>
<ul class="extras">${EXTRAS.map(([id, title]) => `<li class="${r.marks[id] ? "hit" : "ok"}"><span>${esc(checkTitle(lang, title))}</span>${mark(id) || '<i aria-hidden="true">✓</i>'}</li>`).join("")}</ul>`
		: r.status
			? `<p class="noanswer">${esc(t.partial(String(r.status)))}</p>`
			: "";
	const open = r.crawlers.filter((c) => c.allowed).length;
	const bots = r.crawlers.length
		? `<div class="bots"><p><b>${t.answerEngines}</b> ${t.allowedOf(open, r.crawlers.length)}${mark("ai-crawlers")}</p><ul>${r.crawlers.map((c) => `<li class="${c.allowed ? "ok" : "no"}" title="${esc(c.owner)}"><i aria-hidden="true">${c.allowed ? "✓" : "✕"}</i>${esc(c.token)}<span class="sr"> ${c.allowed ? t.allowed : t.blocked}</span></li>`).join("")}</ul></div>`
		: "";
	return `<figure class="received"><figcaption>${linked ? t.receivedTitle : t.sampleLabel}</figcaption>${text}${bots}</figure>`;
}
