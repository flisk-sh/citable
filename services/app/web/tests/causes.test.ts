import { describe, expect, it } from "bun:test";
import { checkSite } from "../src/checks";
import { journey } from "../src/journey";
import type { Fetcher } from "../src/net";
import { reportPage } from "../src/ui";
import { fakeFetcher, firewall, goodSite, SPA_PAGE } from "./fixtures";

const target = new URL("https://acme.example/");
const check = (fetcher: Fetcher) => checkSite(target, fetcher);
const causes = async (fetcher: Fetcher) =>
	Object.fromEntries(
		((await check(fetcher)).causes ?? []).map((c) => [c.id, c]),
	);

describe("causes", () => {
	it("finds nothing in the way on a good site and asks no browser", async () => {
		const agents: string[] = [];
		const base = fakeFetcher(goodSite());
		const got = await causes((url, options) => {
			if (options?.userAgent) agents.push(options.userAgent);
			return base(url, options);
		});
		expect(got.access.state).toBe("clear");
		expect(got.javascript.state).toBe("clear");
		expect(got.statement.state).toBe("yours");
		expect(agents).toHaveLength(3);
		expect(agents.every((a) => a.includes("citable.flisk.si"))).toBe(true);
	});

	it("tells a firewall that refuses AI crawlers while a browser passes from the other causes", async () => {
		const fetcher = firewall(fakeFetcher(goodSite()), /OAI-SearchBot/);
		const report = await check(fetcher);
		const [access, javascript] = report.causes ?? [];
		expect(access.state).toBe("likely");
		expect(access.summary).toContain("OAI-SearchBot 403");
		expect(javascript.state).toBe("clear");
		expect(report.score).toBe(100);
		expect(journey(report)).toContain("seems to refuse AI crawlers");
		expect(reportPage(report, "https://citable.flisk.si/")).toContain("Likely");
	});

	it("does not blame a crawler rule when the browser is refused too", async () => {
		const got = await causes(
			firewall(fakeFetcher(goodSite()), /OAI-SearchBot|Chrome/),
		);
		expect(got.access.state).toBe("unknown");
	});

	it("says a browser passes when Citable itself is refused", async () => {
		const got = await causes(
			firewall(fakeFetcher(goodSite()), /^CitableBot|compatible/),
		);
		expect(got.access.state).toBe("found");
		expect(got.access.summary).toContain("browser's got 200");
		expect(got.javascript.state).toBe("unknown");
	});

	it("does not call AI crawlers blocked when only Citable is", async () => {
		const got = await causes(firewall(fakeFetcher(goodSite()), /^CitableBot/));
		expect(got.access.state).toBe("clear");
	});

	it("is not sure when a crawler request fails", async () => {
		const base = fakeFetcher(goodSite());
		const got = await causes(async (url, options) => {
			const answer = await base(url, options);
			return options?.userAgent?.includes("PerplexityBot")
				? { ...answer, status: 500 }
				: answer;
		});
		expect(got.access.state).toBe("unknown");
	});

	it("finds content that only JavaScript draws, and a page that does not say what it is", async () => {
		const got = await causes(
			fakeFetcher({
				...goodSite(),
				"https://acme.example/": { status: 200, body: SPA_PAGE },
			}),
		);
		expect(got.access.state).toBe("clear");
		expect(got.javascript.state).toBe("found");
		expect(got.statement.state).toBe("found");
		expect(got.statement.summary).toStartWith(
			"The page has no description and no main heading,",
		);
	});

	it("does not ask as a crawler robots.txt keeps out", async () => {
		const agents: string[] = [];
		const base = fakeFetcher({
			...goodSite(),
			"https://acme.example/robots.txt": {
				status: 200,
				body: "User-agent: PerplexityBot\nDisallow: /\n",
			},
		});
		const got = await causes((url, options) => {
			if (options?.userAgent) agents.push(options.userAgent);
			return base(url, options);
		});
		expect(got.access.state).toBe("found");
		expect(agents.some((a) => a.includes("PerplexityBot"))).toBe(false);
	});
});
