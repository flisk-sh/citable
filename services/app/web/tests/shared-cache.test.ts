import { afterEach, describe, expect, it } from "bun:test";
import { createApp } from "../src/app";
import type { Fetcher } from "../src/net";

function stubFetcher(counter: { calls: number }): Fetcher {
	return async (url: string) => {
		counter.calls += 1;
		if (url.endsWith("/robots.txt")) {
			return {
				url,
				status: 200,
				headers: { "content-type": "text/plain" },
				body: "User-agent: *\nAllow: /\n",
				finalUrl: url,
				ms: 1,
			};
		}
		if (url.endsWith("/llms.txt")) {
			return {
				url,
				status: 200,
				headers: { "content-type": "text/plain" },
				body: "# Example\n",
				finalUrl: url,
				ms: 1,
			};
		}
		if (url.endsWith("/sitemap.xml")) {
			return {
				url,
				status: 200,
				headers: { "content-type": "application/xml" },
				body: "<urlset></urlset>",
				finalUrl: url,
				ms: 1,
			};
		}
		return {
			url,
			status: 200,
			headers: { "content-type": "text/html" },
			body: "<!doctype html><html><head><title>Example</title></head><body><h1>Hello</h1><p>World</p></body></html>",
			finalUrl: url,
			ms: 1,
		};
	};
}

function createFakeCache(): Cache {
	const store = new Map<string, Response>();
	return {
		async match(request: RequestInfo | URL) {
			const key =
				typeof request === "string"
					? request
					: request instanceof URL
						? request.href
						: request.url;
			return store.get(key)?.clone();
		},
		async put(request: RequestInfo | URL, response: Response) {
			const key =
				typeof request === "string"
					? request
					: request instanceof URL
						? request.href
						: request.url;
			store.set(key, response.clone());
		},
		async delete(request: RequestInfo | URL) {
			const key =
				typeof request === "string"
					? request
					: request instanceof URL
						? request.href
						: request.url;
			return store.delete(key);
		},
	} as Cache;
}

describe("shared cache across Worker instances", () => {
	const originalCaches = (globalThis as { caches?: unknown }).caches;

	afterEach(() => {
		if (originalCaches === undefined) {
			delete (globalThis as { caches?: unknown }).caches;
		} else {
			(globalThis as { caches?: unknown }).caches = originalCaches;
		}
	});

	it("reuses the cached report across two app instances via caches.default", async () => {
		(globalThis as unknown as { caches: { default: Cache } }).caches = {
			default: createFakeCache(),
		};
		const counter = { calls: 0 };
		const fetcher = stubFetcher(counter);

		const app1 = createApp({ fetcher });
		const res1 = await app1.request(
			"https://citable.flisk.si/api/check?url=example.com",
		);
		expect(res1.status).toBe(200);
		expect(res1.headers.get("cache-control")).toBe("public, max-age=300");
		const body1 = (await res1.json()) as { checkedAt: string };
		const callsAfterFirst = counter.calls;
		expect(callsAfterFirst).toBeGreaterThan(0);

		const app2 = createApp({ fetcher });
		const res2 = await app2.request(
			"https://citable.flisk.si/api/check?url=example.com",
		);
		expect(res2.status).toBe(200);
		expect(res2.headers.get("cache-control")).toBe("public, max-age=300");
		const body2 = (await res2.json()) as { checkedAt: string };

		expect(body2.checkedAt).toBe(body1.checkedAt);
		expect(counter.calls).toBe(callsAfterFirst);
	});

	it("bypasses the shared cache on ?fresh=1 and updates it", async () => {
		(globalThis as unknown as { caches: { default: Cache } }).caches = {
			default: createFakeCache(),
		};
		const counter = { calls: 0 };
		const fetcher = stubFetcher(counter);

		const app1 = createApp({ fetcher });
		const res1 = await app1.request(
			"https://citable.flisk.si/api/check?url=example.com",
		);
		const body1 = (await res1.json()) as { checkedAt: string };
		const callsAfterFirst = counter.calls;

		await new Promise((r) => setTimeout(r, 5));

		const app2 = createApp({ fetcher });
		const resFresh = await app2.request(
			"https://citable.flisk.si/api/check?url=example.com&fresh=1",
		);
		expect(resFresh.status).toBe(200);
		expect(resFresh.headers.get("cache-control")).toBe("no-store");
		const bodyFresh = (await resFresh.json()) as { checkedAt: string };
		expect(counter.calls).toBeGreaterThan(callsAfterFirst);
		expect(bodyFresh.checkedAt).not.toBe(body1.checkedAt);

		const callsAfterFresh = counter.calls;
		const app3 = createApp({ fetcher });
		const res3 = await app3.request(
			"https://citable.flisk.si/api/check?url=example.com",
		);
		const body3 = (await res3.json()) as { checkedAt: string };
		expect(counter.calls).toBe(callsAfterFresh);
		expect(body3.checkedAt).toBe(bodyFresh.checkedAt);
	});

	it("reads the site again when the cached report was written before this release", async () => {
		const cache = createFakeCache();
		(globalThis as unknown as { caches: { default: Cache } }).caches = {
			default: cache,
		};
		await cache.put(
			"https://example.com/",
			new Response(JSON.stringify({ url: "https://example.com/", checks: [] })),
		);
		const counter = { calls: 0 };
		const app = createApp({ fetcher: stubFetcher(counter) });
		await app.request("https://citable.flisk.si/api/check?url=example.com");
		expect(counter.calls).toBeGreaterThan(0);
	});

	it("returns cache-control: no-store on errors", async () => {
		const app = createApp();
		const missing = await app.request("https://citable.flisk.si/api/check");
		expect(missing.status).toBe(400);
		expect(missing.headers.get("cache-control")).toBe("no-store");

		const refused = await app.request(
			"https://citable.flisk.si/api/check?url=127.0.0.1",
		);
		expect(refused.status).toBe(400);
		expect(refused.headers.get("cache-control")).toBe("no-store");
	});

	it("falls back to in-memory TtlCache when Cache API is absent", async () => {
		delete (globalThis as { caches?: unknown }).caches;
		const counter = { calls: 0 };
		const app = createApp({ fetcher: stubFetcher(counter) });

		const res1 = await app.request(
			"https://citable.flisk.si/api/check?url=example.com",
		);
		expect(res1.status).toBe(200);
		const body1 = (await res1.json()) as { checkedAt: string };
		const callsAfterFirst = counter.calls;

		const res2 = await app.request(
			"https://citable.flisk.si/api/check?url=example.com",
		);
		expect(res2.status).toBe(200);
		const body2 = (await res2.json()) as { checkedAt: string };
		expect(body2.checkedAt).toBe(body1.checkedAt);
		expect(counter.calls).toBe(callsAfterFirst);
	});
});
