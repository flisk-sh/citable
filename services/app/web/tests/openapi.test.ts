// public/openapi.json is a file, so Cloudflare serves it without running the Worker. These tests keep it true: the answers of the code
// have the shape it names (flisk-sh/platform ADR 0022).
import { expect, test } from "bun:test";
import { createApp } from "../src/app";
import { CHECKS_A_DAY } from "../src/daily";
import { doc, expectDescribed } from "./described";
import { fakeFetcher, goodSite, SPA_PAGE } from "./fixtures";

const site = {
	...goodSite(),
	"https://spa.example/": { status: 200, body: SPA_PAGE },
	"https://part.example/": { status: 200, body: SPA_PAGE },
	"https://part.example/robots.txt": {
		status: 200,
		body: "User-agent: PerplexityBot\nDisallow: /\n",
	},
	"https://down.example/": { status: 0, error: "no answer within 10 s" },
	"https://down.example/robots.txt": { status: 0, error: "no answer" },
};
const check = "/api/check";

test("every answer of a check is described", async () => {
	let wait = 0;
	const app = createApp({
		fetcher: fakeFetcher(site),
		publicUrl: "https://citable.test/",
		checksPerHour: 7,
		dayWait: async () => wait,
	});
	const get = (url: string) => app.request(`${check}?url=${url}`);
	const good = await expectDescribed(await get("acme.example"), check, 200);
	expect(good.page.h1).toBe("Invoices that pay themselves");
	await expectDescribed(await get("spa.example"), check, 200);
	// Points can be a fraction: a part of the crawlers may read the page.
	await expectDescribed(await get("part.example"), check, 200);
	const gone = await expectDescribed(await get("gone.example"), check, 200);
	expect(gone.partial).toBe(404);
	const down = await expectDescribed(await get("down.example"), check, 200);
	expect(down.error).toContain("no answer");
	await expectDescribed(await get(""), check, 400);

	wait = 90;
	const full = await get("new.example");
	expect(full.headers.get("retry-after")).toBe("90");
	await expectDescribed(full, check, 429);
	// A report that is kept is still given.
	await expectDescribed(await get("acme.example"), check, 200);
	wait = 0;
	await get("one.example");
	const many = await get("two.example");
	expect(Number(many.headers.get("retry-after"))).toBeGreaterThan(3000);
	expect((await expectDescribed(many, check, 429)).error).toContain(
		"your address",
	);
});

test("a check that finds no free slot is described, and is not counted", async () => {
	let counted = 0;
	let finish = () => {};
	const waits = new Promise<void>((done) => {
		finish = done;
	});
	const read = fakeFetcher(site);
	const app = createApp({
		fetcher: async (...args) => {
			await waits;
			return read(...args);
		},
		maxChecks: 1,
		dayWait: async () => {
			counted++;
			return 0;
		},
	});
	const first = app.request(`${check}?url=acme.example`);
	await Bun.sleep(1);
	await expectDescribed(
		await app.request(`${check}?url=spa.example`),
		check,
		503,
	);
	finish();
	expect((await first).status).toBe(200);
	expect(counted).toBe(1);
});

test("the count is described, and so is every address of the API", async () => {
	expect(Object.keys(doc.paths)).toEqual([check, "/api/count"]);
	expect(doc.info.description).toContain(`${CHECKS_A_DAY} a day`);
	const get = (made?: number) =>
		createApp({ totalCalls: async () => made }).request("/api/count");
	await expectDescribed(await get(3), "/api/count", 200);
	await expectDescribed(await get(), "/api/count", 503);
	const llms = await (await createApp().request("/llms.txt")).text();
	expect(llms).toContain("https://citable.flisk.si/openapi.json");
});

test("an unknown API address is 404, not a page with 200", async () => {
	for (const path of ["/v1", "/v1/nothing", "/api/nothing"])
		expect([path, (await createApp().request(path)).status]).toEqual([
			path,
			404,
		]);
});
