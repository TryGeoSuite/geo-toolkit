// The online shop check of the AI Readiness Check: a copy of the checker of
// @geosuite/agent-commerce-check (TryGeoSuite/agent-commerce-check,
// src/check.js). Copy it again from there when it changes;
// test/commerce-golden.test.js runs the same golden fixture both repos and
// GeoSuite's audit run.
//
//
// "Agent Commerce Check": can an AI shopping agent find this shop, read its
// products and buy from it?
//
// Fetch only, no AI, no cost per scan. Three things an agent looks at:
//
//   1. The product page: the schema.org Product and Offer data Google lists for
//      merchant listings (https://developers.google.com/search/docs/appearance/structured-data/merchant-listing).
//      Name, image, price and currency are required there; availability, a
//      product identifier, brand, shipping and returns are recommended.
//   2. The Universal Commerce Protocol profile, /.well-known/ucp
//      (https://ucp.dev/specification/overview/): the file an agent reads to
//      learn how to search the catalog, build a cart and check out. Shopify
//      publishes it for every store.
//   3. The Agentic Commerce Protocol discovery file, /.well-known/acp.json
//      (OpenAI and Stripe, https://github.com/agentic-commerce-protocol/agentic-commerce-protocol,
//      rfcs/rfc.discovery.md). A shop whose ACP is hosted by its payment
//      platform has the file on the platform's domain, not its own: a missing
//      file is not proof the shop has no ACP, so it is never an issue.
//
// Plus /agents.md, the instructions Shopify publishes for agents: reported,
// not scored.
//
// The same check runs in two other places and must give the same verdict:
// the AI Readiness Check (TryGeoSuite/geo-toolkit, commerce.js, a copy of this
// file) and GeoSuite's audit (backend/services/ingestion/agent_commerce.py).
// test/fixtures/golden.json holds the shared cases; GeoSuite runs a byte copy
// (backend/tests/fixtures/agent_commerce_golden.json). Change a rule on all
// sides together, with a new golden case.

export const UCP_PATH = '/.well-known/ucp';
export const ACP_PATH = '/.well-known/acp.json';
export const AGENTS_MD_PATH = '/agents.md';

const UA = 'geosuite-agent-commerce-check/0.1 (+https://agent-commerce-check.geosuite.workers.dev)';
const FETCH_TIMEOUT_MS = 8000;
const MAX_BYTES = 1_500_000;
const MAX_REDIRECTS = 5;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

// UCP transports (ucp.dev, service.json); rest and mcp need an endpoint to be
// usable at all.
const UCP_TRANSPORTS = new Set(['rest', 'mcp', 'a2a', 'embedded', 'webmcp']);
const UCP_ENDPOINT_TRANSPORTS = new Set(['rest', 'mcp']);
const UCP_VERSION = /^\d{4}-\d{2}-\d{2}$/;
const ACP_TRANSPORTS = new Set(['rest', 'mcp']);

// Paths that look like a product page, on Shopify, WooCommerce, PrestaShop,
// Magento and Italian shops.
const PRODUCT_PATH = /\/(products?|prodott[oi]|articolo|item|p)\/[^/?#]+/i;
const PRODUCT_SITEMAP = /product|prodott/i;
// A gift card is a product page with nothing to compare: skip it.
const GIFT = /gift-?card|carta-regalo|buono-regalo/i;

// Points of the total, shown on the page so a visitor sees where the number
// comes from. They add up to 100.
export const WEIGHTS = {
  product: { name: 10, image: 10, price: 15, currency: 10 },
  extras: { availability: 7, identifier: 6, shipping: 6, returns: 6 },
  protocol: 30,
};

export const ISSUE_CODES = [
  // UCP profile
  'not_an_object',
  'missing_ucp',
  'invalid_version',
  'missing_services',
  'invalid_service',
  'missing_service_endpoint',
  'missing_payment_handlers',
  'redirected',
  // ACP discovery
  'missing_protocol',
  'missing_api_base_url',
  'invalid_transports',
  'missing_capabilities',
];
export const WARNING_CODES = ['cache_not_public', 'cache_max_age_low'];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonEmptyString = (v) => typeof v === 'string' && v.trim() !== '';

function isHttpsUrl(value) {
  if (!nonEmptyString(value)) return false;
  try {
    const u = new URL(value.trim());
    return u.protocol === 'https:' && Boolean(u.host);
  } catch {
    return false;
  }
}

// ---- UCP --------------------------------------------------------------------

// The shape rules of a business profile at /.well-known/ucp (ucp.dev, schemas
// ucp.json, service.json, profile.json). No network.
export function validateUcpProfile(document) {
  const out = { valid: false, issues: [], version: null, transports: [], mcp: null };
  if (!isObject(document)) {
    out.issues.push('not_an_object');
    return out;
  }
  const ucp = document.ucp;
  if (!isObject(ucp)) {
    out.issues.push('missing_ucp');
    return out;
  }
  if (typeof ucp.version === 'string' && UCP_VERSION.test(ucp.version)) out.version = ucp.version;
  else out.issues.push('invalid_version');

  const services = isObject(ucp.services) ? Object.values(ucp.services) : [];
  const entries = services.filter(Array.isArray).flat();
  if (!entries.length) out.issues.push('missing_services');
  let badService = false;
  let missingEndpoint = false;
  const transports = new Set();
  for (const entry of entries) {
    if (!isObject(entry) || !nonEmptyString(entry.version) || !UCP_TRANSPORTS.has(entry.transport)) {
      badService = true;
      continue;
    }
    if (UCP_ENDPOINT_TRANSPORTS.has(entry.transport) && !isHttpsUrl(entry.endpoint)) {
      missingEndpoint = true;
      continue;
    }
    transports.add(entry.transport);
    if (entry.transport === 'mcp' && !out.mcp) out.mcp = entry.endpoint.trim();
  }
  if (badService) out.issues.push('invalid_service');
  if (missingEndpoint) out.issues.push('missing_service_endpoint');
  // Required even when empty (ucp.json).
  if (!isObject(ucp.payment_handlers)) out.issues.push('missing_payment_handlers');

  out.transports = [...transports].sort();
  out.valid = out.issues.length === 0;
  return out;
}

// The profile must be cacheable by agents: `public`, max-age of at least 60
// seconds, no `private`, `no-store` or `no-cache`. A miss is a warning: the
// profile still works, it is just fetched again every time.
export function ucpCacheWarnings(cacheControl) {
  const cc = String(cacheControl || '').toLowerCase();
  const directives = cc.split(',').map((d) => d.trim());
  const warnings = [];
  if (!directives.includes('public') || directives.some((d) => d === 'private' || d === 'no-store' || d === 'no-cache')) {
    warnings.push('cache_not_public');
  }
  const maxAge = directives.map((d) => /^max-age=(\d+)$/.exec(d)).find(Boolean);
  if (!maxAge || Number(maxAge[1]) < 60) warnings.push('cache_max_age_low');
  return warnings;
}

// ---- ACP --------------------------------------------------------------------

// The shape rules of the ACP discovery document (spec 2026-04-17, schema
// DiscoveryResponse). No network.
export function validateAcpDiscovery(document) {
  const out = { valid: false, issues: [], version: null, transports: [], services: [] };
  if (!isObject(document)) {
    out.issues.push('not_an_object');
    return out;
  }
  const protocol = document.protocol;
  if (!isObject(protocol) || protocol.name !== 'acp' || !nonEmptyString(protocol.version)) out.issues.push('missing_protocol');
  else out.version = protocol.version;
  if (!isHttpsUrl(document.api_base_url)) out.issues.push('missing_api_base_url');
  const transports = Array.isArray(document.transports) ? document.transports : [];
  if (!transports.length || !transports.every((t) => ACP_TRANSPORTS.has(t))) out.issues.push('invalid_transports');
  else out.transports = [...new Set(transports)].sort();
  const services = isObject(document.capabilities) && Array.isArray(document.capabilities.services) ? document.capabilities.services : [];
  const named = services.filter(nonEmptyString);
  if (!named.length) out.issues.push('missing_capabilities');
  else out.services = [...new Set(named)].sort();
  out.valid = out.issues.length === 0;
  return out;
}

// ---- Product data -------------------------------------------------------------

const typesOf = (node) => {
  const t = node['@type'];
  return (Array.isArray(t) ? t : [t]).filter((x) => typeof x === 'string').map((x) => x.toLowerCase());
};

function collectNodes(node, out) {
  if (Array.isArray(node)) {
    for (const n of node) collectNodes(n, out);
    return;
  }
  if (!isObject(node)) return;
  out.push(node);
  for (const value of Object.values(node)) {
    if (Array.isArray(value) || isObject(value)) collectNodes(value, out);
  }
}

// Every JSON-LD node of the page, nested ones and @graph entries included.
// Blocks that are not valid JSON are skipped, as a crawler skips them.
export function jsonLdNodes(html) {
  const nodes = [];
  const re = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(String(html || '')))) {
    try {
      collectNodes(JSON.parse(m[1].trim()), nodes);
    } catch {
      // not JSON: a crawler ignores it too
    }
  }
  return nodes;
}

const present = (v) => {
  if (v === null || v === undefined) return false;
  if (typeof v === 'string') return v.trim() !== '';
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.some(present);
  if (isObject(v)) return Object.keys(v).length > 0;
  return Boolean(v);
};

const asList = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);

function offersOf(product) {
  const offers = [];
  for (const offer of asList(product.offers)) {
    if (!isObject(offer)) continue;
    // An AggregateOffer may carry its single offers in `offers`.
    offers.push(offer, ...asList(offer.offers).filter(isObject));
  }
  return offers;
}

const IDENTIFIERS = ['gtin', 'gtin8', 'gtin12', 'gtin13', 'gtin14', 'mpn', 'sku'];

// The product data of one page, as booleans per field. A ProductGroup without
// offers of its own is read through its first variant.
export function productFromHtml(html) {
  const nodes = jsonLdNodes(html);
  const products = nodes.filter((n) => typesOf(n).some((t) => t === 'product' || t === 'productgroup'));
  const result = { found: false, name: false, image: false, price: false, currency: false, availability: false, identifier: false, brand: false, shipping: false, returns: false };
  if (!products.length) return result;
  const variantOf = (p) => asList(p.hasVariant).find((v) => isObject(v) && offersOf(v).length) || null;
  // The first product with offers, its own or a variant's, wins: themes often
  // add a bare Product next to the full one. Parents come before their variants
  // in document order, so a ProductGroup keeps its name and brand.
  const product = products.find((p) => offersOf(p).length || variantOf(p)) || products[0];
  const variant = offersOf(product).length ? null : variantOf(product);
  const offers = offersOf(variant || product);
  const fields = (key) => [product[key], variant && variant[key]];

  result.found = true;
  result.name = fields('name').some(present);
  result.image = fields('image').some(present);
  result.price = offers.some((o) => present(o.price) || present(o.lowPrice) || (isObject(o.priceSpecification) && present(o.priceSpecification.price)));
  result.currency = offers.some((o) => present(o.priceCurrency) || (isObject(o.priceSpecification) && present(o.priceSpecification.priceCurrency)));
  result.availability = offers.some((o) => present(o.availability));
  result.identifier = IDENTIFIERS.some((k) => fields(k).some(present) || offers.some((o) => present(o[k])));
  result.brand = fields('brand').some(present);
  result.shipping = offers.some((o) => present(o.shippingDetails));
  // A return policy may sit on the offer, the product or the shop's Organization.
  result.returns =
    offers.some((o) => present(o.hasMerchantReturnPolicy)) ||
    fields('hasMerchantReturnPolicy').some(present) ||
    nodes.some((n) => typesOf(n).some((t) => t === 'organization' || t === 'onlinestore') && present(n.hasMerchantReturnPolicy));
  return result;
}

// ---- Score --------------------------------------------------------------------

// Points per part, 0..weight. Pure, so the page, the tests and the audit agree.
// An agent buys through a protocol: UCP or ACP valid is the whole protocol part,
// a file that is there but broken is a third of it.
export function scoreOf(result) {
  const product = result.product || {};
  const sum = (weights) => Object.entries(weights).reduce((acc, [key, points]) => acc + (product[key] ? points : 0), 0);
  const points = { product: sum(WEIGHTS.product), extras: sum(WEIGHTS.extras), protocol: 0 };
  const ucp = result.ucp || {};
  const acp = result.acp || {};
  if (ucp.valid || acp.valid) points.protocol = WEIGHTS.protocol;
  else if (ucp.present || acp.present) points.protocol = Math.round(WEIGHTS.protocol / 3);
  points.total = points.product + points.extras + points.protocol;
  return points;
}

// ---- Network ------------------------------------------------------------------

// GET with redirects followed by hand, so the caller knows whether there was
// one (UCP forbids them). Never throws: { status, body, url, redirected, headers, error }.
async function get(url, fetchImpl, { accept = '*/*', userAgent = UA } = {}) {
  let current = url;
  let redirected = false;
  try {
    const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS);
    for (let hops = 0; ; hops++) {
      const res = await fetchImpl(current, { headers: { 'user-agent': userAgent, accept }, redirect: 'manual', signal });
      const location = REDIRECT_STATUSES.has(res.status) && res.headers && typeof res.headers.get === 'function' ? res.headers.get('location') : null;
      if (location) {
        if (hops >= MAX_REDIRECTS) return { status: null, body: '', url: current, redirected, headers: null, error: 'fetch' };
        current = new URL(location, current).href;
        redirected = true;
        continue;
      }
      if (res.url && res.url !== current) {
        current = res.url;
        redirected = true;
      }
      const body = res.status < 400 ? (await res.text()).slice(0, MAX_BYTES) : '';
      return { status: res.status, body, url: current, redirected, headers: res.headers || null, error: null };
    }
  } catch (e) {
    return { status: null, body: '', url: current, redirected, headers: null, error: e && e.name === 'TimeoutError' ? 'timeout' : 'fetch' };
  }
}

const parseJson = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const locsOf = (xml) => [...String(xml || '').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, '&'));

const sameSite = (url, origin) => {
  try {
    const a = new URL(url).hostname.replace(/^www\./, '');
    const b = new URL(origin).hostname.replace(/^www\./, '');
    return a === b;
  } catch {
    return false;
  }
};

const isProductUrl = (url, origin) => {
  try {
    return sameSite(url, origin) && PRODUCT_PATH.test(new URL(url).pathname);
  } catch {
    return false;
  }
};

// One product page of the shop: from the sitemap (a product sitemap of an
// index first), otherwise from a link on the home page.
// The path with one trailing slash: /shop and /shop/ are the same page.
function pathOf(url) {
  return new URL(url).pathname.replace(/\/+$/, '') + '/';
}

// True when another URL of the list sits under this one's path.
function isParentOf(url, urls) {
  const path = pathOf(url);
  return urls.some((other) => other !== url && pathOf(other).length > path.length && pathOf(other).startsWith(path));
}

export async function findProductUrl(origin, homeHtml, fetchImpl = fetch, options = {}) {
  const robots = await get(origin + '/robots.txt', fetchImpl, options);
  const declared = robots.status === 200 ? [...robots.body.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]) : [];
  const candidates = [...new Set([...declared, origin + '/sitemap.xml', origin + '/sitemap_index.xml'])].slice(0, 3);
  for (const sitemapUrl of candidates) {
    const res = await get(sitemapUrl, fetchImpl, options);
    if (res.status !== 200 || !/<(urlset|sitemapindex)\b/i.test(res.body)) continue;
    let locs = locsOf(res.body);
    if (/<sitemapindex\b/i.test(res.body)) {
      const child = locs.find((loc) => PRODUCT_SITEMAP.test(loc));
      if (!child) continue;
      const childRes = await get(child, fetchImpl, options);
      locs = childRes.status === 200 ? locsOf(childRes.body) : [];
      // A product sitemap lists products, plus at times the shop's catalog
      // page first (WooCommerce with Yoast puts /shop/ before /shop/<product>/):
      // a page that is the parent of another one in the list is the catalog.
      const page = locs.find((loc) => sameSite(loc, origin) && pathOf(loc) !== '/' && !GIFT.test(loc) && !isParentOf(loc, locs));
      if (page) return page;
      continue;
    }
    const page = locs.find((loc) => isProductUrl(loc, origin) && !GIFT.test(loc));
    if (page) return page;
  }
  const links = [...String(homeHtml || '').matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["']/gi)].map((m) => {
    try {
      return new URL(m[1], origin + '/').href;
    } catch {
      return null;
    }
  });
  return links.find((url) => url && isProductUrl(url, origin) && !GIFT.test(url)) || null;
}

async function probeUcp(origin, fetchImpl, options) {
  const url = origin + UCP_PATH;
  const block = { present: false, valid: false, url, status: null, version: null, transports: [], mcp: null, issues: [], warnings: [] };
  const res = await get(url, fetchImpl, { ...options, accept: 'application/json' });
  block.status = res.status;
  const json = res.status === 200 ? parseJson(res.body) : undefined;
  // An HTML 404 page served with 200 is a missing file, not a broken one.
  if (json === undefined) return res.error ? { ...block, error: res.error } : block;
  block.present = true;
  const checked = validateUcpProfile(json);
  const issues = [...checked.issues];
  if (res.redirected) issues.push('redirected');
  const cacheControl = res.headers && typeof res.headers.get === 'function' ? res.headers.get('cache-control') : '';
  return { ...block, ...checked, issues, valid: issues.length === 0, warnings: ucpCacheWarnings(cacheControl) };
}

async function probeAcp(origin, fetchImpl, options) {
  const url = origin + ACP_PATH;
  const block = { present: false, valid: false, url, status: null, version: null, transports: [], services: [], issues: [] };
  const res = await get(url, fetchImpl, { ...options, accept: 'application/json' });
  block.status = res.status;
  const json = res.status === 200 ? parseJson(res.body) : undefined;
  if (json === undefined) return res.error ? { ...block, error: res.error } : block;
  return { ...block, present: true, ...validateAcpDiscovery(json) };
}

async function probeAgentsMd(origin, fetchImpl, options) {
  const url = origin + AGENTS_MD_PATH;
  const res = await get(url, fetchImpl, { ...options, accept: 'text/markdown, text/plain' });
  // Many sites answer every path with their HTML page: that is not an agents.md.
  const present = res.status === 200 && res.body.trim() !== '' && !/^\s*<(!doctype|html)/i.test(res.body);
  return { present, url };
}

// The whole check for one site. `origin` is https://host, already validated by
// the caller. The home page is read first: its final address (after a redirect
// from the bare domain to www, say) is the origin every file is read from.
export async function probeCommerce(origin, fetchImpl = fetch, options = {}) {
  const home = await get(origin + '/', fetchImpl, { ...options, accept: 'text/html' });
  if (home.status === null) return { origin, error: home.error || 'unreachable' };
  const base = new URL(home.url).origin;
  const [ucp, acp, agentsMd, productUrl] = await Promise.all([
    probeUcp(base, fetchImpl, options),
    probeAcp(base, fetchImpl, options),
    probeAgentsMd(base, fetchImpl, options),
    findProductUrl(base, home.status < 400 ? home.body : '', fetchImpl, options),
  ]);
  let product = productFromHtml('');
  let productStatus = null;
  if (productUrl) {
    const page = await get(productUrl, fetchImpl, { ...options, accept: 'text/html' });
    productStatus = page.status;
    if (page.status !== null && page.status < 400) product = productFromHtml(page.body);
  }
  const result = {
    origin: base,
    checkedAt: new Date().toISOString(),
    // A shop: a product page found, or an agent protocol published.
    shop: Boolean(productUrl) || ucp.present || acp.present,
    productUrl,
    productStatus,
    product,
    ucp,
    acp,
    agentsMd,
  };
  result.points = scoreOf(result);
  return result;
}
