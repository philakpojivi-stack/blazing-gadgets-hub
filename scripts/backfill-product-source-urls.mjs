/**
 * Backfill products.source_url from the import provenance files in scripts/.
 *
 *   node scripts/backfill-product-source-urls.mjs
 *
 * Sources, matched in order:
 *   1. scripts/jumia-tech-add-data.json      (matched by SKU)
 *   2. scripts/jumia-icon-fix-data.json       (matched by SKU or slug)
 *   3. scripts/telecom-router-mifi-data.json  (matched by SKU)
 *   4. scripts/product-source-links.json      (SKU/slug -> URL map for older imports)
 *
 * Safe to re-run: only updates source_url (and only when it differs).
 */
import { readFileSync } from 'node:fs';

const env = {};
for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
}
const SUPABASE = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

async function rest(path, opts = {}) {
  const res = await fetch(SUPABASE + path, { headers: H, ...opts });
  if (!res.ok) {
    throw new Error(`${opts.method || 'GET'} ${path} -> ${res.status} ${await res.text()}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const sourcesBySku = new Map();
const sourcesBySlug = new Map();

function normalizeSku(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^sku\s*:\s*/, '');
}

function addSource({ sku, slug, sourceUrl }) {
  if (!sourceUrl) return;
  const skuKey = normalizeSku(sku);
  if (skuKey) sourcesBySku.set(skuKey, sourceUrl);
  if (slug) sourcesBySlug.set(String(slug).trim().toLowerCase(), sourceUrl);
}

for (const rel of [
  'scripts/jumia-tech-add-data.json',
  'scripts/jumia-icon-fix-data.json',
  'scripts/telecom-router-mifi-data.json',
]) {
  const rows = JSON.parse(readFileSync(rel, 'utf8'));
  for (const row of rows) addSource(row);
}

try {
  const extra = JSON.parse(readFileSync('scripts/product-source-links.json', 'utf8'));
  const map = Array.isArray(extra) ? extra : Object.entries(extra).map(([key, value]) => ({
    ...(typeof value === 'object' && value ? value : {}),
    sku: typeof value === 'object' && value?.sku ? value.sku : key,
    sourceUrl: typeof value === 'object' && value?.sourceUrl ? value.sourceUrl : value,
  }));
  for (const row of map) addSource(row);
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
  console.log('! scripts/product-source-links.json not found (skipping extra map)');
}

const products = await rest(
  '/rest/v1/products?select=id,title,slug,sku,source_url&order=created_at.asc'
);

let updated = 0;
let already = 0;
let unmatched = 0;
for (const product of products) {
  const skuKey = normalizeSku(product.sku);
  const slugKey = (product.slug || '').trim().toLowerCase();
  const sourceUrl =
    (skuKey && sourcesBySku.get(skuKey)) || (slugKey && sourcesBySlug.get(slugKey)) || null;
  if (!sourceUrl) {
    unmatched++;
    continue;
  }
  if (product.source_url === sourceUrl) {
    already++;
    continue;
  }
  await rest(`/rest/v1/products?id=eq.${product.id}`, {
    method: 'PATCH',
    headers: { ...H, Prefer: 'return=minimal' },
    body: JSON.stringify({ source_url: sourceUrl }),
  });
  updated++;
  console.log(`~ ${product.title.slice(0, 72)} -> ${sourceUrl}`);
}

const withSource = (await rest('/rest/v1/products?select=id&source_url=not.is.null')).length;
console.log(
  `\nDone. updated=${updated}, already=${already}, unmatched=${unmatched}, withSource=${withSource}/${products.length}`
);
