// Spanish as written in Mexico (tú, "revisar", "sitio"), served at /es to every Spanish-speaking browser.

import type { Copy } from "./i18n";

export const es: Copy = {
	htmlLang: "es-MX",
	ogLocale: "es_MX",
	tagline: "¿Las respuestas de IA pueden citar tu sitio?",
	description:
		"Revisa si ChatGPT, Claude, Perplexity y Google AI pueden rastrear, leer y citar tu página, con la solución para cada problema. Gratis y sin registro.",
	faq: [
		{
			q: "¿Cómo reviso un sitio?",
			a: "Escribe citable.flisk.si/ antes de su dirección: citable.flisk.si/example.com, o una sola página como citable.flisk.si/example.com/pricing.",
		},
		{
			q: "¿Qué rastreadores de IA revisa Citable?",
			a: "Los que descargan páginas para responder: OAI-SearchBot y ChatGPT-User, Claude-SearchBot y Claude-User, PerplexityBot, Googlebot y Bingbot. Los rastreadores de entrenamiento como GPTBot, ClaudeBot, Google-Extended y CCBot se listan aparte y no cuentan en la calificación, porque bloquearlos es una decisión válida.",
		},
		{
			q: "¿Citable usa IA?",
			a: "No. Todas las revisiones son deterministas: lee robots.txt, los encabezados de la respuesta y el HTML tal como lo ve un rastreador sin JavaScript. Los botones para preguntarle a ChatGPT y a Claude solo le pasan la lista de cambios a tu propio asistente.",
		},
		{
			q: "¿Hay una API o un servidor MCP?",
			a: "Sí: /api/check?url=example.com responde en JSON, /badge/example.com.svg es una insignia para tu README y /mcp es un servidor MCP con una sola herramienta de solo lectura, check_site. Ninguno necesita llave.",
		},
		{
			q: "¿Cómo lo uso desde Claude?",
			a: 'Agrega Citable (AI Search Checker) desde el directorio de conectores de Claude (claude.ai/directory/connectors/ai-search-checker) y pregunta "¿ChatGPT ve mi sitio example.com?"',
		},
		{
			q: "¿Qué se guarda?",
			a: "Ningún reporte se escribe en disco. El reporte se queda en memoria una hora, para que un enlace compartido no vuelva a descargar el sitio, y luego se olvida. Las revisiones hechas desde un asistente de IA dejan solo conteos anónimos (si funcionó, un rango de calificación, qué pasos faltan), nunca la dirección. Las llamadas a herramientas MCP también se cuentan, solo el nombre de la herramienta y un número (nada sobre la llamada), y ese total es público en /api/count. El sitio cuenta además las páginas vistas y los clics en enlaces y botones, sin cookies.",
		},
	],
	navHow: "Cómo funciona",
	navAbout: "Acerca de",
	addressLabel: "Dirección del sitio",
	check: "Revisar",
	footerNote:
		"lee las páginas como un rastreador de IA: sin JavaScript, sin modelo y sin guardar ninguna página.",
	footerOpen: "Código abierto",
	footerBuilt: "hecho y operado con",
	footerAbout: "Acerca del revisor",
	footerPrivacy: "Privacidad",
	footerTerms: "Términos",
	footerGrow: "Siguiente paso: consigue tus primeros clientes en",
	h1Before: "¿Las respuestas de IA pueden ",
	h1Em: "citar",
	h1After: " tu sitio?",
	lede: (host) =>
		`Escribe <b>${host}/</b> antes de cualquier dirección. Citable lee tu página como la leen los rastreadores de IA y te dice qué la deja fuera de sus respuestas, con la solución.`,
	note: "<b>●</b> Calificación gratis en segundos · Sin registro · No se guarda ninguna página",
	tryLabel: "Prueba",
	sampleLabel: "Reporte de ejemplo",
	filmTitle: "De la dirección a la solución en 23 segundos.",
	filmSub:
		"Escribe el prefijo, mira la calificación, abre una solución y pásale toda la lista a tu propia IA.",
	filmCaption:
		"Un video de 23 segundos: en un navegador se escribe citable.flisk.si/ antes de vercel.com, el reporte le da 93 de 100, la cámara pasa a una revisión y su solución, y un clic en Preguntar a Claude le entrega los cambios a tu propia IA.",
	howTitle: "Una dirección, un reporte honesto.",
	howSub:
		"Sin cuenta, sin extensión de navegador y sin un modelo adivinando. Citable descarga lo que descarga un rastreador y lo lee igual.",
	steps: [
		[
			"Antepón a cualquier dirección",
			"citable.flisk.si/your-site.com, o pégala en la caja de arriba. Sirve cualquier página, no solo la de inicio.",
		],
		[
			"Léela como un rastreador",
			"La página, robots.txt, llms.txt y el sitemap, sin JavaScript, como los ven los siete rastreadores de respuestas.",
		],
		[
			"Arregla lo que impide que te citen",
			"Cada problema viene con el cambio exacto que hay que hacer y un botón que le pasa la lista a tu propia IA.",
		],
	],
	checksTitle: "Diez revisiones, calificadas sobre 100.",
	checksSub:
		"Cada una pesa según cuánto decide si un motor de respuestas puede citarte.",
	checks: [
		[
			"Rastreadores de IA permitidos",
			"robots.txt, leído por separado para el rastreador de cada motor de respuestas.",
		],
		[
			"Indexable y citable",
			"Estado, HTTPS y que no haya noindex ni nosnippet en la página o en sus encabezados.",
		],
		[
			"Legible sin JavaScript",
			"El texto viene en el HTML que envía el servidor, no se dibuja después.",
		],
		[
			"Título y descripción",
			"Que existan y tengan el largo que los motores muestran junto a la cita.",
		],
		["Datos estructurados", "JSON-LD de schema.org que dice qué es la página."],
		["Encabezados", "Un h1 y secciones h2 que los motores puedan citar solas."],
		[
			"Dirección canónica",
			"Una sola dirección por página, para que las citas sumen.",
		],
		[
			"Sitemap",
			"Anotado en robots.txt, para que los rastreadores encuentren todo.",
		],
		["llms.txt", "Un mapa corto del sitio escrito para modelos de lenguaje."],
		[
			"Tiempo de respuesta",
			"Tiempo hasta el primer byte, que los rastreadores con presupuesto notan.",
		],
	],
	mcpTitle: "Pregúntale directo a tu asistente.",
	mcpSub:
		"Citable también es un servidor MCP. Agrégalo una vez y pregunta, por ejemplo:",
	mcpConnect: "Agregar Citable (AI Search Checker) a Claude",
	mcpPrompts: [
		"¿ChatGPT ve mi sitio example.com?",
		"Revisa la visibilidad en IA de example.com/pricing",
		"Cambié el robots.txt de example.com, revísalo otra vez",
	],
	mcpAdd: "O agrega un conector personalizado con esa dirección en",
	couldNotCheck: (host) => `${host}: no se pudo revisar`,
	couldNotCheckDescription: (host) =>
		`Citable no pudo leer ${host}, así que no puede decir si ChatGPT, Claude, Perplexity y Google AI pueden citarlo.`,
	couldNotRead: (error) => `No se pudo leer la página: ${error}.`,
	reportTitle: (host, score) => `${host}: ${score}/100 en búsqueda con IA`,
	reportDescription: (host, score, grade, fixes) =>
		`¿ChatGPT, Claude, Perplexity y Google AI pueden citar ${host}? ${score}/100, nota ${grade}, ${fixes} ${fixes === 1 ? "cosa" : "cosas"} por arreglar, cada una con su solución.`,
	scoreAria: (score) => `Calificación: ${score} de 100`,
	grade: "nota",
	nothingToFix: "✓ Nada que arreglar",
	toFix: (n, worth) =>
		`${n} ${n === 1 ? "cosa" : "cosas"} por arreglar${worth > 0 ? `, ${n === 1 ? "vale" : "valen"} hasta ${worth} ${worth === 1 ? "punto" : "puntos"}` : ""}`,
	checkedAt: (when) => `Revisado ${when} UTC`,
	checkAgain: "Revisar otra vez",
	answerEngines: "Motores de respuestas",
	allowedOf: (a, t) => `${a} de ${t} permitidos`,
	allowed: "permitido",
	blocked: "bloqueado",
	training: (a, b) =>
		`Rastreadores de entrenamiento: ${a} permitidos, ${b} bloqueados. No cuenta en la calificación: no cambia si las respuestas te citan.`,
	partial: (status) =>
		`Reporte parcial: la página respondió ${status}, así que no se revisó su contenido.`,
	causesTitle: "¿Puede la IA entrar, leerla y saber qué es?",
	causeNames: {
		access: "Acceso",
		javascript: "Sin JavaScript",
		statement: "Lo que dice",
	},
	causeStates: {
		found: "Detectado",
		likely: "Probable",
		clear: "Sin problema",
		yours: "Tú decides",
		unknown: "Sin revisar",
	},
	fixFirst: "Arregla primero",
	details: "Detalles",
	winTitle: "Nada que arreglar: que siga así",
	winText:
		"Hoy los rastreadores de IA pueden leer esta página. Lo que la rompe es un cambio que nadie vuelve a revisar: un robots.txt nuevo, un rediseño, un cambio de hosting. Revísala otra vez después del próximo cambio.",
	winAdd: "Agregar Citable a Claude",
	winBadge:
		"O ejecútalo cada semana en CI con flisk-sh/citable@v1 (urls: example.com) y pon la insignia en tu README.",
	askChatGpt: "Preguntar a ChatGPT",
	askClaude: "Preguntar a Claude",
	votoKicker: "Que te encuentre la IA es la mitad",
	votoTitle: (host) =>
		`¿${host} es tuyo? Haz que la gente también lo encuentre`,
	votoText: "Lánzalo gratis en Voto. Inicia sesión con GitHub y elige un día.",
	votoLaunch: "Lanzar en Voto",
	proText: "¿Necesitas revisar muchos sitios, con reportes para clientes?",
	proLink: "Consigue Citable Pro",
	handedText: "El texto que entrega",
	checkAgainInClaude: (link, address) =>
		`Cuando tus cambios estén publicados, puedes revisar otra vez desde Claude: agrega ${link} y pide "Revisa ${address} otra vez".`,
	passing: "Aprobadas",
	notes: "Notas",
	shareTitle: "Comparte esta calificación",
	shareText:
		"Abre la red en una pestaña nueva con el enlace. Citable no recibe nada.",
	badgeTitle: "Muestra la calificación",
	badgeAlt: (score) => `Calificación de búsqueda con IA ${score}`,
	pointsByCheck: "Puntos por revisión",
	status: { pass: "Bien", warn: "Mejorar", fail: "Arreglar", info: "Nota" },
	receivedTitle: "Tu página, como la recibe un rastreador de IA",
	missing: {
		title: "Sin título",
		description: "Sin descripción",
		h1: "Sin encabezado principal",
	},
	wordsReceived: (n) =>
		`${n.toLocaleString("es-MX")} ${n === 1 ? "palabra" : "palabras"} de texto sin JavaScript`,
	seeFix: (n) => `Ver solución ${n}`,
	points: (n) => `${n === 1 ? "punto" : "puntos"}`,
	verdict: (grade, fixes, to) =>
		`${grade}. ${fixes === 1 ? "Un arreglo la subiría" : `${fixes} arreglos la subirían`} a ${to}.`,
	verdictClean: (grade) =>
		`${grade}. Los rastreadores de IA pueden leer y citar esta página.`,
	fixPrompt: (url, score) =>
		`Citable revisó ${url} para búsqueda con IA (calificación ${score}/100). Ayúdame a arreglar esto, primero lo más importante, con el código o la configuración exacta que hay que cambiar. Contéstame en español:`,
	fixLine: "Solución sugerida",
	shareMessage: (host, score) =>
		`${host} saca ${score}/100 en búsqueda con IA. ¿ChatGPT, Claude y Perplexity pueden citarlo?`,
	shareSubject: (host, score) => `${host}: ${score}/100 en búsqueda con IA`,
	aboutTitle: "Acerca del revisor",
	aboutDescription:
		"Cómo revisa Citable un sitio para la búsqueda con IA: qué descarga, qué rastreador envía, qué guarda y respuestas a preguntas frecuentes.",
	aboutCrumb: "Acerca de",
	aboutH1: "Cómo funciona el revisor",
	aboutBody: (base) => [
		`En cada revisión, Citable descarga la página, <code>/robots.txt</code>, <code>/llms.txt</code> y el sitemap, y se identifica como <code>CitableBot/1.0 (+${base}/about)</code>. Para encontrar reglas de firewall vuelve a pedir la página con los nombres de hasta tres rastreadores de IA (OAI-SearchBot, Claude-SearchBot, PerplexityBot) y, si rechazan alguno, como un navegador; esas peticiones también nombran a Citable. Además, solo envía peticiones GET, sigue máximo cinco redirecciones, lee hasta 2 MB y solo llega a direcciones públicas en los puertos 80 y 443.`,
		`Cada reporte se queda en memoria una hora, para que un enlace compartido no vuelva a descargar el sitio, y luego se olvida. Ningún reporte se guarda en disco; no hay base de datos de reportes ni cuentas. De las revisiones hechas desde un asistente de IA se guardan conteos anónimos (si funcionó, un rango de calificación, qué pasos faltan), nunca la dirección. Cada llamada a una herramienta MCP también suma uno al total de esa herramienta, guardado en Cloudflare Durable Object: un nombre y un número, nada sobre la llamada. El total es público en /api/count.`,
		`Las reglas de robots se leen como dice el RFC 9309: el grupo que nombra al rastreador, si no, el grupo <code>*</code>, y gana la regla más larga que coincida. Citable no se hace pasar por otro rastreador, así que un firewall que bloquea ciertos user agents puede tratar distinto a los reales.`,
		`El sitio cuenta las páginas vistas y en qué enlaces y botones se hace clic, con analítica sin cookies (Flisk Analytics): sin cookies, sin huella digital, nada que identifique a un visitante. Un identificador de sesión aleatorio vive en la memoria de la pestaña y se va con ella. La dirección de un reporte es parte de la ruta de la página, así que el conteo sí incluye qué sitios se consultaron, pero nunca quién.`,
	],
	aboutQuestions: "Preguntas",
};
