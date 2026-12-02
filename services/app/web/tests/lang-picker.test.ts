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
			expect(LANGS).toEqual(["en", "ko"]);
			expect(rows(html).map((r) => r[3])).toEqual(["English", "한국어"]);
		}
	});

	it("marks the current language and only that one", () => {
		const en = rows(homePage(SITE));
		expect(en.map((r) => r[4])).toEqual([true, false]);
		expect(picker(homePage(SITE))).toContain("<span>EN</span>");
		const ko = rows(homePage(SITE, false, "ko"));
		expect(ko.map((r) => r[4])).toEqual([false, true]);
		expect(picker(homePage(SITE, false, "ko"))).toContain(
			"<span>한국어</span>",
		);
	});

	it("links to the same page in the other language, or to its home page", () => {
		expect(rows(aboutPage(SITE))[1][0]).toBe("/ko/about");
		expect(rows(homePage(SITE, false, "ko"))[0][0]).toBe("/?lang=en");
		expect(rows(homePage(SITE))[1][0]).toBe("/ko");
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

	it("is closed by Escape and by a click outside, and the script is the one the CSP allows", () => {
		expect(LANG_MENU_JS).toContain('e.key==="Escape"');
		expect(LANG_MENU_JS).toContain("d.contains(e.target)");
		const hash = createHash("sha256").update(LANG_MENU_JS).digest("base64");
		expect(securityHeaders()["content-security-policy"]).toContain(
			`'sha256-${hash}'`,
		);
		expect(homePage(SITE)).toContain(`<script>${LANG_MENU_JS}</script>`);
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
