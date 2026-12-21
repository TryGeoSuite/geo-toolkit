// The golden cases shared with the AI Readiness Check (TryGeoSuite/geo-toolkit)
// and GeoSuite's audit (backend/tests/ingestion/test_agent_commerce_golden.py
// runs the same file). A failure here means the free tool and the audit would
// disagree on a shop: change the rule on all sides, then copy the fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateUcpProfile, ucpCacheWarnings, validateAcpDiscovery, productFromHtml, scoreOf, WEIGHTS, ISSUE_CODES, WARNING_CODES } from '../commerce.js';

const golden = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fixtures/commerce-golden.json'), 'utf8'));

test('issue codes, warning codes and weights match the fixture', () => {
  assert.deepEqual(ISSUE_CODES, golden.issue_codes);
  assert.deepEqual(WARNING_CODES, golden.warning_codes);
  assert.deepEqual(WEIGHTS, golden.weights);
});

for (const c of golden.ucp_cases) test(`ucp: ${c.name}`, () => assert.deepEqual(validateUcpProfile(c.document), c.expect));
for (const c of golden.cache_cases) test(`cache: ${c.name}`, () => assert.deepEqual(ucpCacheWarnings(c.cache_control), c.expect));
for (const c of golden.acp_cases) test(`acp: ${c.name}`, () => assert.deepEqual(validateAcpDiscovery(c.document), c.expect));
for (const c of golden.product_cases) test(`product: ${c.name}`, () => assert.deepEqual(productFromHtml(c.html), c.expect));
for (const c of golden.score_cases) test(`score: ${c.name}`, () => assert.deepEqual(scoreOf(c.result), c.expect));
