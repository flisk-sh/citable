// What an AI crawler that does not run JavaScript sees in a page: the head tags, the headings, the structured data and
// how much readable text the server sent. Parsed with Bun's HTMLRewriter, a streaming parser, so a large page costs
// little memory.

export interface PageFacts {
	title: string;
	description: string;
	lang: string;
	canonical: string;
	metaRobots: string;
	/** The first few h1 headings; h1Count counts them all. */
	h1: string[];
	h1Count: number;
	h2Count: number;
	jsonLd: string[];
	og: Record<string, string>;
	/** Words of readable text outside scripts, styles and templates; counting stops after MAX_TEXT_CHARS. */
	words: number;
	scripts: number;
	/** The site builder or framework the page seems to be made with, from a fixed list. */
	platform: string;
	/** The page has the empty-by-default element that React, Vue, Next or Angular draw into. */
	mount: boolean;
}

/** How much of what a page says ends up in a report, which is kept in memory and shown on citable's own domain. */
export const MAX_TEXT = 300;
const MAX_H1 = 10;
const MAX_TYPES = 20;
/** Text read for the word count: enough for the 250-word line many times over, and a bound on CPU for large pages. */
const MAX_TEXT_CHARS = 20_000;

/** Chinese and Japanese are written without spaces, so their characters are counted instead: two make a word. */
const UNSPACED = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\u30fc]/gu;
const countWords = (text: string): number =>
	text
		.replace(UNSPACED, " ")
		.split(/\s+/)
		.filter((w) => /\p{L}|\p{N}/u.test(w)).length +
	Math.ceil((text.match(UNSPACED)?.length ?? 0) / 2);

const GENERATORS = [
	"WordPress",
	"Wix",
	"Squarespace",
	"Webflow",
	"Astro",
	"Nuxt",
];
const ASSET_HINTS: [string, string][] = [
	["/wp-content/", "WordPress"],
	["cdn.shopify.com", "Shopify"],
	["wixstatic.com", "Wix"],
	["squarespace.com", "Squarespace"],
	["website-files.com", "Webflow"],
	["/_next/", "Next.js"],
	["/_nuxt/", "Nuxt"],
	["/_astro/", "Astro"],
	["/_app/immutable/", "SvelteKit"],
];

/**
 * Text a site controls, made safe to put in a report: control characters become spaces, and characters nobody can see
 * (zero-width, bidi, variation selectors, Unicode tags) are dropped, so nothing hidden rides along to a model.
 */
export const plain = (s: string) =>
	s
		.replace(/\p{Default_Ignorable_Code_Point}|\p{Cf}|\p{Co}/gu, "")
		.replace(/[\p{Cc}\s]+/gu, " ")
		.trim();

/** `s` cut to `max` characters, marked with an ellipsis when it was longer. */
export const clip = (s: string, max = MAX_TEXT) =>
	s.length > max ? `${s.slice(0, max - 1)}…` : s;

// Scripts are skipped by their own handler: an element keeps only one end-tag handler, so two would overwrite each other.
const SKIPPED = "style, noscript, template, svg";

const OPENER = /<!--|<(script|style)\b([^<>]*)>/gi;
const CLOSERS: Record<string, RegExp> = {
	// Browsers also end a comment at "--!>".
	"": /--!?>/g,
	script: /<\/script[^<>]*>/gi,
	style: /<\/style[^<>]*>/gi,
};

/**
 * The page without its comments and without what is inside inline scripts and styles, none of which a crawler reads as
 * text. Site builders put hundreds of KB of it before the words, so a large page goes through this before the cap on
 * what gets parsed. JSON-LD stays. One pass: as in a browser, an unclosed script or comment takes the rest.
 */
export function withoutInlineCode(html: string): string {
	const kept: string[] = [];
	let from = 0;
	OPENER.lastIndex = 0;
	for (let m = OPENER.exec(html); m; m = OPENER.exec(html)) {
		const [open, tag = "", attributes = ""] = m;
		if (attributes.endsWith("/")) continue;
		const closer = CLOSERS[tag.toLowerCase()] as RegExp;
		// "<!-->" is a whole comment, so the search for its end starts inside the opener.
		closer.lastIndex = m.index + (tag ? open.length : 2);
		const close = closer.exec(html);
		const end = close ? closer.lastIndex : html.length;
		OPENER.lastIndex = end;
		// JSON-LD is read, and a script with a src has nothing inside: both stay whole.
		const empty = tag && (close?.index ?? end) === m.index + open.length;
		if (empty || /ld\+json/i.test(attributes)) continue;
		kept.push(html.slice(from, m.index), tag ? `<${tag}></${tag}>` : "");
		from = end;
	}
	kept.push(html.slice(from));
	return kept.join("");
}

export async function readPage(html: string): Promise<PageFacts> {
	const facts: PageFacts = {
		title: "",
		description: "",
		lang: "",
		canonical: "",
		metaRobots: "",
		h1: [],
		h1Count: 0,
		h2Count: 0,
		jsonLd: [],
		og: {},
		words: 0,
		scripts: 0,
		platform: "",
		mount: false,
	};
	let skip = 0;
	let inTitle = false;
	let titleDone = false;
	let h1Depth = 0;
	let h1Text = "";
	let ld: string | undefined;
	const text: string[] = [];
	let chars = 0;
	const hint = (address: string | null) => {
		if (facts.platform || !address) return;
		facts.platform =
			ASSET_HINTS.find(([part]) => address.includes(part))?.[1] ?? "";
	};

	const rewriter = new HTMLRewriter()
		.on("html", {
			element(e) {
				facts.lang ||= e.getAttribute("lang") ?? "";
			},
		})
		.on("title", {
			element(e) {
				if (titleDone || skip > 0) return;
				inTitle = true;
				e.onEndTag(() => {
					inTitle = false;
					titleDone = true;
				});
			},
			text(t) {
				if (inTitle) facts.title += t.text;
			},
		})
		.on("meta", {
			element(e) {
				const name = (e.getAttribute("name") ?? "").toLowerCase();
				const property = (e.getAttribute("property") ?? "").toLowerCase();
				const content = e.getAttribute("content") ?? "";
				if (name === "description" && !facts.description)
					facts.description = content;
				if (name === "robots")
					facts.metaRobots = [facts.metaRobots, content]
						.filter(Boolean)
						.join(", ");
				if (property.startsWith("og:") && !(property in facts.og))
					facts.og[property] = content;
				if (name === "generator")
					facts.platform =
						GENERATORS.find((g) => content.startsWith(g)) ?? facts.platform;
			},
		})
		.on("link", {
			element(e) {
				hint(e.getAttribute("href"));
				const rel = (e.getAttribute("rel") ?? "").toLowerCase().split(/\s+/);
				if (rel.includes("canonical") && !facts.canonical)
					facts.canonical = e.getAttribute("href") ?? "";
			},
		})
		.on("h1", {
			element(e) {
				h1Depth++;
				e.onEndTag(() => {
					h1Depth--;
					if (h1Depth === 0) {
						facts.h1Count++;
						if (facts.h1.length < MAX_H1)
							facts.h1.push(h1Text.replace(/\s+/g, " ").trim());
						h1Text = "";
					}
				});
			},
		})
		.on("h2", {
			element() {
				facts.h2Count++;
			},
		})
		.on("script", {
			element(e) {
				facts.scripts++;
				skip++;
				hint(e.getAttribute("src"));
				const isLd =
					(e.getAttribute("type") ?? "").toLowerCase() ===
					"application/ld+json";
				if (isLd) ld = "";
				e.onEndTag(() => {
					skip--;
					if (isLd && ld !== undefined) facts.jsonLd.push(ld);
					ld = undefined;
				});
			},
			text(t) {
				if (ld !== undefined) ld += t.text;
			},
		})
		.on("#root, #app, #__next, #__nuxt, #___gatsby, app-root", {
			element() {
				facts.mount = true;
			},
		})
		.on(SKIPPED, {
			element(e) {
				skip++;
				e.onEndTag(() => {
					skip--;
				});
			},
		})
		.onDocument({
			text(t) {
				if (skip > 0 || inTitle) return;
				if (h1Depth > 0) h1Text += t.text;
				if (chars >= MAX_TEXT_CHARS) return;
				// Indentation does not count against the budget, or a neatly indented page would look thin.
				chars += t.text.trim().length;
				// A text node can arrive in several chunks, split anywhere: a space only where the node ends.
				text.push(t.lastInTextNode ? `${t.text} ` : t.text);
			},
		});

	await rewriter.transform(new Response(html)).text();
	// Cut before cleaning: an unclosed <title> swallows the whole document.
	const clean = (s: string) => clip(plain(decode(s.slice(0, 2000))));
	facts.title = clean(facts.title);
	facts.description = clean(facts.description);
	facts.h1 = facts.h1.map(clean);
	facts.canonical = clip(
		plain(facts.canonical.slice(0, 2100).replace(/[\t\r\n]/g, "")),
		2000,
	);
	facts.metaRobots = plain(facts.metaRobots.slice(0, 1000));
	facts.words = countWords(decode(text.join("")));
	return facts;
}

const ENTITIES: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	nbsp: " ",
};

function decode(s: string): string {
	return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
		if (code[0] === "#") {
			const n =
				code[1] === "x" || code[1] === "X"
					? Number.parseInt(code.slice(2), 16)
					: Number(code.slice(1));
			return Number.isFinite(n) && n > 0 && n < 0x110000
				? String.fromCodePoint(n)
				: whole;
		}
		return ENTITIES[code.toLowerCase()] ?? whole;
	});
}

/** The schema.org types in a page's JSON-LD blocks, and how many blocks are not valid JSON. */
export function schemaTypes(blocks: string[]): {
	types: string[];
	invalid: number;
} {
	const types = new Set<string>();
	let invalid = 0;
	const visit = (node: unknown) => {
		if (Array.isArray(node)) {
			node.forEach(visit);
			return;
		}
		if (!node || typeof node !== "object") return;
		const record = node as Record<string, unknown>;
		const type = record["@type"];
		for (const t of Array.isArray(type) ? type : [type]) {
			if (typeof t !== "string" || types.size >= MAX_TYPES) continue;
			// A type is a name. Anything with spaces or line breaks is free text from the site, not a schema.org type.
			const name = t.replace(/^(https?:\/\/schema\.org\/|schema:)/i, "");
			if (/^[A-Za-z0-9]{1,60}$/.test(name)) types.add(name);
		}
		if (record["@graph"]) visit(record["@graph"]);
	};
	for (const block of blocks) {
		try {
			visit(JSON.parse(block));
		} catch {
			invalid++;
		}
	}
	return { types: [...types], invalid };
}
