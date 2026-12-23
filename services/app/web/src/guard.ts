// What keeps a public checker safe to leave online: per-client rate limits, the client address behind a proxy, a cap
// on checks running at once, and the page's security headers. No I/O, so tests/guard.test.ts covers all of it.

/** A fixed-window counter per key: `limit` hits per `windowMs`. Old windows are dropped as keys come back. */
export class RateLimiter {
	private hits = new Map<string, { start: number; count: number }>();

	constructor(
		private readonly limit: number,
		private readonly windowMs: number,
		private readonly now: () => number = Date.now,
	) {}

	/** Counts one hit; returns the seconds to wait when the key is over its limit, or 0 when the hit is allowed. */
	hit(key: string): number {
		const t = this.now();
		const entry = this.hits.get(key);
		if (!entry || t - entry.start >= this.windowMs) {
			this.hits.set(key, { start: t, count: 1 });
			if (this.hits.size > 50_000) this.sweep(t);
			return 0;
		}
		entry.count++;
		return entry.count > this.limit
			? Math.ceil((entry.start + this.windowMs - t) / 1000)
			: 0;
	}

	private sweep(t: number) {
		for (const [key, entry] of this.hits)
			if (t - entry.start >= this.windowMs) this.hits.delete(key);
	}
}

/**
 * Which proxy header names the client: `none` (direct; the socket address), `last-forwarded` (one trusted proxy that
 * appends to X-Forwarded-For, such as Render: the last entry is the address it saw, while earlier ones are whatever the
 * client sent), or `cloudflare` (CF-Connecting-IP, only safe when the origin accepts traffic from Cloudflare alone).
 */
export type ProxyMode = "none" | "last-forwarded" | "cloudflare";

export function parseProxyMode(value: string | undefined): ProxyMode {
	return value === "last-forwarded" || value === "cloudflare" ? value : "none";
}

/** Compares without stopping at the first difference, so the time taken says nothing about the secret. */
function sameSecret(given: string, secret: string): boolean {
	let diff = given.length ^ secret.length;
	for (let i = 0; i < secret.length; i++)
		diff |= given.charCodeAt(i) ^ secret.charCodeAt(i);
	return diff === 0;
}

/**
 * The client address for rate limiting. mcp-front answers connector handshakes outside Workers and forwards the tool
 * calls, so Cloudflare sees its address for all of them; with the shared `frontKey` it may name the real one.
 */
export function clientIp(
	headers: Headers,
	socketAddress: string | undefined,
	mode: ProxyMode,
	frontKey?: string,
): string {
	const front = headers.get("x-mcp-front-key");
	if (frontKey && front && sameSecret(front, frontKey)) {
		const real = headers.get("x-mcp-client-ip")?.trim();
		if (real) return real;
	}
	if (mode === "cloudflare") {
		const cf = headers.get("cf-connecting-ip")?.trim();
		if (cf) return cf;
	}
	if (mode === "last-forwarded") {
		const entries = (headers.get("x-forwarded-for") ?? "")
			.split(",")
			.map((e) => e.trim())
			.filter(Boolean);
		if (entries.length > 0) return entries[entries.length - 1];
	}
	return socketAddress ?? "unknown";
}

/** Anthropic's outbound IPv4 ranges, where claude.ai connector calls come from: [first address, prefix bits]. */
// https://platform.claude.com/docs/en/api/ip-addresses ("Outbound", not the inbound ranges).
const ANTHROPIC_OUTBOUND = [
	["160.79.104.0", 21], // NOSONAR S1313: Anthropic's documented outbound IPv4 ranges (platform.claude.com/docs/en/api/ip-addresses)
	["153.61.208.0", 20], // NOSONAR S1313: Anthropic's documented outbound IPv4 ranges (platform.claude.com/docs/en/api/ip-addresses)
] as const;

const ipv4Number = (ip: string): number =>
	ip.split(".").reduce((n, octet) => n * 256 + Number(octet), 0);

/** True when an address is one Anthropic sends requests from, so many unrelated accounts share it. */
export function isAnthropicOutbound(ip: string): boolean {
	if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) return false;
	const address = ipv4Number(ip);
	return ANTHROPIC_OUTBOUND.some(([first, bits]) => {
		const offset = address - ipv4Number(first);
		return offset >= 0 && offset < 2 ** (32 - bits);
	});
}

/**
 * The key a client is counted under: its IPv4 address, or the /64 of an IPv6 one. One subscriber gets a whole /64,
 * so counting single IPv6 addresses would let one client make billions of keys.
 */
export function rateKey(ip: string): string {
	const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
	if (mapped) return mapped[1];
	if (!ip.includes(":")) return ip;
	const [left, right] = ip.toLowerCase().replace(/%.*$/, "").split("::");
	const head = left ? left.split(":") : [];
	const tail = right ? right.split(":") : [];
	const fill =
		right === undefined ? 0 : Math.max(0, 8 - head.length - tail.length);
	const groups = [...head, ...Array(fill).fill("0"), ...tail];
	return `${groups
		.slice(0, 4)
		.map((g) => g.replace(/^0+(?=.)/, ""))
		.join(":")}::/64`;
}

/** At most `limit` tasks at once; `run` answers undefined instead of queueing when all slots are taken. */
export class Slots {
	private running = 0;

	constructor(private readonly limit: number) {}

	async run<T>(task: () => Promise<T>): Promise<T | undefined> {
		if (this.running >= this.limit) return undefined;
		this.running++;
		try {
			return await task();
		} finally {
			this.running--;
		}
	}
}

/** A map that forgets entries after `ttlMs` and drops the oldest when it holds more than `max`. */
export class TtlCache<T> {
	private entries = new Map<string, { value: T; at: number }>();

	constructor(
		private readonly ttlMs: number,
		private readonly max: number,
		private readonly now: () => number = Date.now,
	) {}

	get(key: string): T | undefined {
		const entry = this.entries.get(key);
		if (!entry) return undefined;
		if (this.now() - entry.at >= this.ttlMs) {
			this.entries.delete(key);
			return undefined;
		}
		return entry.value;
	}

	set(key: string, value: T) {
		this.entries.delete(key);
		this.entries.set(key, { value, at: this.now() });
		while (this.entries.size > this.max)
			this.entries.delete(this.entries.keys().next().value as string);
	}
}

export function securityHeaders(): Record<string, string> {
	return {
		"content-security-policy": [
			"default-src 'none'",
			// The inline script that closes the language menu (ui.ts LANG_MENU_JS); tests/lang-picker.test.ts checks this hash.
			"script-src 'sha256-h9apsYhF49DwGfJhPcSJJtkuK3nHw6A69Vh5wztxQN4=' https://flisk.si https://flisk.sh",
			"connect-src https://flisk.si https://flisk.sh https://analytics.flisk.si",
			"style-src 'unsafe-inline' https://flisk.si",
			"font-src https://raw.githubusercontent.com",
			"img-src 'self' https://devhunt.org https://flisk.si",
			"media-src 'self'",
			"base-uri 'none'",
			"form-action 'self'",
			"frame-ancestors https://analytics.flisk.si",
		].join("; "),
		"strict-transport-security": "max-age=31536000; includeSubDomains",
		"x-content-type-options": "nosniff",
		"referrer-policy": "strict-origin-when-cross-origin",
		"permissions-policy": "camera=(), microphone=(), geolocation=()",
	};
}
