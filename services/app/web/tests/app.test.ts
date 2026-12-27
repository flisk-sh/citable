import { describe, expect, it } from "bun:test";
import { createApp } from "../src/app";
import {
	isAnthropicOutbound,
	RateLimiter,
	rateKey,
	TtlCache,
} from "../src/guard";
import type { McpPoint } from "../src/metrics";
import { fakeFetcher, goodSite } from "./fixtures";

const make = (calls: string[] = [], checksPerHour = 30) =>
	createApp({
		fetcher: fakeFetcher(goodSite(), calls),
		publicUrl: "https://citable.test/",
		checksPerHour,
	});

const rpc = (app: ReturnType<typeof make>, body: unknown) =>
	app.request("/mcp", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});

describe("pages", () => {
	it("redirects a trailing slash to the canonical no-slash path", async () => {
		const res = await make().request("/about/");
		expect(res.status).toBe(301);
		expect(res.headers.get("location")).toBe("https://citable.test/about");
	});

	it("keeps the query string on the trailing-slash redirect", async () => {
		const res = await make().request("/about/?x=1");
		expect(res.status).toBe(301);
		expect(res.headers.get("location")).toBe("https://citable.test/about?x=1");
	});

	it("keeps the Korean prefix on the trailing-slash redirect", async () => {
		const res = await make().request("/ko/about/", {
			headers: { "x-citable-lang": "ko" },
		});
		expect(res.status).toBe(301);
		expect(res.headers.get("location")).toBe("https://citable.test/ko/about");
	});

	it("leaves / and paths without a trailing slash alone", async () => {
		expect((await make().request("/")).status).toBe(200);
		expect((await make().request("/about")).status).toBe(200);
	});

	it("does not redirect a POST, which a 301 would turn into a GET", async () => {
		const res = await make().request("/about/", { method: "POST" });
		expect(res.status).not.toBe(301);
	});

	it("keeps the home page lead short", async () => {
		const html = await (await make().request("/")).text();
		const lead =
			/<p class="lede">([\s\S]*?)<\/p>/
				.exec(html)?.[1]
				.split("<")
				.map((part, i) => (i ? part.slice(part.indexOf(">") + 1) : part))
				.join("") ?? "";
		expect(lead.split(/\s+/).length).toBeLessThanOrEqual(32);
	});
	it("serves the home page with a policy that allows only the Flisk bar script", async () => {
		const res = await make().request("/");
		expect(res.status).toBe(200);
		const csp = res.headers.get("content-security-policy") ?? "";
		expect(csp).toContain("default-src 'none'");
		expect(csp).toContain(
			"script-src 'sha256-h3ZUz807grP1Xqbt6Xe01VMBIp4UbRidmvNj+pWK174=' https://flisk.si https://flisk.sh;",
		);
		expect(csp).toContain(
			"connect-src https://flisk.si https://flisk.sh https://analytics.flisk.si;",
		);
		const html = await res.clone().text();
		expect(html).toContain(
			'<script defer data-domain="citable.flisk.si" src="https://flisk.sh/a.js"></script><script src="https://flisk.si/assets/bar.js" data-product="Citable" data-icon="citable" data-accent="#2d4cc8" data-text="Check whether AI assistants can read and cite any website." defer></script><script src="https://flisk.si/assets/footer.js" defer></script>',
		);
		expect(res.headers.get("strict-transport-security")).toContain("max-age=");
		expect(await res.text()).toContain("Can AI answers cite your site?");
	});

	it("lets the Flisk org bar load its product icons", async () => {
		const res = await make().request("/");
		const csp = res.headers.get("content-security-policy") ?? "";
		const imgSrc = csp
			.split(";")
			.map((directive) => directive.trim())
			.find((directive) => directive.startsWith("img-src"));
		expect(imgSrc).toBe("img-src 'self' https://devhunt.org https://flisk.si");
	});

	it("shows the DevHunt badge in the footer and lets its image load", async () => {
		const res = await make().request("/");
		const html = await res.text();
		const footer = html.slice(
			html.indexOf("<footer"),
			html.indexOf("</footer>"),
		);
		expect(footer).toContain(
			'<a href="https://devhunt.org/tool/citable" target="_blank" rel="noopener" title="Citable on DevHunt"><img src="https://devhunt.org/badge/citable.svg" alt="Citable - Featured on DevHunt" width="220" height="54" loading="lazy"></a>',
		);
		expect(res.headers.get("content-security-policy")).toContain(
			"img-src 'self' https://devhunt.org https://flisk.si;",
		);
	});

	it("does not autoplay the home page demo video", async () => {
		const res = await make().request("/");
		const html = await res.text();
		const videoMatch = html.match(/<video\b[^>]*>/);
		expect(videoMatch).not.toBeNull();
		const videoTag = videoMatch?.[0] ?? "";
		expect(videoTag).not.toMatch(/\bautoplay\b/);
		expect(videoTag).toContain('preload="none"');
		expect(videoTag).toContain('poster="/demo.jpg"');
	});

	it("sends the form to the report address", async () => {
		const res = await make().request(
			"/check?url=https%3A%2F%2FAcme.example%2Fpricing",
		);
		expect(res.status).toBe(303);
		expect(res.headers.get("location")).toBe("/acme.example/pricing");
	});

	it("keeps links and redirects under the prefix a proxy stripped", async () => {
		const app = createApp({ fetcher: fakeFetcher(goodSite()) });
		const headers = { "x-forwarded-prefix": "/api/web" };
		const html = await (
			await app.request("http://api.citable.localhost/", { headers })
		).text();
		expect(html).toContain('action="/api/web/check"');
		expect(html).toContain('href="/api/web/flisk.sh"');
		const res = await app.request(
			"http://api.citable.localhost/check?url=acme.example",
			{ headers },
		);
		expect(res.headers.get("location")).toBe("/api/web/acme.example");
		const evil = await app.request(
			"http://api.citable.localhost/check?url=acme.example",
			{ headers: { "x-forwarded-prefix": "//evil.example" } },
		);
		expect(evil.headers.get("location")).toBe("/acme.example");
	});

	it("redirects other spellings of an address to one page", async () => {
		const res = await make().request("/https://acme.example/");
		expect(res.status).toBe(301);
		expect(res.headers.get("location")).toBe("/acme.example");
	});

	it("renders a report and serves the second view from memory", async () => {
		const calls: string[] = [];
		const app = make(calls);
		const res = await app.request("/acme.example");
		expect(res.status).toBe(200);
		const html = await res.text();
		expect(html).toContain("acme.example");
		expect(html).toContain("100<small>/100");
		// A passing report is the best outcome, so it gets its own next step, not none: keep it, re-check it.
		expect(html).toContain("Nothing to fix");
		expect(html).toContain("claude.ai/directory/connectors/ai-search-checker");
		const fetched = calls.length;
		await app.request("/acme.example");
		expect(calls.length).toBe(fetched);
	});

	it.each([
		"/manifest.webmanifest",
		"/nope.txt",
		"/nope.json",
		"/nope.png",
		"/nope.svg",
		"/nope.js",
		"/nope.css",
		"/nope.html",
		"/nope.xml",
		"/nope.ico",
	])("does not treat the static-file path %s as a site", async (path) => {
		const calls: string[] = [];
		const response = await make(calls).request(path);
		expect(response.status).toBe(404);
		expect(calls).toEqual([]);
	});

	it("renders an unreachable domain as a report, not a server error", async () => {
		const error = "could not resolve example.invalid";
		const app = createApp({
			fetcher: fakeFetcher({
				"https://example.invalid/": { status: 0, error },
			}),
		});
		const response = await app.request("/example.invalid");
		expect(response.status).toBe(200);
		expect(await response.text()).toContain(
			`Could not read the page: ${error}.`,
		);
	});

	it("says what each fix is worth, and the total", async () => {
		const site = goodSite();
		delete site["https://acme.example/llms.txt"];
		const html = await (
			await createApp({ fetcher: fakeFetcher(site) }).request("/acme.example")
		).text();
		expect(html).toContain("1 thing to fix, worth up to 5 points");
		expect(html).toContain('<span class="gain">+5</span>');
		expect(html).toContain("Fix first · 1");
	});

	it("draws the page as a crawler receives it, with a mark that leads to each fix", async () => {
		const site = goodSite();
		delete site["https://acme.example/llms.txt"];
		const html = await (
			await createApp({ fetcher: fakeFetcher(site) }).request("/acme.example")
		).text();
		expect(html).toContain("Your page, as an AI crawler receives it");
		expect(html).toContain(
			'<a class="mk" href="#fix-1" aria-label="See fix 1">1</a>',
		);
		expect(html).toContain('<li id="fix-1">');
		expect(html).toContain("One fix would take it to <b>100</b>.");
	});

	it("says inside the drawing that a page refused to answer", async () => {
		const site = goodSite();
		site["https://acme.example/"] = {
			...site["https://acme.example/"],
			status: 403,
		};
		const html = await (
			await createApp({ fetcher: fakeFetcher(site) }).request("/acme.example")
		).text();
		expect(html).toContain(
			'<p class="noanswer">Partial report: the page answered 403',
		);
		expect(html).not.toContain('class="snip"');
	});

	it("offers share links for the score on each network", async () => {
		const html = await (await make([]).request("/acme.example")).text();
		expect(html).toContain("Share this score");
		for (const host of [
			"https://x.com/intent/post?text=",
			"https://bsky.app/intent/compose?text=",
			"https://www.threads.net/intent/post?text=",
			"https://www.linkedin.com/sharing/share-offsite/?url=",
			"https://www.facebook.com/sharer/sharer.php?u=",
			"https://www.reddit.com/submit?url=",
			"https://news.ycombinator.com/submitlink?u=",
			"mailto:?subject=",
		]) {
			expect(html).toContain(host);
		}
		expect(html).toContain(encodeURIComponent("acme.example scores 100/100"));
	});

	it("escapes what the site sends", async () => {
		const site = goodSite();
		site["https://acme.example/"] = {
			status: 200,
			body: "<title>&lt;script&gt;alert(1)&lt;/script&gt; title here</title>",
		};
		const app = createApp({ fetcher: fakeFetcher(site) });
		const html = await (await app.request("/acme.example")).text();
		expect(html).not.toContain("<script>alert(1)");
		expect(html).toContain("&lt;script&gt;alert(1)");
	});

	it("keeps what a site sends short, and reports other than the examples out of search", async () => {
		const long = "B".repeat(50_000);
		const site = goodSite();
		site["https://acme.example/"] = {
			status: 200,
			headers: { "content-type": "text/html" },
			body: `<title>${long}</title><meta name="description" content="${long}"><link rel="canonical" href="http://[${long}">${"<h1>x</h1>".repeat(5000)}`,
		};
		const app = createApp({ fetcher: fakeFetcher(site) });
		const res = await app.request("/acme.example");
		const html = await res.text();
		// What the site controls, without the stylesheet every page carries.
		expect(html.replace(/<style>[\s\S]*?<\/style>/, "").length).toBeLessThan(
			40_000,
		);
		expect(html).toContain("5000 h1 headings");
		expect(html).toContain('<meta name="robots" content="noindex">');
		const json = await (
			await app.request("/api/check?url=acme.example")
		).text();
		expect(json.length).toBeLessThan(20_000);
		const example = await (
			await createApp({
				fetcher: fakeFetcher(goodSite("https://flisk.sh")),
			}).request("/flisk.sh")
		).text();
		expect(example).toContain('content="index,follow');
	});

	it("limits new checks per client, not cached views", async () => {
		const app = make([], 1);
		expect((await app.request("/acme.example")).status).toBe(200);
		expect((await app.request("/acme.example")).status).toBe(200);
		expect((await app.request("/acme.example/other")).status).toBe(429);
	});

	it("reports a rate-limited recheck instead of redirecting to the earlier score", async () => {
		const calls: string[] = [];
		const app = make(calls, 1);
		expect((await app.request("/acme.example")).status).toBe(200);
		const initialCalls = calls.length;
		const retry = await app.request("/acme.example?fresh=1");
		expect(retry.status).toBe(429);
		expect(retry.headers.get("cache-control")).toBe("no-store");
		expect(await retry.text()).toContain("Too many checks");
		expect((await app.request("/acme.example")).status).toBe(200);
		expect(calls).toHaveLength(initialCalls);
	});

	it("shows an unsuccessful recheck even when a previous check is cached", async () => {
		const responses = goodSite();
		const target = "https://acme.example/";
		const calls: string[] = [];
		const app = createApp({ fetcher: fakeFetcher(responses, calls) });
		expect((await app.request("/acme.example")).status).toBe(200);

		responses[target] = { status: 0, error: "fixture could not connect" };
		const retry = await app.request("/acme.example?fresh=1");
		expect(retry.status).toBe(200);
		expect(retry.headers.get("cache-control")).toBe("no-store");
		expect(await retry.text()).toContain("fixture could not connect");
		expect(calls.filter((url) => url === target)).toHaveLength(2);

		const cached = await app.request("/acme.example");
		expect(await cached.text()).toContain('class="score"');
		expect(calls.filter((url) => url === target)).toHaveLength(2);
	});

	it("renders a recheck with an unread file without starting a second check", async () => {
		const responses = goodSite();
		const target = "https://acme.example/";
		responses[`${target}robots.txt`] = { status: 0, error: "fixture timeout" };
		const calls: string[] = [];
		const app = createApp({ fetcher: fakeFetcher(responses, calls) });

		const retry = await app.request("/acme.example?fresh=1");
		expect(retry.status).toBe(200);
		expect(retry.headers.get("cache-control")).toBe("no-store");
		expect(await retry.text()).toContain("robots.txt answered nothing");
		expect(calls.filter((url) => url === target)).toHaveLength(1);
	});

	it("keeps the target query on recheck and returns to the canonical report on success", async () => {
		const responses = goodSite();
		const target = "https://acme.example/?view=compact&tag=one&tag=two";
		responses[target] = responses["https://acme.example/"];
		const calls: string[] = [];
		const app = createApp({ fetcher: fakeFetcher(responses, calls) });
		const page = "/acme.example?view=compact&tag=one&tag=two";
		const original = await app.request(page);
		expect(await original.text()).toContain(
			'href="?view=compact&amp;tag=one&amp;tag=two&amp;fresh=1"',
		);
		const retry = await app.request(`${page}&fresh=1`);
		expect(retry.status).toBe(303);
		expect(retry.headers.get("location")).toBe(page);
		expect((await app.request(page)).status).toBe(200);
		expect(calls.filter((url) => url === target)).toHaveLength(2);
	});

	it("serves the JSON report and the badge", async () => {
		const app = make();
		const json = (await (
			await app.request("/api/check?url=acme.example")
		).json()) as { score: number };
		expect(json.score).toBe(100);
		const svg = await app.request("/badge/acme.example.svg");
		expect(svg.headers.get("content-type")).toContain("image/svg+xml");
		expect(await svg.text()).toContain("100/100");
	});

	it("answers a broken percent escape with the home page, not an error", async () => {
		const res = await make().request("/%E0%A4%A");
		expect(res.status).toBe(404);
		expect(await res.text()).toContain("Can AI answers cite your site?");
	});

	it("counts an IPv6 client by its /64", async () => {
		const app = createApp({
			fetcher: fakeFetcher(goodSite()),
			proxy: "last-forwarded",
			checksPerHour: 1,
		});
		const from = (ip: string, path: string) =>
			app.request(path, { headers: { "x-forwarded-for": ip } });
		expect((await from("2001:db8:1:2::a", "/acme.example")).status).toBe(200);
		expect((await from("2001:db8:1:2::b", "/acme.example/x")).status).toBe(429);
		expect((await from("2001:db8:1:3::a", "/acme.example/y")).status).not.toBe(
			429,
		);
	});

	it("keeps its own paths out of the checker", async () => {
		expect((await make().request("/llms.txt")).status).toBe(200);
		expect((await make().request("/badge")).status).toBe(404);
	});
});

describe("MCP", () => {
	it("initializes, lists check_site and runs it", async () => {
		const app = make();
		const init = (await (
			await rpc(app, {
				jsonrpc: "2.0",
				id: 1,
				method: "initialize",
				params: { protocolVersion: "2025-03-26" },
			})
		).json()) as {
			result: { protocolVersion: string };
		};
		expect(init.result.protocolVersion).toBe("2025-03-26");
		expect(
			(await rpc(app, { jsonrpc: "2.0", method: "notifications/initialized" }))
				.status,
		).toBe(202);
		const list = (await (
			await rpc(app, { jsonrpc: "2.0", id: 2, method: "tools/list" })
		).json()) as {
			result: { tools: { name: string; annotations: { title: string } }[] };
		};
		expect(list.result.tools.map((t) => t.name)).toEqual(["check_site"]);
		expect(list.result.tools[0].annotations.title).toBe(
			"Get a site found by AI",
		);
		const call = (await (
			await rpc(app, {
				jsonrpc: "2.0",
				id: 3,
				method: "tools/call",
				params: { name: "check_site", arguments: { url: "acme.example" } },
			})
		).json()) as { result: { content: { text: string }[]; isError: boolean } };
		expect(call.result.isError).toBe(false);
		expect(call.result.content[0].text).toContain("100/100");
	});

	it("answers the list methods it does not advertise with empty lists", async () => {
		const app = make();
		// Clients and catalogue health checks ask anyway; -32601 reads as a broken server.
		for (const [method, key] of [
			["prompts/list", "prompts"],
			["resources/list", "resources"],
			["logging/setLevel", undefined],
		] as const) {
			const res = await rpc(app, { jsonrpc: "2.0", id: 7, method });
			expect(res.status).toBe(200);
			const body = (await res.json()) as {
				result?: Record<string, unknown>;
				error?: unknown;
			};
			expect(body.error).toBeUndefined();
			if (key) expect(body.result?.[key]).toEqual([]);
		}
	});

	it("answers server/discover before initialize, as a catalogue calls it", async () => {
		const res = await rpc(make(), {
			jsonrpc: "2.0",
			id: "discover-1",
			method: "server/discover",
			params: {},
		});
		expect(res.status).toBe(200);
		const { result } = (await res.json()) as {
			result: {
				resultType: string;
				supportedVersions: string[];
				capabilities: { tools?: object; prompts?: object };
				instructions: string;
				_meta: Record<string, { name: string; version: string }>;
			};
		};
		expect(result.resultType).toBe("complete");
		expect(result.supportedVersions[0]).toBe("2026-07-28");
		expect(result.supportedVersions).toContain("2025-06-18");
		expect(result.capabilities.tools).toEqual({});
		// No prompts: advertising them made every client send prompts/list as well.
		expect(result.capabilities.prompts).toBeUndefined();
		expect(result._meta["io.modelcontextprotocol/serverInfo"].name).toBe(
			"citable",
		);
		expect(result.instructions).toContain("check_site");
	});

	const modern = (
		method: string,
		params: Record<string, unknown> = {},
		headers: Record<string, string> = {},
		version = "2026-07-28",
	) =>
		make().request("/mcp", {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"mcp-protocol-version": version,
				"mcp-method": method,
				...headers,
			},
			body: JSON.stringify({
				jsonrpc: "2.0",
				id: 7,
				method,
				params: {
					...params,
					_meta: {
						"io.modelcontextprotocol/protocolVersion": version,
						"io.modelcontextprotocol/clientCapabilities": {},
					},
				},
			}),
		});

	it("answers a 2026-07-28 client without a handshake and lets it keep the lists", async () => {
		for (const [method, key] of [["tools/list", "tools"]]) {
			const res = await modern(method);
			expect(res.status).toBe(200);
			const { result } = (await res.json()) as {
				result: Record<string, unknown>;
			};
			expect(result.resultType).toBe("complete");
			expect(result.ttlMs).toBe(3600000);
			expect(result.cacheScope).toBe("public");
			expect(Array.isArray(result[key])).toBe(true);
			expect(
				(result._meta as Record<string, { name: string }>)[
					"io.modelcontextprotocol/serverInfo"
				].name,
			).toBe("citable");
		}
		const call = await modern("tools/call", {
			name: "check_site",
			arguments: { url: "acme.example" },
		});
		const { result } = (await call.json()) as {
			result: { resultType: string; ttlMs?: number; isError: boolean };
		};
		expect(result.resultType).toBe("complete");
		expect(result.ttlMs).toBeUndefined();
		expect(result.isError).toBe(false);
	});

	it("takes the version from the header when a 2026-07-28 client leaves it out of the body", async () => {
		const res = await make().request("/mcp", {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"mcp-protocol-version": "2026-07-28",
			},
			body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
		});
		const { result } = (await res.json()) as {
			result: { resultType: string; ttlMs: number };
		};
		expect(result.resultType).toBe("complete");
		expect(result.ttlMs).toBe(3600000);
	});

	it("leaves the answers to older clients as they were", async () => {
		const list = (await (
			await rpc(make(), { jsonrpc: "2.0", id: 2, method: "tools/list" })
		).json()) as { result: Record<string, unknown> };
		expect(Object.keys(list.result)).toEqual(["tools"]);
		const init = (await (
			await rpc(make(), {
				jsonrpc: "2.0",
				id: 1,
				method: "initialize",
				params: { protocolVersion: "2026-07-28" },
			})
		).json()) as { result: { protocolVersion: string } };
		expect(init.result.protocolVersion).toBe("2025-06-18");
	});

	it("refuses a version it does not speak and headers that disagree with the body", async () => {
		const unknown = await modern("tools/list", {}, {}, "2099-01-01");
		expect(unknown.status).toBe(400);
		const refused = (await unknown.json()) as {
			error: { code: number; data: { supported: string[]; requested: string } };
		};
		expect(refused.error.code).toBe(-32022);
		expect(refused.error.data.requested).toBe("2099-01-01");
		expect(refused.error.data.supported).toContain("2026-07-28");

		const version = await modern(
			"tools/list",
			{},
			{ "mcp-protocol-version": "2025-06-18" },
		);
		expect(version.status).toBe(400);
		expect(
			((await version.json()) as { error: { code: number } }).error.code,
		).toBe(-32020);

		const method = await modern(
			"tools/list",
			{},
			{ "mcp-method": "tools/call" },
		);
		expect(method.status).toBe(400);
		expect(
			((await method.json()) as { error: { code: number } }).error.code,
		).toBe(-32020);
	});

	it("counts each request by method, client and status", async () => {
		const points: McpPoint[] = [];
		const app = createApp({
			fetcher: fakeFetcher(goodSite(), []),
			publicUrl: "https://citable.test/",
			mcpMetrics: (p) => points.push(p),
		});
		await app.request("/mcp", {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"x-anthropic-client": "ClaudeCode",
			},
			body: JSON.stringify({
				jsonrpc: "2.0",
				id: 1,
				method: "tools/list",
			}),
		});
		await app.request("/mcp", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: "not json",
		});
		expect(points.map((p) => [p.method, p.client, p.status])).toEqual([
			["tools/list", "ClaudeCode", 200],
			["(parse error)", "(none)", 400],
		]);
		expect(points[0].ms).toBeGreaterThanOrEqual(0);
	});

	it("answers a site it could not read as a result, not a tool error", async () => {
		const app = createApp({
			fetcher: fakeFetcher({
				"https://down.example/": { status: 0, error: "refused: no answer" },
			}),
			publicUrl: "https://citable.test/",
		});
		const call = (await (
			await rpc(app, {
				jsonrpc: "2.0",
				id: 6,
				method: "tools/call",
				params: { name: "check_site", arguments: { url: "down.example" } },
			})
		).json()) as {
			result: { isError: boolean; content: { text: string }[] };
		};
		expect(call.result.content[0].text).toContain("down.example");
		expect(call.result).not.toHaveProperty("structuredContent");
		expect(call.result.isError).toBe(false);
	});

	it("answers errors as JSON-RPC", async () => {
		const app = make();
		const bad = (await (
			await rpc(app, { jsonrpc: "2.0", id: 4, method: "nope" })
		).json()) as { error: { code: number } };
		expect(bad.error.code).toBe(-32601);
		const notUrl = (await (
			await rpc(app, {
				jsonrpc: "2.0",
				id: 5,
				method: "tools/call",
				params: { name: "check_site", arguments: { url: "localhost" } },
			})
		).json()) as { result: { isError: boolean } };
		expect(notUrl.result.isError).toBe(true);
	});
});

describe("guards", () => {
	it("counts hits per window", () => {
		let t = 0;
		const limiter = new RateLimiter(2, 1000, () => t);
		expect([
			limiter.hit("a"),
			limiter.hit("a"),
			limiter.hit("a") > 0,
			limiter.hit("b"),
		]).toEqual([0, 0, true, 0]);
		t = 1000;
		expect(limiter.hit("a")).toBe(0);
	});

	it("keys IPv4 by address and IPv6 by /64", () => {
		expect(rateKey("203.0.113.9")).toBe("203.0.113.9");
		expect(rateKey("::ffff:203.0.113.9")).toBe("203.0.113.9");
		expect(rateKey("2001:db8:0:1:aaaa::1")).toBe("2001:db8:0:1::/64");
		expect(rateKey("2001:0db8::1")).toBe("2001:db8:0:0::/64");
		expect(rateKey("2001:db8:0:1:2:3:4:5")).toBe("2001:db8:0:1::/64");
	});

	it("forgets cached entries after their time and beyond the size", () => {
		let t = 0;
		const cache = new TtlCache<number>(100, 2, () => t);
		cache.set("a", 1);
		cache.set("b", 2);
		cache.set("c", 3);
		expect(cache.get("a")).toBeUndefined();
		expect(cache.get("c")).toBe(3);
		t = 100;
		expect(cache.get("c")).toBeUndefined();
	});
});

describe("public page caching", () => {
	it("lets a shared cache keep only the two pages that are the same for everyone", async () => {
		for (const path of ["/ko", "/ko/about"]) {
			const response = await make().request(path);
			expect(response.status).toBe(200);
			expect(response.headers.get("cache-control")).toBe("public, max-age=300");
		}
		for (const path of ["/", "/about", "/missing/path", "/example.com"]) {
			const response = await make().request(path);
			expect(response.headers.get("cache-control") ?? "").not.toContain(
				"public",
			);
		}
	});
});

describe("refused API targets", () => {
	it.each([
		["127.0.0.1", "refused: the host is a private address"],

		["down.example", "refused: no answer"],
		["private.example", "refused: the host resolves to a private address"],
	])("returns an error without a grade for %s", async (host, error) => {
		const app = createApp({
			fetcher: fakeFetcher({ ["https://" + host + "/"]: { status: 0, error } }),
		});
		const response = await app.request(
			"/api/check?url=" + encodeURIComponent(host),
		);
		expect(response.status).toBe(400);
		expect(await response.json()).toEqual({ error });
		expect(response.headers.get("access-control-allow-origin")).toBe("*");
	});
});

it("checks a site again after a failed read instead of serving the failure from cache", async () => {
	const calls: string[] = [];
	const app = createApp({
		fetcher: fakeFetcher(
			{ "https://down.example/": { status: 0, error: "refused: no answer" } },
			calls,
		),
	});
	await app.request("/api/check?url=down.example");
	const first = calls.filter((u) => u === "https://down.example/").length;
	await app.request("/api/check?url=down.example");
	const second = calls.filter((u) => u === "https://down.example/").length;
	expect(first).toBe(1);
	expect(second).toBe(2);
});

it("checks a site again when a file it reads gave no answer", async () => {
	const calls: string[] = [];
	const site = goodSite();
	site["https://acme.example/llms.txt"] = {
		status: 0,
		error: "could not connect",
	};
	const app = createApp({ fetcher: fakeFetcher(site, calls) });
	await app.request("/api/check?url=acme.example");
	await app.request("/api/check?url=acme.example");
	expect(calls.filter((u) => u === "https://acme.example/").length).toBe(2);
});

it("tells a caller what a valid address looks like", async () => {
	const response = await rpc(make(), {
		jsonrpc: "2.0",
		id: 7,
		method: "tools/call",
		params: { name: "check_site", arguments: { url: "acme" } },
	});
	const call = (await response.json()) as {
		result: { content: { text: string }[] };
	};
	expect(call.result.content[0].text).toBe(
		'"acme" is not a web address. Pass a domain or page address such as example.com or https://example.com/docs.',
	);
});

it("says a site on the caller's own machine cannot be read, without fetching", async () => {
	const calls: string[] = [];
	for (const url of ["localhost:3000", "http://127.0.0.1:5173/", "app.test"]) {
		const response = await rpc(make(calls), {
			jsonrpc: "2.0",
			id: 8,
			method: "tools/call",
			params: { name: "check_site", arguments: { url } },
		});
		const call = (await response.json()) as {
			result: { isError: boolean; content: { text: string }[] };
		};
		expect(call.result.isError).toBe(true);
		expect(call.result.content[0].text).toContain("public sites only");
	}
	expect(calls).toEqual([]);
});

it("runs one check per request, however many calls a batch holds", async () => {
	const calls: string[] = [];
	const call = (id: number, url: string) => ({
		jsonrpc: "2.0",
		id,
		method: "tools/call",
		params: { name: "check_site", arguments: { url } },
	});
	const answers = (await (
		await rpc(make(calls), [call(1, "acme.example"), call(2, "other.example")])
	).json()) as { id: number; error?: { message: string } }[];
	expect(answers[1].error?.message).toBe("Send one tools/call per request");
	expect(calls.some((u) => u.includes("other.example"))).toBe(false);
	const long = (await (
		await rpc(
			make(),
			Array.from({ length: 21 }, (_, i) => call(i, "a.example")),
		)
	).json()) as { error: { message: string } };
	expect(long.error.message).toBe("Batch too large");
});

it("counts re-checks and refused checks apart from requests", async () => {
	const points: McpPoint[] = [];
	const app = createApp({
		fetcher: fakeFetcher(goodSite()),
		checksPerHour: 1,
		mcpMetrics: (p) => points.push(p),
	});
	const call = (fresh: boolean) =>
		rpc(app, {
			jsonrpc: "2.0",
			id: 1,
			method: "tools/call",
			params: { name: "check_site", arguments: { url: "acme.example", fresh } },
		});
	await call(true);
	await call(true);
	expect(points.map((p) => p.method)).toEqual([
		"tools/call",
		"(recheck)",
		"(check)",
		"tools/call",
		"(check limited)",
		"(check)",
	]);
});

it("refuses a request body far larger than any check", async () => {
	const res = await rpc(make(), {
		jsonrpc: "2.0",
		id: 1,
		method: "ping",
		params: { pad: "x".repeat(40_000) },
	});
	expect(res.status).toBe(413);
});

it("rejects an invalid IPv6 target before fetching", async () => {
	const calls: string[] = [];
	const app = createApp({ fetcher: fakeFetcher({}, calls) });
	const response = await app.request(
		"/api/check?url=" + encodeURIComponent("[::1]"),
	);
	expect(response.status).toBe(400);
	expect(await response.json()).toEqual({
		error: "Give ?url=, for example ?url=example.com",
	});
	expect(calls).toEqual([]);
});

it("a report offers Citable Pro by email", async () => {
	const response = await createApp({
		fetcher: fakeFetcher(goodSite("https://flisk.sh")),
	}).request("/flisk.sh");
	expect(await response.text()).toContain(
		'href="mailto:hello@flisk.sh?subject=Citable%20Pro">Get Citable Pro →</a>',
	);
});

describe("MCP re-check", () => {
	it("reads the site again only when fresh is true", async () => {
		const calls: string[] = [];
		const app = createApp({ fetcher: fakeFetcher(goodSite(), calls) });
		const check = (fresh?: boolean) =>
			rpc(app, {
				jsonrpc: "2.0",
				id: 1,
				method: "tools/call",
				params: {
					name: "check_site",
					arguments: { url: "acme.example", fresh },
				},
			});
		await check();
		const first = calls.length;
		await check();
		expect(calls.length).toBe(first);
		await check(true);
		expect(calls.length).toBeGreaterThan(first);
	});
});

describe("claude.ai connector traffic", () => {
	const ANTHROPIC = "160.79.106.7";
	const OTHER = "203.0.113.9";
	const behindCloudflare = () =>
		createApp({
			fetcher: fakeFetcher({
				...goodSite(),
				...goodSite("https://other.example"),
			}),
			proxy: "cloudflare",
			checksPerHour: 1,
		});
	const send = (
		app: ReturnType<typeof make>,
		ip: string,
		method: string,
		params: object = {},
	) =>
		app.request("/mcp", {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"cf-connecting-ip": ip,
			},
			body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
		});
	const check = async (
		app: ReturnType<typeof make>,
		ip: string,
		url: string,
		fresh = false,
	) => {
		const res = await send(app, ip, "tools/call", {
			name: "check_site",
			arguments: { url, fresh },
		});
		const { result } = (await res.json()) as {
			result: { isError: boolean; content: { text: string }[] };
		};
		return { isError: result.isError, text: result.content[0].text };
	};

	it("matches Anthropic's outbound ranges and nothing beside them", () => {
		for (const ip of [
			"160.79.104.0",
			"160.79.111.255",
			"153.61.208.0",
			"153.61.223.255",
		])
			expect([ip, isAnthropicOutbound(ip)]).toEqual([ip, true]);
		for (const ip of [
			"160.79.103.255",
			"160.79.112.0",
			"153.61.207.255",
			"153.61.224.0",
			"2607:6bc0::1",
			"unknown",
		])
			expect([ip, isAnthropicOutbound(ip)]).toEqual([ip, false]);
	});

	it("gets its own check allowance, while other addresses keep theirs", async () => {
		const app = behindCloudflare();
		expect((await check(app, ANTHROPIC, "acme.example")).isError).toBe(false);
		expect((await check(app, ANTHROPIC, "other.example")).isError).toBe(false);
		expect((await check(app, OTHER, "acme.example/a")).isError).toBe(false);
		const refused = await check(app, OTHER, "acme.example/b");
		expect(refused.text).toContain("Too many checks from your address.");
	});

	it("does not blame the caller's address when the shared allowance is used up", async () => {
		const app = behindCloudflare();
		for (let i = 0; i < 20; i++)
			await check(app, ANTHROPIC, `acme.example/${i}`);
		const plain = await check(app, "153.61.210.1", "acme.example/new");
		expect(plain.text).toBe(
			"Citable has reached its limit for new checks. Try again in 60 minutes.",
		);
		const fresh = await check(app, ANTHROPIC, "acme.example/0", true);
		expect(fresh.text).toEndWith(
			"Without fresh: true, a report up to an hour old is returned if there is one.",
		);
	});

	it("counts calls from mcp-front under the address it passes on, only with the right key", async () => {
		const KEY = "k".repeat(32);
		const FRONT = "198.51.100.4";
		const app = createApp({
			fetcher: fakeFetcher(goodSite()),
			proxy: "cloudflare",
			checksPerHour: 1,
			frontKey: KEY,
		});
		const viaFront = async (ip: string, path: string, key: string) => {
			const res = await app.request("/mcp?front=1", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					"cf-connecting-ip": FRONT,
					"x-mcp-front-key": key,
					"x-mcp-client-ip": ip,
				},
				body: JSON.stringify({
					jsonrpc: "2.0",
					id: 1,
					method: "tools/call",
					params: {
						name: "check_site",
						arguments: { url: `acme.example/${path}` },
					},
				}),
			});
			return JSON.stringify(await res.json());
		};
		const REFUSED = "Too many checks from your address.";
		expect(await viaFront(OTHER, "a", KEY)).not.toContain(REFUSED);
		expect(await viaFront(OTHER, "b", KEY)).toContain(REFUSED);
		for (const path of ["c", "d", "e"])
			expect(await viaFront(ANTHROPIC, path, KEY)).not.toContain(REFUSED);
		// A wrong key: every claimed address counts as the sender's own.
		expect(await viaFront("203.0.113.50", "f", "wrong")).not.toContain(REFUSED);
		expect(await viaFront("203.0.113.51", "g", "wrong")).toContain(REFUSED);
	});

	it("answers more messages a minute than one address may send", async () => {
		const app = behindCloudflare();
		for (const ip of [ANTHROPIC, OTHER]) {
			for (let i = 0; i < 120; i++) await send(app, ip, "ping");
		}
		expect((await send(app, ANTHROPIC, "ping")).status).toBe(200);
		expect((await send(app, OTHER, "ping")).status).toBe(429);
	});

	it("leaves the website and the API on the per-address limit", async () => {
		const app = behindCloudflare();
		const get = (path: string) =>
			app.request(path, { headers: { "cf-connecting-ip": ANTHROPIC } });
		expect((await get("/acme.example")).status).toBe(200);
		expect((await get("/api/check?url=other.example")).status).toBe(429);
	});
});

describe("check again from Claude", () => {
	const line = "After your changes are live, you can check again from Claude";

	it("is offered on a report with something to fix, without a button class", async () => {
		const site = goodSite();
		delete site["https://acme.example/llms.txt"];
		const app = createApp({ fetcher: fakeFetcher(site) });
		const html = await (await app.request("/acme.example")).text();
		expect(html).toContain(line);
		expect(html).toContain(
			`add <a href="https://claude.ai/directory/connectors/ai-search-checker" rel="noopener" target="_blank">Citable (AI Search Checker)</a>, then ask "Check acme.example again".`,
		);
	});

	it("keeps the query string of the page that was checked", async () => {
		const site = goodSite();
		delete site["https://acme.example/llms.txt"];
		site["https://acme.example/p?a=1&b=2"] = site["https://acme.example/"];
		const app = createApp({ fetcher: fakeFetcher(site) });
		const html = await (await app.request("/acme.example/p?a=1&b=2")).text();
		expect(html).toContain(
			'then ask "Check acme.example/p?a=1&amp;b=2 again".',
		);
	});

	it("is left out when there is nothing to fix", async () => {
		const html = await (await make().request("/acme.example")).text();
		expect(html).not.toContain(line);
	});
});

describe("anonymous check counts", () => {
	const run = async (url: string, fresh = false) => {
		const points: McpPoint[] = [];
		const app = createApp({
			fetcher: fakeFetcher(goodSite()),
			publicUrl: "https://citable.test/",
			mcpMetrics: (p) => points.push(p),
		});
		await rpc(app, {
			jsonrpc: "2.0",
			id: 1,
			method: "tools/call",
			params: { name: "check_site", arguments: { url, fresh } },
		});
		return points.filter((p) => p.method === "(check)");
	};

	it("records how a check ended without the address", async () => {
		const [point, ...more] = await run("acme.example", true);
		expect(more).toEqual([]);
		expect(point.check).toMatchObject({
			result: "ok",
			page: "home",
			fresh: true,
		});
		expect(point.check?.score).toMatch(/^(0-49|50-79|80-100)$/);
		expect(point.check?.open).toMatch(/^(none|[1-4](,[1-4])*)$/);
		expect(JSON.stringify(point)).not.toContain("acme");
	});

	it("says why there is no report", async () => {
		expect((await run("localhost:3000"))[0].check?.result).toBe("local");
		expect((await run("not a url"))[0].check?.result).toBe("bad-address");
	});
});
