import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { createApp } from "../src/app";
import { securityHeaders } from "../src/guard";
import { LANGS } from "../src/i18n";
import { aboutPage, homePage, LANG_MENU_JS } from "../src/ui";
import { fakeFetcher, goodSite } from "./fixtures";

const SITE = "https://citable.flisk.si/";

/** The header's language pill: from its <details> to the end of the menu. */
const picker = (html: string): string => {
	const start = html.indexOf('<details class="lang">');
	expect(start).toBeGreaterThan(-1);
	return html.slice(
		start,
		html.indexOf("</details>", start) + "</details>".length,
	);
};

/** The menu rows, as [href, hreflang, lang, text, current]. */
const rows = (html: string) =>
	[
		...picker(html).matchAll(
			/<a href="([^"]*)" hreflang="(\w+)" lang="(\w+)"( aria-current="true")?>([^<]*)<\/a>/g,
		),
	].map((m) => [m[1], m[2], m[3], m[5], m[4] !== undefined]);

describe("header language pill", () => {
	it("lists exactly the languages the site serves, English first, in their own names", () => {
		for (const html of [
			homePage(SITE),
			aboutPage(SITE),
			homePage(SITE, false, "ko"),
		]) {
			expect(rows(html).map((r) => r[1])).toEqual([...LANGS]);
			expect(LANGS).toEqual(["en", "es", "it", "ko", "zh"]);
			expect(rows(html).map((r) => r[3])).toEqual([
				"English",
				"Español",
				"Italiano",
				"한국어",
				"简体中文",
			]);
		}
	});

	it("marks the current language and only that one", () => {
		const en = rows(homePage(SITE));
		expect(en.map((r) => r[4])).toEqual([true, false, false, false, false]);
		expect(picker(homePage(SITE))).toContain("<span>EN</span>");
		const ko = rows(homePage(SITE, false, "ko"));
		expect(ko.map((r) => r[4])).toEqual([false, false, false, true, false]);
		expect(picker(homePage(SITE, false, "ko"))).toContain(
			"<span>한국어</span>",
		);
	});

	it("links to the same page in the other language, or to its home page", () => {
		expect(rows(aboutPage(SITE))[3][0]).toBe("/ko/about");
		expect(rows(aboutPage(SITE))[1][0]).toBe("/es/about");
		expect(rows(homePage(SITE, false, "ko"))[0][0]).toBe("/?lang=en");
		expect(rows(homePage(SITE))[2][0]).toBe("/it");
	});

	it("is a native details and summary with an accessible name, and has no other switcher", () => {
		const html = homePage(SITE);
		expect(picker(html)).toContain('<summary aria-label="Language">');
		expect(picker(html).match(/hreflang="ko"/g)?.length).toBe(1);
		expect(html).not.toContain("switchLabel");
	});

	it("does not pick a language by the browser, in markup or script", () => {
		const html = homePage(SITE);
		expect(html).not.toContain("navigator");
		expect(html).not.toContain("Accept-Language");
		expect(LANG_MENU_JS).not.toContain("navigator");
	});

	it("the inline script is the one the CSP allows, and is on the page", () => {
		const hash = createHash("sha256").update(LANG_MENU_JS).digest("base64");
		expect(securityHeaders()["content-security-policy"]).toContain(
			`'sha256-${hash}'`,
		);
		expect(homePage(SITE)).toContain(`<script>${LANG_MENU_JS}</script>`);
	});

	describe("menu behaviour (the script run against a stub DOM)", () => {
		/** A stub document with one details.lang (with a summary and one inside node) and real listeners. */
		const stubDom = () => {
			const listeners: Record<string, Array<(e: unknown) => void>> = {};
			const inside = { id: "row" };
			const summary = {
				focused: 0,
				focus() {
					this.focused++;
				},
			};
			const details = {
				open: false,
				contains: (node: unknown) => node === inside,
				querySelector: (sel: string) => (sel === "summary" ? summary : null),
			};
			const doc = {
				querySelector: (sel: string) =>
					sel === "details.lang" ? details : null,
				addEventListener: (type: string, fn: (e: unknown) => void) => {
					if (!listeners[type]) listeners[type] = [];
					listeners[type].push(fn);
				},
			};
			new Function("document", LANG_MENU_JS)(doc);
			const fire = (type: string, event: object) => {
				for (const fn of listeners[type] ?? []) fn(event);
			};
			return { details, summary, inside, fire };
		};

		it("closes on Escape and returns focus to the summary", () => {
			const dom = stubDom();
			dom.details.open = true;
			dom.fire("keydown", { key: "Escape" });
			expect(dom.details.open).toBe(false);
			expect(dom.summary.focused).toBe(1);
		});

		it("ignores other keys and Escape while closed", () => {
			const dom = stubDom();
			dom.details.open = true;
			dom.fire("keydown", { key: "Enter" });
			expect(dom.details.open).toBe(true);
			dom.details.open = false;
			dom.fire("keydown", { key: "Escape" });
			expect(dom.summary.focused).toBe(0);
		});

		it("closes on a click outside the menu", () => {
			const dom = stubDom();
			dom.details.open = true;
			dom.fire("click", { target: {} });
			expect(dom.details.open).toBe(false);
		});

		it("stays open for a click inside it, such as on a row or the summary", () => {
			const dom = stubDom();
			dom.details.open = true;
			dom.fire("click", { target: dom.inside });
			expect(dom.details.open).toBe(true);
		});
	});

	it("keeps a clicked language for every flisk.si site, and no other click", () => {
		const clicks: Array<(e: unknown) => void> = [];
		const written: string[] = [];
		const doc = {
			querySelector: () => ({ open: false }),
			addEventListener: (type: string, fn: (e: unknown) => void) => {
				if (type === "click") clicks.push(fn);
			},
			set cookie(value: string) {
				written.push(value);
			},
		};
		new Function("document", "location", LANG_MENU_JS)(doc, {
			hostname: "citable.flisk.si",
			protocol: "https:",
		});
		const click = (row: unknown) => {
			for (const fn of clicks) fn({ target: { closest: () => row } });
		};
		click(null);
		expect(written).toEqual([]);
		click({ getAttribute: () => "ko" });
		expect(written).toEqual([
			"lang=; Path=/; Max-Age=0",
			"flisk_lang=; Path=/; Max-Age=0",
			"flisk_lang=ko; Path=/; Max-Age=31536000; SameSite=Lax; Domain=.flisk.si; Secure",
		]);
	});

	it("is served on the page itself", async () => {
		const app = createApp({
			fetcher: fakeFetcher(goodSite()),
			publicUrl: "https://citable.test/",
		});
		const html = await (await app.request("/about")).text();
		expect(picker(html)).toContain('class="lang-menu"');
	});
});

/**
 * The header must stay on one row at 420, 720, 1100 and 1568 px. Those widths were measured in headless Chrome on
 * a report page (the one with the search form, the widest header); these tests pin the CSS rules that layout
 * depends on, since bun test has no layout engine.
 */
describe("header layout at 420, 720, 1100 and 1568 px", () => {
	const reportHtml = async () => {
		const app = createApp({
			fetcher: fakeFetcher(goodSite()),
			publicUrl: "https://citable.test/",
		});
		return (await app.request("/example.com")).text();
	};

	it("never wraps the header row, and the pill cannot shrink or wrap", async () => {
		const html = await reportHtml();
		expect(html).toContain("min-height:64px;flex-wrap:nowrap");
		expect(html).not.toMatch(/header\.bar \.wrap\{[^}]*flex-wrap:wrap/);
		expect(html).toMatch(/\.lang\{[^}]*flex:none;/);
		expect(html).toMatch(/\.lang\{[^}]*white-space:nowrap/);
	});

	it("lets the search form give way instead of wrapping, and hides the nav on phones when a form is shown", async () => {
		const html = await reportHtml();
		expect(html).toContain(".bar .addr{flex:1 1 0;min-width:0;");
		expect(html).toContain(
			"@media (max-width:860px){.bar .addr .pre{display:none}}",
		);
		expect(html).toContain(".bar form+nav{display:none}");
	});
});
