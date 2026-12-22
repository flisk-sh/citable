// A small Markdown reader for PRIVACY.md: headings, paragraphs, bullet lists, `code`, **bold** and [links](https://…).
// Nothing else is supported on purpose; the file is ours and written in that subset. Text is escaped first.
import { esc } from "./seo";

function inline(text: string): string {
	return esc(text)
		.replace(/`([^`]+)`/g, "<code>$1</code>")
		.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
		.replace(
			/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g,
			'<a href="$2" rel="noopener">$1</a>',
		);
}

/** The first `# ` heading's text, or "". */
export function markdownTitle(md: string): string {
	return /^# (.+)$/m.exec(md)?.[1].trim() ?? "";
}

/** HTML for the body of `md`, without its first `# ` heading (the page writes that itself). */
export function markdownToHtml(md: string): string {
	const out: string[] = [];
	let list: string[] | undefined;
	let para: string[] = [];
	const flushPara = () => {
		if (para.length) out.push(`<p>${inline(para.join(" "))}</p>`);
		para = [];
	};
	const flushList = () => {
		if (list)
			out.push(`<ul>${list.map((i) => `<li>${inline(i)}</li>`).join("")}</ul>`);
		list = undefined;
	};
	for (const line of md.split("\n")) {
		const heading = /^(#{1,3}) (.+)$/.exec(line);
		const item = /^- (.+)$/.exec(line);
		if (heading) {
			flushPara();
			flushList();
			if (heading[1] === "#") continue;
			const level = heading[1].length;
			out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
		} else if (item) {
			flushPara();
			list ??= [];
			list.push(item[1]);
		} else if (line.trim() === "") {
			flushPara();
			flushList();
		} else para.push(line.trim());
	}
	flushPara();
	flushList();
	return out.join("\n");
}
