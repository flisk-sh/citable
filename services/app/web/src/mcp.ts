// A read-only MCP server over Streamable HTTP with one tool, check_site. Stateless and answered with plain JSON (no
// event stream), which the transport allows, so there is no session to keep.
import type { Report } from "./checks";
import { fixPrompt } from "./ui";

/** What `initialize` answers; the MCP Server Card at /.well-known repeats the title and version. */
export const SERVER_INFO = {
	name: "citable",
	title: "Citable MCP",
	version: "1.0.0",
};

/**
 * The stateless revision: no initialize handshake, every request names its version, and list results say how long
 * they may be cached. A client that sees it in `server/discover` skips `initialize` and `notifications/initialized`.
 */
export const MODERN_VERSION = "2026-07-28";
/** Revisions that open with `initialize`. Still served, because older clients know nothing else. */
const LEGACY_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const PROTOCOL_VERSIONS = [MODERN_VERSION, ...LEGACY_VERSIONS];

const META_VERSION = "io.modelcontextprotocol/protocolVersion";
const META_SERVER_INFO = "io.modelcontextprotocol/serverInfo";
/** A deploy can change the tool; an hour keeps the lists off the hot path without hiding changes. */
const CACHE_HINT = { ttlMs: 3600 * 1000, cacheScope: "public" } as const;
/** JSON-RPC codes the 2026-07-28 revision reserves; each is answered with HTTP 400. */
const HEADER_MISMATCH = -32020;
const UNSUPPORTED_VERSION = -32022;

interface JsonRpcRequest {
	jsonrpc?: string;
	id?: string | number | null;
	method?: string;
	params?: Record<string, unknown>;
}

/**
 * What a model needs to decide to call check_site. Models pick tools from this text, not from the product page, so it
 * leads with the question a person asks, not with the checks. `initialize` and `server/discover` both send it.
 */
export const MCP_INSTRUCTIONS =
	"Use check_site whenever someone asks whether AI answer engines (ChatGPT, Claude, Perplexity, Google AI Overviews, Copilot) can find, read, cite, link to or show their website in AI answers, or whether they appear when people ask an AI about their product, and after changing robots.txt, meta tags, schema.org markup, canonical URLs, sitemap.xml, llms.txt or the server-rendered HTML. Citable never calls a model: the report gives a 0-100 score with a fix for each problem, ready to hand back to the user.";

export const CHECK_SITE_TOOL = {
	name: "check_site",
	title: "Get a site found by AI",
	description:
		"Use when the user asks whether AI search or chatbots (ChatGPT search, Claude, Perplexity, Google AI Overviews, Copilot) can find, read, cite or link to a website, or how to appear in AI answers — and after changing robots.txt, meta tags, schema.org, canonical URLs, sitemap, llms.txt or page markup. Checks whether those crawlers can get in, read the page without JavaScript, and find the title, headings, structured data, canonical, sitemap and llms.txt, plus response time. Returns a 0-100 score and a fix for each problem.",
	inputSchema: {
		type: "object",
		properties: {
			url: {
				type: "string",
				description:
					"A domain or page address, for example example.com or https://example.com/pricing",
			},
			fresh: {
				type: "boolean",
				description:
					"Set to true to check again after the site changed. Without it, a report up to an hour old may be returned.",
			},
		},
		required: ["url"],
	},
	annotations: {
		title: "Get a site found by AI",
		readOnlyHint: true,
		openWorldHint: true,
	},
};

const PROMPTS = [
	{
		name: "check_my_site",
		title: "Check my site for AI search",
		description:
			"Check whether AI search can find, read and cite a website, and say what to fix first.",
		arguments: [
			{
				name: "url",
				description: "The site address, for example example.com",
				required: true,
			},
		],
	},
] as const;

function getPrompt(name: string, args: Record<string, unknown> | undefined) {
	if (name !== "check_my_site") return null;
	const url = typeof args?.url === "string" ? args.url.trim() : "";
	if (!url) return null;
	return {
		description: "Check a site for AI search.",
		messages: [
			{
				role: "user",
				content: {
					type: "text",
					text: `Check ${url} with check_site. Say whether AI answer engines can find, read and cite it, then list the fixes in order of importance.`,
				},
			},
		],
	};
}

export function summarize(report: Report): string {
	if (report.error) return `Could not read ${report.url}: ${report.error}.`;
	const lines = [
		`${report.finalUrl}: ${report.score}/100 (grade ${report.grade}) for AI search.`,
		`Checked at ${report.checkedAt}. After a fix, call check_site again with fresh: true.`,
		"",
	];
	for (const c of report.checks) {
		lines.push(
			`[${c.status}] ${c.title}${c.max ? ` (${Math.round(c.points)}/${c.max})` : ""}: ${c.summary}`,
		);
		if (c.fix && c.status !== "pass")
			lines.push(`  Fix: ${c.fix.replace(/\n/g, "\n  ")}`);
	}
	return lines.join("\n");
}

export type CheckFn = (
	url: string,
	fresh: boolean,
) => Promise<Report | { error: string }>;

/** The HTTP headers a 2026-07-28 client repeats from the message, so a proxy can route without reading the body. */
export interface McpHeaders {
	version?: string;
	method?: string;
}

function metaVersion(message: JsonRpcRequest): string | undefined {
	const meta = message.params?._meta as Record<string, unknown> | undefined;
	const version = meta?.[META_VERSION];
	return typeof version === "string" ? version : undefined;
}

/**
 * True when the request speaks 2026-07-28, by its own `_meta` or, failing that, by the MCP-Protocol-Version header.
 * The spec wants the `_meta` field on every request; the header alone is accepted so a client that sends only the
 * header is answered instead of losing the connector.
 */
export function isModern(body: unknown, headers: McpHeaders): boolean {
	if (!body || typeof body !== "object" || Array.isArray(body)) return false;
	return (
		(metaVersion(body as JsonRpcRequest) ?? headers.version) === MODERN_VERSION
	);
}

/**
 * The error to send with HTTP 400 when a request names a version in `_meta` that this server does not speak, or when
 * its headers disagree with its body; undefined when the request may be answered. Requests with no `_meta` version are
 * from before 2026-07-28 and are answered as they always were.
 */
export function versionError(
	body: unknown,
	headers: McpHeaders,
): unknown | undefined {
	if (!body || typeof body !== "object" || Array.isArray(body))
		return undefined;
	const message = body as JsonRpcRequest;
	const version = metaVersion(message);
	if (version === undefined) return undefined;
	const error = (code: number, text: string, data?: unknown) => ({
		jsonrpc: "2.0",
		id: message.id ?? null,
		error: { code, message: text, ...(data ? { data } : {}) },
	});
	if (headers.version !== undefined && headers.version !== version)
		return error(
			HEADER_MISMATCH,
			`MCP-Protocol-Version header (${headers.version}) does not match the request (${version})`,
		);
	if (!PROTOCOL_VERSIONS.includes(version))
		return error(
			UNSUPPORTED_VERSION,
			`Unsupported protocol version: ${version}`,
			{ supported: PROTOCOL_VERSIONS, requested: version },
		);
	if (headers.method !== undefined && headers.method !== message.method)
		return error(
			HEADER_MISMATCH,
			`Mcp-Method header (${headers.method}) does not match the request (${String(message.method)})`,
		);
	return undefined;
}

/** Answers one JSON-RPC message (or a batch); undefined when nothing is to be sent back (notifications). */
export async function handleMcp(
	body: unknown,
	check: CheckFn,
	modern = false,
): Promise<unknown> {
	if (Array.isArray(body)) {
		const answers = (
			await Promise.all(
				body.map((m) => handleOne(m as JsonRpcRequest, check, false)),
			)
		).filter((a) => a !== undefined);
		return answers.length ? answers : undefined;
	}
	return handleOne(body as JsonRpcRequest, check, modern);
}

async function handleOne(
	message: JsonRpcRequest,
	check: CheckFn,
	modern: boolean,
): Promise<unknown> {
	if (
		!message ||
		typeof message !== "object" ||
		typeof message.method !== "string"
	) {
		return {
			jsonrpc: "2.0",
			id: message?.id ?? null,
			error: { code: -32600, message: "Invalid request" },
		};
	}
	const { id, method, params } = message;
	if (id === undefined) return undefined;
	// 2026-07-28 wants `resultType` on every result and asks for the server's name beside it. Older clients get the
	// result exactly as before.
	const ok = (result: object) => ({
		jsonrpc: "2.0",
		id,
		result: modern
			? {
					resultType: "complete",
					...result,
					_meta: { [META_SERVER_INFO]: SERVER_INFO },
				}
			: result,
	});
	// The lists change only with a deploy, so a 2026-07-28 client may keep them instead of asking every session.
	const cached = (result: object) =>
		ok(modern ? { ...result, ...CACHE_HINT } : result);
	switch (method) {
		case "initialize": {
			const asked =
				typeof params?.protocolVersion === "string"
					? params.protocolVersion
					: "";
			// The handshake only exists before 2026-07-28, so it never agrees on that revision.
			return ok({
				protocolVersion: LEGACY_VERSIONS.includes(asked)
					? asked
					: LEGACY_VERSIONS[0],
				capabilities: { tools: {}, prompts: {} },
				serverInfo: SERVER_INFO,
				instructions: MCP_INSTRUCTIONS,
			});
		}
		// The 2026-07-28 spec makes this the first call a client may make, before initialize, and catalogues and
		// connector checks use it to decide whether the server is usable at all. Without it they saw -32601. A client
		// that finds 2026-07-28 in the list goes straight to tools/list; one that does not falls back to initialize.
		case "server/discover":
			return {
				jsonrpc: "2.0",
				id,
				result: {
					resultType: "complete",
					supportedVersions: PROTOCOL_VERSIONS,
					capabilities: { tools: {}, prompts: {} },
					instructions: MCP_INSTRUCTIONS,
					_meta: { [META_SERVER_INFO]: SERVER_INFO },
					...CACHE_HINT,
				},
			};
		case "ping":
			return ok({});
		case "tools/list":
			return cached({ tools: [CHECK_SITE_TOOL] });
		case "prompts/list":
			return cached({ prompts: PROMPTS });
		case "prompts/get": {
			const prompt = getPrompt(
				String(params?.name ?? ""),
				params?.arguments as Record<string, unknown> | undefined,
			);
			if (!prompt)
				return {
					jsonrpc: "2.0",
					id,
					error: {
						code: -32602,
						message: `Unknown prompt or missing argument: ${String(params?.name)}`,
					},
				};
			return ok(prompt);
		}
		case "tools/call": {
			if (params?.name !== CHECK_SITE_TOOL.name) {
				return {
					jsonrpc: "2.0",
					id,
					error: {
						code: -32602,
						message: `Unknown tool: ${String(params?.name)}`,
					},
				};
			}
			const args = params.arguments as Record<string, unknown> | undefined;
			const url = args?.url;
			if (typeof url !== "string" || !url.trim()) {
				return ok({
					content: [
						{ type: "text", text: "Give a url, for example example.com." },
					],
					isError: true,
				});
			}
			const report = await check(url, args?.fresh === true);
			if (!("checks" in report))
				return ok({
					content: [{ type: "text", text: report.error }],
					isError: true,
				});
			const text = report.error
				? summarize(report)
				: `${summarize(report)}\n\n${fixPrompt(report)}`;
			return ok({
				content: [{ type: "text", text }],
				structuredContent: report,
				// A site the checker could not read is a finished answer (score 0), not a tool failure.
				isError: false,
			});
		}
		default:
			return {
				jsonrpc: "2.0",
				id,
				error: { code: -32601, message: `Method not found: ${method}` },
			};
	}
}
