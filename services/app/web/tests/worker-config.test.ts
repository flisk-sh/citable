import { expect, test } from "bun:test";

// On 2026-12-27 a check of platform.flisk.si, started on Platform, got HTTP 522 from Cloudflare instead of the page: a Worker that
// reads an address of its own zone may be sent past the Worker that serves it. This flag makes Cloudflare treat it as any address.
test("the Worker reads pages over the public internet, also those of flisk.si", async () => {
	const file = Bun.file(new URL("../wrangler.toml", import.meta.url));
	const config = Bun.TOML.parse(await file.text()) as {
		compatibility_flags: string[];
	};
	expect(config.compatibility_flags).toContain("global_fetch_strictly_public");
});
