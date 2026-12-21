import { describe, expect, it } from "bun:test";
import { type Received, received } from "../src/received";

const page = {
	address: "https://acme.example/",
	page: { title: "Acme", description: "Invoices", h1: "Acme", words: 300 },
	crawlers: [
		{ token: "OAI-SearchBot", owner: "ChatGPT search", allowed: true },
		{ token: "Claude-SearchBot", owner: "Claude search", allowed: false },
	],
	marks: {},
} satisfies Received;

describe("the page as a crawler receives it", () => {
	it("marks nothing on a clean page", () => {
		expect(received(page, "en")).not.toContain('class="mk"');
	});

	it("escapes what the site wrote", () => {
		const html = received(
			{ ...page, page: { ...page.page, title: "<script>alert(1)</script>" } },
			"en",
		);
		expect(html).not.toContain("<script>");
		expect(html).toContain("&lt;script&gt;");
	});

	it("puts the title check's mark on the part that is missing", () => {
		const html = received(
			{ ...page, page: { ...page.page, description: "" }, marks: { title: 2 } },
			"en",
		);
		expect(html).toContain('<div class="f title">');
		expect(html).toContain('<div class="f description gap hit">');
		expect(html.match(/class="mk"/g)).toHaveLength(1);
	});

	it("puts it on a description that is there but at fault", () => {
		const html = received(
			{ ...page, marks: { title: 1 }, descriptionAtFault: true },
			"en",
		);
		expect(html).toContain('<div class="f description hit">');
		expect(html).toContain('<div class="f title">');
	});

	it("says in words which crawlers are blocked", () => {
		const html = received(page, "en");
		expect(html).toContain("1 of 2 allowed");
		expect(html).toContain('Claude-SearchBot<span class="sr"> blocked</span>');
	});

	it("has no links on the sample, which has no fixes to lead to", () => {
		const html = received({ ...page, marks: { headings: 1 } }, "en", false);
		expect(html).toContain('<span class="mk">1</span>');
		expect(html).not.toContain("href=");
	});
});
