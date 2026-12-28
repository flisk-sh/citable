import { describe, expect, it } from "bun:test";
import { createApp } from "../src/app";
import { checkTitle, fromAcceptLanguage, pickLang } from "../src/i18n";
import { fakeFetcher, goodSite } from "./fixtures";

const make = () =>
	createApp({
		fetcher: fakeFetcher(goodSite()),
		publicUrl: "https://citable.test/",
	});

describe("language detection", () => {
	it("reads Accept-Language by weight", () => {
		expect(fromAcceptLanguage("ko-KR,ko;q=0.9,en;q=0.8")).toBe("ko");
		expect(fromAcceptLanguage("en-US,en;q=0.9,ko;q=0.8")).toBe("en");
		expect(fromAcceptLanguage("fr;q=0.9, ko;q=0.5")).toBe("ko");
		expect(fromAcceptLanguage("ko;q=0, en")).toBe("en");
		expect(fromAcceptLanguage("fr-FR, de")).toBeUndefined();
		expect(fromAcceptLanguage(undefined)).toBeUndefined();
	});
	it("lets ?lang beat the cookie and the cookie beat the browser", () => {
		const acceptLanguage = "ko-KR";
		expect(
			pickLang({ query: "en", cookie: "flisk_lang=ko", acceptLanguage }),
		).toBe("en");
		expect(
			pickLang({ cookie: "a=1; flisk_lang=en; b=2", acceptLanguage }),
		).toBe("en");
		expect(pickLang({ address: "ko", cookie: "flisk_lang=en" })).toBe("ko");
		expect(pickLang({ acceptLanguage })).toBe("ko");
		expect(pickLang({ query: "xx", cookie: "flisk_lang=yy" })).toBe("en");
	});
	it("passes over a chosen language it does not write, and counts the last of two cookies", () => {
		expect(pickLang({ cookie: "flisk_lang=uk", acceptLanguage: "ko-KR" })).toBe(
			"ko",
		);
		expect(pickLang({ cookie: "flisk_lang=ko; flisk_lang=en" })).toBe("en");
		// Chosen on Citable before the shared choice.
		expect(pickLang({ cookie: "lang=en", acceptLanguage: "ko" })).toBe("en");
		expect(pickLang({ cookie: "lang=en; flisk_lang=ko" })).toBe("ko");
	});
});

describe("Korean pages live under /ko", () => {
	const ko = { "accept-language": "ko-KR,ko;q=0.9,en;q=0.5" };
	it("serves English at the root and Korean at /ko", async () => {
		const en = await (await make().request("/")).text();
		expect(en).toContain('<html lang="en">');
		expect(en).toContain("Can AI answers");
		const res = await make().request("/ko");
		expect(res.status).toBe(200);
		const html = await res.text();
		expect(html).toContain('<html lang="ko">');
		expect(html).toContain("AI 답변이 내 사이트를");
		expect(html).toContain('content="ko_KR"');
		expect(html).toContain(
			'<link rel="canonical" href="https://citable.test/ko">',
		);
		expect(html).toContain('hreflang="en" href="https://citable.test/"');
		expect(html).toContain('hreflang="ko" href="https://citable.test/ko"');
		expect(html).toContain('action="/ko/check"');
		expect(html).toContain('href="/ko/about"');
	});
	it("shows / and /about in Korean to a Korean browser, without a redirect", async () => {
		for (const path of ["/", "/about", "/example.com"]) {
			const res = await make().request(path, {
				headers: ko,
				redirect: "manual",
			});
			expect(res.status).toBe(200);
			expect(res.headers.get("vary")).toBe("Accept-Language, Cookie");
			expect(res.headers.get("cache-control")).toContain("private");
			const html = await res.text();
			expect(html).toContain('<html lang="ko">');
			expect(html).toContain(
				`<link rel="canonical" href="https://citable.test/ko${path === "/" ? "" : path}">`,
			);
		}
	});
	it("does not redirect an English browser, or anyone already on /ko", async () => {
		const en = await make().request("/about", {
			headers: { "accept-language": "en-US" },
			redirect: "manual",
		});
		expect(en.status).toBe(200);
		const stay = await make().request("/ko/about", {
			headers: { "accept-language": "en-US" },
			redirect: "manual",
		});
		expect(stay.status).toBe(200);
		expect(await stay.text()).toContain("검사기는 이렇게 작동합니다");
	});
	it("lets ?lang decide for one page, and keeps no address as a choice", async () => {
		for (const [path, lang] of [
			["/about?lang=en", "en"],
			["/ko/about?lang=en", "en"],
			["/about?lang=ko", "ko"],
		]) {
			const res = await make().request(path, { headers: ko });
			expect(res.status).toBe(200);
			expect(res.headers.get("set-cookie")).toBeNull();
			expect(await res.text()).toContain(`<html lang="${lang}">`);
		}
		const chosen = await make().request("/", {
			headers: { ...ko, cookie: "flisk_lang=en" },
		});
		expect(await chosen.text()).toContain('<html lang="en">');
	});
	it("keeps ?lang from a page through its address bar to the report", async () => {
		const field = '<input type="hidden" name="lang" value="en">';
		for (const path of ["/?lang=en", "/example.com?lang=en"])
			expect(
				await (await make().request(path, { headers: ko })).text(),
			).toContain(field);
		expect(await (await make().request("/")).text()).not.toContain(field);
		const go = async (path: string) =>
			(
				await make().request(path, { headers: ko, redirect: "manual" })
			).headers.get("location");
		expect(await go("/check?url=example.com&lang=en")).toBe(
			"/example.com?lang=en",
		);
		expect(await go("/check?url=example.com/a%3Fb=1&lang=en")).toBe(
			"/example.com/a?b=1&lang=en",
		);
	});
	it("keeps ?lang when a report address is written in full", async () => {
		const res = await make().request("/https://example.com/a?b=1&lang=en", {
			headers: ko,
			redirect: "manual",
		});
		expect(res.status).toBe(301);
		expect(res.headers.get("location")).toBe("/example.com/a?b=1&lang=en");
	});
	it("renders a report at /ko/<site> in Korean", async () => {
		const res = await make().request("/ko/example.com");
		expect(res.status).toBe(200);
		const html = await res.text();
		expect(html).toContain('<html lang="ko">');
		expect(html).toContain("점수 공유하기");
		expect(html).toContain("/100");
	});
	it("keeps the Korean form on /ko after a check", async () => {
		const res = await make().request("/ko/check?url=example.com", {
			redirect: "manual",
		});
		expect(res.headers.get("location")).toBe("/ko/example.com");
	});
	it("lists the Korean pages in the sitemap", async () => {
		const xml = await (await make().request("/sitemap.xml")).text();
		expect(xml).toContain("https://citable.test/ko</loc>");
		expect(xml).toContain("https://citable.test/ko/about</loc>");
	});
});

describe.each([
	["es", "es-MX", "¿Las respuestas de IA pueden", "Comparte esta calificación"],
	["it", "it", "Le risposte dell'IA possono", "Condividi il punteggio"],
	["zh", "zh-CN", "AI 回答能", "分享这个分数"],
] as const)("%s pages", (lang, htmlLang, heading, share) => {
	const browser = { "accept-language": `${lang}-MX,${lang};q=0.9,en;q=0.5` };

	it("has its own address, and follows the browser at the root", async () => {
		for (const res of [
			await make().request(`/${lang}`),
			await make().request("/", { headers: browser }),
		]) {
			expect(res.status).toBe(200);
			const html = await res.text();
			expect(html).toContain(`<html lang="${htmlLang}">`);
			expect(html.replaceAll("&#39;", "'")).toContain(heading);
			expect(html).toContain(
				`<link rel="canonical" href="https://citable.test/${lang}">`,
			);
			expect(html).toContain(`action="/${lang}/check"`);
		}
	});

	it("keeps the prefix through a check, a report and the sitemap", async () => {
		const go = await make().request(`/${lang}/check?url=example.com`, {
			redirect: "manual",
		});
		expect(go.headers.get("location")).toBe(`/${lang}/example.com`);
		const report = await (await make().request(`/${lang}/example.com`)).text();
		expect(report).toContain(share);
		const xml = await (await make().request("/sitemap.xml")).text();
		expect(xml).toContain(`https://citable.test/${lang}/about</loc>`);
	});

	it("names every check of a report", async () => {
		const res = await make().request("/api/check?url=example.com");
		const { checks } = (await res.json()) as { checks: { title: string }[] };
		for (const { title } of checks)
			if (!["Sitemap", "llms.txt"].includes(title))
				expect(checkTitle(lang, title)).not.toBe(title);
	});
});
