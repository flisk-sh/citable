// Italian, served at /it.

import type { Copy } from "./i18n";

export const it: Copy = {
	htmlLang: "it",
	ogLocale: "it_IT",
	tagline: "Le risposte dell'IA possono citare il tuo sito?",
	description:
		"Controlla se ChatGPT, Claude, Perplexity e Google AI possono scansionare, leggere e citare la tua pagina, con le soluzioni. Gratis, senza registrazione.",
	faq: [
		{
			q: "Come controllo un sito?",
			a: "Scrivi citable.flisk.si/ prima del suo indirizzo: citable.flisk.si/example.com, oppure una singola pagina come citable.flisk.si/example.com/pricing.",
		},
		{
			q: "Quali crawler IA controlla Citable?",
			a: "Quelli che scaricano le pagine per rispondere: OAI-SearchBot e ChatGPT-User, Claude-SearchBot e Claude-User, PerplexityBot, Googlebot e Bingbot. I crawler di addestramento come GPTBot, ClaudeBot, Google-Extended e CCBot sono elencati a parte e non contano nel punteggio, perché bloccarli è una scelta legittima.",
		},
		{
			q: "Citable usa l'IA?",
			a: "No. Tutti i controlli sono deterministici: legge robots.txt, le intestazioni della risposta e l'HTML come lo vede un crawler senza JavaScript. I pulsanti per chiedere a ChatGPT e a Claude passano solo l'elenco delle correzioni al tuo assistente.",
		},
		{
			q: "C'è un'API o un server MCP?",
			a: "Sì: /api/check?url=example.com risponde in JSON, /badge/example.com.svg è un badge per il tuo README e /mcp è un server MCP con un solo strumento di sola lettura, check_site. Nessuno richiede una chiave.",
		},
		{
			q: "Come si usa da Claude?",
			a: 'Aggiungi Citable (AI Search Checker) dalla directory dei connettori di Claude (claude.ai/directory/connectors/ai-search-checker) e chiedi "ChatGPT vede il mio sito example.com?"',
		},
		{
			q: "Che cosa viene conservato?",
			a: "Nessun report viene scritto su disco. Il report resta in memoria per un'ora, così un link condiviso non riscarica il sito, poi viene dimenticato. I controlli fatti da un assistente IA lasciano solo conteggi anonimi (se è andato a buon fine, una fascia di punteggio, quali passi restano), mai l'indirizzo. Vengono contate anche le chiamate agli strumenti MCP, solo il nome dello strumento e un numero (nulla sulla chiamata), e il totale è pubblico su /api/count. Il sito conta inoltre le visualizzazioni di pagina e i clic su link e pulsanti, senza cookie.",
		},
	],
	navHow: "Come funziona",
	navAbout: "Informazioni",
	addressLabel: "Indirizzo del sito",
	check: "Controlla",
	footerNote:
		"legge le pagine come un crawler IA: senza JavaScript, senza modelli, senza salvare pagine.",
	footerOpen: "Open source",
	footerBuilt: "creato e gestito con",
	footerAbout: "Informazioni sul verificatore",
	footerPrivacy: "Privacy",
	footerTerms: "Termini",
	footerGrow: "Prossimo passo: trova i tuoi primi clienti su",
	h1Before: "Le risposte dell'IA possono ",
	h1Em: "citare",
	h1After: " il tuo sito?",
	lede: (host) =>
		`Scrivi <b>${host}/</b> prima di qualsiasi indirizzo. Citable legge la tua pagina come fanno i crawler IA e ti dice cosa la tiene fuori dalle loro risposte, con la soluzione.`,
	note: "<b>●</b> Punteggio gratis in pochi secondi · Senza registrazione · Nessuna pagina salvata",
	tryLabel: "Prova",
	sampleLabel: "Report di esempio",
	filmTitle: "Dall'indirizzo alla soluzione in 23 secondi.",
	filmSub:
		"Scrivi il prefisso, leggi il punteggio, apri una soluzione e passa tutto l'elenco alla tua IA.",
	filmCaption:
		"Un video di 23 secondi: in un browser si scrive citable.flisk.si/ prima di vercel.com, il report assegna 93 su 100, l'inquadratura passa a un controllo e alla sua soluzione, e un clic su Chiedi a Claude consegna le correzioni alla tua IA.",
	howTitle: "Un indirizzo, un report onesto.",
	howSub:
		"Niente account, niente estensioni del browser, nessun modello che tira a indovinare. Citable scarica ciò che scarica un crawler e lo legge allo stesso modo.",
	steps: [
		[
			"Metti il prefisso a un indirizzo",
			"citable.flisk.si/your-site.com, oppure incollalo nel campo qui sopra. Va bene qualsiasi pagina, non solo la home.",
		],
		[
			"Leggila come un crawler",
			"La pagina, robots.txt, llms.txt e la sitemap, senza JavaScript, come li vedono i sette crawler di risposta.",
		],
		[
			"Correggi ciò che blocca le citazioni",
			"Ogni problema arriva con la modifica esatta da fare e un pulsante che passa l'elenco alla tua IA.",
		],
	],
	checksTitle: "Dieci controlli, punteggio su 100.",
	checksSub:
		"Ognuno pesa in base a quanto decide se un motore di risposta può citarti.",
	checks: [
		[
			"Crawler IA ammessi",
			"robots.txt, letto separatamente per il crawler di ogni motore di risposta.",
		],
		[
			"Indicizzabile e citabile",
			"Stato, HTTPS e nessun noindex o nosnippet nella pagina o nelle intestazioni.",
		],
		[
			"Leggibile senza JavaScript",
			"Il testo è nell'HTML inviato dal server, non disegnato dopo.",
		],
		[
			"Titolo e descrizione",
			"Presenti e della lunghezza che i motori mostrano accanto alla citazione.",
		],
		["Dati strutturati", "JSON-LD di schema.org che dice cos'è la pagina."],
		["Intestazioni", "Un h1 e sezioni h2 che i motori possono citare da sole."],
		[
			"Indirizzo canonico",
			"Un solo indirizzo per pagina, così le citazioni si sommano.",
		],
		["Sitemap", "Indicata in robots.txt, così i crawler trovano ogni pagina."],
		["llms.txt", "Una breve mappa del sito scritta per i modelli linguistici."],
		[
			"Tempo di risposta",
			"Tempo al primo byte, che i crawler con un budget notano.",
		],
	],
	mcpTitle: "Chiedi direttamente al tuo assistente.",
	mcpSub:
		"Citable è anche un server MCP. Aggiungilo una volta, poi chiedi per esempio:",
	mcpConnect: "Aggiungi Citable (AI Search Checker) a Claude",
	mcpPrompts: [
		"ChatGPT vede il mio sito example.com?",
		"Controlla la visibilità nell'IA di example.com/pricing",
		"Ho cambiato robots.txt su example.com, ricontrolla",
	],
	mcpAdd: "Oppure aggiungi un connettore personalizzato con quell'indirizzo in",
	couldNotCheck: (host) => `${host}: controllo non riuscito`,
	couldNotCheckDescription: (host) =>
		`Citable non è riuscito a leggere ${host}, quindi non può dire se ChatGPT, Claude, Perplexity e Google AI possono citarlo.`,
	couldNotRead: (error) => `Impossibile leggere la pagina: ${error}.`,
	reportTitle: (host, score) => `${host}: ${score}/100 per la ricerca IA`,
	reportDescription: (host, score, grade, fixes) =>
		`ChatGPT, Claude, Perplexity e Google AI possono citare ${host}? Punteggio ${score}/100, voto ${grade}, ${fixes} ${fixes === 1 ? "cosa" : "cose"} da correggere, ognuna con la soluzione.`,
	scoreAria: (score) => `Punteggio ${score} su 100`,
	grade: "voto",
	nothingToFix: "✓ Niente da correggere",
	toFix: (n, worth) =>
		`${n} ${n === 1 ? "cosa" : "cose"} da correggere${worth > 0 ? `, ${n === 1 ? "vale" : "valgono"} fino a ${worth} ${worth === 1 ? "punto" : "punti"}` : ""}`,
	checkedAt: (when) => `Controllato il ${when} UTC`,
	checkAgain: "Controlla di nuovo",
	answerEngines: "Motori di risposta",
	allowedOf: (a, t) => `${a} su ${t} ammessi`,
	allowed: "ammesso",
	blocked: "bloccato",
	training: (a, b) =>
		`Crawler di addestramento: ${a} ammessi, ${b} bloccati. Non contano nel punteggio: non cambiano se le risposte ti citano.`,
	partial: (status) =>
		`Report parziale: la pagina ha risposto ${status}, quindi il contenuto non è stato controllato.`,
	causesTitle: "L’IA può entrare, leggerla e capire cos’è?",
	causeNames: {
		access: "Accesso",
		javascript: "Senza JavaScript",
		statement: "Cosa dice",
	},
	causeStates: {
		found: "Rilevato",
		likely: "Probabile",
		clear: "A posto",
		yours: "Decidi tu",
		unknown: "Non controllato",
	},
	fixFirst: "Correggi per primi",
	details: "Dettagli",
	winTitle: "Niente da correggere: mantienilo così",
	winText:
		"Oggi i crawler IA possono leggere questa pagina. A romperla è una modifica che nessuno ricontrolla: un nuovo robots.txt, un restyling, un cambio di hosting. Ricontrollala dopo la prossima modifica.",
	winAdd: "Aggiungi Citable a Claude",
	winBadge:
		"Oppure eseguilo ogni settimana in CI con flisk-sh/citable@v1 (urls: example.com) e metti il badge nel tuo README.",
	askChatGpt: "Chiedi a ChatGPT",
	askClaude: "Chiedi a Claude",
	votoKicker: "Farsi trovare dall’IA è metà del lavoro",
	votoTitle: (host) => `${host} è tuo? Fallo trovare anche alle persone`,
	votoText: "Lancialo gratis su Voto. Accedi con GitHub e scegli un giorno.",
	votoLaunch: "Lancia su Voto",
	proText: "Devi controllare molti siti, con report per i clienti?",
	proLink: "Passa a Citable Pro",
	handedText: "Il testo che consegna",
	checkAgainInClaude: (link, address) =>
		`Quando le modifiche sono online, puoi ricontrollare da Claude: aggiungi ${link}, poi chiedi "Ricontrolla ${address}".`,
	passing: "Superati",
	notes: "Note",
	shareTitle: "Condividi il punteggio",
	shareText:
		"Apre il social in una nuova scheda con il link. Citable non riceve nulla.",
	badgeTitle: "Mostra il punteggio",
	badgeAlt: (score) => `Punteggio ricerca IA ${score}`,
	pointsByCheck: "Punti per controllo",
	status: { pass: "Ok", warn: "Migliora", fail: "Correggi", info: "Nota" },
	receivedTitle: "La tua pagina, come la riceve un crawler IA",
	missing: {
		title: "Nessun titolo",
		description: "Nessuna descrizione",
		h1: "Nessuna intestazione principale",
	},
	wordsReceived: (n) =>
		`${n.toLocaleString("it-IT")} ${n === 1 ? "parola" : "parole"} di testo senza JavaScript`,
	seeFix: (n) => `Vedi soluzione ${n}`,
	points: (n) => `${n === 1 ? "punto" : "punti"}`,
	verdict: (grade, fixes, to) =>
		`${grade}. ${fixes === 1 ? "Una correzione lo porterebbe" : `${fixes} correzioni lo porterebbero`} a ${to}.`,
	verdictClean: (grade) =>
		`${grade}. I crawler IA possono leggere e citare questa pagina.`,
	fixPrompt: (url, score) =>
		`Citable ha controllato ${url} per la ricerca IA (punteggio ${score}/100). Aiutami a correggere questi punti, prima i più importanti, con il codice o la configurazione esatta da cambiare. Rispondimi in italiano:`,
	fixLine: "Soluzione consigliata",
	shareMessage: (host, score) =>
		`${host} ottiene ${score}/100 per la ricerca IA. ChatGPT, Claude e Perplexity possono citarlo?`,
	shareSubject: (host, score) => `${host}: ${score}/100 per la ricerca IA`,
	aboutTitle: "Informazioni sul verificatore",
	aboutDescription:
		"Come Citable controlla un sito per la ricerca IA: cosa scarica, quale crawler invia, cosa conserva e le risposte alle domande frequenti.",
	aboutCrumb: "Informazioni",
	aboutH1: "Come funziona il verificatore",
	aboutBody: (base) => [
		`Per ogni controllo, Citable scarica la pagina, <code>/robots.txt</code>, <code>/llms.txt</code> e la sitemap, e si identifica come <code>CitableBot/1.0 (+${base}/about)</code>. Per trovare regole del firewall richiede di nuovo la pagina con i nomi di un massimo di tre crawler IA (OAI-SearchBot, Claude-SearchBot, PerplexityBot) e, se uno viene rifiutato, come un browser; anche queste richieste nominano Citable. Inoltre invia solo richieste GET, segue al massimo cinque reindirizzamenti, legge fino a 2 MB e raggiunge solo indirizzi pubblici sulle porte 80 e 443.`,
		`Un report resta in memoria per un'ora, così un link condiviso non riscarica il sito, poi viene dimenticato. Nessun report è salvato su disco; non ci sono né un database dei report né account. Per i controlli fatti da un assistente IA si conservano conteggi anonimi (se è andato a buon fine, una fascia di punteggio, quali passi restano), mai l'indirizzo. Ogni chiamata a uno strumento MCP aggiunge anche uno al totale di quello strumento, conservato in Cloudflare Durable Object: un nome e un numero, nulla sulla chiamata. Il totale è pubblico su /api/count.`,
		`Le regole robots sono lette come dice l'RFC 9309: il gruppo che nomina il crawler, altrimenti il gruppo <code>*</code>, e vince la regola corrispondente più lunga. Citable non si spaccia per un altro crawler, quindi un firewall che blocca certi user agent può trattare diversamente quelli veri.`,
		`Il sito conta le visualizzazioni di pagina e i clic su link e pulsanti con analisi senza cookie (Flisk Analytics): nessun cookie, nessun fingerprinting, niente che identifichi un visitatore. Un id di sessione casuale vive nella memoria della scheda e sparisce con essa. L'indirizzo di un report fa parte del percorso della pagina, quindi il conteggio include quali siti sono stati cercati, ma mai da chi.`,
	],
	aboutQuestions: "Domande",
};
