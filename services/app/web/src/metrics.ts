// One point per /mcp request, kept in Cloudflare Analytics Engine: this is how "33k requests a day" turns into
// "5k handshakes, 4 tool calls". The data set is queried with SQL (an account dashboard or the GraphQL API), and
// nothing here holds an address or a report: the method, the client label and the time to answer.
// The Bun and Render servers have no Analytics Engine, so they pass no metrics and pay nothing.

export interface McpPoint {
	/** The JSON-RPC method (initialize, tools/list, tools/call…), "(batch)" or "(none)" when the body is not one. */
	method: string;
	/** The x-anthropic-client label when Anthropic's connector proxy sends one; "(none)" otherwise. */
	client: string;
	/** The HTTP status the client saw. */
	status: number;
	/** Milliseconds from request to answer. */
	ms: number;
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
	return ({ method, client, status, ms }) => {
		try {
			dataset.writeDataPoint({
				// The method is the index: counting per method is the question this exists to answer.
				indexes: [method],
				blobs: [method, client, String(status)],
				doubles: [ms],
			});
		} catch {
			// A dropped data point is not worth a failed MCP request.
		}
	};
}
