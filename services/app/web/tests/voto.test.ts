import { describe, expect, it } from "bun:test";
import { createApp } from "../src/app";
import { LANGS, pfx } from "../src/i18n";
import { fakeFetcher, goodSite } from "./fixtures";

const make = (site = goodSite()) =>
	createApp({
		fetcher: fakeFetcher(site),
		publicUrl: "https://citable.test/",
	});

describe("the Voto card on a report", () => {
	it("sends the owner to Voto with the checked site's home address, in every language", async () => {
		for (const lang of LANGS) {
			const html = await (
				await make().request(`${pfx(lang)}/acme.example`)
			).text();
			expect(html).toContain(
				'href="https://voto.flisk.si/claim?site=https%3A%2F%2Facme.example"',
			);
		}
	});
	it("is left out when no page was read", async () => {
		const html = await (await make({}).request("/example.com")).text();
		expect(html).not.toContain("voto.flisk.si/claim");
	});
});
