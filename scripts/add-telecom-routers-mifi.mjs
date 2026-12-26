/**
 * Replace the generic router / MiFi demo products with official MTN and Airtel
 * shop products captured into scripts/telecom-router-mifi-data.json.
 *
 * Descriptions are kept as published by each official shop and prices use the
 * fixed ₦6,000 markup on the current selling price (sale_price cleared).
 *
 * Safe to re-run: official products are matched by SKU and refreshed, and the
 * legacy generic rows are only removed once they are no longer present.
 *
 *   node scripts/add-telecom-routers-mifi.mjs
 */
import { readFileSync } from 'node:fs';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const MARKUP = 6000;
const MAX_IMAGES = 4;
const LEGACY_GENERIC_SKUS = [
  'MI953EA0AYNUQNAFAMZ',
  'GE779EA84FDXXNAFAMZ',
  'GE779EA4YPTWYNAFAMZ',
  'UN984EA7MKMGANAFAMZ',
];

const env = {};
for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
}
const SUPABASE = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = Object.entries(env).find(([k]) => /SERVICE/i.test(k))?.[1];
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

const clean = (s) =>
  (s || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

function slugify(s) {
  return clean(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function rest(path, opts = {}) {
  const res = await fetch(SUPABASE + path, { headers: H, ...opts });
  if (!res.ok) {
    throw new Error(`${opts.method || 'GET'} ${path} -> ${res.status} ${await res.text()}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function downloadImage(url, referer) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Referer: referer } });
  if (!res.ok) throw new Error(`image ${url} -> ${res.status}`);
  const type = res.headers.get('content-type') || 'image/png';
  return { buf: Buffer.from(await res.arrayBuffer()), type };
}

async function uploadImage(name, buf, type) {
  const res = await fetch(`${SUPABASE}/storage/v1/object/product-images/${name}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KEY}`,
      'Content-Type': type,
      'x-upsert': 'true',
      'cache-control': '3600',
    },
    body: buf,
  });
  if (!res.ok) throw new Error(`upload ${name} -> ${res.status} ${await res.text()}`);
  return `${SUPABASE}/storage/v1/object/public/product-images/${name}`;
}

const records = JSON.parse(readFileSync('scripts/telecom-router-mifi-data.json', 'utf8'));
const categories = await rest('/rest/v1/categories?select=id,slug');
const categoryBySlug = Object.fromEntries(categories.map((c) => [c.slug, c]));
const existingProducts = await rest('/rest/v1/products?select=id,slug,sku,title');
const existingBySku = new Map(existingProducts.filter((p) => p.sku).map((p) => [p.sku, p]));
const legacySkus = new Set(LEGACY_GENERIC_SKUS);
const liveProducts = existingProducts.filter((p) => !legacySkus.has(p.sku));
const usedSlugs = new Set(liveProducts.map((p) => p.slug));

let added = 0;
let updated = 0;
for (const rec of records) {
  const category = categoryBySlug[rec.categorySlug];
  if (!category) {
    console.log(`! missing category ${rec.categorySlug}`);
    continue;
  }
  const existing = existingBySku.get(rec.sku);

  const name = clean(rec.name);
  const description = clean(rec.description) || name;
  const plain = description.replace(/\s+/g, ' ').trim();
  const short = plain.length > 160 ? plain.slice(0, 157).replace(/\s\S*$/, '') + '…' : plain;
  const price = Math.round(Number(rec.sourcePrice) + MARKUP);

  let base;
  if (existing) {
    base = existing.slug;
  } else {
    base = slugify(name).slice(0, 80).replace(/-+$/g, '') || `product-${Date.now()}`;
    if (usedSlugs.has(base)) {
      let n = 2;
      while (usedSlugs.has(base)) base = `${base.slice(0, 77).replace(/-+$/g, '')}-${n++}`;
    }
  }

  const urls = [];
  const seen = new Set();
  const uniqueSourceImages = [];
  for (const img of rec.images || []) {
    if (seen.has(img)) continue;
    seen.add(img);
    uniqueSourceImages.push(img);
  }

  for (const img of uniqueSourceImages.slice(0, MAX_IMAGES)) {
    try {
      const { buf, type } = await downloadImage(img, rec.sourceReferer || rec.sourceUrl);
      const ext = /png/i.test(type) ? 'png' : /webp/i.test(type) ? 'webp' : 'jpg';
      const file = `blazing-gadgets-hub-${base.slice(0, 56)}-${urls.length + 1}.${ext}`;
      urls.push(await uploadImage(file, buf, type));
    } catch (e) {
      console.log(`  image failed: ${e.message}`);
    }
  }
  if (urls.length === 0) {
    console.log(`! no images for ${name}, skipping`);
    continue;
  }

  const brandSlug = slugify(rec.brand || '');
  const row = {
    title: name,
    slug: base,
    description,
    short_description: short,
    category_id: category.id,
    price,
    sale_price: null,
    sale_start: null,
    sale_end: null,
    sku: rec.sku,
    stock_quantity: 25,
    track_inventory: true,
    allow_backorders: false,
    status: 'active',
    meta_title: name,
    meta_description: short,
    og_image_url: urls[0],
    source_url: rec.sourceUrl || null,
    tags: [rec.categorySlug, 'blazing-gadgets-hub', brandSlug].filter(Boolean),
    specifications: (rec.specifications || []).filter((p) => p.label && p.value),
    brand: rec.brand || null,
    availability_status: 'in_stock',
    key_features: [],
    use_cases: [],
    compatibility: [],
    package_contents: [],
    warranty_info: '7-day return window for dead-on-arrival items.',
    delivery_info:
      'Nationwide delivery across Nigeria. Door delivery fee is based on your state and confirmed at checkout.',
    condition: 'new',
    is_international: false,
    is_featured: false,
  };

  let productId;
  if (existing) {
    await rest(`/rest/v1/products?id=eq.${existing.id}`, {
      method: 'PATCH',
      headers: { ...H, Prefer: 'return=minimal' },
      body: JSON.stringify(row),
    });
    await rest(`/rest/v1/product_images?product_id=eq.${existing.id}`, { method: 'DELETE' });
    productId = existing.id;
  } else {
    const inserted = await rest('/rest/v1/products', {
      method: 'POST',
      headers: { ...H, Prefer: 'return=representation' },
      body: JSON.stringify(row),
    });
    productId = inserted[0].id;
  }

  for (let i = 0; i < urls.length; i++) {
    await rest('/rest/v1/product_images', {
      method: 'POST',
      headers: { ...H, Prefer: 'return=minimal' },
      body: JSON.stringify({
        product_id: productId,
        image_url: urls[i],
        sort_order: i,
        alt_text: name,
      }),
    });
  }

  usedSlugs.add(base);
  if (existing) {
    updated++;
    console.log(
      `~ [${rec.categorySlug}] ${name} | ${rec.sourceShop} N${rec.sourcePrice} -> store N${price} (+N${MARKUP}) | ${urls.length} image(s) | /products/${base}`
    );
  } else {
    existingBySku.set(rec.sku, { id: productId, slug: base, sku: rec.sku, title: name });
    added++;
    console.log(
      `+ [${rec.categorySlug}] ${name} | ${rec.sourceShop} N${rec.sourcePrice} -> store N${price} (+N${MARKUP}) | ${urls.length} image(s) | /products/${base}`
    );
  }
}

// Remove the old generic marketplace rows that these official products replace.
const legacy = existingProducts.filter((p) => legacySkus.has(p.sku));
for (const p of legacy) {
  await rest(`/rest/v1/product_images?product_id=eq.${p.id}`, { method: 'DELETE' });
  await rest(`/rest/v1/products?id=eq.${p.id}`, { method: 'DELETE' });
  console.log(`- removed legacy generic product: ${p.title}`);
}

console.log(`\nDone. Added ${added}, updated ${updated}, removed ${legacy.length} legacy generic product(s).`);
