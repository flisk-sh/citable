import { describe, expect, it } from "bun:test";
import { aboutPage, homePage } from "../src/ui";

// A visitor can type as soon as the page opens. One input a page, or the page would jump.
const focused = (html: string) => html.match(/<[^>]*\sautofocus[\s>]/g) ?? [];

describe("autofocus", () => {
	it("puts the cursor in the address box of the front page, in every language", () => {
		for (const lang of ["en", "ko"] as const) {
			const html = homePage("https://citable.flisk.si/", false, lang);
			expect(focused(html)).toHaveLength(1);
			expect(html).toMatch(/<input type="text" name="url"[^>]* autofocus>/);
		}
	});

	it("leaves the other pages alone", () => {
		expect(focused(aboutPage("https://citable.flisk.si/"))).toHaveLength(0);
	});
});
