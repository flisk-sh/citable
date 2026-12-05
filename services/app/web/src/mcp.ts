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

const PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];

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

export type CheckFn = (url: string) => Promise<Report | { error: string }>;

/** Answers one JSON-RPC message (or a batch); undefined when nothing is to be sent back (notifications). */
export async function handleMcp(
	body: unknown,
	check: CheckFn,
): Promise<unknown> {
	if (Array.isArray(body)) {
		const answers = (
			await Promise.all(body.map((m) => handleOne(m as JsonRpcRequest, check)))
		).filter((a) => a !== undefined);
		return answers.length ? answers : undefined;
	}
	return handleOne(body as JsonRpcRequest, check);
}

async function handleOne(
	message: JsonRpcRequest,
	check: CheckFn,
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
	const ok = (result: unknown) => ({ jsonrpc: "2.0", id, result });
	switch (method) {
		case "initialize": {
			const asked =
				typeof params?.protocolVersion === "string"
					? params.protocolVersion
					: "";
			return ok({
				protocolVersion: PROTOCOL_VERSIONS.includes(asked)
					? asked
					: PROTOCOL_VERSIONS[0],
				capabilities: { tools: {}, prompts: {} },
				serverInfo: SERVER_INFO,
				instructions: MCP_INSTRUCTIONS,
			});
		}
		// The 2026-07-28 spec makes this the first call a client may make, before initialize, and catalogues and
		// connector checks use it to decide whether the server is usable at all. Without it they saw -32601.
		case "server/discover":
			return ok({
				resultType: "complete",
				supportedVersions: PROTOCOL_VERSIONS,
				capabilities: { tools: {}, prompts: {} },
				instructions: MCP_INSTRUCTIONS,
				_meta: { "io.modelcontextprotocol/serverInfo": SERVER_INFO },
				// A deploy can change the tool; an hour keeps the handshake off the hot path without hiding changes.
				ttlMs: 3600 * 1000,
				cacheScope: "public",
			});
		case "ping":
			return ok({});
		case "tools/list":
			return ok({ tools: [CHECK_SITE_TOOL] });
		case "prompts/list":
			return ok({ prompts: PROMPTS });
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
			const url = (params.arguments as Record<string, unknown> | undefined)
				?.url;
			if (typeof url !== "string" || !url.trim()) {
				return ok({
					content: [
						{ type: "text", text: "Give a url, for example example.com." },
					],
					isError: true,
				});
			}
			const report = await check(url);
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
