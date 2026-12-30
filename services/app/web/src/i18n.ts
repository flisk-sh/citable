// Languages. The pages are written once per language here and picked per request (pickLang). The checks' own findings (checks.ts) stay in English; their titles
// are translated in `checkTitle`.

import type { Cause, CauseState } from "./causes";
import { es } from "./copy-es";
import { it } from "./copy-it";
import { zh } from "./copy-zh";
import { SITE } from "./site";

export const LANGS = ["en", "es", "it", "ko", "zh"] as const;
export type Lang = (typeof LANGS)[number];

/** Each language's name in its own script, and the short label the header pill shows for it. */
export const LANG_NAMES: Record<Lang, { native: string; short: string }> = {
	en: { native: "English", short: "EN" },
	es: { native: "Español", short: "ES" },
	it: { native: "Italiano", short: "IT" },
	ko: { native: "한국어", short: "한국어" },
	zh: { native: "简体中文", short: "中文" },
};

const isLang = (s: string | undefined): s is Lang =>
	!!s && (LANGS as readonly string[]).includes(s);

/** The language an Accept-Language header asks for first, by q weight; undefined when it names none we write. */
export function fromAcceptLanguage(
	header: string | undefined,
): Lang | undefined {
	if (!header) return undefined;
	const ranked = header
		.split(",")
		.map((part, index) => {
			const [tag, ...params] = part.trim().split(";");
			const q = params
				.map((p) => p.trim().match(/^q=([\d.]+)$/)?.[1])
				.find(Boolean);
			return {
				primary: tag.trim().toLowerCase().split("-")[0],
				q: q === undefined ? 1 : Number(q),
				index,
			};
		})
		.filter((l) => l.q > 0 && Number.isFinite(l.q))
		.sort((a, b) => b.q - a.q || a.index - b.index);
	return ranked.map((l) => l.primary).find(isLang);
}

/**
 * The language of a page: ?lang=, then the address (/es, /it, /ko, /zh), then the choice that every flisk.si site shares
 * (flisk-sh/.github ADR 0017), then the browser's own list, then English. Only a click in the language menu writes the
 * choice (LANG_MENU_JS in ui.ts). A browser can still send an older cookie of one site before the shared one, so the
 * last one counts; a language we do not write is passed over and stays chosen for the other sites.
 */
export function pickLang(input: {
	query?: string;
	address?: Lang;
	cookie?: string;
	acceptLanguage?: string;
}): Lang {
	const chosen = [
		...(input.cookie ?? "").matchAll(/(?:^|;\s*)flisk_lang=([a-z]{2})(?=;|$)/g),
	].pop()?.[1];
	// A choice from before the shared one. It is gone with the next click in the menu, or a year after it was made.
	const older = input.cookie?.match(/(?:^|;\s*)lang=(\w+)/)?.[1];
	return (
		(isLang(input.query) ? input.query : undefined) ??
		input.address ??
		(isLang(chosen) ? chosen : undefined) ??
		(isLang(older) ? older : undefined) ??
		fromAcceptLanguage(input.acceptLanguage) ??
		"en"
	);
}

export interface Copy {
	htmlLang: string;
	ogLocale: string;
	tagline: string;
	description: string;
	faq: { q: string; a: string }[];
	// header and footer
	navHow: string;
	navAbout: string;
	addressLabel: string;
	check: string;
	footerNote: string;
	footerOpen: string;
	footerBuilt: string;
	footerAbout: string;
	footerPrivacy: string;
	footerTerms: string;
	footerGrow: string;
	// home
	h1Before: string;
	h1Em: string;
	h1After: string;
	lede: (host: string) => string;
	note: string;
	tryLabel: string;
	sampleLabel: string;
	filmTitle: string;
	filmSub: string;
	filmCaption: string;
	howTitle: string;
	howSub: string;
	steps: [string, string][];
	checksTitle: string;
	checksSub: string;
	checks: [string, string][];
	mcpTitle: string;
	mcpSub: string;
	/** The link to the Claude directory listing, the first way to add it. */
	mcpConnect: string;
	mcpPrompts: string[];
	/** The line under the `claude mcp add` command, before the Claude and ChatGPT links. */
	mcpAdd: string;
	// report
	couldNotCheck: (host: string) => string;
	couldNotCheckDescription: (host: string) => string;
	couldNotRead: (error: string) => string;
	reportTitle: (host: string, score: number) => string;
	reportDescription: (
		host: string,
		score: number,
		grade: string,
		fixes: number,
	) => string;
	scoreAria: (score: number) => string;
	grade: string;
	nothingToFix: string;
	toFix: (n: number, worth: number) => string;
	checkedAt: (when: string) => string;
	checkAgain: string;
	answerEngines: string;
	allowedOf: (allowed: number, total: number) => string;
	allowed: string;
	blocked: string;
	training: (allowed: number, blocked: number) => string;
	partial: (status: string) => string;
	fixFirst: string;
	details: string;
	/** The three plain reasons, above the fixes. Their findings stay in English, like the checks'. */
	causesTitle: string;
	causeNames: Record<Cause["id"], string>;
	causeStates: Record<CauseState, string>;
	/** A passing report gets its own card: keep it, and re-check it. */
	winTitle: string;
	winText: string;
	winAdd: string;
	winBadge: string;
	askChatGpt: string;
	askClaude: string;
	/** The one card under a report that leads to Voto, Flisk's launch site. `host` is already escaped. */
	votoKicker: string;
	votoTitle: (host: string) => string;
	votoText: string;
	votoLaunch: string;
	proText: string;
	proLink: string;
	handedText: string;
	/** `link` is HTML; `address` is already escaped. */
	checkAgainInClaude: (link: string, address: string) => string;
	passing: string;
	notes: string;
	shareTitle: string;
	shareText: string;
	badgeTitle: string;
	badgeAlt: (score: number) => string;
	pointsByCheck: string;
	status: { pass: string; warn: string; fail: string; info: string };
	/** The drawing of the page as a crawler receives it (received.ts). */
	receivedTitle: string;
	missing: { title: string; description: string; h1: string };
	wordsReceived: (n: number) => string;
	seeFix: (n: number) => string;
	points: (n: number) => string;
	/** `grade` and `to` are HTML. */
	verdict: (grade: string, fixes: number, to: string) => string;
	verdictClean: (grade: string) => string;
	// prompts and share text
	fixPrompt: (url: string, score: number) => string;
	fixLine: string;
	shareMessage: (host: string, score: number) => string;
	shareSubject: (host: string, score: number) => string;
	// about
	aboutTitle: string;
	aboutDescription: string;
	aboutCrumb: string;
	aboutH1: string;
	aboutBody: (base: string) => string[];
	aboutQuestions: string;
}

const en: Copy = {
	htmlLang: "en",
	ogLocale: "en_US",
	tagline: SITE.tagline,
	description: SITE.description,
	faq: [...SITE.faq],
	navHow: "How it works",
	navAbout: "About",
	addressLabel: "Site address",
	check: "Check",
	footerNote:
		"reads pages the way an AI crawler does: no JavaScript, no model, no page saved.",
	footerOpen: "Open source",
	footerBuilt: "built and run with",
	footerAbout: "About the checker",
	footerPrivacy: "Privacy",
	footerTerms: "Terms",
	footerGrow: "Next step: get your first customers on",
	h1Before: "Can AI answers ",
	h1Em: "cite",
	h1After: " your site?",
	lede: (host) =>
		`Put <b>${host}/</b> in front of any address. Citable reads your page like AI crawlers do and tells you what keeps it out of their answers, with the fix.`,
	note: "<b>●</b> Free score in seconds · No signup · No page saved",
	tryLabel: "Try",
	sampleLabel: "Sample report",
	filmTitle: "From address to fix in 23 seconds.",
	filmSub:
		"Type the prefix, read the score, open a fix, and hand the whole list to your own AI.",
	filmCaption:
		"A 23-second film: citable.flisk.si/ is typed in front of vercel.com in a browser, the report scores it 93 out of 100, the camera moves to a check and its fix, and a click on Ask Claude hands the fixes to your own AI.",
	howTitle: "One address, one honest report.",
	howSub:
		"No account, no browser extension, no model guessing. Citable fetches what a crawler fetches and reads it the same way.",
	steps: [
		[
			"Prefix any address",
			"citable.flisk.si/your-site.com, or paste it in the box above. Any page works, not only home pages.",
		],
		[
			"Read it like a crawler",
			"The page, robots.txt, llms.txt and the sitemap, with no JavaScript, as the seven answer crawlers see them.",
		],
		[
			"Fix what blocks citations",
			"Each problem comes with the exact change to make, and a button that hands the list to your own AI.",
		],
	],
	checksTitle: "Ten checks, scored out of 100.",
	checksSub:
		"Weighted by how much each one decides whether an answer engine can quote you at all.",
	checks: [
		[
			"AI crawlers allowed",
			"robots.txt, read for each answer engine's crawler on its own.",
		],
		[
			"Indexable and quotable",
			"Status, HTTPS, and no noindex or nosnippet in the page or its headers.",
		],
		[
			"Readable without JavaScript",
			"The text is in the HTML the server sends, not painted in later.",
		],
		[
			"Title and description",
			"Present, and a length engines show next to the citation.",
		],
		["Structured data", "schema.org JSON-LD that says what the page is."],
		["Headings", "One h1, and h2 sections engines can quote on their own."],
		["Canonical address", "One address for the page, so citations add up."],
		["Sitemap", "Listed in robots.txt, so crawlers find every page."],
		["llms.txt", "A short map of the site written for language models."],
		["Response time", "Time to first byte, which crawlers on a budget notice."],
	],
	mcpTitle: "Ask your assistant directly.",
	mcpSub: "Citable is also an MCP server. Add it once, then ask, for example:",
	mcpConnect: "Add Citable (AI Search Checker) to Claude",
	mcpPrompts: [
		"Does ChatGPT see my website example.com?",
		"Check the AI visibility of example.com/pricing",
		"I changed robots.txt on example.com, check it again",
	],
	mcpAdd: "Or add a custom connector with that address in",
	couldNotCheck: (host) => `${host}: could not check`,
	couldNotCheckDescription: (host) =>
		`Citable could not read ${host}, so it cannot say whether ChatGPT, Claude, Perplexity and Google AI can cite it.`,
	couldNotRead: (error) => `Could not read the page: ${error}.`,
	reportTitle: (host, score) => `${host}: ${score}/100 for AI search`,
	reportDescription: (host, score, grade, fixes) =>
		`Can ChatGPT, Claude, Perplexity and Google AI cite ${host}? Score ${score}/100, grade ${grade}, ${fixes} ${fixes === 1 ? "thing" : "things"} to fix, each with the fix.`,
	scoreAria: (score) => `Score ${score} of 100`,
	grade: "grade",
	nothingToFix: "✓ Nothing to fix",
	toFix: (n, worth) =>
		`${n} ${n === 1 ? "thing" : "things"} to fix${worth > 0 ? `, worth up to ${worth} points` : ""}`,
	checkedAt: (when) => `Checked ${when} UTC`,
	checkAgain: "Check again",
	answerEngines: "Answer engines",
	allowedOf: (a, t) => `${a} of ${t} allowed`,
	allowed: "allowed",
	blocked: "blocked",
	training: (a, b) =>
		`Training crawlers: ${a} allowed, ${b} blocked. Not scored: it does not change whether answers cite you.`,
	partial: (status) =>
		`Partial report: the page answered ${status}, so its contents were not checked.`,
	causesTitle: "Can AI get in, read it, and tell what it is?",
	causeNames: {
		access: "Access",
		javascript: "Without JavaScript",
		statement: "What it says",
	},
	causeStates: {
		found: "Found",
		likely: "Likely",
		clear: "Clear",
		yours: "Your call",
		unknown: "Not checked",
	},
	fixFirst: "Fix first",
	details: "Details",
	winTitle: "Nothing to fix — keep it that way",
	winText:
		"AI crawlers can read this page today. What breaks it is a change nobody re-checks: a new robots.txt, a redesign, a move to another host. Check it again after the next change.",
	winAdd: "Add Citable to Claude",
	winBadge:
		"Or run it weekly in CI with flisk-sh/citable@v1 (urls: example.com), and put the badge in your README.",
	askChatGpt: "Ask ChatGPT",
	askClaude: "Ask Claude",
	votoKicker: "Found by AI is half of it",
	votoTitle: (host) => `Is ${host} yours? Get people to find it too`,
	votoText: "Launch it on Voto for free. Sign in with GitHub and pick a day.",
	votoLaunch: "Launch on Voto",
	proText: "Need to check many sites, with a report for clients?",
	proLink: "Get Citable Pro",
	handedText: "The text it hands over",
	checkAgainInClaude: (link, address) =>
		`After your changes are live, you can check again from Claude: add ${link}, then ask "Check ${address} again".`,
	passing: "Passing",
	notes: "Notes",
	shareTitle: "Share this score",
	shareText:
		"Opens the network in a new tab with the link. Citable receives nothing.",
	badgeTitle: "Show the score",
	badgeAlt: (score) => `AI search score ${score}`,
	pointsByCheck: "Points by check",
	status: { pass: "Pass", warn: "Improve", fail: "Fix", info: "Note" },
	receivedTitle: "Your page, as an AI crawler receives it",
	missing: {
		title: "No title",
		description: "No description",
		h1: "No main heading",
	},
	wordsReceived: (n) =>
		`${n.toLocaleString("en-US")} ${n === 1 ? "word" : "words"} of text without JavaScript`,
	seeFix: (n) => `See fix ${n}`,
	points: (n) => `${n === 1 ? "point" : "points"}`,
	verdict: (grade, fixes, to) =>
		`${grade}. ${fixes === 1 ? "One fix" : `${fixes} fixes`} would take it to ${to}.`,
	verdictClean: (grade) => `${grade}. AI crawlers can read and cite this page.`,
	fixPrompt: (url, score) =>
		`Citable checked ${url} for AI search (score ${score}/100). Help me fix these, most important first, with the exact code or config to change:`,
	fixLine: "Suggested fix",
	shareMessage: (host, score) =>
		`${host} scores ${score}/100 for AI search. Can ChatGPT, Claude and Perplexity cite it?`,
	shareSubject: (host, score) => `${host}: ${score}/100 for AI search`,
	aboutTitle: "About the checker",
	aboutDescription:
		"How Citable checks a site for AI search: what it fetches, the crawler it sends, what it stores, and answers to common questions.",
	aboutCrumb: "About",
	aboutH1: "How the checker works",
	aboutBody: (base) => [
		`For each check, Citable fetches the page, <code>/robots.txt</code>, <code>/llms.txt</code> and the sitemap, and identifies itself as <code>CitableBot/1.0 (+${base}/about)</code>. To find firewall rules it then asks for the page again under the names of up to three AI crawlers (OAI-SearchBot, Claude-SearchBot, PerplexityBot), and, if one is refused, like a browser; each of those requests also names Citable. It sends only GET requests, follows at most five redirects, reads at most 2 MB, and only reaches public addresses on ports 80 and 443.`,
		`A report is kept in memory for an hour so a shared link does not fetch the site again, then forgotten. No report is stored on disk; there is no database of reports and no account. For checks made from an AI assistant, anonymous counts are kept (whether it worked, a score range, which steps are open), never the address. Each MCP tool call also adds one to a total for the tool, kept in Cloudflare Durable Object storage: a tool name and a number, nothing about the call. The total is public at /api/count.`,
		`Robots rules are read as RFC 9309 says: the group that names a crawler, else the <code>*</code> group, and the longest matching rule. Citable does not pretend to be another crawler, so a firewall that blocks some user agents may treat the real ones differently.`,
		`The site counts pageviews and which links and buttons are clicked, with cookieless analytics (Flisk Analytics): no cookies, no fingerprinting, nothing that identifies a visitor — a random session id lives in the tab's memory and goes with it. A report's address is part of the page path, so the count does include which sites were looked up, but never who looked.`,
	],
	aboutQuestions: "Questions",
};

const ko: Copy = {
	htmlLang: "ko",
	ogLocale: "ko_KR",
	tagline: "AI 답변이 내 사이트를 인용할 수 있을까요?",
	description:
		"ChatGPT, Claude, Perplexity, Google AI Overviews가 어떤 페이지든 크롤링하고 읽고 인용할 수 있는지 크롤러별로 확인하고 해결 방법까지 알려 드립니다. 무료, 가입 불필요.",
	faq: [
		{
			q: "사이트는 어떻게 검사하나요?",
			a: "주소 앞에 citable.flisk.si/를 붙이세요. 예: citable.flisk.si/example.com, 또는 citable.flisk.si/example.com/pricing 같은 개별 페이지.",
		},
		{
			q: "Citable은 어떤 AI 크롤러를 확인하나요?",
			a: "답변을 만들기 위해 페이지를 가져오는 크롤러입니다: OAI-SearchBot과 ChatGPT-User, Claude-SearchBot과 Claude-User, PerplexityBot, Googlebot, Bingbot. GPTBot, ClaudeBot, Google-Extended, CCBot 같은 학습용 크롤러는 차단도 정당한 선택이므로 따로 표시하고 점수에는 넣지 않습니다.",
		},
		{
			q: "Citable은 AI를 사용하나요?",
			a: "아니요. 모든 검사는 결정적입니다: robots.txt, 응답 헤더, 그리고 JavaScript를 실행하지 않는 크롤러가 보는 HTML만 읽습니다. 'ChatGPT에 물어보기'와 'Claude에 물어보기' 버튼은 수정 목록을 여러분의 어시스턴트에게 넘겨 줄 뿐입니다.",
		},
		{
			q: "API나 MCP 서버가 있나요?",
			a: "네: /api/check?url=example.com 은 JSON으로 답하고, /badge/example.com.svg 는 README용 배지이며, /mcp 는 읽기 전용 도구 check_site 하나를 가진 MCP 서버입니다. 모두 키가 필요 없습니다.",
		},
		{
			q: "Claude에서는 어떻게 사용하나요?",
			a: 'Claude 커넥터 디렉터리(claude.ai/directory/connectors/ai-search-checker)에서 Citable (AI Search Checker)을 추가한 뒤 "ChatGPT가 내 웹사이트 example.com을 볼 수 있어?"라고 물어보세요.',
		},
		{
			q: "무엇이 저장되나요?",
			a: "리포트는 디스크에 저장하지 않습니다. 공유 링크가 사이트를 다시 가져오지 않도록 리포트를 한 시간 동안 메모리에만 두었다가 잊어버립니다. AI 어시스턴트에서 실행한 검사는 익명 통계(성공 여부, 점수 구간, 남은 단계)만 남기며 주소는 남기지 않습니다. MCP 도구 호출 횟수도 도구 이름과 합계만 저장하며(호출 내용은 저장하지 않음) /api/count 에서 공개됩니다.",
		},
	],
	navHow: "작동 방식",
	navAbout: "소개",
	addressLabel: "사이트 주소",
	check: "검사",
	footerNote:
		"AI 크롤러처럼 페이지를 읽습니다: JavaScript 없이, 모델 없이, 페이지를 저장하지 않고.",
	footerOpen: "오픈 소스",
	footerBuilt: "제작 및 운영:",
	footerAbout: "검사기 소개",
	footerPrivacy: "개인정보",
	footerTerms: "이용약관",
	footerGrow: "다음 단계: 첫 고객 만나기",
	h1Before: "AI 답변이 내 사이트를 ",
	h1Em: "인용",
	h1After: "할 수 있을까요?",
	lede: (host) =>
		`어떤 주소든 앞에 <b>${host}/</b>를 붙이세요. Citable이 AI 크롤러처럼 페이지를 읽고, 답변에서 빠지는 이유와 해결 방법을 알려 드립니다.`,
	note: "<b>●</b> 몇 초 만에 무료 점수 · 가입 불필요 · 페이지 저장 없음",
	tryLabel: "예시",
	sampleLabel: "샘플 리포트",
	filmTitle: "주소 입력부터 수정까지 23초.",
	filmSub:
		"접두사를 붙이고, 점수를 확인하고, 수정 방법을 열고, 전체 목록을 내 AI에게 넘겨 보세요.",
	filmCaption:
		"23초 영상: 브라우저에서 vercel.com 앞에 citable.flisk.si/ 를 입력하면 리포트가 100점 만점에 93점을 매기고, 화면이 한 검사와 그 수정 방법으로 이동하며, 'Claude에 물어보기'를 누르면 수정 목록이 내 AI에게 전달됩니다.",
	howTitle: "주소 하나, 정직한 리포트 하나.",
	howSub:
		"계정도, 브라우저 확장 프로그램도, 모델의 추측도 없습니다. Citable은 크롤러가 가져오는 것을 가져와 크롤러와 같은 방식으로 읽습니다.",
	steps: [
		[
			"아무 주소 앞에 붙이기",
			"citable.flisk.si/your-site.com 처럼 입력하거나 위 입력란에 붙여 넣으세요. 홈페이지뿐 아니라 모든 페이지가 됩니다.",
		],
		[
			"크롤러처럼 읽기",
			"페이지, robots.txt, llms.txt, 사이트맵을 JavaScript 없이, 일곱 개 답변 크롤러가 보는 그대로 읽습니다.",
		],
		[
			"인용을 막는 문제 고치기",
			"각 문제마다 정확한 수정 방법과 목록을 내 AI에게 넘기는 버튼이 함께 나옵니다.",
		],
	],
	checksTitle: "열 가지 검사, 100점 만점.",
	checksSub:
		"각 항목이 답변 엔진이 내 사이트를 인용할 수 있는지를 얼마나 좌우하는지에 따라 가중치를 둡니다.",
	checks: [
		["AI 크롤러 허용", "답변 엔진별 크롤러마다 robots.txt를 따로 읽습니다."],
		[
			"색인 및 인용 가능",
			"상태 코드, HTTPS, 그리고 페이지나 헤더에 noindex·nosnippet이 없는지 확인합니다.",
		],
		[
			"JavaScript 없이 읽기 가능",
			"텍스트가 나중에 그려지는 것이 아니라 서버가 보내는 HTML에 들어 있어야 합니다.",
		],
		[
			"제목과 설명",
			"있어야 하며, 검색 엔진이 인용 옆에 보여 주는 길이여야 합니다.",
		],
		["구조화 데이터", "페이지가 무엇인지 알려 주는 schema.org JSON-LD."],
		["제목 구조", "h1은 하나, 그리고 엔진이 따로 인용할 수 있는 h2 섹션."],
		["표준 주소", "페이지당 주소 하나, 그래야 인용이 합산됩니다."],
		["사이트맵", "robots.txt에 등록되어 크롤러가 모든 페이지를 찾도록 합니다."],
		["llms.txt", "언어 모델을 위해 작성한 사이트 요약 지도."],
		[
			"응답 시간",
			"첫 바이트까지의 시간으로, 제한된 예산으로 움직이는 크롤러가 신경 씁니다.",
		],
	],
	mcpTitle: "어시스턴트에게 바로 물어보세요.",
	mcpSub: "Citable은 MCP 서버이기도 합니다. 한 번 추가한 뒤 이렇게 물어보세요:",
	mcpConnect: "Claude에 Citable (AI Search Checker) 추가하기",
	mcpPrompts: [
		"ChatGPT가 내 웹사이트 example.com을 볼 수 있어?",
		"example.com/pricing의 AI 가시성을 검사해 줘",
		"example.com의 robots.txt를 바꿨어, 다시 검사해 줘",
	],
	mcpAdd: "또는 위 주소를 사용해 커넥터를 추가하세요:",
	couldNotCheck: (host) => `${host}: 검사할 수 없음`,
	couldNotCheckDescription: (host) =>
		`Citable이 ${host}을(를) 읽지 못해 ChatGPT, Claude, Perplexity, Google AI가 인용할 수 있는지 알 수 없습니다.`,
	couldNotRead: (error) => `페이지를 읽을 수 없습니다: ${error}.`,
	reportTitle: (host, score) => `${host}: AI 검색 ${score}/100`,
	reportDescription: (host, score, grade, fixes) =>
		`ChatGPT, Claude, Perplexity, Google AI가 ${host}을(를) 인용할 수 있을까요? ${score}/100점, ${grade}등급, 수정할 항목 ${fixes}개와 각각의 해결 방법.`,
	scoreAria: (score) => `100점 만점에 ${score}점`,
	grade: "등급",
	nothingToFix: "✓ 수정할 항목 없음",
	toFix: (n, worth) =>
		`수정할 항목 ${n}개${worth > 0 ? `, 최대 ${worth}점 상승 가능` : ""}`,
	checkedAt: (when) => `${when} UTC에 검사`,
	checkAgain: "다시 검사",
	answerEngines: "답변 엔진",
	allowedOf: (a, t) => `${t}개 중 ${a}개 허용`,
	allowed: "허용",
	blocked: "차단",
	training: (a, b) =>
		`학습용 크롤러: ${a}개 허용, ${b}개 차단. 답변의 인용 여부에는 영향이 없으므로 점수에 넣지 않습니다.`,
	partial: (status) =>
		`부분 리포트: 페이지가 ${status}(으)로 응답해 내용은 검사하지 못했습니다.`,
	causesTitle: "AI가 들어와서 읽고, 무엇인지 알 수 있나요?",
	causeNames: {
		access: "접근",
		javascript: "JavaScript 없이",
		statement: "페이지가 말하는 것",
	},
	causeStates: {
		found: "문제 발견",
		likely: "가능성 높음",
		clear: "문제 없음",
		yours: "직접 판단",
		unknown: "확인 안 됨",
	},
	fixFirst: "먼저 수정",
	details: "자세히",
	winTitle: "고칠 것이 없습니다 — 이 상태를 유지하세요",
	winText:
		"지금은 AI 크롤러가 이 페이지를 읽을 수 있습니다. 이것을 깨뜨리는 것은 아무도 다시 확인하지 않는 변경입니다: 새 robots.txt, 리디자인, 호스팅 이동. 다음 변경 후에 다시 확인하세요.",
	winAdd: "Claude에 Citable 추가",
	winBadge:
		"또는 CI에서 주간으로 실행하세요: - uses: flisk-sh/citable@v1 (urls: example.com) — 그리고 README에 배지를 넣으세요.",
	askChatGpt: "ChatGPT에 물어보기",
	askClaude: "Claude에 물어보기",
	votoKicker: "AI에게 발견되는 것은 절반입니다",
	votoTitle: (host) => `${host}의 주인이신가요? 사람들도 찾게 하세요`,
	votoText:
		"Voto에 무료로 출시하세요. GitHub로 로그인하고 날짜를 고르면 됩니다.",
	votoLaunch: "Voto에 출시하기",
	proText: "여러 사이트를 검사하고 고객용 보고서가 필요하신가요?",
	proLink: "Citable Pro 문의하기",
	handedText: "전달되는 텍스트",
	checkAgainInClaude: (link, address) =>
		`변경 사항을 배포한 뒤 Claude에서 다시 검사할 수 있습니다: ${link}를 추가하고 "${address} 다시 검사해 줘"라고 물어보세요.`,
	passing: "통과",
	notes: "참고",
	shareTitle: "점수 공유하기",
	shareText:
		"링크와 함께 새 탭에서 해당 네트워크가 열립니다. Citable은 아무것도 받지 않습니다.",
	badgeTitle: "점수 배지 달기",
	badgeAlt: (score) => `AI 검색 점수 ${score}`,
	pointsByCheck: "검사별 점수",
	status: { pass: "통과", warn: "개선", fail: "수정", info: "참고" },
	receivedTitle: "AI 크롤러가 받는 내 페이지",
	missing: {
		title: "제목 없음",
		description: "설명 없음",
		h1: "주 제목(h1) 없음",
	},
	wordsReceived: (n) =>
		`JavaScript 없이 읽히는 단어 ${n.toLocaleString("en-US")}개`,
	seeFix: (n) => `수정 ${n} 보기`,
	points: () => "점",
	verdict: (grade, fixes, to) =>
		`${grade}. ${fixes}가지를 수정하면 ${to}점이 됩니다.`,
	verdictClean: (grade) =>
		`${grade}. AI 크롤러가 이 페이지를 읽고 인용할 수 있습니다.`,
	fixPrompt: (url, score) =>
		`Citable이 ${url}을(를) AI 검색 기준으로 검사했습니다(점수 ${score}/100). 중요한 것부터 순서대로, 바꿔야 할 정확한 코드나 설정과 함께 고치도록 도와주세요. 한국어로 답해 주세요:`,
	fixLine: "권장 수정",
	shareMessage: (host, score) =>
		`${host}의 AI 검색 점수는 ${score}/100입니다. ChatGPT, Claude, Perplexity가 인용할 수 있을까요?`,
	shareSubject: (host, score) => `${host}: AI 검색 ${score}/100`,
	aboutTitle: "검사기 소개",
	aboutDescription:
		"Citable이 AI 검색을 위해 사이트를 검사하는 방법: 무엇을 가져오는지, 어떤 크롤러를 보내는지, 무엇을 저장하는지, 자주 묻는 질문.",
	aboutCrumb: "소개",
	aboutH1: "검사기는 이렇게 작동합니다",
	aboutBody: (base) => [
		`검사 한 번마다 Citable은 해당 페이지, <code>/robots.txt</code>, <code>/llms.txt</code>, 사이트맵을 가져오며 <code>CitableBot/1.0 (+${base}/about)</code> 으로 자신을 밝힙니다. 방화벽 규칙을 찾기 위해 AI 크롤러(OAI-SearchBot, Claude-SearchBot, PerplexityBot) 이름으로 최대 세 번 페이지를 다시 요청하고, 거부되면 브라우저처럼 한 번 더 요청합니다. 이 요청에도 Citable 이름이 함께 적힙니다. 또한 GET 요청만 보내며, 리다이렉트는 최대 다섯 번 따라가고, 최대 2MB까지 읽고, 80번과 443번 포트의 공개 주소에만 접근합니다.`,
		`리포트는 공유 링크가 사이트를 다시 가져오지 않도록 한 시간 동안 메모리에 보관했다가 잊어버립니다. 리포트는 디스크에 저장하지 않으며 리포트 데이터베이스도 계정도 없습니다. AI 어시스턴트에서 실행한 검사는 익명 통계(성공 여부, 점수 구간, 남은 단계)만 남기며 주소는 남기지 않습니다. MCP 도구를 호출할 때마다 Cloudflare Durable Object 저장소의 도구별 합계에 1이 더해집니다. 도구 이름과 숫자만 저장하며 호출 내용은 저장하지 않습니다. 합계는 /api/count 에서 공개됩니다.`,
		`robots 규칙은 RFC 9309에 따라 읽습니다: 크롤러를 지정한 그룹, 없으면 <code>*</code> 그룹, 그리고 가장 길게 일치하는 규칙. Citable은 다른 크롤러인 척하지 않으므로, 일부 user agent를 막는 방화벽은 실제 크롤러를 다르게 취급할 수 있습니다.`,
		`사이트는 쿠키 없는 통계(Flisk Analytics)로 페이지 조회 수와 어떤 링크·버튼이 클릭되는지를 셉니다. 쿠키도, 지문도, 방문자를 식별하는 것도 없습니다. 무작위 세션 ID는 탭의 메모리에만 있다가 탭과 함께 사라집니다. 리포트 주소는 페이지 경로의 일부이므로 어떤 사이트를 확인했는지는 남지만, 누가 확인했는지는 남지 않습니다.`,
	],
	aboutQuestions: "자주 묻는 질문",
};

export const COPY: Record<Lang, Copy> = { en, es, it, ko, zh };

/** The report's check titles, which checks.ts writes in English, in the other languages. */
const CHECK_TITLES: Record<Exclude<Lang, "en">, Record<string, string>> = {
	es: {
		"AI answer engines can crawl the page":
			"Los motores de IA pueden rastrear la página",
		"Model training crawlers": "Rastreadores de entrenamiento",
		"The page can be indexed and quoted": "La página se puede indexar y citar",
		"Readable without JavaScript": "Legible sin JavaScript",
		"Title and description": "Título y descripción",
		"Structured data (schema.org)": "Datos estructurados (schema.org)",
		Headings: "Encabezados",
		"Canonical address": "Dirección canónica",
		Sitemap: "Sitemap",
		"llms.txt": "llms.txt",
		"Response time": "Tiempo de respuesta",
	},
	it: {
		"AI answer engines can crawl the page":
			"I motori di risposta IA possono scansionare la pagina",
		"Model training crawlers": "Crawler di addestramento",
		"The page can be indexed and quoted":
			"La pagina può essere indicizzata e citata",
		"Readable without JavaScript": "Leggibile senza JavaScript",
		"Title and description": "Titolo e descrizione",
		"Structured data (schema.org)": "Dati strutturati (schema.org)",
		Headings: "Intestazioni",
		"Canonical address": "Indirizzo canonico",
		Sitemap: "Sitemap",
		"llms.txt": "llms.txt",
		"Response time": "Tempo di risposta",
	},
	zh: {
		"AI answer engines can crawl the page": "AI 回答引擎可以抓取页面",
		"Model training crawlers": "模型训练爬虫",
		"The page can be indexed and quoted": "页面可以被索引和引用",
		"Readable without JavaScript": "无需 JavaScript 即可阅读",
		"Title and description": "标题和描述",
		"Structured data (schema.org)": "结构化数据 (schema.org)",
		Headings: "标题层级",
		"Canonical address": "规范网址",
		Sitemap: "站点地图",
		"llms.txt": "llms.txt",
		"Response time": "响应时间",
	},
	ko: {
		"AI answer engines can crawl the page":
			"AI 답변 엔진이 페이지를 크롤링할 수 있음",
		"Model training crawlers": "모델 학습용 크롤러",
		"The page can be indexed and quoted": "페이지를 색인하고 인용할 수 있음",
		"Readable without JavaScript": "JavaScript 없이 읽기 가능",
		"Title and description": "제목과 설명",
		"Structured data (schema.org)": "구조화 데이터 (schema.org)",
		Headings: "제목 구조",
		"Canonical address": "표준 주소",
		Sitemap: "사이트맵",
		"llms.txt": "llms.txt",
		"Response time": "응답 시간",
	},
};

export const checkTitle = (lang: Lang, title: string): string =>
	lang === "en" ? title : (CHECK_TITLES[lang][title] ?? title);

/** The path prefix a language's pages live under: /es, /it, /ko or /zh, and English at the root. */
export const pfx = (lang: Lang): string => (lang === "en" ? "" : `/${lang}`);
