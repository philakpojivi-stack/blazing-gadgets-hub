/**
 * Replace the last four products that still used local icon-style PNGs with
 * real Jumia Nigeria product data and gallery images, in place (IDs and slugs
 * are preserved so existing links keep working).
 *
 * Data was captured from the Jumia product page JSON-LD and stored in
 * scripts/jumia-icon-fix-data.json for provenance.
 *
 *   node scripts/fix-icon-products.mjs
 */
import { readFileSync } from 'node:fs';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const MARKUP = 1.1;
const MAX_IMAGES = 4;

const env = {};
for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const SUPABASE = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = Object.entries(env).find(([k]) => /SERVICE/i.test(k))?.[1];
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

const clean = (s) =>
  (s || '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

async function rest(path, opts = {}) {
  const res = await fetch(SUPABASE + path, { headers: H, ...opts });
  if (!res.ok) throw new Error(`${opts.method || 'GET'} ${path} -> ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function downloadImage(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Referer: 'https://www.jumia.com.ng/' } });
  if (!res.ok) throw new Error(`image ${url} -> ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function uploadImage(name, buf) {
  const res = await fetch(`${SUPABASE}/storage/v1/object/product-images/${name}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KEY}`,
      'Content-Type': 'image/jpeg',
      'x-upsert': 'true',
      'cache-control': '3600',
    },
    body: buf,
  });
  if (!res.ok) throw new Error(`upload ${name} -> ${res.status} ${await res.text()}`);
  return `${SUPABASE}/storage/v1/object/public/product-images/${name}`;
}

const records = JSON.parse(readFileSync('scripts/jumia-icon-fix-data.json', 'utf8'));
const categories = await rest('/rest/v1/categories?select=id,slug');
const categorySlugById = Object.fromEntries(categories.map((c) => [c.id, c.slug]));

for (const rec of records) {
  const rows = await rest(
    `/rest/v1/products?select=id,slug,category_id&slug=eq.${encodeURIComponent(rec.slug)}`
  );
  const product = rows?.[0];
  if (!product) {
    console.log(`! missing product ${rec.slug}`);
    continue;
  }
  const categorySlug = categorySlugById[product.category_id] || '';
  const price = Math.round(rec.price * MARKUP);
  const base = clean(rec.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  const urls = [];
  for (const img of rec.images.slice(0, MAX_IMAGES)) {
    try {
      const buf = await downloadImage(img);
      urls.push(await uploadImage(`jumia-fix-${base}-${urls.length + 1}.jpg`, buf));
    } catch (e) {
      console.log(`  image failed: ${e.message}`);
    }
  }
  if (urls.length === 0) {
    console.log(`! no images for ${rec.slug}, skipping`);
    continue;
  }

  const description = clean(rec.description) || clean(rec.name);
  const short =
    description.length > 160 ? description.slice(0, 157).replace(/\s\S*$/, '') + '…' : description;

  await rest(`/rest/v1/products?id=eq.${product.id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      title: rec.name,
      description,
      short_description: short,
      brand: rec.brand || null,
      sku: rec.sku || null,
      price,
      sale_price: null,
      sale_start: null,
      sale_end: null,
      meta_title: rec.name,
      meta_description: short,
      og_image_url: urls[0],
      source_url: rec.sourceUrl || null,
      tags: [categorySlug, 'jumia', rec.brand?.toLowerCase()].filter(Boolean),
      specifications: [
        ...(rec.category ? [{ label: 'Category', value: rec.category }] : []),
        ...(rec.additionalProperty || []).filter((p) => p.label !== 'SKU'),
      ],
      key_features: [],
      use_cases: [],
      compatibility: [],
      package_contents: [],
      warranty_info: '7-day return window for dead-on-arrival items.',
      delivery_info:
        'Nationwide delivery across Nigeria. Door delivery fee is based on your state and confirmed at checkout.',
      condition: 'new',
      availability_status: 'in_stock',
      is_featured: false,
    }),
  });

  await rest(`/rest/v1/product_images?product_id=eq.${product.id}`, { method: 'DELETE' });
  for (let i = 0; i < urls.length; i++) {
    await rest('/rest/v1/product_images', {
      method: 'POST',
      headers: { ...H, Prefer: 'return=minimal' },
      body: JSON.stringify({ product_id: product.id, image_url: urls[i], sort_order: i, alt_text: rec.name }),
    });
  }
  console.log(`updated ${rec.slug} -> ${rec.name} | N${price} (Jumia N${rec.price}) | ${urls.length} image(s)`);
}

console.log('DONE');
