import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { createApp } from "../src/app";
import { securityHeaders } from "../src/guard";
import { markdownTitle, markdownToHtml } from "../src/markdown";
import { aboutPage, homePage, privacyPage } from "../src/ui";
import { fakeFetcher, goodSite } from "./fixtures";

const SITE = "https://citable.flisk.si/";
const LINK =
	'<link rel="stylesheet" href="https://flisk.si/assets/fonts/flisk-sans.css?v=1"';
const md = readFileSync(
	new URL("../../../../PRIVACY.md", import.meta.url),
	"utf8",
);

const app = createApp({
	fetcher: fakeFetcher(goodSite()),
	publicUrl: SITE,
});
const served = async (path: string) => (await app.request(path)).text();

// Every page kind the Worker renders: all of them go through one layout.
const pages: Record<string, string> = {
	home: homePage(SITE),
	"home ko": homePage(SITE, false, "ko"),
	"not found": homePage(SITE, true),
	about: aboutPage(SITE),
	"about ko": aboutPage(SITE, "ko"),
	privacy: privacyPage(SITE, markdownTitle(md), markdownToHtml(md)),
	"served home": await served("/"),
	"served about": await served("/about"),
	"served report": await served("/example.com"),
	"served 404": await served("/%20bad%20address"),
};

describe("Flisk Sans", () => {
	for (const [name, html] of Object.entries(pages)) {
		it(`${name} page loads the stylesheet before its own styles and names no other font`, () => {
			expect(html).toContain(LINK);
			expect(html.indexOf(LINK)).toBeLessThan(html.indexOf("<style>"));
			expect(html).toContain('font:400 16px/1.6 "Flisk Sans",');
			expect(html).not.toMatch(/googleapis|gstatic|Inter|Mona Sans|Geist/);
		});
	}

	it("lets style-src reach flisk.si and font-src reach raw.githubusercontent.com only", () => {
		const csp = securityHeaders()["content-security-policy"];
		expect(csp).toMatch(/style-src [^;]*https:\/\/flisk\.si/);
		expect(csp).toContain("font-src https://raw.githubusercontent.com;");
		expect(csp).not.toMatch(/font-src [^;]*(flisk\.si|gstatic|'self')/);
	});

	it("says in the privacy text that GitHub receives the visitor's IP address", () => {
		expect(md).toContain("raw.githubusercontent.com");
		expect(md).toContain("GitHub receives your IP address");
	});
});
