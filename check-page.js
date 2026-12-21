// Page of the AI Readiness Check (/check). Bilingual like the hub: the worker
// picks a locale and calls renderCheckPage(lang, url). Both requests run in the
// browser on submit, in parallel: /api/preview (what an AI answers, ~20s) leads
// the page because it is the finding people care about, /api/scan (can the AI
// read the site, ~1s) sits under it, compact, as the "why". A shared
// /check?url=… link re-runs both.
//
// Visuals and the shared components come from theme.js, like the hub's.
//
// The score measures whether AI can read the site (technical readiness), not
// whether AI recommends it: the page says so next to the number, so nobody
// takes it for GeoSuite's visibility score. The page ends on a demo of
// GeoSuite, with signing up (one audit included) as the smaller way in.

import { WEIGHTS } from './check.js';
import { FONTS, BASE_CSS, ENGINES, SIGNUP, ctaActions, analytics, withSiteUtm } from './theme.js';

const BASE = 'https://tools.trygeosuite.it';
// The tool id in the usage statistics (theme.js analytics).
const TOOL = 'ai_readiness_check';
// The campaign name the existing signup links already use: one name per tool
// keeps a per-campaign report on one row.
const CAMPAIGN = 'ai-readiness-check';
const SIGNUP_HREF = SIGNUP + '?utm_source=geosuite-open&utm_medium=tool&utm_campaign=ai-readiness-check';

const TOOL_LINKS = {
  crawlers: 'https://ai-crawl-check.geosuite.workers.dev',
  llms: 'https://llmstxt-generator.geosuite.workers.dev',
  schema: 'https://schema-templates.geosuite.workers.dev',
  sitemap: 'https://sitemap-builder.geosuite.workers.dev',
  agents: 'https://poppy-check.geosuite.workers.dev',
  commerce: 'https://agent-commerce-check.geosuite.workers.dev',
};

// A real result, shown before the visitor runs one, so they know what they get.
// Recorded on 05/10/2026 from this tool; refresh it if the names drift.
const EXAMPLE = {
  site: 'decathlon.it',
  question: {
    it: 'Dove posso comprare online articoli sportivi e attrezzatura per tanti sport diversi in Italia?',
    en: 'Where can I buy sports gear online for lots of different sports in Italy?',
  },
  names: ['Decathlon', 'Cisalfa Sport', 'Intersport'],
  you: 0,
};

// Server-rendered copy: plain strings only.
const S = {
  en: {
    title: 'Does AI recommend you, or your competitors? Free check',
    desc: 'Enter your site: we ask an AI the question your customers ask and show who it recommends, then check whether AI can read your site. Free, no sign-up.',
    tools: 'Free tools',
    eyebrow: 'A free tool by GeoSuite',
    h1: 'Does AI recommend you, or your competitors?',
    lead: 'Enter your site: we ask an AI the question your customers ask, and show you who it recommends.',
    label: 'Your website',
    placeholder: 'yoursite.com',
    run: 'Ask the AI',
    facts: ['Free', 'No sign-up', 'About 20 seconds'],
    exampleLabel: 'Real example',
    exampleDate: '5 October 2026',
    exampleVerdict: 'Named first in both answers',
    you: 'you',
    answerHead: 'The AI’s answer',
    readHead: 'Can AI read your site?',
    readNote: 'Technical readiness of the site, not visibility in AI: it says whether AI can read your site, not whether it recommends you.',
    readMore: 'What we checked',
    ctaTitle: 'One question is a taste. We can show you the full picture.',
    ctaText: 'GeoSuite asks ChatGPT, Gemini and Perplexity the questions your customers really ask, and tells you where you appear, who wins instead and what to fix first. In a demo we go through it together, on your site.',
    ctaButton: 'Book a demo',
    ctaAlt: 'Or sign up and run your own audit',
    ctaAltNote: 'Your account comes with one audit included',
    share: 'Copy link to this result',
    ownLabel: 'Try your own question',
    ownPlaceholder: 'e.g. What are the best tools to see if ChatGPT recommends my company?',
    ownButton: 'Ask',
    footer: 'A free tool by <a href="https://trygeosuite.it">GeoSuite</a>, the Italian platform for AI visibility. <a href="https://github.com/TryGeoSuite/geo-toolkit">Open source</a> (MIT). We read only the public pages of the site you enter. Anonymous usage statistics with PostHog (EU), without cookies: of what you type, they include only the site’s hostname.',
  },
  it: {
    title: 'Le AI consigliano te o i tuoi concorrenti? Controllo gratuito',
    desc: 'Inserisci il tuo sito: facciamo a un’AI la domanda dei tuoi clienti e ti mostriamo chi consiglia, poi controlliamo se le AI riescono a leggere il sito. Gratis, senza registrazione.',
    tools: 'Strumenti gratuiti',
    eyebrow: 'Uno strumento gratuito di GeoSuite',
    h1: 'Le AI consigliano te o i tuoi concorrenti?',
    lead: 'Inserisci il tuo sito: facciamo all’AI la domanda dei tuoi clienti e ti mostriamo chi consiglia.',
    label: 'Il tuo sito',
    placeholder: 'tuosito.it',
    run: 'Chiedi all’AI',
    facts: ['Gratis', 'Senza registrazione', 'Circa 20 secondi'],
    exampleLabel: 'Esempio reale',
    exampleDate: '5 ottobre 2026',
    exampleVerdict: 'Nominato per primo in entrambe le risposte',
    you: 'tu',
    answerHead: 'La risposta dell’AI',
    readHead: 'Le AI riescono a leggere il tuo sito?',
    readNote: 'Prontezza tecnica del sito, non visibilità nelle AI: dice se le AI riescono a leggere il tuo sito, non se ti consigliano.',
    readMore: 'Cosa abbiamo controllato',
    ctaTitle: 'Una domanda è un assaggio. Il quadro completo te lo mostriamo noi.',
    ctaText: 'GeoSuite fa a ChatGPT, Gemini e Perplexity le domande che i tuoi clienti fanno davvero, e ti dice dove compari, chi vince al posto tuo e cosa correggere per primo. In una demo lo guardiamo insieme, sul tuo sito.',
    ctaButton: 'Prenota una demo',
    ctaAlt: 'Oppure registrati e lancia il tuo audit',
    ctaAltNote: 'Account con un audit incluso',
    share: 'Copia il link a questo risultato',
    ownLabel: 'Prova con la tua domanda',
    ownPlaceholder: 'Es. Quali strumenti mi dicono se ChatGPT consiglia la mia azienda?',
    ownButton: 'Chiedi',
    footer: 'Uno strumento gratuito di <a href="https://trygeosuite.it">GeoSuite</a>, la piattaforma italiana per la visibilità sulle AI. <a href="https://github.com/TryGeoSuite/geo-toolkit">Open source</a> (MIT). Leggiamo solo le pagine pubbliche del sito che inserisci. Statistiche d’uso anonime con PostHog (UE), senza cookie: di quello che scrivi includono solo il nome del sito.',
  },
};

// Client copy: strings and small functions, shipped as source (see serialize).
const C = {
  en: {
    run: 'Ask the AI',
    running: 'Asking…',
    copied: 'Link copied',
    stages: ['Reading your site to understand what you sell…', 'Asking the AI your customers’ question, twice, with a web search…', 'Comparing the two answers with your site…'],
    verdict: (pos, mentions, total, brand) => {
      const who = brand || 'your site';
      if (pos && mentions === total && total > 1) return [`The AI names ${who} in both answers`, `At number ${pos} among the five it recommends to someone looking for what you sell.`];
      if (pos) return [`The AI names ${who} in ${mentions} answer out of ${total}`, `At number ${pos} overall: not a stable recommendation yet.`];
      if (mentions) return [`The AI names ${who} once, but not in the top five`, 'Someone asking this question would most likely see these names first.'];
      return [`The AI does not name ${who}`, 'To someone looking for what you sell, it recommends these instead.'];
    },
    you: 'you',
    both: 'in both answers',
    method: (m, total, web) => `${total > 1 ? `${total} answers` : 'One answer'} from ${m}${web ? ' with a web search, like ChatGPT' : ''}. Names that come back every time come first. Answers vary between questions and models: this is a sample, not a measurement.`,
    names: { crawlers: 'AI crawlers', schema: 'Structured data', llms: 'llms.txt', sitemap: 'Sitemap' },
    state: { ok: 'OK', partial: 'Partial', missing: 'Missing', refused: 'Not measurable' },
    fix: 'Fix it free',
    open: 'Open the tool',
    errors: {
      invalid_url: 'Enter a public website address, like yoursite.com.',
      unreachable: 'The site did not answer. Check the address and try again.',
      generic: 'Something went wrong. Try again in a minute.',
      limit: 'You have used today’s free AI answers. The technical check below still works.',
      busy: 'Too many requests today: the AI answer is paused until tomorrow. The technical check below still works.',
      unclear: 'From your home page we could not tell what you sell, so we could not ask the question.',
      names_site: 'Your question names the site itself: ask it the way a customer who does not know you yet would.',
      bad_question: 'Write a question between 10 and 500 characters, without your site\u2019s name.',
    },
    ownNote: 'You wrote this question.',
    cachedOn: (d) => ` This answer was given on ${d} and is kept for 7 days.`,
    crawlersOk: (n) => `${n} AI crawlers allowed, none of the main ones blocked.`,
    crawlersBlocked: (list, more) => `Blocked: ${list}${more ? ` and ${more} more` : ''}.`,
    crawlersManaged: (list) => `A managed section (e.g. Cloudflare) overrides your robots.txt and blocks: ${list}.`,
    crawlersNone: 'Could not read robots.txt, so the crawlers’ verdict is unknown.',
    crawlersWall: (st) => ` But robots.txt itself answered HTTP ${st}: the standard reads that as “all allowed”, in practice it is often a bot wall.`,
    schemaEntity: (types) => `Found: ${types}. AI models can tell who you are.`,
    schemaGeneric: (types) => `Found: ${types}, but nothing that says who you are (Organization, LocalBusiness, Product…).`,
    schemaNone: 'No JSON-LD on the home page: models have to guess who you are from the text.',
    schemaInvalid: (n) => ` ${n} block(s) are not valid JSON and get ignored.`,
    llmsOk: (n) => `Present and well formed${n ? `, ${n} links` : ''}.`,
    llmsBad: 'Present, but it does not start with a “# Title” line as the standard requires.',
    llmsNone: 'No /llms.txt: the index that tells models which pages matter.',
    sitemapOk: (n, idx) => (idx ? `Sitemap index found (${n} sitemaps).` : `Found, ${n} URLs.`),
    sitemapNone: 'No sitemap found in robots.txt or at /sitemap.xml.',
    agentsName: 'Personal agents',
    agentsState: { valid: 'Published', missing: 'Not published', invalid: 'Invalid' },
    agentsValid: 'Your /.well-known/poppy.json is valid: a personal assistant finds the site and knows how to sign in on behalf of customers.',
    agentsMissing: 'No /.well-known/poppy.json. It is the Personal Agent Protocol file, the October 2026 standard personal assistants use to find a company and act for its customers: not expected yet.',
    agentsInvalid: (list) => `Your /.well-known/poppy.json is there, but a personal assistant would reject it: ${list}.`,
    agentsIssue: {
      domain_mismatch: 'the declared domain is not the host that serves the file',
      domain_not_in_issuer: 'the sign-in server does not list this domain in protected_resources',
      invalid_agent_protocol: 'a conversation channel has no type or no https address',
      invalid_api_entry: 'an API has no type, address or description',
      invalid_auth_issuer: 'auth.issuer is not an https address',
      invalid_browser_session_endpoint: 'the browser session address is not https',
      invalid_grant_types: 'the sign-in server does not list grant_types_supported with refresh_token',
      issuer_metadata_invalid: 'the sign-in server metadata cannot be read',
      issuer_metadata_unreachable: 'the sign-in server metadata does not respond',
      issuer_mismatch: 'the sign-in server declares a different issuer',
      issuer_not_listed: 'auth.issuer is not among the authorization servers the domain declares',
      missing_auth_issuer: 'the domain declares more than one authorization server, and auth.issuer does not say which one agents use',
      missing_authorization_endpoint: 'the sign-in server offers authorization_code, but has no https authorization_endpoint',
      missing_device_authorization_endpoint: 'the sign-in server offers the device code grant, but has no https device_authorization_endpoint',
      missing_organization: 'the organization name or domain is missing',
      missing_protocol_version: 'the protocol version is missing',
      missing_revocation_endpoint: 'the sign-in server does not say where access is revoked (an https revocation_endpoint)',
      missing_token_endpoint: 'the sign-in server does not say where agents get their tokens (an https token_endpoint)',
      no_channels: 'it declares no channel (conversation, API or website)',
      not_an_object: 'the file is not a JSON object',
      not_https: 'the file goes through a non-https address',
      protected_resource_invalid: 'the domain\'s /.well-known/oauth-protected-resource cannot be read, or names another resource',
      protected_resource_unreachable: 'the domain\'s /.well-known/oauth-protected-resource does not respond',
      sign_in_conflict: 'sign-in is turned off (auth.disabled), but the file still offers it',
      sign_in_without_issuer: 'the file offers sign-in, but the domain names no sign-in server in /.well-known/oauth-protected-resource',
      unsupported_version: 'the protocol version is not 0.3, the draft agents follow today',
      wrong_final_path: 'the redirects end on an address other than /.well-known/poppy.json',
    },
    shopName: 'Online shop',
    shopFields: { name: 'name', image: 'image', price: 'price', currency: 'currency', availability: 'availability', identifier: 'GTIN, MPN or SKU', shipping: 'shipping', returns: 'returns' },
    shopProductOk: 'The product page has all the data AI shopping agents read.',
    shopProductMissing: (list) => `The product page lacks data AI shopping agents read: ${list}.`,
    shopNoProduct: 'No schema.org Product data on the product page: agents see a page, not a product.',
    shopNoPage: 'We found no product page in the sitemap or in the home page links.',
    shopUcpValid: 'Your /.well-known/ucp (Universal Commerce Protocol) is valid: an agent knows how to buy.',
    shopAcpValid: 'Your /.well-known/acp.json (Agentic Commerce Protocol) is valid: an agent knows how to buy.',
    shopProtocolInvalid: 'Your agent commerce file (UCP or ACP) is there, but an agent would reject it.',
    shopProtocolNone: 'No agent commerce file (UCP or ACP): agents read your products but do not buy on their own.',
    shopOpen: 'Full report',
    notScored: 'not in the score',
    create: 'Create it free',
    refused: (st) => (st ? `Your home page refused our reader (HTTP ${st}), so we could not check this and left it out of the score. A wall like that often stops AI crawlers too.` : 'Your home page did not answer in time, so we could not check this and left it out of the score.'),
  },
  it: {
    run: 'Chiedi all’AI',
    running: 'Un momento…',
    copied: 'Link copiato',
    stages: ['Leggiamo il tuo sito per capire cosa vendi…', 'Facciamo all’AI la domanda dei tuoi clienti, due volte, con una ricerca web…', 'Confrontiamo le due risposte con il tuo sito…'],
    verdict: (pos, mentions, total, brand) => {
      const who = brand || 'il tuo sito';
      if (pos && mentions === total && total > 1) return [`L’AI nomina ${who} in entrambe le risposte`, `Al ${pos}° posto fra i cinque che consiglia a chi cerca quello che vendi.`];
      if (pos) return [`L’AI nomina ${who} in ${mentions} risposta su ${total}`, `Al ${pos}° posto nel complesso: non è ancora una raccomandazione stabile.`];
      if (mentions) return [`L’AI nomina ${who} una volta, ma non fra i primi cinque`, 'Chi fa questa domanda vede prima, con ogni probabilità, questi nomi.'];
      return [`L’AI non nomina ${who}`, 'A chi cerca quello che vendi consiglia invece questi.'];
    },
    you: 'tu',
    both: 'in entrambe le risposte',
    method: (m, total, web) => `${total > 1 ? `${total} risposte` : 'Una risposta'} di ${m}${web ? ' con ricerca web, come fa ChatGPT' : ''}. Prima i nomi che tornano ogni volta. Le risposte cambiano fra una domanda e l’altra e fra un modello e l’altro: è un campione, non una misura.`,
    names: { crawlers: 'Crawler AI', schema: 'Dati strutturati', llms: 'llms.txt', sitemap: 'Sitemap' },
    state: { ok: 'OK', partial: 'Parziale', missing: 'Manca', refused: 'Non misurabile' },
    fix: 'Correggilo gratis',
    open: 'Apri lo strumento',
    errors: {
      invalid_url: 'Scrivi l’indirizzo di un sito pubblico, per esempio tuosito.it.',
      unreachable: 'Il sito non ha risposto. Controlla l’indirizzo e riprova.',
      generic: 'Qualcosa non ha funzionato. Riprova fra un minuto.',
      limit: 'Hai usato le risposte AI gratuite di oggi. Il controllo tecnico qui sotto funziona lo stesso.',
      busy: 'Troppe richieste oggi: la risposta AI riprende domani. Il controllo tecnico qui sotto funziona lo stesso.',
      unclear: 'Dalla tua home non capiamo cosa vendi, quindi non abbiamo potuto fare la domanda.',
      names_site: 'La domanda nomina il sito stesso: falla come la farebbe un cliente che ancora non ti conosce.',
      bad_question: 'Scrivi una domanda fra 10 e 500 caratteri, senza il nome del tuo sito.',
    },
    ownNote: 'La domanda l\u2019hai scritta tu.',
    cachedOn: (d) => ` Questa risposta è del ${d} e viene conservata per 7 giorni.`,
    crawlersOk: (n) => `${n} crawler AI ammessi, nessuno dei principali bloccato.`,
    crawlersBlocked: (list, more) => `Bloccati: ${list}${more ? ` e altri ${more}` : ''}.`,
    crawlersManaged: (list) => `Una sezione gestita (per esempio Cloudflare) scavalca il tuo robots.txt e blocca: ${list}.`,
    crawlersNone: 'Non siamo riusciti a leggere il robots.txt, quindi il verdetto sui crawler non è noto.',
    crawlersWall: (st) => ` Però il robots.txt stesso ha risposto HTTP ${st}: lo standard lo legge come «tutto permesso», in pratica spesso è un muro anti-bot.`,
    schemaEntity: (types) => `Trovati: ${types}. Le AI capiscono chi sei.`,
    schemaGeneric: (types) => `Trovati: ${types}, ma niente che dica chi sei (Organization, LocalBusiness, Product…).`,
    schemaNone: 'Nessun JSON-LD in home: le AI devono indovinare chi sei dal testo.',
    schemaInvalid: (n) => ` ${n} blocchi non sono JSON valido e vengono ignorati.`,
    llmsOk: (n) => `Presente e ben formato${n ? `, ${n} link` : ''}.`,
    llmsBad: 'Presente, ma non inizia con una riga “# Titolo” come chiede lo standard.',
    llmsNone: 'Manca /llms.txt: l’indice che dice alle AI quali pagine contano.',
    sitemapOk: (n, idx) => (idx ? `Trovato un indice di sitemap (${n} sitemap).` : `Trovata, ${n} URL.`),
    sitemapNone: 'Nessuna sitemap nel robots.txt né su /sitemap.xml.',
    agentsName: 'Agenti personali',
    agentsState: { valid: 'Pubblicato', missing: 'Non pubblicato', invalid: 'Non valido' },
    agentsValid: 'Il tuo /.well-known/poppy.json è valido: un assistente personale trova il sito e sa come entrare per conto dei clienti.',
    agentsMissing: 'Nessun /.well-known/poppy.json. È il file del Personal Agent Protocol, lo standard di ottobre 2026 con cui gli assistenti personali trovano un\u2019azienda e lavorano per i suoi clienti: oggi non è ancora richiesto.',
    agentsInvalid: (list) => `Il tuo /.well-known/poppy.json c\u2019è, ma un assistente personale lo scarterebbe: ${list}.`,
    agentsIssue: {
      domain_mismatch: 'il dominio dichiarato non è l\u2019host che serve il file',
      domain_not_in_issuer: 'il server di login non elenca questo dominio in protected_resources',
      invalid_agent_protocol: 'un canale di conversazione è senza tipo o senza indirizzo https',
      invalid_api_entry: 'un\u2019API è senza tipo, indirizzo o descrizione',
      invalid_auth_issuer: 'auth.issuer non è un indirizzo https',
      invalid_browser_session_endpoint: 'l\u2019indirizzo per la sessione nel browser non è https',
      invalid_grant_types: 'il server di login non elenca grant_types_supported con refresh_token',
      issuer_metadata_invalid: 'i metadati del server di login non sono leggibili',
      issuer_metadata_unreachable: 'i metadati del server di login non rispondono',
      issuer_mismatch: 'il server di login dichiara un issuer diverso',
      issuer_not_listed: 'auth.issuer non è tra i server di autorizzazione che il dominio dichiara',
      missing_auth_issuer: 'il dominio dichiara più server di autorizzazione e auth.issuer non dice quale usano gli agenti',
      missing_authorization_endpoint: 'il server di login offre authorization_code, ma non ha un authorization_endpoint https',
      missing_device_authorization_endpoint: 'il server di login offre il device code, ma non ha un device_authorization_endpoint https',
      missing_organization: 'mancano nome o dominio dell\u2019organizzazione',
      missing_protocol_version: 'manca la versione del protocollo',
      missing_revocation_endpoint: 'il server di login non dice dove si revoca l\u2019accesso (manca un revocation_endpoint https)',
      missing_token_endpoint: 'il server di login non dice dove gli agenti ottengono i token (manca un token_endpoint https)',
      no_channels: 'non dichiara nessun canale (conversazione, API o sito)',
      not_an_object: 'il file non è un oggetto JSON',
      not_https: 'il file passa per un indirizzo non https',
      protected_resource_invalid: 'il /.well-known/oauth-protected-resource del dominio non si legge, o indica un\u2019altra risorsa',
      protected_resource_unreachable: 'il /.well-known/oauth-protected-resource del dominio non risponde',
      sign_in_conflict: 'il login è spento (auth.disabled), ma il file lo offre ancora',
      sign_in_without_issuer: 'il file offre il login, ma il dominio non indica nessun server di login in /.well-known/oauth-protected-resource',
      unsupported_version: 'la versione del protocollo non è la 0.3, la bozza che gli agenti seguono oggi',
      wrong_final_path: 'i redirect finiscono su un indirizzo diverso da /.well-known/poppy.json',
    },
    shopName: 'Negozio online',
    shopFields: { name: 'nome', image: 'immagine', price: 'prezzo', currency: 'valuta', availability: 'disponibilità', identifier: 'GTIN, MPN o SKU', shipping: 'spedizione', returns: 'resi' },
    shopProductOk: 'La scheda prodotto ha tutti i dati che leggono gli agenti AI che comprano.',
    shopProductMissing: (list) => `Alla scheda prodotto mancano dati che leggono gli agenti AI che comprano: ${list}.`,
    shopNoProduct: 'La scheda prodotto non ha dati schema.org Product: gli agenti vedono una pagina, non un prodotto.',
    shopNoPage: 'Non abbiamo trovato schede prodotto nella sitemap né nei link della home.',
    shopUcpValid: 'Il tuo /.well-known/ucp (Universal Commerce Protocol) è valido: un agente sa come comprare.',
    shopAcpValid: 'Il tuo /.well-known/acp.json (Agentic Commerce Protocol) è valido: un agente sa come comprare.',
    shopProtocolInvalid: 'Il file per gli agenti che comprano (UCP o ACP) c\u2019è, ma un agente lo scarterebbe.',
    shopProtocolNone: 'Nessun file per gli agenti che comprano (UCP o ACP): gli agenti leggono i tuoi prodotti, ma non comprano da soli.',
    shopOpen: 'Report completo',
    notScored: 'fuori dal voto',
    create: 'Crealo gratis',
    refused: (st) => (st ? `La tua home ha rifiutato la lettura (HTTP ${st}), quindi non abbiamo potuto controllarla e l\u2019abbiamo esclusa dal voto. Un muro così spesso ferma anche i crawler AI.` : 'La tua home non ha risposto in tempo, quindi non abbiamo potuto controllarla e l\u2019abbiamo esclusa dal voto.'),
  },
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// JSON cannot carry functions, so the client dictionary is written as source.
function serialize(v) {
  if (typeof v === 'function') return v.toString();
  if (Array.isArray(v)) return '[' + v.map(serialize).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}:${serialize(x)}`).join(',') + '}';
  return JSON.stringify(v);
}

function jsonLd(t, lang) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'AI Readiness Check',
    url: `${BASE}/${lang}/check`,
    description: t.desc,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    inLanguage: lang,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    publisher: { '@type': 'Organization', name: 'GeoSuite', url: 'https://trygeosuite.it' },
  }).replace(/</g, '\\u003c');
}

// Inline SVG status icons: state is never color alone (MASTER.md).
export const ICONS = {
  ok: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9"/><path d="M6 10.5l2.6 2.6L14 7.7" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  partial: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9"/><path d="M6 10h8" fill="none" stroke-width="2" stroke-linecap="round"/></svg>',
  missing: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9"/><path d="M7 7l6 6M13 7l-6 6" fill="none" stroke-width="2" stroke-linecap="round"/></svg>',
};

// Also on the hub, next to the form that leads here.
export function exampleCard(lang) {
  const t = S[lang] || S.en;
  const rows = EXAMPLE.names
    .map((n, i) => `<li${i === EXAMPLE.you ? ' class="you"' : ''}><span class="n">${i + 1}</span><span class="name">${esc(n)}${i === EXAMPLE.you ? ` <span class="tag">${t.you}</span>` : ''}</span></li>`)
    .join('');
  return `<figure class="example" id="example" aria-label="${t.exampleLabel}">
      <figcaption><span class="label">${t.exampleLabel}</span> <span class="ex-meta">${EXAMPLE.site} · ${t.exampleDate}</span></figcaption>
      <p class="q">“${esc(EXAMPLE.question[lang] || EXAMPLE.question.en)}”</p>
      <p class="ex-verdict">${ICONS.ok}<span>${t.exampleVerdict}</span></p>
      <ol class="recs compact">${rows}</ol>
    </figure>`;
}

// lang: 'en' | 'it'. initialUrl: the ?url= of a shared link, or ''.
// initialQuestion: the ?q= of a shared link, the visitor's own question.
export function renderCheckPage(lang, initialUrl, initialQuestion = '') {
  const t = S[lang] || S.en;
  const config = { lang, weights: WEIGHTS, tools: TOOL_LINKS, icons: ICONS, q: String(initialQuestion || '').slice(0, 500) };

  return withSiteUtm(`<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.desc)}">
<link rel="canonical" href="${BASE}/${lang}/check">
<link rel="alternate" hreflang="en" href="${BASE}/en/check">
<link rel="alternate" hreflang="it" href="${BASE}/it/check">
<link rel="alternate" hreflang="x-default" href="${BASE}/check">
<link rel="icon" href="/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="GeoSuite">
<meta property="og:title" content="${esc(t.title)}">
<meta property="og:description" content="${esc(t.desc)}">
<meta property="og:url" content="${BASE}/${lang}/check">
<meta property="og:image" content="${BASE}/og.png">
<meta name="twitter:card" content="summary_large_image">
${FONTS}
${analytics(TOOL)}
<script type="application/ld+json">${jsonLd(t, lang)}</script>
<style>
${BASE_CSS}
  .answer { margin-top:32px; padding:24px; }
  .verdict { display:flex; gap:12px; align-items:flex-start; padding:16px; border-radius:8px; margin:0 0 16px; }
  .verdict svg { flex:none; width:24px; height:24px; margin-top:2px; }
  .verdict strong { display:block; font-size:1.25rem; line-height:1.3; letter-spacing:-.01em; }
  .verdict span { display:block; color:var(--ink-2); font-size:.9375rem; margin-top:2px; }
  .verdict.yes { background:var(--ok-soft); } .verdict.yes svg circle { fill:var(--ok); } .verdict.yes svg path { stroke:#fff; }
  .verdict.mid { background:var(--warn-soft); } .verdict.mid svg circle { fill:var(--warn); } .verdict.mid svg path { stroke:#fff; }
  .verdict.no { background:var(--crit-soft); } .verdict.no svg circle { fill:var(--crit); } .verdict.no svg path { stroke:#fff; }

  ol.recs .why { display:block; font-weight:400; color:var(--ink-2); font-size:.875rem; margin-top:2px; }
  ol.recs .side { text-align:right; font-size:.8125rem; color:var(--ink-3); white-space:nowrap; line-height:1.5; }
  ol.recs .both { display:block; color:var(--ok); font-weight:500; }
  .method { color:var(--ink-3); font-size:.8125rem; margin:14px 0 0; }
  .stages { list-style:none; margin:16px 0 0; padding:0; }
  .stages li { display:flex; gap:10px; align-items:center; color:var(--ink-3); padding:6px 0; }
  .stages li::before { content:""; width:8px; height:8px; border-radius:50%; background:var(--line-2); flex:none; }
  .stages li.on { color:var(--ink); } .stages li.on::before { background:var(--accent); animation:pulse 1.2s ease-in-out infinite; }
  .stages li.done { color:var(--ink-2); } .stages li.done::before { background:var(--ok); }
  @keyframes pulse { 50% { opacity:.35; } }
  .notice { color:var(--ink-2); margin:12px 0 0; }
  .own { margin-top:20px; padding-top:16px; border-top:1px solid var(--line); }
  .own label { display:block; font-size:.875rem; font-weight:600; color:var(--ink-2); margin-bottom:8px; }
  .own .row { display:flex; gap:8px; width:100%; }
  .own input { flex:1; }
  .own input { height:44px; font-size:.9375rem; }
  .own button { height:44px; min-width:96px; }
  .own-note { display:inline-block; font-size:.75rem; font-weight:600; color:var(--accent-ink); background:var(--accent-soft); padding:2px 8px; border-radius:999px; margin:0 0 8px; }
  @media (max-width:640px) { .own .row { flex-direction:column; } }

  .read { margin-top:16px; }
  .read-head { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:20px 24px; }
  .read-head h2 { font-size:1.0625rem; margin:0 0 4px; }
  .read-note { color:var(--ink-3); font-size:.8125rem; margin:0 0 10px; max-width:60ch; }
  .chips { display:flex; flex-wrap:wrap; gap:8px; list-style:none; margin:0; padding:0; }
  .chips li { display:inline-flex; align-items:center; gap:6px; padding:4px 10px 4px 6px; border-radius:999px; background:var(--sunk); font-size:.8125rem; font-weight:500; }
  .chips svg { width:16px; height:16px; } .chips svg path { stroke:#fff; }
  .chips .ok svg circle { fill:var(--ok); } .chips .partial svg circle { fill:var(--warn); } .chips .missing svg circle { fill:var(--crit); } .chips .info svg circle { fill:var(--ink-3); }
  .score { font-variant-numeric:tabular-nums; font-size:2.25rem; font-weight:700; letter-spacing:-.02em; line-height:1; white-space:nowrap; }
  .score small { font-size:.875rem; font-weight:500; color:var(--ink-3); }
  details { border-top:1px solid var(--line); }
  summary { cursor:pointer; padding:14px 24px; color:var(--ink-2); font-size:.875rem; font-weight:500; list-style:none; display:flex; align-items:center; gap:8px; }
  summary::-webkit-details-marker { display:none; }
  summary::before { content:""; width:6px; height:6px; border-right:2px solid currentColor; border-bottom:2px solid currentColor; transform:rotate(-45deg); transition:transform .15s; }
  details[open] summary::before { transform:rotate(45deg); }
  ul.checks { list-style:none; margin:0; padding:0; }
  ul.checks li { display:grid; grid-template-columns:20px 1fr auto; gap:12px; padding:14px 24px; border-top:1px solid var(--line); }
  ul.checks svg { width:20px; height:20px; margin-top:2px; } ul.checks svg path { stroke:#fff; }
  ul.checks .ok svg circle { fill:var(--ok); } ul.checks .partial svg circle { fill:var(--warn); } ul.checks .missing svg circle { fill:var(--crit); } ul.checks .info svg circle { fill:var(--ink-3); }
  ul.checks .t { font-weight:600; }
  ul.checks .st { font-weight:500; font-size:.8125rem; margin-left:6px; }
  ul.checks .ok .st { color:var(--ok); } ul.checks .partial .st { color:var(--warn); } ul.checks .missing .st { color:var(--crit); } ul.checks .info .st { color:var(--ink-3); }
  ul.checks .d { color:var(--ink-2); font-size:.9375rem; margin-top:2px; overflow-wrap:anywhere; }
  ul.checks .side { text-align:right; font-size:.875rem; white-space:nowrap; }
  ul.checks .pts { font-variant-numeric:tabular-nums; color:var(--ink-3); display:block; }
  ul.checks .side a { display:inline-block; margin-top:4px; font-weight:600; text-decoration:none; }
  ul.checks .side a:hover { text-decoration:underline; }

  .sharebar { margin-top:12px; text-align:right; }
  @media (max-width:640px) {
    .answer { padding:18px; }
    ol.recs li { grid-template-columns:24px 1fr; }
    ol.recs .side { grid-column:2; text-align:left; }
    .read-head { align-items:flex-start; padding:18px; }
    summary { padding-left:18px; }
    ul.checks li { grid-template-columns:20px 1fr; padding-left:18px; padding-right:18px; }
    ul.checks .side { grid-column:2; text-align:left; }
  }
  @media (prefers-reduced-motion: reduce) { .stages li.on::before { animation:none; } summary::before { transition:none; } }
</style>
</head>
<body>
<div class="wrap">
  <header class="bar">
    <a class="brand" href="https://trygeosuite.it">GeoSuite</a>
    <nav aria-label="Language">
      <a href="/${lang}">${t.tools}</a>
      <a href="/en/check"${lang === 'en' ? ' aria-current="page"' : ''} hreflang="en">EN</a>
      <a href="/it/check"${lang === 'it' ? ' aria-current="page"' : ''} hreflang="it">IT</a>
    </nav>
  </header>

  <main>
    <div class="hero">
      <div>
        <p class="eyebrow">${t.eyebrow}</p>
        <h1>${t.h1}</h1>
        <p class="lead">${t.lead}</p>
        <form id="f" class="urlform" novalidate>
          <label for="u">${t.label}</label>
          <input id="u" name="url" type="text" inputmode="url" autocomplete="url" spellcheck="false" placeholder="${t.placeholder}" value="${esc(initialUrl)}" required>
          <button class="primary" id="go" type="submit">${t.run}</button>
        </form>
        <ul class="facts">${t.facts.map((f) => `<li>${ICONS.ok}${f}</li>`).join('')}</ul>
        <p class="err" id="err" role="alert"></p>
      </div>
      ${exampleCard(lang)}
    </div>

    <section class="panel answer" id="answer" hidden aria-live="polite" aria-labelledby="answer-label">
      <p class="label" id="answer-label">${t.answerHead}</p>
      <div id="answer-body"></div>
      <form class="own" id="own" hidden novalidate>
        <label for="own-q">${t.ownLabel}</label>
        <div class="row">
          <input id="own-q" type="text" maxlength="500" placeholder="${esc(t.ownPlaceholder)}" value="${esc(String(initialQuestion || '').slice(0, 500))}">
          <button class="primary" id="own-go" type="submit">${t.ownButton}</button>
        </div>
      </form>
    </section>

    <section class="panel read" id="read" hidden aria-labelledby="read-title">
      <div class="read-head">
        <div><h2 id="read-title">${t.readHead}</h2><p class="read-note" id="read-note">${t.readNote}</p><ul class="chips" id="chips"></ul></div>
        <div class="score" id="score" aria-describedby="read-note"></div>
      </div>
      <details><summary>${t.readMore}</summary><ul class="checks" id="checks"></ul></details>
    </section>

    <section class="panel cta" id="cta" hidden>
      <div>
        <h2>${t.ctaTitle}</h2>
        <p>${t.ctaText}</p>
        ${ENGINES}
      </div>
      ${ctaActions(t, SIGNUP_HREF)}
    </section>
    <div class="sharebar" id="sharebar" hidden><button type="button" class="ghost" id="share">${t.share}</button></div>
  </main>

  <footer>${t.footer}</footer>
</div>
<script>
(function () {
  var CFG = ${JSON.stringify(config)};
  var T = ${serialize(C[lang] || C.en)};
  var $ = function (id) { return document.getElementById(id); };
  var ORDER = ['crawlers', 'schema', 'llms', 'sitemap'];
  var run = 0, stageTimer = null;
  // Usage statistics (theme.js analytics): never throws, never sends the question.
  function track(event, props) { try { if (window.gsTrack) window.gsTrack(event, props); } catch (e) {} }
  function since(t0) { return Date.now() - t0; }
  function previewDone(p, inputHost, own, t0) {
    var base = { input_host: inputHost, own_question: own, duration_ms: since(t0) };
    if (!p || p.error) { base.error = (p && p.error) || 'generic'; track('tool_preview_failed', base); return; }
    base.engine = p.model; base.web_search = !!p.webSearch; base.cached = !!p.cached;
    base.position = p.position || 0; base.mentions = p.mentions || 0; base.total_runs = p.totalRuns || 1;
    track('tool_preview_completed', base);
  }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function host(u) { try { return new URL(/^https?:/i.test(u) ? u : 'https://' + u).host.replace(/^www[.]/, ''); } catch (e) { return ''; } }
  function icon(kind) { var s = el('span'); s.innerHTML = CFG.icons[kind]; return s.firstChild; }

  // ---- the AI's answer ----
  function showStages() {
    var body = $('answer-body'); body.textContent = '';
    var ul = el('ul', 'stages');
    T.stages.forEach(function (s) { ul.appendChild(el('li', null, s)); });
    body.appendChild(ul);
    var items = ul.children, i = 0;
    items[0].className = 'on';
    // Stages advance on time, not on events: the server answers once. The last
    // one stays on until the answer arrives.
    clearInterval(stageTimer);
    stageTimer = setInterval(function () {
      if (i >= items.length - 1) return;
      items[i].className = 'done'; i++; items[i].className = 'on';
    }, 5000);
    $('answer').hidden = false;
  }

  function showAnswer(p) {
    clearInterval(stageTimer);
    $('own').hidden = false;
    var body = $('answer-body'); body.textContent = '';
    if (p.error) {
      if (T.errors[p.error]) body.appendChild(el('p', 'notice', T.errors[p.error]));
      else $('answer').hidden = true;
      return;
    }
    if (p.ownQuestion) body.appendChild(el('span', 'own-note', T.ownNote));
    body.appendChild(el('p', 'q', '\\u201C' + p.question + '\\u201D'));
    var total = p.totalRuns || 1, mentions = p.mentions || 0;
    var tone = p.position && mentions === total ? 'yes' : mentions ? 'mid' : 'no';
    var words = T.verdict(p.position, mentions, total, p.brand);
    var v = el('div', 'verdict ' + tone);
    v.appendChild(icon(tone === 'yes' ? 'ok' : tone === 'mid' ? 'partial' : 'missing'));
    var vt = el('div');
    vt.appendChild(el('strong', null, words[0]));
    vt.appendChild(el('span', null, words[1]));
    v.appendChild(vt);
    body.appendChild(v);
    var ol = el('ol', 'recs');
    p.recommendations.forEach(function (r, i) {
      var li = el('li', r.isYou ? 'you' : null);
      li.appendChild(el('span', 'n', String(i + 1)));
      var name = el('span', 'name', r.name);
      if (r.isYou) name.appendChild(el('span', 'tag', T.you));
      if (r.reason) name.appendChild(el('span', 'why', r.reason));
      li.appendChild(name);
      var side = el('span', 'side', host(r.website || ''));
      if (total > 1 && r.runs === total) side.appendChild(el('span', 'both', T.both));
      li.appendChild(side);
      ol.appendChild(li);
    });
    body.appendChild(ol);
    // A shared link may serve a cached answer: say when it was given, so an
    // answer from days ago never reads as today's.
    var when = p.cached && p.askedAt ? T.cachedOn(new Date(p.askedAt).toLocaleDateString(CFG.lang === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long' })) : '';
    body.appendChild(el('p', 'method', T.method(p.model, total, p.webSearch) + when));
  }

  // ---- can the AI read the site ----
  function stateOf(key, r) {
    if (key === 'schema' && r.points.schema == null) return 'refused';
    var pts = r.points[key], w = CFG.weights[key];
    return pts >= w ? 'ok' : pts > 0 ? 'partial' : 'missing';
  }

  function detail(key, r) {
    if (key === 'schema' && r.points.schema == null) return T.refused(r.access && r.access.status);
    if (key === 'crawlers') {
      var c = r.crawlers;
      if (c.score == null) return T.crawlersNone;
      if (c.managedBlock && c.managedBlock.blockedBotNames && c.managedBlock.blockedBotNames.length) return T.crawlersManaged(c.managedBlock.blockedBotNames.join(', '));
      var v = c.blocked.length ? T.crawlersBlocked(c.blocked.slice(0, 6).join(', '), Math.max(0, c.blocked.length - 6)) : T.crawlersOk(c.allowed);
      return [401, 403, 429].indexOf(c.fetchStatus) >= 0 ? v + T.crawlersWall(c.fetchStatus) : v;
    }
    if (key === 'schema') {
      var s = r.schema, types = s.types.slice(0, 6).join(', ');
      var base = !s.blocks ? T.schemaNone : s.entity ? T.schemaEntity(types) : T.schemaGeneric(types || 'JSON-LD');
      return s.invalid ? base + T.schemaInvalid(s.invalid) : base;
    }
    if (key === 'llms') return !r.llms.found ? T.llmsNone : r.llms.valid ? T.llmsOk(r.llms.links) : T.llmsBad;
    return r.sitemap.found ? T.sitemapOk(r.sitemap.urls, r.sitemap.index) : T.sitemapNone;
  }

  // Personal Agent Protocol: shown like the other checks, but outside the
  // score, and a missing file reads as neutral, not as a gap.
  function showAgents(a, chips, ul) {
    var st = a.valid ? 'valid' : a.present ? 'invalid' : 'missing';
    var look = st === 'valid' ? 'ok' : st === 'invalid' ? 'partial' : 'info';
    var chip = el('li', look);
    chip.appendChild(icon(look === 'info' ? 'partial' : look));
    chip.appendChild(document.createTextNode(T.agentsName + ' \\u00B7 ' + T.agentsState[st]));
    chips.appendChild(chip);

    var li = el('li', look);
    li.appendChild(icon(look === 'info' ? 'partial' : look));
    var main = el('div');
    var t = el('div', 't', T.agentsName); t.appendChild(el('span', 'st', T.agentsState[st])); main.appendChild(t);
    var words = st === 'valid' ? T.agentsValid : st === 'missing' ? T.agentsMissing
      : T.agentsInvalid((a.issues || []).map(function (k) { return T.agentsIssue[k] || k; }).join('; '));
    main.appendChild(el('div', 'd', words));
    li.appendChild(main);
    var side = el('div', 'side');
    side.appendChild(el('span', 'pts', T.notScored));
    var link = el('a', null, (st === 'valid' ? T.open : st === 'invalid' ? T.fix : T.create) + ' \\u2192');
    link.href = CFG.tools.agents; link.target = '_blank'; link.rel = 'noopener';
    side.appendChild(link);
    li.appendChild(side);
    ul.appendChild(li);
  }

  // Online shop (commerce.js): only for a site that sells, outside the score
  // like poppy.json. The full report is the Agent Commerce Check.
  var SHOP_FIELDS = ['name', 'image', 'price', 'currency', 'availability', 'identifier', 'shipping', 'returns'];
  function showCommerce(c, chips, ul) {
    var total = c.points.total;
    var look = total >= 80 ? 'ok' : total >= 45 ? 'partial' : 'missing';
    var state = total + ' / 100';
    var chip = el('li', look);
    chip.appendChild(icon(look));
    chip.appendChild(document.createTextNode(T.shopName + ' \\u00B7 ' + state));
    chips.appendChild(chip);

    var p = c.product || {};
    var gaps = SHOP_FIELDS.filter(function (k) { return !p[k]; }).map(function (k) { return T.shopFields[k]; });
    var words = !c.productUrl ? T.shopNoPage : !p.found ? T.shopNoProduct : gaps.length ? T.shopProductMissing(gaps.join(', ')) : T.shopProductOk;
    var ucp = c.ucp || {}, acp = c.acp || {};
    words += ' ' + (ucp.valid ? T.shopUcpValid : acp.valid ? T.shopAcpValid : ucp.present || acp.present ? T.shopProtocolInvalid : T.shopProtocolNone);

    var li = el('li', look);
    li.appendChild(icon(look));
    var main = el('div');
    var t = el('div', 't', T.shopName); t.appendChild(el('span', 'st', state)); main.appendChild(t);
    main.appendChild(el('div', 'd', words));
    li.appendChild(main);
    var side = el('div', 'side');
    side.appendChild(el('span', 'pts', T.notScored));
    var link = el('a', null, T.shopOpen + ' \\u2192');
    link.href = CFG.tools.commerce + '/' + CFG.lang + '?url=' + encodeURIComponent(host(c.origin));
    link.target = '_blank'; link.rel = 'noopener';
    side.appendChild(link);
    li.appendChild(side);
    ul.appendChild(li);
  }

  function showRead(r) {
    $('score').textContent = '';
    $('score').appendChild(document.createTextNode(String(r.points.total)));
    $('score').appendChild(el('small', null, ' / 100'));
    var chips = $('chips'), ul = $('checks');
    chips.textContent = ''; ul.textContent = '';
    ORDER.forEach(function (key) {
      var st = stateOf(key, r), look = st === 'refused' ? 'partial' : st;
      var chip = el('li', look);
      chip.appendChild(icon(look));
      chip.appendChild(document.createTextNode(T.names[key] + ' \\u00B7 ' + T.state[st]));
      chips.appendChild(chip);

      var li = el('li', look);
      li.appendChild(icon(look));
      var main = el('div');
      var t = el('div', 't', T.names[key]); t.appendChild(el('span', 'st', T.state[st])); main.appendChild(t);
      main.appendChild(el('div', 'd', detail(key, r)));
      li.appendChild(main);
      var side = el('div', 'side');
      side.appendChild(el('span', 'pts', (r.points[key] == null ? '\u2013' : r.points[key]) + ' / ' + CFG.weights[key]));
      var a = el('a', null, (st === 'ok' ? T.open : T.fix) + ' \\u2192');
      a.href = CFG.tools[key]; a.target = '_blank'; a.rel = 'noopener';
      side.appendChild(a);
      li.appendChild(side);
      ul.appendChild(li);
    });
    if (r.agents) showAgents(r.agents, chips, ul);
    if (r.commerce && !r.commerce.error && r.commerce.shop) showCommerce(r.commerce, chips, ul);
    $('read').hidden = false;
  }

  function get(path, value, q) {
    return fetch(path + '?url=' + encodeURIComponent(value) + '&lang=' + CFG.lang + (q ? '&q=' + encodeURIComponent(q) : '')).then(function (res) { return res.json(); });
  }

  var site = '', ownQ = CFG.q || '';
  function shareUrl() {
    return '/' + CFG.lang + '/check?url=' + encodeURIComponent(site) + (ownQ ? '&q=' + encodeURIComponent(ownQ) : '');
  }

  // The visitor's own question: only the AI answer runs again, the reading
  // check below does not depend on the question.
  function askOwn(q) {
    q = q.trim();
    if (!site || !q) return;
    ownQ = q;
    var me = ++run, t0 = Date.now();
    $('own-go').disabled = true;
    showStages();
    track('tool_preview_asked', { input_host: site, own_question: true });
    get('/api/preview', site, q).then(function (p) { previewDone(p, site, true, t0); if (me === run) showAnswer(p); })
      .catch(function () { previewDone(null, site, true, t0); if (me === run) { clearInterval(stageTimer); $('answer-body').textContent = T.errors.generic; } })
      .then(function () { $('own-go').disabled = false; history.replaceState(null, '', shareUrl()); });
  }

  // source: 'form' (submitted) or 'shared_link' (a /check?url= link re-runs it).
  function start(value, source) {
    value = value.trim();
    $('err').textContent = '';
    if (!value) { $('err').textContent = T.errors.invalid_url; return; }
    var me = ++run, t0 = Date.now(), inputHost = window.gsTrack ? window.gsTrack.host(value) : '';
    track('tool_run_started', { input_host: inputHost, source: source });
    track('tool_preview_asked', { input_host: inputHost, own_question: !!ownQ });
    ['read', 'cta', 'sharebar'].forEach(function (id) { $(id).hidden = true; });
    $('example').hidden = true;
    $('go').disabled = true; $('go').textContent = T.running;
    showStages();
    $('answer').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });

    var scan = get('/api/scan', value).then(function (r) {
      if (me !== run) return;
      if (r.error) {
        track('tool_run_failed', { input_host: inputHost, error: r.error, duration_ms: since(t0) });
        clearInterval(stageTimer);
        $('answer').hidden = true; $('example').hidden = false;
        $('err').textContent = T.errors[r.error] || T.errors.generic;
        return 'stop';
      }
      track('tool_run_completed', {
        input_host: inputHost, duration_ms: since(t0),
        score: r.points.total, score_crawlers: r.points.crawlers, score_schema: r.points.schema,
        score_llms: r.points.llms, score_sitemap: r.points.sitemap,
        agents: r.agents ? (r.agents.valid ? 'valid' : r.agents.present ? 'invalid' : 'missing') : null,
        commerce: r.commerce && !r.commerce.error && r.commerce.shop ? r.commerce.points.total : null,
      });
      showRead(r);
      $('cta').hidden = false; $('sharebar').hidden = false;
      site = host(r.origin);
      history.replaceState(null, '', shareUrl());
    }).catch(function () {
      track('tool_run_failed', { input_host: inputHost, error: 'network', duration_ms: since(t0) });
      if (me === run) $('err').textContent = T.errors.generic;
    });

    var answer = get('/api/preview', value, ownQ).then(function (p) {
      previewDone(p, inputHost, !!ownQ, t0);
      return scan.then(function (s) { if (me === run && s !== 'stop') showAnswer(p); });
    }).catch(function () { previewDone(null, inputHost, !!ownQ, t0); if (me === run) { clearInterval(stageTimer); $('answer').hidden = true; } });

    Promise.all([scan, answer]).then(function () {
      if (me !== run) return;
      $('go').disabled = false; $('go').textContent = T.run;
    });
  }

  $('f').addEventListener('submit', function (e) { e.preventDefault(); start($('u').value, 'form'); });
  $('own').addEventListener('submit', function (e) { e.preventDefault(); askOwn($('own-q').value); });
  $('share').addEventListener('click', function () {
    var b = this, old = b.textContent;
    navigator.clipboard.writeText(location.href).then(function () {
      track('tool_result_shared', { input_host: site, method: 'copy_link' });
      b.textContent = T.copied; setTimeout(function () { b.textContent = old; }, 1400);
    }).catch(function () {});
  });
  // A ?url= on arrival: the hub's form (same site, from its home) or a shared link.
  if ($('u').value) {
    var from = '';
    try { var ref = new URL(document.referrer); from = ref.origin === location.origin ? ref.pathname : ''; } catch (e) {}
    start($('u').value, /^[/](en|it)?[/]?$/.test(from) ? 'hub_form' : 'shared_link');
  }
})();
</script>
</body>
</html>`, CAMPAIGN);
}
