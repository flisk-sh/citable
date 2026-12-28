// Routes. Any path that is not one of Citable's own is a site to check: /example.com, /example.com/pricing.
import { Hono } from "hono";
import { ASSETS } from "./assets.generated";
import { checkSite, type Report } from "./checks";
import { dayRefusal } from "./daily";
import {
	clientIp,
	isAnthropicOutbound,
	type ProxyMode,
	RateLimiter,
	rateKey,
	Slots,
	securityHeaders,
	TtlCache,
} from "./guard";
import { LANGS, type Lang, pfx, pickLang } from "./i18n";
import { openSteps } from "./journey";
import { calledTools, handleMcp, isModern, versionError } from "./mcp";
import {
	type CheckOutcome,
	logFixedId,
	type McpMetrics,
	methodOf,
} from "./metrics";
import { type Fetcher, normalizeTarget, safeFetch } from "./net";
import { rangeResponse } from "./range";
import { ICONS, robotsTxt, securityTxt, sitemapXml, webManifest } from "./seo";
import { SERVER_CARD_PATHS, serverCardJson } from "./server-card";
import { SITE } from "./site";
import {
	aboutPage,
	badge,
	EXAMPLES,
	homePage,
	keepAsked,
	reportPage,
} from "./ui";

interface Refused {
	error: string;
	status: 429 | 503;
	/** Seconds. */
	retryAfter: number;
}

export interface AppOptions {
	fetcher?: Fetcher;
	publicUrl?: string;
	proxy?: ProxyMode;
	/** The secret shared with mcp-front; with it, that server may name the caller's real address (see clientIp). */
	frontKey?: string;
	/** New checks (not served from the cache) per client per hour. */
	checksPerHour?: number;
	/** Checks running at once, for the whole server. */
	maxChecks?: number;
	/**
	 * The how-it-works clip, served with byte ranges. The Bun server passes VIDEO from video.generated.ts; the Worker
	 * leaves it out (2 MB would not fit a Worker) and serves the same files as static assets.
	 */
	video?: Record<string, { type: string; base64: string }>;
	/** Paths served by something in front of this app (the Worker's static assets): never read as a site to check. */
	staticFiles?: string[];
	/** Where each /mcp request is counted (the Worker's Analytics Engine); without it nothing is recorded. */
	mcpMetrics?: McpMetrics;
	/** Told the name of each known tool that is called, once the request is accepted (the Worker counts them). It must not throw or be waited for. */
	onCall?: (
		tool: string,
		run: { waitUntil(p: Promise<unknown>): void },
	) => void;
	/** Seconds until everybody together may start new checks again, or 0 (daily.ts). Asked once for each new check. */
	dayWait?: () => Promise<number>;
	/** The number of MCP tool calls so far; undefined when it cannot be read. */
	totalCalls?: () => Promise<number | undefined>;
}

/** The languages with their own address. */
const OWN_ADDRESS = LANGS.filter((l) => l !== "en");

const RESERVED_NAMES = [
	"",
	...OWN_ADDRESS,
	"check",
	"about",
	"privacy",
	"badge",
	"api",
	"mcp",
	"health",
	"ready",
	"robots.txt",
	"llms.txt",
	"sitemap.xml",
	"site.webmanifest",
	".well-known",
	...Object.values(ICONS),
];

const STATIC_FILE_EXTENSIONS = new Set([
	"webmanifest",
	"txt",
	"json",
	"png",
	"svg",
	"js",
	"css",
	"html",
	"xml",
	"ico",
]);

/** Addresses of the visitor's own machine, which a server on the internet cannot read. */
const LOCAL_ADDRESS =
	/^(?:https?:\/\/)?(?:localhost|127(?:\.\d+){3}|0\.0\.0\.0|\[::1?\]|[a-z0-9.-]+\.(?:localhost|local|test))(?=[:/?#]|$)/i;

/** A check_site call is a few hundred bytes. */
const MAX_MCP_BODY = 32_000;

const cacheableReport = (result: Report) =>
	!result.error && !result.unread?.length;

/** Why a report has no scored page, as one of a few fixed words. */
function resultOf(report: Report): CheckOutcome["result"] {
	if (report.error) {
		if (/does not resolve/.test(report.error)) return "no-such-site";
		if (/private address|not a public host/.test(report.error))
			return "not-public";
		if (/no (complete )?answer within/.test(report.error)) return "timeout";
		return "unreachable";
	}
	if (report.page) return "ok";
	if (report.partial === 401) return "password";
	if (report.partial === 403 || report.partial === 429) return "refused";
	return "not-200";
}

const scoreBand = (score: number) =>
	score >= 80 ? "80-100" : score >= 50 ? "50-79" : "0-49";

export function createApp(options: AppOptions = {}) {
	const fetcher = options.fetcher ?? safeFetch;
	const video = options.video ?? {};
	const RESERVED = new Set([
		...RESERVED_NAMES,
		...Object.keys(video),
		...(options.staticFiles ?? []),
	]);
	const proxy = options.proxy ?? "none";
	const cache = new TtlCache<Report>(60 * 60 * 1000, 2000);
	const sharedCache = () =>
		(globalThis as { caches?: { default?: Cache } }).caches?.default;
	const inFlight = new Map<string, Promise<Report | Refused | undefined>>();
	const checkLimit = new RateLimiter(
		options.checksPerHour ?? 30,
		60 * 60 * 1000,
	);
	const mcpLimit = new RateLimiter(120, 60 * 1000);
	// claude.ai connector calls arrive from a few Anthropic addresses shared by unrelated accounts, so /mcp counts all of
	// them together under one larger allowance instead of letting them spend each other's per-address one.
	const connectorMcpLimit = new RateLimiter(10 * 120, 60 * 1000);
	const connectorCheckLimit = new RateLimiter(
		20 * (options.checksPerHour ?? 30),
		60 * 60 * 1000,
	);
	const slots = new Slots(options.maxChecks ?? 8);
	/** The date sitemap.xml gives as lastmod: when this server started. */
	const startedOn = new Date().toISOString().slice(0, 10);
	const app = new Hono<{
		Bindings: { requestIP?: (r: Request) => { address: string } | null };
	}>();

	/**
	 * The address people use, ending in a slash: CITABLE_PUBLIC_URL when set (online), else this request's own origin and
	 * the prefix a proxy stripped (X-Forwarded-Prefix, /api/web behind Flisk's local proxy).
	 */
	const siteOf = (c: {
		req: { url: string; header: (name: string) => string | undefined };
	}) => {
		if (options.publicUrl) return options.publicUrl;
		const prefix = c.req.header("x-forwarded-prefix") ?? "";
		const proto =
			c.req.header("x-forwarded-proto") ??
			new URL(c.req.url).protocol.replace(":", "");
		const host = c.req.header("x-forwarded-host") ?? new URL(c.req.url).host;
		return `${proto}://${host}${/^(\/[\w.-]+)+$/.test(prefix) ? prefix : ""}/`;
	};
	const rootOf = (c: Parameters<typeof siteOf>[0]) =>
		new URL(siteOf(c)).pathname.replace(/\/$/, "");

	const addressOf = (c: { req: { raw: Request }; env: unknown }) => {
		const env = c.env as
			| { requestIP?: (r: Request) => { address: string } | null }
			| undefined;
		return clientIp(
			c.req.raw.headers,
			env?.requestIP?.(c.req.raw)?.address,
			proxy,
			options.frontKey,
		);
	};
	const ipOf = (c: Parameters<typeof addressOf>[0]) => rateKey(addressOf(c));

	/** A report from the cache, or a new check when the client may run one. */
	async function report(
		target: URL,
		ip: string,
		fresh: boolean,
		limiter = checkLimit,
	): Promise<Report | Refused> {
		const key = target.href;
		const shared = sharedCache();
		if (!fresh) {
			const cached = cache.get(key);
			if (cached) return cached;
			if (shared) {
				try {
					const hit = await shared.match(key);
					if (hit) {
						const parsed = (await hit.json()) as Report;
						// An entry written before reports carried `page` cannot be shown: read the site again.
						if (parsed.page || parsed.partial) {
							cache.set(key, parsed);
							return parsed;
						}
					}
				} catch {
					// Ignore Cache API errors and fall through to a fresh check.
				}
			}
		}
		const pending = inFlight.get(key);
		if (pending) {
			const shared = await pending;
			if (shared) return shared;
		}
		const wait = limiter.hit(ip);
		if (wait > 0) {
			const later = `Try again in ${Math.ceil(wait / 60)} minutes.`;
			return {
				error:
					limiter === connectorCheckLimit
						? `Citable has reached its limit for new checks. ${later}${fresh ? " Without fresh: true, a report up to an hour old is returned if there is one." : ""}`
						: `Too many checks from your address. ${later}`,
				status: 429,
				retryAfter: wait,
			};
		}
		// The day is counted inside the slot: a check that finds no free one is not counted.
		const running = slots.run(async () => {
			const day = (await options.dayWait?.()) ?? 0;
			return day ? dayRefusal(day) : checkSite(target, fetcher);
		});
		inFlight.set(key, running);
		try {
			const result = await running;
			if (!result)
				return {
					error:
						"Citable is busy checking other sites right now. Retry this same check in about 10 seconds.",
					status: 503,
					retryAfter: 10,
				};
			if (!("checks" in result)) return result;
			// A site or file that could not be read (timeout, DNS, refused) is not cached, so the next try checks it again.
			if (cacheableReport(result)) {
				cache.set(key, result);
				if (shared) {
					try {
						await shared.put(
							key,
							new Response(JSON.stringify(result), {
								headers: {
									"content-type": "application/json",
									"cache-control": "public, max-age=3600",
								},
							}),
						);
					} catch {
						// Ignore Cache API errors.
					}
				}
			}
			return result;
		} finally {
			inFlight.delete(key);
		}
	}

	app.use("*", async (c, next) => {
		await next();
		for (const [k, v] of Object.entries(securityHeaders()))
			if (!c.res.headers.has(k)) c.res.headers.set(k, v);
	});

	// Hono matches exact paths, so /about/ would fall through to 404 although /about exists.
	// Redirect once to the canonical no-slash path, keeping the language prefix and query string.
	app.use("*", async (c, next) => {
		const url = new URL(c.req.url);
		if (c.req.method !== "GET" && c.req.method !== "HEAD") return next();
		if (url.pathname.length <= 1 || !url.pathname.endsWith("/")) return next();
		// Only the site's own pages: report addresses (/example.com/) are canonicalized by the catch-all route.
		if (!RESERVED.has(url.pathname.split("/")[1])) return next();
		const base = siteOf(c).replace(/\/$/, "");
		const prefix = pfx(addressLang(c) ?? "en");
		const path = url.pathname.replace(/\/+$/, "");
		return c.redirect(`${base}${prefix}${path}${url.search}`, 301);
	});

	type PageRequest = {
		req: {
			header: (n: string) => string | undefined;
			query: (k: string) => string | undefined;
		};
	};
	/** Each language but English has its own address (/ko): the outer app strips the prefix and sets this header. */
	const addressLang = (c: PageRequest): Lang | undefined =>
		OWN_ADDRESS.find((lang) => lang === c.req.header("x-citable-lang"));
	/** The language of this page: ?lang=, then its address, then the visitor's choice or browser. Never a redirect. */
	const langOf = (c: PageRequest): Lang =>
		pickLang({
			query: c.req.query("lang"),
			address: addressLang(c),
			cookie: c.req.header("cookie"),
			acceptLanguage: c.req.header("accept-language"),
		});
	/** The language that the address names with ?lang=: one of our own list, never the visitor's text. */
	const askedIn = (c: PageRequest): Lang | undefined =>
		LANGS.find((lang) => lang === c.req.query("lang"));
	/** Where a redirect goes on: under the prefix of this address, whoever asks. */
	const pre = (c: Parameters<typeof siteOf>[0] & PageRequest) =>
		rootOf(c) + pfx(addressLang(c) ?? "en");
	/** An address without a language prefix follows the visitor, so no shared cache may keep its page. */
	const pageHeaders = (
		c: PageRequest,
		cacheControl?: string,
	): Record<string, string> => ({
		vary: "Accept-Language, Cookie",
		"cache-control":
			cacheControl ??
			(addressLang(c) ? "public, max-age=300" : "private, max-age=300"),
	});

	app.get("/health", (c) => c.json({ status: "ok", service: "citable" }));
	app.get("/ready", (c) => c.json({ ready: true }));
	app.get("/", (c) => {
		return c.html(
			keepAsked(homePage(siteOf(c), false, langOf(c)), askedIn(c)),
			200,
			pageHeaders(c),
		);
	});
	app.get("/about", (c) => {
		return c.html(aboutPage(siteOf(c), langOf(c)), 200, pageHeaders(c));
	});
	app.get("/robots.txt", (c) =>
		c.text(robotsTxt(siteOf(c).replace(/\/$/, "")), 200, {
			"cache-control": "public, max-age=86400",
		}),
	);
	app.get("/sitemap.xml", (c) =>
		c.body(
			sitemapXml(
				siteOf(c).replace(/\/$/, ""),
				[
					"",
					"about",
					...EXAMPLES,
					...OWN_ADDRESS.flatMap((lang) => [
						lang,
						`${lang}/about`,
						...EXAMPLES.map((e) => `${lang}/${e}`),
					]),
				],
				startedOn,
			),
			200,
			{ "content-type": "application/xml; charset=utf-8" },
		),
	);
	app.get("/site.webmanifest", (c) =>
		c.body(webManifest(siteOf(c).replace(/\/$/, "")), 200, {
			"content-type": "application/manifest+json",
		}),
	);
	app.get("/.well-known/security.txt", (c) =>
		c.text(securityTxt(siteOf(c).replace(/\/$/, ""))),
	);
	// MCP Server Card: the same JSON at both paths in use. GET also answers HEAD.
	for (const path of SERVER_CARD_PATHS)
		app.get(path, (c) =>
			c.body(serverCardJson(), 200, {
				"content-type": "application/json; charset=utf-8",
				"access-control-allow-origin": "*",
				"cache-control": "public, max-age=3600",
			}),
		);
	// The how-it-works clip. Safari plays a video only from a server that answers byte ranges.
	for (const [name, file] of Object.entries(video)) {
		const body = new Uint8Array(Buffer.from(file.base64, "base64"));
		app.get(`/${name}`, (c) =>
			rangeResponse(body, file.type, c.req.header("range")),
		);
	}
	for (const name of Object.values(ICONS)) {
		const asset = ASSETS[name];
		const body = Buffer.from(asset.base64, "base64");
		app.get(`/${name}`, (c) =>
			c.body(body, 200, {
				"content-type": asset.type,
				"cache-control": "public, max-age=604800",
			}),
		);
	}
	app.get("/llms.txt", (c) => {
		const base = siteOf(c).replace(/\/$/, "");
		return c.text(
			`# Citable\n\n> Checks whether AI answer engines (ChatGPT, Claude, Perplexity, Google AI Overviews) can crawl, read and cite a web page, and how to fix what keeps them out. No signup, no model, no page or address saved.\n\n- [Check a site](${base}/example.com): put the address after the domain\n- [JSON API](${base}/api/check?url=example.com): the same report as JSON, described in [openapi.json](https://citable.flisk.si/openapi.json) (OpenAPI 3.1)\n- [MCP server](${base}/mcp): Streamable HTTP, one read-only tool, check_site\n- [Add it to Claude](${SITE.connector}): Citable (AI Search Checker) in the Claude connectors directory\n- [About the checker](${base}/about): what it fetches and how\n- [Source](https://github.com/flisk-sh/citable)\n`,
		);
	});

	app.get("/check", (c) => {
		const target = normalizeTarget(c.req.query("url") ?? "");
		const asked = askedIn(c);
		if (!target)
			return c.redirect(`${pre(c)}/${asked ? `?lang=${asked}` : ""}`, 303);
		return c.redirect(
			`${pre(c)}/${target.hostname}${target.pathname === "/" ? "" : target.pathname}${target.search}${asked ? `${target.search ? "&" : "?"}lang=${asked}` : ""}`,
			303,
		);
	});

	app.get("/api/check", async (c) => {
		const target = normalizeTarget(c.req.query("url") ?? "");
		if (!target)
			return c.json(
				{ error: "Give ?url=, for example ?url=example.com" },
				400,
				{
					"cache-control": "no-store",
				},
			);
		const fresh = c.req.query("fresh") === "1";
		const result = await report(target, ipOf(c), fresh);
		if (!("checks" in result))
			return c.json({ error: result.error }, result.status, {
				"cache-control": "no-store",
				"retry-after": String(result.retryAfter),
			});
		if (typeof result.error === "string" && result.error.startsWith("refused:"))
			return c.json({ error: result.error }, 400, {
				"access-control-allow-origin": "*",
				"cache-control": "no-store",
			});
		return c.json(result, 200, {
			"access-control-allow-origin": "*",
			"cache-control":
				fresh || result.error ? "no-store" : "public, max-age=300",
		});
	});

	app.get("/badge/:file", async (c) => {
		const target = normalizeTarget(c.req.param("file").replace(/\.svg$/, ""));
		let score: number | undefined;
		if (target) {
			const result = await report(target, ipOf(c), false);
			if ("checks" in result && !result.error) score = result.score;
		}
		return c.body(badge(score), 200, {
			"content-type": "image/svg+xml; charset=utf-8",
			"cache-control":
				score === undefined ? "no-store" : "public, max-age=3600",
		});
	});

	// What GEL's endowment check reads: the number of MCP tool calls so far.
	app.get("/api/count", async (c) => {
		const made = await options.totalCalls?.();
		return made === undefined
			? c.json({ error: "Count unavailable" }, 503)
			: c.json({ made });
	});

	app.get("/mcp", (c) =>
		c.text(
			"Citable MCP: POST JSON-RPC here (Streamable HTTP, no session).",
			405,
			{ allow: "POST" },
		),
	);
	app.post("/mcp", async (c) => {
		const started = Date.now();
		const client = c.req.header("x-anthropic-client") ?? "(none)";
		const count = (method: string, status: number, check?: CheckOutcome) =>
			options.mcpMetrics?.({
				method,
				client,
				status,
				ms: Date.now() - started,
				check,
			});
		const address = addressOf(c);
		const connector = proxy === "cloudflare" && isAnthropicOutbound(address);
		const ip = connector ? "anthropic" : rateKey(address);
		if ((connector ? connectorMcpLimit : mcpLimit).hit(ip) > 0) {
			count("(rate limited)", 429);
			return c.json(
				{
					jsonrpc: "2.0",
					id: null,
					error: { code: -32000, message: "Too many requests" },
				},
				429,
			);
		}
		const tooLarge = () => {
			count("(too large)", 413);
			return c.json(
				{
					jsonrpc: "2.0",
					id: null,
					error: { code: -32600, message: "Request too large" },
				},
				413,
			);
		};
		if (Number(c.req.header("content-length")) > MAX_MCP_BODY)
			return tooLarge();
		let body: unknown;
		try {
			const raw = await c.req.text();
			if (raw.length > MAX_MCP_BODY) return tooLarge();
			body = JSON.parse(raw);
		} catch {
			count("(parse error)", 400);
			return c.json(
				{
					jsonrpc: "2.0",
					id: null,
					error: { code: -32700, message: "Parse error" },
				},
				400,
			);
		}
		const headers = {
			version: c.req.header("mcp-protocol-version"),
			method: c.req.header("mcp-method"),
		};
		const refused = versionError(body, headers);
		if (refused) {
			count(methodOf(body), 400);
			return c.json(refused, 400);
		}
		count(methodOf(body), 200);
		// GEL's own checks (user agent "gel-...") are not someone using a tool.
		if (!c.req.header("user-agent")?.startsWith("gel-")) {
			let run: { waitUntil(p: Promise<unknown>): void } | undefined;
			try {
				run = c.executionCtx; // throws where there is none (the Bun server)
			} catch {}
			if (run)
				for (const tool of calledTools(body)) options.onCall?.(tool, run);
		}
		logFixedId(body, c.req.header("user-agent"));
		const answer = await handleMcp(
			body,
			async (url, fresh) => {
				const outcome = (
					result: CheckOutcome["result"],
					rest: Partial<CheckOutcome> = {},
				) =>
					count("(check)", 200, {
						score: "",
						open: "",
						page: "",
						...rest,
						result,
						fresh: Boolean(fresh),
					});
				if (LOCAL_ADDRESS.test(url.trim())) {
					outcome("local");
					return {
						error:
							"Citable reads public sites only, so it cannot see a site running on your computer. Check the deployed address, or a public preview address.",
					};
				}
				const target = normalizeTarget(url);
				if (!target) {
					outcome("bad-address");
					return {
						error: `"${url}" is not a web address. Pass a domain or page address such as example.com or https://example.com/docs.`,
					};
				}
				const where = target.pathname === "/" ? "home" : "inner";
				const result = await report(
					target,
					ip,
					fresh,
					connector ? connectorCheckLimit : checkLimit,
				);
				if (!("checks" in result)) {
					if (result.status === 429) count("(check limited)", 429);
					outcome(result.status === 429 ? "limit" : "busy", { page: where });
					return { error: result.error };
				}
				// A re-check is the journey's last step: how often it happens says whether people get there.
				if (fresh) count("(recheck)", 200);
				outcome(resultOf(result), {
					page: where,
					score: result.page ? scoreBand(result.score) : "",
					open: openSteps(result),
				});
				return result;
			},
			isModern(body, headers),
		);
		if (answer === undefined) return c.body(null, 202);
		return c.json(answer);
	});

	app.get("*", async (c) => {
		const url = new URL(c.req.url);
		const rest = url.pathname.slice(1);
		if (RESERVED.has(rest.split("/")[0])) return c.notFound();
		const params = new URLSearchParams(url.search);
		const fresh = params.get("fresh") === "1";
		params.delete("fresh");
		const lang = langOf(c);
		const langHeaders = pageHeaders(
			c,
			fresh ? "no-store" : "private, max-age=0",
		);
		const asked = askedIn(c);
		params.delete("lang");
		const theirs = params.toString(); // the query of the page to check
		// A redirect keeps a language that the address named: it is not remembered anywhere else.
		if (asked) params.set("lang", asked);
		const query = params.toString();
		let decoded: string;
		try {
			decoded = decodeURIComponent(rest);
		} catch {
			return c.html(homePage(siteOf(c), true, lang), 404, langHeaders);
		}
		const fileExtension = decoded.match(/\.([^.]+)$/)?.[1].toLowerCase();
		if (
			!decoded.includes("/") &&
			fileExtension &&
			STATIC_FILE_EXTENSIONS.has(fileExtension)
		)
			return c.notFound();
		const target = normalizeTarget(decoded + (theirs ? `?${theirs}` : ""));
		if (!target)
			return c.html(homePage(siteOf(c), true, lang), 404, langHeaders);
		// One address per page: https://example.com/ and example.com both land on /example.com.
		const canonicalPath = `/${target.hostname}${target.pathname === "/" ? "" : target.pathname}`;
		if (canonicalPath !== url.pathname)
			return c.redirect(
				`${pre(c)}${canonicalPath}${query ? `?${query}` : ""}`,
				301,
			);
		const result = await report(target, ipOf(c), fresh);
		if (!("checks" in result))
			return c.text(result.error, result.status, {
				...langHeaders,
				"retry-after": String(result.retryAfter),
			});
		// An uncached result cannot survive the redirect to the ordinary report URL.
		if (fresh && cacheableReport(result)) {
			c.header("cache-control", "no-store");
			return c.redirect(
				pre(c) + canonicalPath + (query ? `?${query}` : ""),
				303,
			);
		}
		return c.html(
			keepAsked(reportPage(result, siteOf(c), lang), asked),
			200,
			langHeaders,
		);
	});

	// The other languages live under their own prefix (/ko): the same routes, with the prefix taken off and the language noted for them.
	const outer = new Hono<{
		Bindings: { requestIP?: (r: Request) => { address: string } | null };
	}>();
	outer.all("*", (c) => {
		const url = new URL(c.req.url);
		let ctx: Parameters<typeof app.fetch>[2];
		try {
			ctx = c.executionCtx;
		} catch {
			ctx = undefined; // Bun and tests have none
		}
		const prefixed = OWN_ADDRESS.find(
			(lang) =>
				url.pathname === `/${lang}` || url.pathname.startsWith(`/${lang}/`),
		);
		if (!prefixed) return app.fetch(c.req.raw, c.env, ctx);
		url.pathname = url.pathname.slice(prefixed.length + 1) || "/";
		const headers = new Headers(c.req.raw.headers);
		headers.set("x-citable-lang", prefixed);
		return app.fetch(
			new Request(url, { method: c.req.method, headers, redirect: "manual" }),
			c.env,
			ctx,
		);
	});
	return outer;
}
