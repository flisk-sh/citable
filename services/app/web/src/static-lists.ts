// The two questions every Claude session opens with, answered as files. Cloudflare serves files without running the
// Worker, so they do not count against the 100,000 free requests a day; on 2026-12-17 these questions were nearly all
// of this Worker's ~37,000. A redirect rule on the zone sends `POST /mcp` here with a 302, which turns it into a GET.
//
// A JSON-RPC answer has to repeat the question's id and a file cannot, so there is one file per id a client always
// uses. A client whose id is not here must never be redirected: it would wait for an answer that never comes.
import { handleMcp } from "./mcp";

/** Read from real clients. Claude Code 2.1.332, 2.1.345 and 2.1.347, checked 2026-12-17. */
export const FIXED_IDS = [
	{
		file: "mcp-lists/claude-code-discover.json",
		method: "server/discover",
		id: "server-discover-probe-1",
	},
	{
		file: "mcp-lists/claude-code-tools.json",
		method: "tools/list",
		id: 0,
	},
] as const;

/** File name to body, made by the same code that answers `/mcp`, so a file cannot drift from the live answer. */
export async function staticLists(): Promise<Record<string, string>> {
	const files: Record<string, string> = {};
	for (const { file, method, id } of FIXED_IDS) {
		const answer = await handleMcp(
			{ jsonrpc: "2.0", id, method },
			async () => ({ error: "not used" }),
			true,
		);
		files[file] = JSON.stringify(answer);
	}
	return files;
}
