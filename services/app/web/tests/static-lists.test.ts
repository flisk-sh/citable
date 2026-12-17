import { expect, spyOn, test } from "bun:test";
import { createApp } from "../src/app";
import { logFixedId } from "../src/metrics";
import { FIXED_IDS, staticLists } from "../src/static-lists";

test("each file is exactly what /mcp answers to that client's question", async () => {
	const app = createApp({});
	const files = await staticLists();
	expect(Object.keys(files)).toHaveLength(FIXED_IDS.length);
	for (const { file, method, id } of FIXED_IDS) {
		const version = "2026-07-28";
		const live = await app.request("/mcp", {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"mcp-protocol-version": version,
				"mcp-method": method,
			},
			body: JSON.stringify({
				jsonrpc: "2.0",
				id,
				method,
				params: {
					_meta: {
						"io.modelcontextprotocol/protocolVersion": version,
						"io.modelcontextprotocol/clientInfo": { name: "t", version: "1" },
						"io.modelcontextprotocol/clientCapabilities": {},
					},
				},
			}),
		});
		expect(live.status).toBe(200);
		expect(JSON.parse(files[file] ?? "")).toEqual(await live.json());
	}
});

test("the id log holds the client kind, method and id of the opening questions only", () => {
	const log = spyOn(console, "log").mockImplementation(() => {});
	try {
		logFixedId({ id: 3, method: "tools/list" }, "Claude-User");
		logFixedId({ id: 0, method: "tools/list" }, "claude-code/2.1.347 (x)");
		logFixedId({ id: 3, method: "tools/list" }, "curl/8");
		logFixedId({ id: 3, method: "tools/list" }, undefined);
		logFixedId(
			{ id: 4, method: "tools/call", params: { url: "private.example" } },
			"Claude-User",
		);
		expect(log.mock.calls).toEqual([
			[
				'{"mcpIdClient":"claude-servers","mcpIdMethod":"tools/list","mcpId":"3"}',
			],
			['{"mcpIdClient":"claude-code","mcpIdMethod":"tools/list","mcpId":"0"}'],
		]);
	} finally {
		log.mockRestore();
	}
});
