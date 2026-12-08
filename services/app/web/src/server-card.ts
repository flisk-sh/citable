// The MCP Server Card, so a client or scanner can find the /mcp server from this host's /.well-known.
import { SERVER_INFO } from "./mcp";
import { SITE } from "./site";

/** Both paths in use for the card: byte-identical answers, plus the /mcp/server-card alias a catalogue probes. */
export const SERVER_CARD_PATHS = [
	"/.well-known/mcp-server-card.json",
	"/.well-known/mcp/server-card.json",
	"/mcp/server-card",
];

/** The card, with the host taken from SITE.url (the one constant for it). */
export function serverCard() {
	return {
		// The v1 server-card path 404s; this is the schema the registry itself serves and server.json names.
		$schema:
			"https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
		name: "si.flisk/citable",
		title: SERVER_INFO.title,
		description:
			"AI visibility check: can ChatGPT, Claude and Perplexity read your website? Free, no account.",
		version: SERVER_INFO.version,
		websiteUrl: SITE.url,
		remotes: [{ type: "streamable-http", url: `${SITE.url}mcp` }],
	};
}

export const serverCardJson = () =>
	`${JSON.stringify(serverCard(), null, 2)}\n`;
