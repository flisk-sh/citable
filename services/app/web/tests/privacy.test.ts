import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { markdownTitle, markdownToHtml } from "../src/markdown";
import { aboutPage, privacyPage } from "../src/ui";

const md = readFileSync(
	new URL("../../../../PRIVACY.md", import.meta.url),
	"utf8",
);

describe("privacy page", () => {
	it("draws headings, lists, code and links, and escapes the rest", () => {
		const html = markdownToHtml(
			"# T\n\n## H\n\nA `b` <i> [x](https://e.com/)\n\n- one\n- two\n",
		);
		expect(html).toContain("<h2>H</h2>");
		expect(html).toContain("<code>b</code>");
		expect(html).toContain("&lt;i&gt;");
		expect(html).toContain('<a href="https://e.com/" rel="noopener">x</a>');
		expect(html).toContain("<ul><li>one</li><li>two</li></ul>");
		expect(html).not.toContain("<h1>");
	});

	it("is built from PRIVACY.md and carries its facts", () => {
		const page = privacyPage(
			"https://citable.flisk.si/",
			markdownTitle(md),
			markdownToHtml(md),
		);
		expect(page).toContain("<h1>Privacy at citable.flisk.si</h1>");
		expect(page).toContain("<code>lang</code>");
		expect(page).toContain("citable_mcp");
		// There is no Korean page: no alternate, and the menu does not link to /ko/privacy.
		expect(page).not.toContain("/ko/privacy");
		expect(page).not.toContain('hreflang="ko" href');
	});

	it("is linked from every footer with the Flisk terms", () => {
		const page = aboutPage("https://citable.flisk.si/");
		expect(page).toContain('href="/privacy"');
		expect(page).toContain('href="https://flisk.si/terms/"');
	});
});
