// The network part of the check, against a fake fetch: a Shopify-like store, a
// WooCommerce shop with a broken UCP profile, a site that is not a shop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { probeCommerce, findProductUrl } from '../commerce.js';

// Answers from a map of routes; any other URL is a 404. A route is
// { status, body, json, location, headers }.
function routedFetch(routes) {
  return async (url) => {
    const route = routes[url];
    if (!route) return { status: 404, url, headers: new Headers(), text: async () => '<html>not found</html>' };
    if (route.raise) throw Object.assign(new Error('slow'), { name: route.raise === 'timeout' ? 'TimeoutError' : 'Error' });
    const headers = new Headers({ ...(route.headers || {}), ...(route.location ? { location: route.location } : {}) });
    const body = route.json !== undefined ? JSON.stringify(route.json) : route.body || '';
    return { status: route.status || 200, url, headers, text: async () => body };
  };
}

const productHtml = `<html><script type="application/ld+json">${JSON.stringify({
  '@type': 'Product',
  name: 'Scarpa',
  image: 'https://www.shop.example/a.jpg',
  sku: 'SC-1',
  offers: { '@type': 'Offer', price: '89', priceCurrency: 'EUR', availability: 'InStock' },
})}</script></html>`;

const ucp = {
  ucp: {
    version: '2026-08-25',
    services: { 'dev.ucp.shopping': [{ version: '2026-08-25', transport: 'mcp', endpoint: 'https://www.shop.example/api/ucp/mcp' }] },
    payment_handlers: {},
  },
};

test('a Shopify-like store: redirect to www, product sitemap, valid UCP, agents.md', async () => {
  const fetchImpl = routedFetch({
    'https://shop.example/': { status: 301, location: 'https://www.shop.example/' },
    'https://www.shop.example/': { body: '<html>home</html>' },
    'https://www.shop.example/robots.txt': { body: 'User-agent: *\nSitemap: https://www.shop.example/sitemap.xml' },
    'https://www.shop.example/sitemap.xml': { body: '<sitemapindex><sitemap><loc>https://www.shop.example/sitemap_pages_1.xml</loc></sitemap><sitemap><loc>https://www.shop.example/sitemap_products_1.xml?from=1&amp;to=2</loc></sitemap></sitemapindex>' },
    'https://www.shop.example/sitemap_products_1.xml?from=1&to=2': { body: '<urlset><url><loc>https://www.shop.example/</loc></url><url><loc>https://www.shop.example/products/gift-card</loc></url><url><loc>https://www.shop.example/products/scarpa</loc></url></urlset>' },
    'https://www.shop.example/products/scarpa': { body: productHtml },
    'https://www.shop.example/.well-known/ucp': { json: ucp, headers: { 'cache-control': 'public, max-age=60' } },
    'https://www.shop.example/agents.md': { body: '# Agent Instructions' },
  });
  const r = await probeCommerce('https://shop.example', fetchImpl);
  assert.equal(r.origin, 'https://www.shop.example');
  assert.equal(r.shop, true);
  assert.equal(r.productUrl, 'https://www.shop.example/products/scarpa');
  assert.equal(r.ucp.valid, true);
  assert.deepEqual(r.ucp.warnings, []);
  assert.equal(r.ucp.mcp, 'https://www.shop.example/api/ucp/mcp');
  assert.equal(r.acp.present, false);
  assert.equal(r.agentsMd.present, true);
  assert.deepEqual(r.points, { product: 45, extras: 13, protocol: 30, total: 88 });
});

test('a UCP profile behind a redirect is published but not valid, and no cache header is a warning', async () => {
  const fetchImpl = routedFetch({
    'https://shop.example/': { body: '<html><a href="/prodotto/scarpa-rossa/">Scarpa</a></html>' },
    'https://shop.example/prodotto/scarpa-rossa/': { body: productHtml },
    'https://shop.example/.well-known/ucp': { status: 302, location: 'https://shop.example/ucp.json' },
    'https://shop.example/ucp.json': { json: ucp },
    'https://shop.example/agents.md': { body: '<!DOCTYPE html><html>a theme page</html>' },
  });
  const r = await probeCommerce('https://shop.example', fetchImpl);
  assert.equal(r.productUrl, 'https://shop.example/prodotto/scarpa-rossa/');
  assert.equal(r.ucp.present, true);
  assert.equal(r.ucp.valid, false);
  assert.deepEqual(r.ucp.issues, ['redirected']);
  assert.deepEqual(r.ucp.warnings, ['cache_not_public', 'cache_max_age_low']);
  assert.equal(r.agentsMd.present, false);
  assert.equal(r.points.protocol, 10);
});

test('an HTML page served with 200 at the well-known paths is a missing file', async () => {
  const fetchImpl = routedFetch({
    'https://blog.example/': { body: '<html><a href="/about">About</a></html>' },
    'https://blog.example/.well-known/ucp': { body: '<html>home</html>' },
    'https://blog.example/.well-known/acp.json': { body: '<html>home</html>' },
  });
  const r = await probeCommerce('https://blog.example', fetchImpl);
  assert.equal(r.shop, false);
  assert.equal(r.ucp.present, false);
  assert.equal(r.acp.present, false);
  assert.equal(r.productUrl, null);
  assert.equal(r.points.total, 0);
});

test('an unreachable site is an error, not a score', async () => {
  const r = await probeCommerce('https://down.example', routedFetch({ 'https://down.example/': { raise: 'timeout' } }));
  assert.deepEqual(r, { origin: 'https://down.example', error: 'timeout' });
});

test('a flat sitemap gives the first product-looking URL of the same site', async () => {
  const fetchImpl = routedFetch({
    'https://shop.example/sitemap.xml': { body: '<urlset><url><loc>https://shop.example/chi-siamo</loc></url><url><loc>https://other.example/product/x</loc></url><url><loc>https://shop.example/product/borsa</loc></url></urlset>' },
  });
  assert.equal(await findProductUrl('https://shop.example', '', fetchImpl), 'https://shop.example/product/borsa');
});

test('a WooCommerce product sitemap that opens with the catalog page skips it', async () => {
  const fetchImpl = routedFetch({
    'https://shop.example/robots.txt': { body: 'Sitemap: https://shop.example/sitemap_index.xml' },
    'https://shop.example/sitemap_index.xml': { body: '<sitemapindex><sitemap><loc>https://shop.example/page-sitemap.xml</loc></sitemap><sitemap><loc>https://shop.example/product-sitemap.xml</loc></sitemap></sitemapindex>' },
    'https://shop.example/product-sitemap.xml': { body: '<urlset><url><loc>https://shop.example/shop/</loc></url><url><loc>https://shop.example/shop/buono-regalo/</loc></url><url><loc>https://shop.example/shop/anello-argento/</loc></url></urlset>' },
  });
  assert.equal(await findProductUrl('https://shop.example', '', fetchImpl), 'https://shop.example/shop/anello-argento/');
});
