// One point per /mcp request, kept in Cloudflare Analytics Engine: this is how "33k requests a day" turns into
// "5k handshakes, 4 tool calls". The data set is queried with SQL (an account dashboard or the GraphQL API), and
// nothing here holds an address or a report: the method, the client label, the time to answer and, for one check, how
// it ended in broad classes (see CheckOutcome).
// The Bun and Render servers have no Analytics Engine, so they pass no metrics and pay nothing.

/** How one check_site call ended, in broad classes only: never the address, the host or anything read from the page. */
export interface CheckOutcome {
	/** "ok", or why there is no scored report. */
	result:
		| "ok"
		| "local"
		| "bad-address"
		| "limit"
		| "busy"
		| "no-such-site"
		| "not-public"
		| "timeout"
		| "unreachable"
		| "password"
		| "refused"
		| "not-200";
	/** "0-49", "50-79" or "80-100"; "" without a score. */
	score: string;
	/** The numbers of the journey steps still open, such as "1,3"; "none" when none is; "" without a page. */
	open: string;
	/** "home" or "inner"; "" when there is no usable address. */
	page: "home" | "inner" | "";
	/** Whether the caller asked for a fresh reading. */
	fresh: boolean;
}

export interface McpPoint {
	/** The JSON-RPC method (initialize, tools/list, tools/call…), "(batch)" or "(none)" when the body is not one. */
	method: string;
	/** The x-anthropic-client label when Anthropic's connector proxy sends one; "(none)" otherwise. */
	client: string;
	/** The HTTP status the client saw. */
	status: number;
	/** Milliseconds from request to answer. */
	ms: number;
	/** Set on the "(check)" point only. */
	check?: CheckOutcome;
}

export type McpMetrics = (point: McpPoint) => void;

interface DataPoint {
	indexes?: string[];
	blobs?: string[];
	doubles?: number[];
}

/** The part of a Workers Analytics Engine binding this file uses. */
export interface AnalyticsEngineLike {
	writeDataPoint(point: DataPoint): void;
}

/** The JSON-RPC method a request body asks for; batches say so rather than list every method. */
export function methodOf(body: unknown): string {
	const one = (m: unknown) =>
		m &&
		typeof m === "object" &&
		typeof (m as { method?: unknown }).method === "string"
			? (m as { method: string }).method
			: "(none)";
	return Array.isArray(body) ? "(batch)" : one(body);
}

/** Wraps the binding so a metrics failure can never fail the request it was measuring. */
export function analyticsMetrics(
	dataset: AnalyticsEngineLike | undefined,
): McpMetrics | undefined {
	if (!dataset) return undefined;
	return ({ method, client, status, ms, check }) => {
		try {
			dataset.writeDataPoint({
				// The method is the index: counting per method is the question this exists to answer.
				indexes: [method],
				blobs: [
					method,
					client,
					String(status),
					...(check
						? [
								check.result,
								check.score,
								check.open,
								check.page,
								check.fresh ? "recheck" : "first",
							]
						: []),
				],
				doubles: [ms],
			});
		} catch {
			// A dropped data point is not worth a failed MCP request.
		}
	};
}

/**
 * Temporary (2026-12-17): which ids Claude's clients put on the two opening questions. A question whose id never
 * changes can be answered from a file (static-lists.ts). Logs the client's kind, the method and the id, nothing else.
 */
export function logFixedId(body: unknown, userAgent = ""): void {
	const client =
		userAgent === "Claude-User"
			? "claude-servers"
			: userAgent.startsWith("claude-code/")
				? "claude-code"
				: undefined;
	const method = methodOf(body);
	if (!client || (method !== "server/discover" && method !== "tools/list"))
		return;
	const id = (body as { id?: unknown }).id;
	console.log(
		JSON.stringify({
			mcpIdClient: client,
			mcpIdMethod: method,
			mcpId: JSON.stringify(id ?? null).slice(0, 60),
		}),
	);
}
