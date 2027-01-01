// Cloudflare Worker entry: the same Hono app as index.ts, served from the edge instead of a Render container.
// Settings come from [vars] in wrangler.toml. The how-it-works clip is too big for a Worker bundle, so
// `bun run worker:assets` writes it to public/ and Cloudflare serves it as static assets (byte ranges included).
import { createApp } from "./app";
import { addCall, CallCounter, totalCalls } from "./counter.js";
import { DailyChecks, type DailyNamespace, dayWait } from "./daily";
import { parseProxyMode } from "./guard";
import { type AnalyticsEngineLike, analyticsMetrics } from "./metrics";
import { safeFetch } from "./net";
import { rangeResponse } from "./range";
import { withSecurityHeaders } from "./security-headers";

export { CallCounter, DailyChecks };

/** A request that throws is logged with its message and stack, and answered with a 500: an error with no text was invisible before. */
export async function answerLogged(
	run: () => Response | Promise<Response>,
	log: (...args: unknown[]) => void = console.error,
): Promise<Response> {
	try {
		return await run();
	} catch (err) {
		const e = err as { stack?: string; message?: string };
		log(
			"[citable] request failed:",
			String(e?.stack || e?.message || err).slice(0, 2000),
		);
		return new Response("Something went wrong. It is logged.", { status: 500 });
	}
}

/** The part of a Durable Object namespace that src/counter.js uses. */
interface CounterNamespace {
	idFromName(name: string): unknown;
	// biome-ignore lint/suspicious/noExplicitAny: the id type is the runtime's
	get(id: any): { fetch(url: string, init?: RequestInit): Promise<Response> };
}

interface Env {
	/** The static assets (public/); wrangler.toml sends /demo.mp4 here first so this Worker can answer byte ranges. */
	ASSETS?: { fetch(request: Request): Promise<Response> };
	CITABLE_PUBLIC_URL?: string;
	CITABLE_PROXY?: string;
	/** Secret, the same value as MCP_FRONT_KEY on the mcp-front server. Unset: no server may name another address. */
	CITABLE_FRONT_KEY?: string;
	CITABLE_CHECKS_PER_HOUR?: string;
	CITABLE_MAX_CHECKS?: string;
	/** Analytics Engine: one point per /mcp request, so handshakes can be told apart from tool calls. */
	CITABLE_ANALYTICS?: AnalyticsEngineLike;
	/** The Durable Object that counts MCP tool calls (src/counter.js): a tool name and a number. */
	COUNTER?: CounterNamespace;
	/** The Durable Object that counts the new checks of a day (src/daily.ts): a date and a number. */
	DAILY?: DailyNamespace;
}

/** Static files this Worker answers itself, because Cloudflare's asset server ignores Range. */
export const RANGED_FILES = ["demo.mp4"];

/** The files `bun run worker:assets` writes to public/: the keys of VIDEO in video.generated.ts. */
export const STATIC_FILES = ["demo.mp4", "demo.jpg"];

let app: ReturnType<typeof createApp> | undefined;
/** The count's Durable Object, taken from the newest request: the app is built once and outlives its first request. */
let counter: CounterNamespace | undefined;
let daily: DailyNamespace | undefined;

export default {
	async fetch(request: Request, env: Env, ctx: unknown): Promise<Response> {
		return withSecurityHeaders(
			await answerLogged(() => handle(request, env, ctx)),
		);
	},
};

function handle(
	request: Request,
	env: Env,
	ctx: unknown,
): Response | Promise<Response> {
	{
		const name = new URL(request.url).pathname.slice(1);
		if (env.ASSETS && RANGED_FILES.includes(name))
			return ranged(request, env.ASSETS);
		counter = env.COUNTER;
		daily = env.DAILY;
		app ??= createApp({
			publicUrl: env.CITABLE_PUBLIC_URL || undefined,
			proxy: parseProxyMode(env.CITABLE_PROXY),
			frontKey: env.CITABLE_FRONT_KEY || undefined,
			checksPerHour: Number(env.CITABLE_CHECKS_PER_HOUR) || undefined,
			maxChecks: Number(env.CITABLE_MAX_CHECKS) || undefined,
			staticFiles: STATIC_FILES,
			mcpMetrics: analyticsMetrics(env.CITABLE_ANALYTICS),
			onCall: (tool, run) => {
				if (counter) run.waitUntil(addCall(counter, tool));
			},
			dayWait: async () => (daily ? dayWait(daily) : 0),
			totalCalls: async () => (counter ? totalCalls(counter) : undefined),
			// Every hop is still checked against private addresses; the Worker has no TLS server name to pin with.
			fetcher: (url, options) => safeFetch(url, { ...options, pin: false }),
		});
		return app.fetch(request, env, ctx as never);
	}
}

async function ranged(
	request: Request,
	assets: NonNullable<Env["ASSETS"]>,
): Promise<Response> {
	const file = await assets.fetch(new Request(request.url));
	if (!file.ok) return file;
	const body = new Uint8Array(await file.arrayBuffer());
	return rangeResponse(
		body,
		file.headers.get("content-type") ?? "application/octet-stream",
		request.headers.get("range"),
	);
}
