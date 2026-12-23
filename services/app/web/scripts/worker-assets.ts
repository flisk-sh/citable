// Writes the how-it-works clip from video.generated.ts and the fixed MCP answers (static-lists.ts) to public/, where
// wrangler.toml's [assets] serves them.
// Run before `bunx wrangler@4 deploy` (the `deploy` script does both).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { staticLists } from "../src/static-lists";
import { VIDEO } from "../src/video.generated";

const out = join(import.meta.dir, "..", "public");
mkdirSync(out, { recursive: true });
for (const [name, file] of Object.entries(VIDEO)) {
	writeFileSync(join(out, name), Buffer.from(file.base64, "base64"));
	console.log(`public/${name}`);
}
for (const [name, body] of Object.entries(await staticLists())) {
	mkdirSync(dirname(join(out, name)), { recursive: true });
	writeFileSync(join(out, name), body);
	console.log(`public/${name}`);
}

// One privacy notice for every Flisk site (flisk-sh/gel ADR 0023). public/ is not in git, so the file is written here.
writeFileSync(
	join(out, "_redirects"),
	"/privacy https://flisk.si/privacy/ 301\n/privacy/ https://flisk.si/privacy/ 301\n",
);
console.log("public/_redirects");
