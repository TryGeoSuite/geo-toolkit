// "GeoSuite Open" landing — a static, bilingual (en/it) hub linking the free GEO
// tools + repos. It also dogfoods the toolkit: it serves a robots.txt that welcomes
// AI crawlers (so it scores 100 on its own AI Crawl Check), an llms.txt, a
// sitemap.xml and JSON-LD structured data.
//
// Page routes:
//   GET /     → locale picked from Accept-Language (it → Italian, else English)
//   GET /en   → English   |   GET /it → Italian
//   GET /check, /en/check, /it/check → AI Readiness Check (check.js, check-page.js)
// API routes:
//   GET /api/scan?url → the whole toolkit run against one site, as JSON
//   GET /api/preview?url → one real question to a model: is the site named? (preview.js)
// Asset routes:
//   GET /og.png  /favicon.png  /apple-touch-icon.png  /robots.txt  /llms.txt  /sitemap.xml
//
// The only dynamic bit is one live figure in the header: the combined download
// count of the six hosted tools (all-time + last-month), as social proof. The
// six are npm-only; npm's downloads API is keyless, exact and (unlike PyPI's
// pypistats) does not rate-limit, so we fetch it directly and keep a last-good
// copy in the Cache API so a blip never blanks the number.

import { renderPage } from './page.js';
import { renderCheckPage } from './check-page.js';
import { scan, originOf } from './check.js';
import { apiPreview, PreviewBudget } from './preview.js';

// Durable Object classes must be exported by the main module.
export { PreviewBudget };
import OG_PNG from './og.png'; // bundled as ArrayBuffer via the wrangler "Data" rule
// GeoSuite's own favicon, resized from geo/frontend/public/favicon.png: the same
// mark as trygeosuite.it, never redrawn.
import FAVICON_PNG from './favicon.png';
import TOUCH_ICON_PNG from './apple-touch-icon.png';
import LOGO_CHATGPT from './logos/chatgpt.svg';
import LOGO_GEMINI from './logos/gemini.svg';
import LOGO_PERPLEXITY from './logos/perplexity.svg';

// bundled as text via the wrangler "Text" rule
const ENGINE_LOGOS = { chatgpt: LOGO_CHATGPT, gemini: LOGO_GEMINI, perplexity: LOGO_PERPLEXITY };

const BASE = 'https://tools.trygeosuite.it';

const PKGS = [
  '@geosuite/ai-crawler-bots',
  '@geosuite/llms-txt-generator',
  '@geosuite/schema-templates',
  '@geosuite/sitemap-builder',
  '@geosuite/poppy-json',
  '@geosuite/agent-commerce-check',
];

// A geo "location pin" mark in the GeoSuite accent — inline SVG, no binary.

// We practice what we preach: every crawler, AI included, is welcome.
const ROBOTS = `# GeoSuite Open — a GEO toolkit that's maximally legible to AI crawlers.
User-agent: *
Allow: /

Sitemap: ${BASE}/sitemap.xml
`;

// llmstxt.org format — generated in the spirit of our own llms-txt-generator.
const LLMS = `# GeoSuite Open

> Free, open-source tools for Generative Engine Optimization (GEO) — making your site legible to ChatGPT, Gemini, Claude and Perplexity. Zero dependencies.

## Tools

- [AI Crawl Check](https://ai-crawl-check.geosuite.workers.dev): see which AI crawlers your robots.txt allows or blocks, with an AI-visibility score.
- [llms.txt Generator](https://llmstxt-generator.geosuite.workers.dev): turn a sitemap.xml into an llms.txt.
- [Schema Templates](https://schema-templates.geosuite.workers.dev): copy-paste schema.org JSON-LD templates and validate structured data.
- [Sitemap Builder](https://sitemap-builder.geosuite.workers.dev): crawl a site and build a sitemap.xml.
- [Poppy Check](https://poppy-check.geosuite.workers.dev): check and generate the /.well-known/poppy.json of the Personal Agent Protocol.
- [Agent Commerce Check](https://agent-commerce-check.geosuite.workers.dev): check whether AI shopping agents can buy from an online shop (product data, /.well-known/ucp, /.well-known/acp.json).
- [AI Readiness Check](${BASE}/check): all four checks against one site, with a single score and the fix for each gap, plus the Personal Agent Protocol file (/.well-known/poppy.json) and, for an online shop, the agent commerce check, outside the score.

## About

- [GeoSuite](https://trygeosuite.it): the AI-visibility platform behind these tools.
- [Source on GitHub](https://github.com/TryGeoSuite)
`;

const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${BASE}/</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${BASE}/en"/>
    <xhtml:link rel="alternate" hreflang="it" href="${BASE}/it"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${BASE}/"/>
  </url>
  <url><loc>${BASE}/en</loc></url>
  <url><loc>${BASE}/it</loc></url>
  <url>
    <loc>${BASE}/check</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${BASE}/en/check"/>
    <xhtml:link rel="alternate" hreflang="it" href="${BASE}/it/check"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${BASE}/check"/>
  </url>
  <url><loc>${BASE}/en/check</loc></url>
  <url><loc>${BASE}/it/check</loc></url>
</urlset>
`;

// Returns a number, or null on failure / non-numeric upstream.
async function npmCount(pkg, range) {
  try {
    const r = await fetch(`https://api.npmjs.org/downloads/point/${range}/${pkg}`);
    // A package published in the last day or two has no stats yet and answers
    // 404 "not found": that is zero downloads, not a failure, or one new tool
    // would blank the combined figure.
    if (r.status === 404) return 0;
    if (!r.ok) return null;
    const j = await r.json();
    return typeof j.downloads === 'number' ? j.downloads : null;
  } catch {
    return null;
  }
}

async function combinedStats() {
  const today = new Date().toISOString().slice(0, 10);
  const [totals, monthlies] = await Promise.all([
    Promise.all(PKGS.map((p) => npmCount(p, `2015-01-01:${today}`))),
    Promise.all(PKGS.map((p) => npmCount(p, 'last-month'))),
  ]);
  const complete = !totals.includes(null) && !monthlies.includes(null);
  return {
    total: totals.reduce((a, b) => a + (b || 0), 0),
    monthly: monthlies.reduce((a, b) => a + (b || 0), 0),
    complete,
  };
}

// '/it' → 'it', '/en' → 'en', '/' → first Accept-Language tag (it → 'it', else 'en').
// The same for the /check pages: '/it/check', '/en/check', '/check'.
function pickLang(request, path) {
  if (path === '/it' || path === '/it/check') return 'it';
  if (path === '/en' || path === '/en/check') return 'en';
  const first = (request.headers.get('accept-language') || '').split(',')[0].trim().toLowerCase();
  return first.startsWith('it') ? 'it' : 'en';
}

function text(body, type, maxAge) {
  return new Response(body, {
    headers: { 'content-type': type, 'cache-control': `public, max-age=${maxAge}` },
  });
}

// Privacy-light: locale + path + referrer host only, never visitor data.
function track(env, lang, path, request) {
  if (!env || !env.AE) return;
  try {
    env.AE.writeDataPoint({
      indexes: [lang],
      blobs: [path, lang, (request.headers.get('referer') || '').replace(/^https?:\/\//, '').slice(0, 64)],
      doubles: [1],
    });
  } catch {
    // Never let analytics break the page.
  }
}

const SCAN_TTL_S = 600;

// One scan costs a handful of fetches to the target site. The result is cached
// per origin for ten minutes, so a link shared in a channel does not turn into
// a burst of requests against the site it names.
async function apiScan(url, env, ctx) {
  const headers = { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' };
  const target = (url.searchParams.get('url') || '').trim().slice(0, 200);
  if (!target) return new Response(JSON.stringify({ error: 'invalid_url' }), { status: 400, headers });

  let key = null;
  try {
    const host = new URL(/^https?:\/\//i.test(target) ? target : 'https://' + target).host.toLowerCase();
    key = new Request(url.origin + '/__scan/' + encodeURIComponent(host), { method: 'GET' });
    const hit = await caches.default.match(key);
    if (hit) return new Response(hit.body, { headers: { ...headers, 'x-cache': 'hit' } });
  } catch {
    // Not a parsable URL: scan() answers with invalid_url below.
  }

  const result = await scan(target, env);
  const body = JSON.stringify(result);
  if (result.error) return new Response(body, { status: result.error === 'invalid_url' ? 400 : 502, headers });

  // Server-side usage counting, same shape as the AI Crawl Check: target domain
  // and score, never anything about the visitor.
  if (env && env.SCANS) {
    try {
      const host = result.origin.replace(/^https?:\/\//, '');
      env.SCANS.writeDataPoint({
        indexes: [host.slice(0, 32)],
        blobs: [host, result.schema.types.slice(0, 8).join(',')],
        doubles: [result.points.total, result.points.crawlers, result.points.schema, result.points.llms, result.points.sitemap],
      });
    } catch {
      // Never let analytics break a scan.
    }
  }
  if (key) {
    ctx.waitUntil(
      caches.default.put(key, new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${SCAN_TTL_S}` } })),
    );
  }
  return new Response(body, { headers });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // --- Static assets (no analytics) ---
    if (path === '/og.png') {
      return new Response(OG_PNG, {
        headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' },
      });
    }
    // /favicon.ico is what browsers ask for on their own; the old /favicon.svg
    // may still sit in their caches and in shared links.
    const icon = { '/favicon.png': FAVICON_PNG, '/favicon.ico': FAVICON_PNG, '/favicon.svg': FAVICON_PNG, '/apple-touch-icon.png': TOUCH_ICON_PNG }[path];
    if (icon) {
      return new Response(icon, {
        headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' },
      });
    }
    const logo = path.match(/^\/logos\/(chatgpt|gemini|perplexity)\.svg$/);
    if (logo) return text(ENGINE_LOGOS[logo[1]], 'image/svg+xml; charset=utf-8', 86400);
    if (path === '/robots.txt') return text(ROBOTS, 'text/plain; charset=utf-8', 86400);
    if (path === '/llms.txt') return text(LLMS, 'text/plain; charset=utf-8', 86400);
    if (path === '/sitemap.xml') return text(SITEMAP, 'application/xml; charset=utf-8', 86400);

    if (path === '/api/scan') return apiScan(url, env, ctx);
    if (path === '/api/preview') return apiPreview(request, url, env, ctx, originOf);

    if (path === '/check' || path === '/en/check' || path === '/it/check') {
      const lang = pickLang(request, path);
      track(env, lang, path, request);
      const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' };
      if (path === '/check') headers.vary = 'Accept-Language';
      // A shared link carries the site in ?url=, and the page re-runs the scan.
      const initial = (url.searchParams.get('url') || '').slice(0, 200);
      const question = (url.searchParams.get('q') || '').slice(0, 500);
      return new Response(renderCheckPage(lang, initial, question), { headers });
    }

    if (path !== '/' && path !== '/en' && path !== '/it') {
      return new Response('Not found', { status: 404 });
    }

    const lang = pickLang(request, path);
    track(env, lang, path, request);

    // '/' is content-negotiated, so it must not be cached language-agnostically.
    const vary = path === '/' ? { vary: 'Accept-Language' } : {};
    const htmlHeaders = (maxAge) => ({
      'content-type': 'text/html; charset=utf-8',
      'cache-control': `public, max-age=${maxAge}`,
      ...vary,
    });

    const cache = caches.default;
    const statsKey = new Request(url.origin + '/__stats', { method: 'GET' });
    const stats = await combinedStats();

    if (stats.complete) {
      const payload = JSON.stringify({ total: stats.total, monthly: stats.monthly });
      ctx.waitUntil(
        cache.put(
          statsKey,
          new Response(payload, {
            headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=604800' },
          }),
        ),
      );
      return new Response(renderPage(lang, stats), { headers: htmlHeaders(3600) });
    }

    // Degraded npm fetch: reuse the last good numbers (short TTL so we retry soon),
    // else serve the page with the figure omitted.
    const cached = await cache.match(statsKey);
    if (cached) return new Response(renderPage(lang, await cached.json()), { headers: htmlHeaders(600) });
    return new Response(renderPage(lang, null), { headers: htmlHeaders(300) });
  },
};
