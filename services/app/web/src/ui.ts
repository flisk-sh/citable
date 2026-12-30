// The pages, rendered on the server with no JavaScript: the home page with its form, a report, and the badge. The
// Content-Security-Policy in index.ts allows no scripts at all.
import type { CauseState } from "./causes";
import { type Check, CRAWLERS, type Report } from "./checks";
import { COPY, checkTitle, LANG_NAMES, LANGS, type Lang, pfx } from "./i18n";
import { received } from "./received";
import { esc, faqJsonLd, head, ICONS, type PageMeta } from "./seo";
import { SITE } from "./site";

export const EXAMPLES = ["stripe.com", "vercel.com", "nytimes.com", "flisk.sh"];

const STYLE = `
:root{--bg:#f3f5f9;--card:#fff;--surface:#fff;--sunk:#e7ebf3;--fg:#131a2a;--muted:#4a5266;--line:#d6dbe6;--accent:#2d4cc8;--accent-fg:#fff;--pass:#17734a;--warn:#8f5600;--fail:#c4281c;--info:#5a6377;--mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace}
@media (prefers-color-scheme:dark){:root{--bg:#0f131b;--card:#171d29;--surface:#171d29;--sunk:#202838;--fg:#e8ebf2;--muted:#a8b2c6;--line:#2a3243;--accent:#9db0ff;--accent-fg:#10162a;--pass:#55c98f;--warn:#e2ab55;--fail:#ff8073;--info:#9aa4b8}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;scroll-padding-top:90px}
body{margin:0;background:var(--bg);color:var(--fg);font:400 16px/1.6 "Flisk Sans",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:normal;-webkit-font-smoothing:antialiased}
.skip-link{position:absolute;left:-9999px;top:0;z-index:100;padding:10px 14px;background:var(--surface);color:var(--fg);border:1px solid var(--line);border-radius:6px;font-weight:600}.skip-link:focus{left:12px;top:12px;outline:2px solid var(--accent);outline-offset:2px}
a{color:var(--accent);text-underline-offset:3px}code{font-family:var(--mono);font-size:.9em;background:var(--sunk);padding:1px 6px;border-radius:6px}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.wrap{max-width:1080px;margin:0 auto;padding:0 24px}.narrow{max-width:820px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
header.bar{border-bottom:1px solid var(--line);background:var(--bg)}
header.bar .wrap{display:flex;align-items:center;gap:20px;min-height:64px;flex-wrap:nowrap;padding-top:10px;padding-bottom:10px}
header.bar .brand{flex:none;white-space:nowrap}
.brand{display:flex;align-items:center;gap:10px;color:var(--fg);text-decoration:none;font-weight:750;font-size:18px;letter-spacing:-.01em}.brand img{width:28px;height:28px;border-radius:7px}
nav{display:flex;gap:22px;margin-left:auto;font-size:15px}nav a{color:var(--muted);text-decoration:none}nav a:hover{color:var(--fg)}
.lang{position:relative;flex:none;margin:0;color:var(--fg);font-size:14px;white-space:nowrap}
.lang summary{display:inline-flex;align-items:center;gap:6px;width:auto;min-height:0;padding:5px 12px;border:1px solid var(--line);border-radius:999px;background:transparent;color:var(--fg);font:inherit;font-weight:500;line-height:1.4;white-space:nowrap;cursor:pointer;list-style:none}
.lang summary::-webkit-details-marker{display:none}
.lang summary:hover,.lang[open] summary{border-color:var(--muted)}
.lang summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.lang summary svg{flex:none;width:15px;height:15px}
.lang-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:60;display:grid;gap:2px;min-width:11rem;padding:6px;background:var(--surface);border:1px solid var(--line);border-radius:12px;box-shadow:0 18px 40px -20px rgba(0,0,0,.4)}
.lang-menu a{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 10px;border-radius:8px;color:var(--fg);text-decoration:none;font-size:14px;white-space:nowrap}
.lang-menu a:hover{background:var(--sunk)}
.lang-menu a[aria-current="true"]{color:var(--pass);font-weight:600}
.lang-menu a[aria-current="true"]::after{content:"\\2713"}
/* The header stays on one row: the search form gives way first (its host prefix hides below 860px), then the nav (hidden below 1000px when a form is shown). */
@media (max-width:860px){.bar .addr .pre{display:none}}
@media (max-width:1000px){.bar form+nav{display:none}.bar form+nav+.lang{margin-left:auto}}
.addr{display:flex;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:6px}
.addr:focus-within{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.addr .pre{font-family:var(--mono);color:var(--muted);padding-left:12px;white-space:nowrap;font-size:16px}
.addr input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:var(--fg);font:500 16px var(--mono);padding:12px 6px}
.addr button,.btn{display:inline-block;font:inherit;font-weight:650;border:0;border-radius:8px;background:var(--accent);color:var(--accent-fg);padding:12px 22px;cursor:pointer;white-space:nowrap;text-decoration:none;text-align:center}
.addr button:hover,.btn:hover{background:color-mix(in srgb,var(--accent) 86%,var(--fg))}
.btn.second{background:transparent;color:var(--fg);box-shadow:inset 0 0 0 1px var(--line)}.btn.second:hover{background:var(--sunk)}
.bar .addr{flex:1 1 0;min-width:0;max-width:440px;padding:4px;border-radius:12px;box-shadow:none}.bar .addr input{padding:8px 4px;font-size:14px}.bar .addr .pre{font-size:14px;padding-left:10px}.bar .addr button{padding:8px 14px;font-size:14px}
.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,460px);gap:30px 56px;align-items:start;padding-top:56px}
h1{font-size:clamp(34px,5.2vw,56px);line-height:1.05;letter-spacing:-.016em;font-weight:450;margin:0 0 18px;text-wrap:balance}h1 em{font-style:normal}
h2{font-size:clamp(23px,3vw,30px);line-height:1.2;letter-spacing:-.016em;margin:0 0 12px;font-weight:450}h3{font-size:17px;margin:0 0 8px;font-weight:450;letter-spacing:-.016em}
.lede,.sub{color:var(--muted);font-size:18px;max-width:56ch;margin:0 0 26px}
.note{margin:12px 0 0;font-size:14px;color:var(--muted)}
.examples{margin:14px 0 0;font-size:14px;color:var(--muted);display:flex;gap:4px 16px;flex-wrap:wrap;align-items:center}.examples a{font:13px/1.8 var(--mono)}
section.block{padding:72px 0 0}
.weights{list-style:none;margin:0;padding:0}.weights li{display:grid;grid-template-columns:3ch minmax(0,17em) minmax(0,1fr);gap:18px;padding:10px 0;border-top:1px solid var(--line);align-items:baseline}.weights i{font:600 14px var(--mono);text-align:right}.weights span{color:var(--muted);font-size:15px}
.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:28px}.steps b{display:block;font-size:17px;margin-bottom:4px}.steps p{margin:0;color:var(--muted)}
.term,pre{background:var(--sunk);color:var(--fg);border-radius:8px;padding:12px 14px;font:13px/1.6 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;margin:10px 0 0}.term s{text-decoration:none;color:var(--muted)}
.film{margin:0;border-radius:8px;overflow:hidden;border:1px solid var(--line)}.film video,.film img{display:block;width:100%;height:auto}.film .still{display:none}
@media (prefers-reduced-motion:reduce){.film video{display:none}.film .still{display:block}}
.pass{--c:var(--pass)}.warn{--c:var(--warn)}.fail{--c:var(--fail)}.info{--c:var(--info)}
.host{margin:0;font-size:20px;font-weight:650;overflow-wrap:anywhere}.at{margin:2px 0 26px;color:var(--muted);font-size:14px;overflow-wrap:anywhere}
h1.score{font-size:clamp(88px,13vw,136px);line-height:.86;font-weight:450;letter-spacing:-.016em;margin:0;color:var(--c);font-variant-numeric:tabular-nums}.score small{font-size:.26em;letter-spacing:-.01em;font-weight:600;color:var(--muted);margin-left:.2em}
.verdict{font-size:20px;line-height:1.45;margin:20px 0 4px;max-width:34ch;text-wrap:pretty}.verdict b{color:var(--c)}.verdict b+b{color:var(--fg)}
.meta{margin:0 0 22px;color:var(--muted);font-size:15px}.row{display:flex;gap:10px;flex-wrap:wrap}
.voto{margin:22px 0 0;padding:18px 20px;border:2px solid var(--warn);border-radius:12px;background:var(--card)}.voto .kicker{margin:0;font-size:13px;font-weight:700;color:var(--warn)}.voto h2{margin:6px 0 4px;font-size:20px;line-height:1.3;overflow-wrap:anywhere}.voto p{margin:0 0 14px;font-size:15px}.voto .kicker{margin:0}.voto .btn{background:var(--fg);color:var(--bg)}.voto .btn:hover{background:color-mix(in srgb,var(--fg) 86%,var(--bg))}
.split{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}.split li{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) 4.4em;gap:14px;align-items:center;padding:7px 0;border-bottom:1px solid var(--line);font-size:15px;line-height:1.35}
.track{height:6px;border-radius:3px;background:var(--sunk);overflow:hidden}.track i{display:block;height:100%;background:var(--pass);width:calc(var(--p)*1%)}.lost .track{background:color-mix(in srgb,var(--fail) 45%,var(--sunk))}.pts{font:13px var(--mono);color:var(--muted);text-align:right;white-space:nowrap}
.received{margin:0;background:var(--card);border:1px solid var(--line);border-radius:6px;box-shadow:0 1px 0 var(--line),0 18px 40px -28px rgba(19,26,42,.5)}
.received figcaption{padding:11px 20px;border-bottom:1px solid var(--line);font-size:14px;color:var(--muted)}
.snip,.text{padding:18px 20px 4px}.from{margin:0 0 4px;font:12.5px var(--mono);color:var(--muted);overflow-wrap:anywhere}
.f{display:flex;justify-content:space-between;gap:14px;align-items:flex-start;margin:0 -8px 8px;padding:3px 8px;border-radius:4px;overflow-wrap:anywhere}.f>span:first-child{min-width:0}
.f.title{color:var(--accent);font-size:20px;line-height:1.3;font-weight:600}.f.description{font-size:15px;line-height:1.5}.f.h1{font-size:18px;font-weight:700;line-height:1.35}.f.words{font-size:14px;color:var(--muted)}
.f.hit{background:color-mix(in srgb,var(--fail) 13%,transparent)}.f.gap{color:var(--fail)}.text{border-top:1px solid var(--line)}
.mk{flex:none;display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--fail);color:var(--card);font:750 13px/1 ui-sans-serif,system-ui,sans-serif;text-decoration:none}a.mk:hover{box-shadow:0 0 0 3px color-mix(in srgb,var(--fail) 35%,transparent)}
.extras{list-style:none;margin:8px 0 0;padding:6px 20px;border-top:1px solid var(--line);display:grid;grid-template-columns:1fr 1fr;column-gap:24px}.extras li{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:34px;padding:4px 0;font-size:14px;line-height:1.3}
.received i{font-style:normal;font-weight:750;color:var(--pass);width:24px;text-align:center}.no i{color:var(--fail)}
.noanswer{margin:0;padding:18px 20px;color:var(--fail);font-size:18px;font-weight:650;line-height:1.4}
.bots{padding:14px 20px 16px;border-top:1px solid var(--line);font-size:14px}.bots p{margin:0 0 6px;display:flex;gap:8px;align-items:center;color:var(--muted)}.bots p b{color:var(--fg)}.bots .mk{margin-left:auto}.bots ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;column-gap:24px}.bots i{display:inline-block;width:auto;margin-right:7px}.no{color:var(--fail)}
.training{margin:14px 2px 0;font-size:13px;color:var(--muted)}
.group{margin-top:64px}.group>h2{margin-bottom:16px}
.fixes{list-style:none;margin:0;padding:0}.fixes>li{display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:2px 16px;padding:20px 0;border-top:1px solid var(--line)}.fixes>li:target{background:color-mix(in srgb,var(--fail) 7%,transparent)}
.fixes h3{margin:0;font-size:18px;line-height:1.4}.worth{color:var(--pass);font-weight:650;white-space:nowrap}.body{grid-column:2/-1;min-width:0}.body p{margin:0;color:var(--muted);overflow-wrap:anywhere}.body .fix{color:var(--fg);margin-top:4px;max-width:70ch;white-space:pre-wrap;max-height:21em;overflow-y:auto}
details{margin-top:8px;font-size:14px;color:var(--muted)}summary{cursor:pointer;width:max-content;max-width:100%}summary:hover{color:var(--fg)}details ul{margin:6px 0 0;padding-left:18px;overflow-wrap:anywhere}
.ledger{list-style:none;margin:0;padding:0}.ledger>li{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:0 14px;padding:10px 0;border-top:1px solid var(--line)}.ledger>li>i{font-style:normal;font-weight:750;color:var(--c)}.ledger p{font-size:15px}.ledger .body{grid-column:2}.ledger .pts{grid-column:3;grid-row:1}
.links{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px 22px}
.error{margin-top:22px;border-radius:8px;background:color-mix(in srgb,var(--fail) 12%,transparent);padding:14px 16px}
.prose{padding-top:56px}.prose p{color:var(--muted);font-size:17px}.prose h2{margin-top:48px}
dl{margin:0}dt{font-weight:700;margin-top:22px;font-size:17px}dd{margin:6px 0 0;color:var(--muted)}
footer{margin-top:96px;border-top:1px solid var(--line);padding:26px 0 44px;color:var(--muted);font-size:14px}footer .wrap{display:flex;gap:16px 28px;flex-wrap:wrap;justify-content:space-between}footer a{color:var(--muted)}footer .badge{flex-basis:100%}footer .badge img{display:block;max-width:100%;height:auto}
.report{grid-template-rows:auto 1fr}.report .drawn{grid-column:2;grid-row:1/span 2}
@media (max-width:900px){.report{grid-template-rows:none}.report .drawn{grid-column:auto;grid-row:auto}.two{grid-template-columns:minmax(0,1fr);gap:36px;padding-top:36px}.received{max-width:560px}}
@media (max-width:640px){.wrap{padding:0 18px}header.bar a,.examples a,.links a{display:inline-flex;align-items:center;min-height:44px}header.bar .wrap{row-gap:0;column-gap:8px}nav{gap:14px;font-size:14px}nav a:first-child{display:none!important}.addr .pre{display:none}.bar form+nav{display:none}.row .btn{flex:1}.extras,.bots ul{column-gap:16px}.weights li{grid-template-columns:3ch minmax(0,1fr);gap:0 14px}.weights span{grid-column:2}.group{margin-top:48px}}
`;

/** The path the site is served under: empty online, /api/web behind Flisk's local proxy. */
const rootOf = (publicUrl: string) =>
	new URL(publicUrl).pathname.replace(/\/$/, "");

/** Keeps a language that the address named (?lang=en) for the report that the address bar opens. */
export const keepAsked = (html: string, lang: Lang | undefined): string =>
	lang === undefined
		? html
		: html.replaceAll(
				ADDRESS_END,
				`<input type="hidden" name="lang" value="${lang}">${ADDRESS_END}`,
			);
const ADDRESS_END = "</button></form>";

/** The address bar the visitor types into: Citable's host in front, as the address it will open. */
const form = (publicUrl: string, lang: Lang, value = "", autofocus = false) =>
	`<form class="addr" action="${rootOf(publicUrl)}${pfx(lang)}/check" method="get" role="search"><span class="pre" aria-hidden="true">${esc(new URL(publicUrl).host)}/</span><input type="text" name="url" value="${esc(value)}" placeholder="example.com" aria-label="${esc(COPY[lang].addressLabel)}" autocomplete="url" inputmode="url" spellcheck="false" required${autofocus ? " autofocus" : ""}><button type="submit">${COPY[lang].check}</button></form>`;

/** Closes the language menu on Escape and on a click outside it. Its hash is allowed in the CSP (guard.ts), nothing else is. */
export const LANG_MENU_JS =
	'(function(){var d=document.querySelector("details.lang");if(!d)return;document.addEventListener("click",function(e){if(d.open&&!d.contains(e.target))d.open=false});document.addEventListener("keydown",function(e){if(e.key==="Escape"&&d.open){d.open=false;d.querySelector("summary").focus()}});document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("details.lang a[hreflang]");if(!a)return;document.cookie="lang=; Path=/; Max-Age=0";var s=/(^|\\.)flisk\\.si$/.test(location.hostname);if(s)document.cookie="flisk_lang=; Path=/; Max-Age=0";document.cookie="flisk_lang="+a.getAttribute("hreflang")+"; Path=/; Max-Age=31536000; SameSite=Lax"+(s?"; Domain=.flisk.si":"")+(location.protocol==="https:"?"; Secure":"")})})();';

const GLOBE =
	'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18"/></svg>';

/**
 * The language pill in the header: the current language's short label, and a menu with one row per language this
 * site serves, each in its own name. A row links to the same page in that language, which is the language's home
 * page when the page is not there. English is the default and is listed first. The page's script keeps the clicked language
 * for every flisk.si site.
 */
function languagePicker(publicUrl: string, lang: Lang, path: string): string {
	const root = rootOf(publicUrl);
	const suffix = path ? `/${path}` : "";
	const rows = LANGS.map((code) => {
		const here = code === lang;
		// The address without a prefix follows the visitor, so English is asked for by name.
		const href =
			code === "en"
				? `${root}${suffix || "/"}${lang === "en" ? "" : "?lang=en"}`
				: `${root}${pfx(code)}${suffix}`;
		return `<a href="${href}" hreflang="${code}" lang="${code}"${here ? ' aria-current="true"' : ""}>${LANG_NAMES[code].native}</a>`;
	}).join("");
	return `<details class="lang"><summary aria-label="Language">${GLOBE}<span>${LANG_NAMES[lang].short}</span></summary><div class="lang-menu">${rows}</div></details>`;
}

/** `publicUrl` is the site's own address, ending in a slash; `meta.path` is the page under it. */
function layout(
	publicUrl: string,
	lang: Lang,
	meta: PageMeta,
	body: string,
	search?: string,
): string {
	const base = publicUrl.replace(/\/$/, "");
	const root = rootOf(publicUrl);
	const c = COPY[lang];
	const home = root + pfx(lang);
	return `<!doctype html><html lang="${c.htmlLang}"><head>
${head(base, meta, lang)}
<link rel="stylesheet" href="https://flisk.si/assets/fonts/flisk-sans.css?v=1" data-flisk-bar-font>
<style>${STYLE}</style><script defer data-domain="citable.flisk.si" src="https://flisk.sh/a.js"></script><script src="https://flisk.si/assets/bar.js" data-product="Citable" data-icon="citable" data-accent="#2d4cc8" data-text="Check whether AI assistants can read and cite any website." defer></script><script src="https://flisk.si/assets/footer.js" defer></script></head><body><a class="skip-link" href="#main">Skip to content</a>
<header class="bar"><div class="wrap"><a class="brand" href="${home}/"><img src="${root}/${ICONS.svg}" alt="" width="28" height="28">${SITE.name}</a>${search === undefined ? "" : form(publicUrl, lang, search)}<nav><a href="${meta.path === "" ? "" : `${home}/`}#how">${c.navHow}</a><a href="${home}/about">${c.navAbout}</a><a href="${SITE.repo}">GitHub</a></nav>${languagePicker(publicUrl, lang, meta.englishOnly ? "" : meta.path)}</div></header>
<main id="main">${body}</main>
<footer><div class="wrap"><span>${SITE.name} ${c.footerNote}</span><span><a href="${SITE.repo}">${c.footerOpen}</a> · ${c.footerBuilt} <a href="${SITE.author.url}">Flisk</a> · <a href="${home}/about">${c.footerAbout}</a> · <a href="https://flisk.si/privacy/">${c.footerPrivacy}</a> · <a href="https://flisk.si/terms/">${c.footerTerms}</a></span><span>${c.footerGrow} <a href="https://grow.flisk.si/">grow.flisk.si</a></span><span class="badge"><a href="https://devhunt.org/tool/citable" target="_blank" rel="noopener" title="Citable on DevHunt"><img src="https://devhunt.org/badge/citable.svg" alt="Citable - Featured on DevHunt" width="220" height="54" loading="lazy"></a></span></div></footer>
<script>${LANG_MENU_JS}</script>
</body></html>`;
}

/** What the report scores, for the home page; the weights match checks.ts. */
const CHECK_WEIGHTS = [25, 15, 15, 10, 10, 5, 5, 5, 5, 5];

/** The home page's example: a made-up page with five things to fix, as its report would draw it. */
const sample = (lang: Lang) =>
	received(
		{
			address: "acme.com",
			page: {
				title: "Acme: invoices your clients pay on time",
				description: "",
				h1: "",
				words: 40,
			},
			crawlers: CRAWLERS.filter((c) => c.role === "answers").map((c) => ({
				...c,
				allowed: !c.token.startsWith("Claude"),
			})),
			marks: {
				"ai-crawlers": 1,
				content: 2,
				title: 3,
				headings: 4,
				"llms-txt": 5,
			},
		},
		lang,
		false,
	);

/** The home page; `noindex` when it answers an address that is not a site (404). */
export function homePage(
	publicUrl: string,
	noindex = false,
	lang: Lang = "en",
): string {
	const base = publicUrl.replace(/\/$/, "");
	const root = rootOf(publicUrl);
	const c = COPY[lang];
	const host = esc(new URL(publicUrl).host);
	return layout(
		publicUrl,
		lang,
		{
			path: "",
			title: `Flisk ${SITE.name}: ${c.tagline}`,
			description: c.description,
			noindex,
		},
		`<div class="wrap"><section class="two"><div>
<h1>${c.h1Before}<em>${c.h1Em}</em>${c.h1After}</h1>
<p class="lede">${c.lede(host)}</p>
${form(publicUrl, lang, "", true)}
<p class="examples">${c.tryLabel} ${EXAMPLES.map((e) => `<a href="${root}${pfx(lang)}/${e}">${e}</a>`).join("")}</p>
<p class="note">${c.note}</p>
</div>${sample(lang)}</section>
<section class="block"><h2>${c.filmTitle}</h2><p class="sub">${c.filmSub}</p>
<figure class="film"><img class="still" src="${root}/demo.jpg" width="960" height="540" alt=""><video src="${root}/demo.mp4" poster="${root}/demo.jpg" width="960" height="540" muted loop playsinline controls preload="none" aria-describedby="demo-text"></video>
<figcaption id="demo-text" class="sr">${c.filmCaption}</figcaption></figure></section>
<section class="block" id="how"><h2>${c.howTitle}</h2><p class="sub">${c.howSub}</p>
<div class="steps">${c.steps.map(([t, d]) => `<div><b>${t}</b><p>${d}</p></div>`).join("")}</div></section>
<section class="block"><h2>${c.checksTitle}</h2><p class="sub">${c.checksSub}</p>
<ul class="weights">${c.checks.map(([t, d], n) => `<li><i>${CHECK_WEIGHTS[n]}</i><b>${t}</b><span>${d}</span></li>`).join("")}</ul></section>
<section class="block narrow"><h2>${c.mcpTitle}</h2><p class="sub">${c.mcpSub}</p>
<p><a href="${SITE.connector}" rel="noopener" target="_blank"><b>${c.mcpConnect}</b></a></p>
<ul>${c.mcpPrompts.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
<pre class="term"><s>$</s> claude mcp add --transport http citable ${esc(base)}/mcp</pre>
<p class="note">${c.mcpAdd} <a href="https://claude.ai/customize/connectors" rel="noopener" target="_blank">Claude</a> · <a href="https://chatgpt.com/#settings/Connectors" rel="noopener" target="_blank">ChatGPT</a></p></section></div>`,
	);
}

const glyph: Record<Check["status"], string> = {
	pass: "✓",
	warn: "!",
	fail: "✕",
	info: "i",
};
const more = (c: Check, lang: Lang) =>
	c.details?.length
		? `<details><summary>${COPY[lang].details}</summary><ul>${c.details.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></details>`
		: "";

/** One fix, with the number its mark has in the drawing. */
function fixRow(c: Check, n: number, lang: Lang): string {
	const t = COPY[lang];
	const gain = Math.round(c.max - c.points);
	return `<li id="fix-${n}"><span class="mk" aria-hidden="true">${n}</span><h3>${esc(checkTitle(lang, c.title))}</h3>${gain > 0 ? `<span class="worth"><span class="gain">+${gain}</span> ${t.points(gain)}</span>` : ""}
<div class="body"><p>${esc(c.summary)}</p>${c.fix ? `<p class="fix"${c.fix.split("\n").length > 12 ? ' tabindex="0"' : ""}>${esc(c.fix)}</p>` : ""}${more(c, lang)}</div></li>`;
}

/** A passing check or a note as one row: a clean report reads as a short list, not ten cards. */
const ledgerRow = (c: Check, lang: Lang) =>
	`<li class="${c.status}"><i aria-hidden="true">${glyph[c.status]}</i><b>${esc(checkTitle(lang, c.title))}</b>${c.max > 0 ? `<span class="pts">${Math.round(c.points)}/${c.max}</span>` : ""}<div class="body"><p><span class="sr">${COPY[lang].status[c.status]}: </span>${esc(c.summary)}</p>${more(c, lang)}</div></li>`;

/** Where the points went: a bar for each check, the heaviest first. */
const split = (checks: Check[], lang: Lang) =>
	`<ul class="split" aria-label="${esc(COPY[lang].pointsByCheck)}">${checks
		.filter((c) => c.max > 0)
		.sort((a, b) => b.max - a.max)
		.map(
			(c) =>
				`<li${c.points < c.max ? ' class="lost"' : ""}><span>${esc(checkTitle(lang, c.title))}</span><span class="track" aria-hidden="true"><i style="--p:${Math.round((100 * c.points) / c.max)}"></i></span><span class="pts">${Math.round(c.points)}/${c.max}</span></li>`,
		)
		.join("")}</ul>`;

const CAUSE_CLASS: Record<CauseState, Check["status"]> = {
	found: "fail",
	likely: "warn",
	clear: "pass",
	yours: "info",
	unknown: "info",
};

/** Access, JavaScript and what the page says, told apart, so the fix starts in the right place. */
function causeList(report: Report, lang: Lang): string {
	const t = COPY[lang];
	// A report cached before causes were told apart has none.
	if (!report.causes) return "";
	const rows = report.causes.map(
		(c) =>
			`<li class="${CAUSE_CLASS[c.state]}"><i aria-hidden="true">${glyph[CAUSE_CLASS[c.state]]}</i><b>${t.causeNames[c.id]}</b><span class="pts">${t.causeStates[c.state]}</span><div class="body"><p>${esc(c.summary)}</p></div></li>`,
	);
	return `<section class="group"><h2>${t.causesTitle}</h2><ul class="ledger">${rows.join("")}</ul></section>`;
}

/** The text that hands a report's fixes to the visitor's own AI. */
export function fixPrompt(report: Report, lang: Lang = "en"): string {
	const t = COPY[lang];
	const todo = report.checks.filter(
		(c) => c.fix && (c.status === "fail" || c.status === "warn"),
	);
	return [
		t.fixPrompt(report.finalUrl, report.score),
		...todo.map(
			(c, i) => `${i + 1}. ${c.title}: ${c.summary}\n   ${t.fixLine}: ${c.fix}`,
		),
	].join("\n");
}

/** Share links for a report: plain URLs, so they work without JavaScript. */
export function shareLinks(
	report: Pick<Report, "host" | "score">,
	url: string,
	lang: Lang = "en",
): { name: string; href: string }[] {
	const text = COPY[lang].shareMessage(report.host, report.score);
	const t = encodeURIComponent(text);
	const u = encodeURIComponent(url);
	const title = encodeURIComponent(
		COPY[lang].shareSubject(report.host, report.score),
	);
	return [
		{ name: "X", href: `https://x.com/intent/post?text=${t}&url=${u}` },
		{
			name: "Bluesky",
			href: `https://bsky.app/intent/compose?text=${encodeURIComponent(`${text} ${url}`)}`,
		},
		{
			name: "Threads",
			href: `https://www.threads.net/intent/post?text=${encodeURIComponent(`${text} ${url}`)}`,
		},
		{
			name: "LinkedIn",
			href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
		},
		{
			name: "Facebook",
			href: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
		},
		{
			name: "Reddit",
			href: `https://www.reddit.com/submit?url=${u}&title=${title}`,
		},
		{
			name: "Hacker News",
			href: `https://news.ycombinator.com/submitlink?u=${u}&t=${title}`,
		},
		{
			name: "Email",
			href: `mailto:?subject=${title}&body=${encodeURIComponent(`${text}\n\n${url}`)}`,
		},
	];
}

const scoreClass = (score: number) =>
	score >= 75 ? "pass" : score >= 50 ? "warn" : "fail";

/**
 * The way to people, after the fixes: Voto's /claim?site= opens the listed product's claim page, or its launch form with the
 * address filled in (flisk-sh/voto ADR 0019). Citable keeps no votes and no list; nothing is sent until the visitor clicks.
 */
function votoCard(report: Report, lang: Lang): string {
	const t = COPY[lang];
	const site = encodeURIComponent(new URL(report.url).origin);
	return `<aside class="voto"><p class="kicker">${t.votoKicker}</p><h2>${t.votoTitle(esc(report.host))}</h2><p>${t.votoText}</p><a class="btn" href="${SITE.voto}/claim?site=${site}" rel="noopener" target="_blank">${t.votoLaunch} →</a></aside>`;
}

export function reportPage(
	report: Report,
	publicUrl: string,
	lang: Lang = "en",
): string {
	const t = COPY[lang];
	const base = publicUrl.replace(/\/$/, "");
	const root = rootOf(publicUrl);
	const target = new URL(report.url);
	const path = `${report.host}${target.pathname.replace(/^\/$/, "")}`;
	// Read before `recheck` writes fresh=1 into the same URL.
	const address = `${path}${target.search}`;
	const recheck = target.searchParams;
	recheck.set("fresh", "1");
	if (report.error) {
		return layout(
			publicUrl,
			lang,
			{
				path,
				title: t.couldNotCheck(report.host),
				description: t.couldNotCheckDescription(report.host),
				noindex: true,
			},
			`<div class="wrap narrow prose"><p class="host">${esc(report.host)}</p><div class="error">${esc(t.couldNotRead(report.error))}</div></div>`,
			report.host,
		);
	}
	const toFix = report.checks
		.filter((c) => c.status === "fail" || c.status === "warn")
		.sort(
			(a, b) => order(a) - order(b) || b.max - b.points - (a.max - a.points),
		);
	const fixes = toFix.length;
	const worth = Math.round(toFix.reduce((n, c) => n + c.max - c.points, 0));
	const passing = report.checks.filter((c) => c.status === "pass");
	const notes = report.checks.filter((c) => c.status === "info");
	const prompt = fixPrompt(report, lang);
	const q = encodeURIComponent(prompt);
	const answers = report.crawlers.filter((c) => c.role === "answers");
	const training = report.crawlers.filter((c) => c.role === "training");
	const trainingBlocked = training.filter((c) => !c.allowed).length;
	const grade = `<b>${lang === "ko" ? `${report.grade}${t.grade}` : `${t.grade[0].toUpperCase()}${t.grade.slice(1)} ${report.grade}`}</b>`;
	const drawn = received(
		{
			address: report.finalUrl,
			page: report.page,
			status: report.partial,
			crawlers: answers,
			marks: Object.fromEntries(toFix.map((c, i) => [c.id, i + 1])),
			descriptionAtFault: toFix.some(
				(c) => c.id === "title" && !/title/i.test(c.summary),
			),
		},
		lang,
	);
	const ledger = (title: string, list: Check[]) =>
		list.length
			? `<section class="group"><h2>${title} · ${list.length}</h2><ul class="ledger">${[
					...list,
				]
					.sort((a, b) => b.max - a.max)
					.map((c) => ledgerRow(c, lang))
					.join("")}</ul></section>`
			: "";
	return layout(
		publicUrl,
		lang,
		{
			path,
			title: t.reportTitle(report.host, report.score),
			description: t.reportDescription(
				report.host,
				report.score,
				report.grade,
				fixes,
			),
			crumbs: [{ name: report.host, path }],
			// A report shows what any site chose to say, under this domain. Only the curated examples are for search engines.
			noindex: !EXAMPLES.includes(path),
		},
		`<div class="wrap"><section class="two report ${scoreClass(report.score)}"><div>
<p class="host">${esc(report.host)}</p><p class="at">${esc(t.checkedAt(report.checkedAt.replace("T", " ").slice(0, 16)))} · <a href="?${esc(recheck.toString())}">${t.checkAgain}</a></p>
<h1 class="score" aria-label="${esc(t.scoreAria(report.score))}">${report.score}<small>/100</small></h1>
<p class="verdict">${fixes === 0 ? t.verdictClean(grade) : t.verdict(grade, fixes, `<b>${Math.min(100, report.score + worth)}</b>`)}</p>
<p class="meta">${fixes === 0 ? t.nothingToFix : t.toFix(fixes, worth)}</p>
${
	fixes > 0
		? `<div class="row"><a class="btn" href="https://claude.ai/new?q=${q}" rel="noopener" target="_blank">${t.askClaude}</a><a class="btn second" href="https://chatgpt.com/?q=${q}" rel="noopener" target="_blank">${t.askChatGpt}</a></div>
<details><summary>${t.handedText}</summary><pre>${esc(prompt)}</pre></details>`
		: `<div class="row"><a class="btn" href="${SITE.connector}" rel="noopener" target="_blank">${t.winAdd}</a></div>`
}
${report.page ? votoCard(report, lang) : ""}
</div><div class="drawn">${drawn}${training.length ? `<p class="training">${t.training(training.length - trainingBlocked, trainingBlocked)}</p>` : ""}</div>${report.partial ? "" : split(report.checks, lang)}</section>
${causeList(report, lang)}
${
	fixes > 0
		? `<section class="group"><h2>${t.fixFirst} · ${fixes}</h2><ol class="fixes">${toFix.map((c, i) => fixRow(c, i + 1, lang)).join("")}</ol>
<p class="note">${t.checkAgainInClaude(`<a href="${SITE.connector}" rel="noopener" target="_blank">Citable (AI Search Checker)</a>`, esc(address))}</p></section>`
		: `<section class="group"><h2>${t.winTitle}</h2><p class="sub">${t.winText}</p><p class="note">${t.winBadge}</p></section>`
}
${ledger(t.passing, passing)}
${ledger(t.notes, notes)}
<section class="group"><h2>${t.badgeTitle}</h2><img src="${root}/badge/${esc(report.host)}.svg" alt="${esc(t.badgeAlt(report.score))}" height="20">
<pre>[![AI search: ${report.score}/100](${esc(base)}/badge/${esc(report.host)}.svg)](${esc(base)}/${esc(report.host)})</pre></section>
<section class="group"><h2>${t.shareTitle}</h2><p class="note">${t.shareText}</p><ul class="links">${shareLinks(
			report,
			`${base}/${path}`,
			lang,
		)
			.map(
				(l) =>
					`<li><a href="${esc(l.href)}" rel="noopener" target="_blank">${esc(l.name)}</a></li>`,
			)
			.join("")}</ul></section>
<p class="note">${t.proText} <a href="mailto:hello@flisk.si?subject=Citable%20Pro">${t.proLink} →</a></p></div>`,
		report.host,
	);
}

const order = (c: Check) => ({ fail: 0, warn: 1, pass: 2, info: 3 })[c.status];

export function aboutPage(publicUrl: string, lang: Lang = "en"): string {
	const c = COPY[lang];
	const body = c.aboutBody(esc(publicUrl.replace(/\/$/, "")));
	return layout(
		publicUrl,
		lang,
		{
			path: "about",
			title: c.aboutTitle,
			description: c.aboutDescription,
			jsonLd: [faqJsonLd(lang)],
			crumbs: [{ name: c.aboutCrumb, path: "about" }],
		},
		`<div class="wrap narrow prose"><h1>${c.aboutH1}</h1>
${body.map((p) => `<p>${p}</p>`).join("\n")}
<h2>${c.aboutQuestions}</h2>
<dl>${c.faq.map((f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`).join("")}</dl></div>`,
	);
}

/** A shields-style badge: "AI search | 82/100". */
export function badge(score: number | undefined): string {
	const label = "AI search";
	const value = score === undefined ? "unknown" : `${score}/100`;
	const color =
		score === undefined
			? "#9f9f9f"
			: score >= 75
				? "#2e8b57"
				: score >= 50
					? "#d48a00"
					: "#c0392b";
	const lw = 62;
	const vw = Math.max(44, value.length * 7 + 12);
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${lw + vw}" height="20" role="img" aria-label="${label}: ${value}"><title>${label}: ${value}</title>
<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>
<clipPath id="r"><rect width="${lw + vw}" height="20" rx="3" fill="#fff"/></clipPath>
<g clip-path="url(#r)"><rect width="${lw}" height="20" fill="#555"/><rect x="${lw}" width="${vw}" height="20" fill="${color}"/><rect width="${lw + vw}" height="20" fill="url(#s)"/></g>
<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11"><text x="${lw / 2}" y="14">${label}</text><text x="${lw + vw / 2}" y="14">${value}</text></g></svg>`;
}
