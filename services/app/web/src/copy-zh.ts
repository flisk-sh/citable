// Simplified Chinese, served at /zh to every Chinese-speaking browser.

import type { Copy } from "./i18n";

export const zh: Copy = {
	htmlLang: "zh-CN",
	ogLocale: "zh_CN",
	tagline: "AI 回答能引用你的网站吗？",
	description:
		"逐个爬虫检查 ChatGPT、Claude、Perplexity 和 Google AI 能否抓取、读取并引用你的页面，每个问题都附带解决办法。免费，无需注册。",
	faq: [
		{
			q: "怎么检查一个网站？",
			a: "在网址前面加上 citable.flisk.si/，例如 citable.flisk.si/example.com，也可以检查单个页面，如 citable.flisk.si/example.com/pricing。",
		},
		{
			q: "Citable 检查哪些 AI 爬虫？",
			a: "检查为回答问题而抓取页面的爬虫：OAI-SearchBot 和 ChatGPT-User、Claude-SearchBot 和 Claude-User、PerplexityBot、Googlebot、Bingbot。GPTBot、ClaudeBot、Google-Extended、CCBot 等训练爬虫单独列出，不计入分数，因为屏蔽它们是合理的选择。",
		},
		{
			q: "Citable 使用 AI 吗？",
			a: "不使用。所有检查都是确定性的：读取 robots.txt、响应头，以及不执行 JavaScript 的爬虫看到的 HTML。“问 ChatGPT”和“问 Claude”按钮只是把修改清单交给你自己的助手。",
		},
		{
			q: "有 API 或 MCP 服务器吗？",
			a: "有：/api/check?url=example.com 返回 JSON，/badge/example.com.svg 是放在 README 里的徽章，/mcp 是一个 MCP 服务器，只有一个只读工具 check_site。都不需要密钥。",
		},
		{
			q: "在 Claude 里怎么用？",
			a: "在 Claude 连接器目录（claude.ai/directory/connectors/ai-search-checker）中添加 Citable (AI Search Checker)，然后问“ChatGPT 能看到我的网站 example.com 吗？”",
		},
		{
			q: "会保存什么？",
			a: "报告不会写入磁盘。报告在内存中保留一小时，这样打开分享链接时不会再次抓取网站，之后即被删除。通过 AI 助手发起的检查只留下匿名计数（是否成功、分数区间、还剩哪些步骤），从不记录网址。MCP 工具调用次数也会统计，只有工具名称和一个数字（不含调用内容），总数公开在 /api/count。本网站还会统计页面浏览量以及链接和按钮的点击量，不使用 Cookie。",
		},
	],
	navHow: "工作原理",
	navAbout: "关于",
	addressLabel: "网站地址",
	check: "检查",
	footerNote:
		"像 AI 爬虫一样读取页面：不执行 JavaScript，不用模型，不保存页面。",
	footerOpen: "开源",
	footerBuilt: "构建与运行：",
	footerAbout: "关于本检查器",
	footerPrivacy: "隐私",
	footerTerms: "条款",
	footerGrow: "下一步：获取你的第一批客户",
	h1Before: "AI 回答能",
	h1Em: "引用",
	h1After: "你的网站吗？",
	lede: (host) =>
		`在任意网址前面加上 <b>${host}/</b>。Citable 像 AI 爬虫一样读取你的页面，告诉你是什么让它无法出现在 AI 回答里，以及怎么解决。`,
	note: "<b>●</b> 几秒内免费打分 · 无需注册 · 不保存页面",
	tryLabel: "试试",
	sampleLabel: "示例报告",
	filmTitle: "从输入网址到拿到解决办法，只要 23 秒。",
	filmSub: "输入前缀，查看分数，打开解决办法，把整个清单交给你自己的 AI。",
	filmCaption:
		"一段 23 秒的短片：在浏览器中 vercel.com 前面输入 citable.flisk.si/，报告给出 93 分（满分 100），镜头移到一项检查及其解决办法，点击“问 Claude”即可把修改内容交给你自己的 AI。",
	howTitle: "一个网址，一份如实的报告。",
	howSub:
		"无需账号，无需浏览器扩展，也没有模型在猜。Citable 抓取爬虫会抓取的内容，并用同样的方式读取。",
	steps: [
		[
			"在任意网址前加前缀",
			"citable.flisk.si/your-site.com，或者粘贴到上面的输入框。任何页面都可以，不只是首页。",
		],
		[
			"像爬虫一样读取",
			"页面、robots.txt、llms.txt 和站点地图，不执行 JavaScript，按七个回答爬虫看到的样子读取。",
		],
		[
			"修复阻碍引用的问题",
			"每个问题都附带需要做的具体修改，还有一个按钮把清单交给你自己的 AI。",
		],
	],
	checksTitle: "十项检查，满分 100。",
	checksSub: "权重取决于该项对回答引擎能否引用你的影响有多大。",
	checks: [
		["允许 AI 爬虫", "按每个回答引擎的爬虫分别读取 robots.txt。"],
		[
			"可索引、可引用",
			"状态码、HTTPS，以及页面和响应头中没有 noindex 或 nosnippet。",
		],
		[
			"无需 JavaScript 即可阅读",
			"文字就在服务器返回的 HTML 中，而不是之后才渲染出来。",
		],
		["标题和描述", "两者都有，长度适合引擎显示在引用旁边。"],
		["结构化数据", "用 schema.org JSON-LD 说明页面是什么。"],
		["标题层级", "一个 h1，以及引擎可以单独引用的 h2 小节。"],
		["规范网址", "每个页面只有一个网址，引用才能累积。"],
		["站点地图", "在 robots.txt 中列出，让爬虫找到每个页面。"],
		["llms.txt", "写给语言模型看的网站简要地图。"],
		["响应时间", "首字节时间，抓取预算有限的爬虫会在意。"],
	],
	mcpTitle: "直接问你的助手。",
	mcpSub: "Citable 也是一个 MCP 服务器。添加一次，然后这样问：",
	mcpConnect: "将 Citable (AI Search Checker) 添加到 Claude",
	mcpPrompts: [
		"ChatGPT 能看到我的网站 example.com 吗？",
		"检查 example.com/pricing 的 AI 可见性",
		"我改了 example.com 的 robots.txt，再检查一次",
	],
	mcpAdd: "或者用该地址添加自定义连接器：",
	couldNotCheck: (host) => `${host}：无法检查`,
	couldNotCheckDescription: (host) =>
		`Citable 无法读取 ${host}，因此无法判断 ChatGPT、Claude、Perplexity 和 Google AI 能否引用它。`,
	couldNotRead: (error) => `无法读取页面：${error}。`,
	reportTitle: (host, score) => `${host}：AI 搜索 ${score}/100`,
	reportDescription: (host, score, grade, fixes) =>
		`ChatGPT、Claude、Perplexity 和 Google AI 能引用 ${host} 吗？得分 ${score}/100，评级 ${grade}，有 ${fixes} 项需要修复，每项都附带解决办法。`,
	scoreAria: (score) => `得分 ${score}，满分 100`,
	grade: "评级",
	nothingToFix: "✓ 没有需要修复的问题",
	toFix: (n, worth) =>
		`${n} 项需要修复${worth > 0 ? `，最多可加 ${worth} 分` : ""}`,
	checkedAt: (when) => `检查时间 ${when} UTC`,
	checkAgain: "重新检查",
	answerEngines: "回答引擎",
	allowedOf: (a, t) => `${t} 个中允许 ${a} 个`,
	allowed: "允许",
	blocked: "屏蔽",
	training: (a, b) =>
		`训练爬虫：允许 ${a} 个，屏蔽 ${b} 个。不计分：它不影响回答是否引用你。`,
	partial: (status) => `部分报告：页面返回了 ${status}，因此未检查其内容。`,
	causesTitle: "AI 能否访问、读取并看懂这个页面？",
	causeNames: {
		access: "访问",
		javascript: "不运行 JavaScript",
		statement: "页面说了什么",
	},
	causeStates: {
		found: "发现问题",
		likely: "很可能",
		clear: "正常",
		yours: "由你判断",
		unknown: "未检查",
	},
	fixFirst: "优先修复",
	details: "详情",
	winTitle: "没有需要修复的问题，请保持下去",
	winText:
		"目前 AI 爬虫可以读取这个页面。破坏它的往往是没人复查的改动：新的 robots.txt、改版、更换主机。下次改动后请再检查一次。",
	winAdd: "将 Citable 添加到 Claude",
	winBadge:
		"也可以用 flisk-sh/citable@v1（urls: example.com）在 CI 中每周运行，并把徽章放到 README 里。",
	askChatGpt: "问 ChatGPT",
	askClaude: "问 Claude",
	votoKicker: "被 AI 找到只是一半",
	votoTitle: (host) => `${host} 是你的吗？让人们也能找到它`,
	votoText: "在 Voto 上免费发布。用 GitHub 登录并选择日期。",
	votoLaunch: "在 Voto 上发布",
	proText: "需要检查很多网站，并给客户出报告？",
	proLink: "获取 Citable Pro",
	handedText: "交给助手的文本",
	checkAgainInClaude: (link, address) =>
		`改动上线后，可以在 Claude 里再次检查：添加 ${link}，然后问“再检查一次 ${address}”。`,
	passing: "通过",
	notes: "备注",
	shareTitle: "分享这个分数",
	shareText: "在新标签页中打开社交网络并带上链接。Citable 不会收到任何信息。",
	badgeTitle: "展示分数",
	badgeAlt: (score) => `AI 搜索得分 ${score}`,
	pointsByCheck: "各项得分",
	status: { pass: "通过", warn: "改进", fail: "修复", info: "备注" },
	receivedTitle: "AI 爬虫收到的你的页面",
	missing: { title: "没有标题", description: "没有描述", h1: "没有主标题" },
	wordsReceived: (n) =>
		`不执行 JavaScript 可读到 ${n.toLocaleString("zh-CN")} 个词`,
	seeFix: (n) => `查看解决办法 ${n}`,
	points: () => "分",
	verdict: (grade, fixes, to) =>
		`${grade}。修复 ${fixes} 项即可达到 ${to} 分。`,
	verdictClean: (grade) => `${grade}。AI 爬虫可以读取并引用这个页面。`,
	fixPrompt: (url, score) =>
		`Citable 检查了 ${url} 的 AI 搜索表现（得分 ${score}/100）。请帮我按重要程度依次修复以下问题，并给出需要修改的确切代码或配置。请用中文回答：`,
	fixLine: "建议的修复",
	shareMessage: (host, score) =>
		`${host} 的 AI 搜索得分是 ${score}/100。ChatGPT、Claude 和 Perplexity 能引用它吗？`,
	shareSubject: (host, score) => `${host}：AI 搜索 ${score}/100`,
	aboutTitle: "关于本检查器",
	aboutDescription:
		"Citable 如何检查网站的 AI 搜索表现：抓取什么、发送哪个爬虫、保存什么，以及常见问题解答。",
	aboutCrumb: "关于",
	aboutH1: "检查器如何工作",
	aboutBody: (base) => [
		`每次检查，Citable 会抓取该页面、<code>/robots.txt</code>、<code>/llms.txt</code> 和站点地图，并以 <code>CitableBot/1.0 (+${base}/about)</code> 标明身份。为发现防火墙规则，它还会以最多三个 AI 爬虫（OAI-SearchBot、Claude-SearchBot、PerplexityBot）的名称再次请求该页面；如果被拒绝，再像浏览器一样请求一次。这些请求同样写明 Citable。它只发送 GET 请求，最多跟随五次重定向，最多读取 2 MB，并且只访问 80 和 443 端口上的公网地址。`,
		`报告在内存中保留一小时，这样打开分享链接时不会再次抓取网站，之后即被删除。报告不会保存到磁盘；没有报告数据库，也没有账号。通过 AI 助手发起的检查会保留匿名计数（是否成功、分数区间、还剩哪些步骤），从不记录网址。每次 MCP 工具调用还会给该工具的总数加一，保存在 Cloudflare Durable Object 存储中：只有工具名称和数字，不含调用内容。总数公开在 /api/count。`,
		`robots 规则按 RFC 9309 读取：先看点名该爬虫的分组，否则看 <code>*</code> 分组，以匹配最长的规则为准。Citable 不冒充其他爬虫，所以屏蔽某些 user agent 的防火墙对真正的爬虫可能有不同处理。`,
		`本网站使用无 Cookie 的统计（Flisk Analytics）记录页面浏览量以及链接和按钮的点击：没有 Cookie，没有指纹识别，没有任何能识别访客的信息。随机会话 ID 只存在于标签页内存中，随标签页关闭而消失。报告的网址是页面路径的一部分，因此统计中包含查询过哪些网站，但不包含是谁查询的。`,
	],
	aboutQuestions: "常见问题",
};
