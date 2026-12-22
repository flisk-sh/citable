// Writes the how-it-works clip from video.generated.ts and the fixed MCP answers (static-lists.ts) to public/, where
// wrangler.toml's [assets] serves them.
// Run before `bunx wrangler@4 deploy` (the `deploy` script does both).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { markdownTitle, markdownToHtml } from "../src/markdown";
import { staticLists } from "../src/static-lists";
import { privacyPage } from "../src/ui";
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

// /privacy: PRIVACY.md at the repository root, drawn in the site's own page, so the file and the page cannot differ.
const md = readFileSync(
	join(import.meta.dir, "../../../../PRIVACY.md"),
	"utf8",
);
writeFileSync(
	join(out, "privacy.html"),
	privacyPage(
		"https://citable.flisk.si/",
		markdownTitle(md),
		markdownToHtml(md),
	),
);
console.log("public/privacy.html");
