/**
 * Import 2 Jumia Nigeria products per store category.
 *
 *   node scripts/jumia-import.mjs                 (all leaf categories, 2 each)
 *   node scripts/jumia-import.mjs air-conditioners (one category)
 *   node scripts/jumia-import.mjs air-conditioners --dry
 *
 * For each product it reads the Jumia product page JSON-LD (title, brand,
 * description, price, rating), grabs the real gallery images, uploads them to
 * the `product-images` bucket and inserts the product + images into Supabase
 * with a 10% price markup. Safe to re-run: existing titles are skipped.
 */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const MARKUP = 1.1;
const PER_CATEGORY = 2;
const MAX_IMAGES = 4;

const DRY = process.argv.includes('--dry');
const onlySlug = process.argv.slice(2).find((a) => !a.startsWith('--'));

/* ------------------------------------------------------------------ config */
const env = {};
for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const SUPABASE = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = Object.entries(env).find(([k]) => /SERVICE/i.test(k))?.[1];
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

// Leaf category slug -> Jumia search query.
const QUERIES = {
  'air-conditioners': 'split air conditioner',
  'cables-and-adapters': 'hdmi cable',
  'cameras-and-photography': 'digital camera',
  'everyday-gadgets': 'rechargeable led torch',
  'fans-and-cooling': 'standing fan',
  'fridges-and-freezers': 'refrigerator',
  'gaming-and-streaming': 'game console',
  'generators-and-backup-power': 'generator',
  'headphones-and-earbuds': 'wireless earbuds',
  'home-appliances': 'vacuum cleaner',
  'kitchen-appliances': 'blender',
  'computer-accessories': 'laptop bag',
  'laptop-computers': 'laptop',
  'memory-cards-and-flash': 'memory card',
  'mifi-devices': 'mifi',
  'phone-accessories': 'phone charger',
  smartphones: 'smartphone',
  'power-banks-and-chargers': 'power bank',
  projectors: 'projector',
  'routers-and-networking': 'wifi router',
  'security-and-surveillance': 'cctv camera',
  'smart-home': 'smart bulb',
  'smartwatches-and-wearables': 'smart watch',
  'solar-and-inverters': 'solar inverter',
  speakers: 'bluetooth speaker',
  'stabilizers-and-ups': 'voltage stabilizer',
  'storage-drives': 'external hard drive',
  tablets: 'android tablet',
  'tvs-and-home-theatre': 'television',
  'washing-machines-and-dryers': 'washing machine',
};

/* ----------------------------------------------------------------- helpers */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clean = (s) =>
  (s || '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

function slugify(s) {
  return clean(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function naira(str) {
  const m = String(str || '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : 0;
}

async function rest(path, opts = {}) {
  const res = await fetch(SUPABASE + path, { headers: H, ...opts });
  if (!res.ok) {
    throw new Error(`${opts.method || 'GET'} ${path} -> ${res.status} ${await res.text()}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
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

async function downloadImage(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Referer: 'https://www.jumia.com.ng/' } });
  if (!res.ok) throw new Error(`image ${url} -> ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/* ----------------------------------------------------------------- scraper */
function parseLd(html) {
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!m) return null;
  try {
    const json = JSON.parse(m[1]);
    const graph = json['@graph'] || [json];
    return graph.find((g) => g['@type'] === 'Product') || null;
  } catch {
    return null;
  }
}

async function scrapeCategory(browser, slug, query) {
  const page = await browser.newPage();
  await page.setUserAgent(UA);
  await page.setViewport({ width: 1366, height: 900 });
  await page.goto(`https://www.jumia.com.ng/catalog/?q=${encodeURIComponent(query)}`, {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  await sleep(3500);

  const cards = await page.evaluate(() =>
    [...document.querySelectorAll('article.prd')].slice(0, 12).map((a) => ({
      name: a.querySelector('h3.name')?.innerText?.trim() || '',
      price: a.querySelector('div.prc')?.innerText?.trim() || '',
      href: a.querySelector('a.core')?.href || '',
    }))
  );
  await page.close();

  const seen = new Set();
  const unique = cards.filter((c) => {
    if (!c.name || !c.href || seen.has(c.href)) return false;
    seen.add(c.href);
    return true;
  });
  return unique.slice(0, PER_CATEGORY + 3);
}

async function scrapeProduct(browser, href) {
  const page = await browser.newPage();
  await page.setUserAgent(UA);
  await page.setViewport({ width: 1366, height: 900 });
  await page.goto(href, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(3500);

  const ldRaw = await page.evaluate(() => {
    const s = document.querySelector('script[type="application/ld+json"]');
    return s ? s.textContent : null;
  });
  const gallery = await page.evaluate(() =>
    [...document.querySelectorAll('#imgs img')]
      .map((i) => i.getAttribute('data-src') || i.src || '')
      .filter(Boolean)
      .slice(0, 6)
  );
  await page.close();

  if (!ldRaw) throw new Error('no JSON-LD');
  const ld = parseLd(`<script type="application/ld+json">${ldRaw}</script>`);
  if (!ld) throw new Error('no Product in JSON-LD');

  const images = [];
  for (const img of gallery) if (!images.includes(img)) images.push(img);
  const ldImg = ld.image?.[0]?.url || ld.image?.url || ld.image?.[0] || null;
  if (images.length === 0 && ldImg) images.push(ldImg);

  return {
    name: clean(ld.name),
    brand: clean(ld.brand?.name || ''),
    description: clean(ld.description || ''),
    sku: clean(ld.sku || ''),
    price: Number(ld.offers?.price || 0),
    rating: ld.aggregateRating?.ratingValue ? Number(ld.aggregateRating.ratingValue) : null,
    ratingCount: ld.aggregateRating?.reviewCount ? Number(ld.aggregateRating.reviewCount) : null,
    category: clean(ld.category || ''),
    images,
    url: ld.url || href,
  };
}

/* -------------------------------------------------------------------- main */
const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: 'new',
  args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--lang=en-NG'],
});

const cats = await rest('/rest/v1/categories?select=id,name,slug,parent_id');
const bySlug = Object.fromEntries(cats.map((c) => [c.slug, c]));

const existing = await rest('/rest/v1/products?select=title,slug,category_id');
const existingTitles = new Set(existing.map((p) => slugify(p.title)));
const counts = {};
for (const p of existing) counts[p.category_id] = (counts[p.category_id] || 0) + 1;

const targets = Object.keys(QUERIES).filter((s) => (onlySlug ? s === onlySlug : true));
console.log(`Categories to fill: ${targets.length}${DRY ? ' (dry run)' : ''}`);

let added = 0;
for (const slug of targets) {
  const cat = bySlug[slug];
  if (!cat) {
    console.log(`! category missing in DB: ${slug}`);
    continue;
  }
  const needed = Math.max(0, PER_CATEGORY - (counts[cat.id] || 0));
  if (needed === 0) {
    console.log(`\n[${slug}] already has ${counts[cat.id]} products — skip`);
    continue;
  }
  try {
    const cards = await scrapeCategory(browser, slug, QUERIES[slug]);
    console.log(`\n[${slug}] search "${QUERIES[slug]}" -> ${cards.length} cards (need ${needed})`);
    let got = 0;
    for (const card of cards) {
      if (got >= needed) break;
      if (existingTitles.has(slugify(card.name))) {
        console.log(`  skip (already in store): ${card.name.slice(0, 60)}`);
        continue;
      }
      try {
        const p = await scrapeProduct(browser, card.href);
        if (!p.price || !p.name) {
          console.log('  skip (no price/name)'); continue;
        }
        const price = Math.round(p.price * MARKUP);
        const base = slugify(p.name).slice(0, 70) || `jumia-${Date.now()}`;
        console.log(`  -> ${p.name.slice(0, 70)} | Jumia ₦${p.price} -> store ₦${price} | ${p.images.length} imgs`);
        if (DRY) { got++; continue; }

        // images
        const urls = [];
        for (let i = 0; i < Math.min(MAX_IMAGES, p.images.length); i++) {
          try {
            const buf = await downloadImage(p.images[i]);
            const file = `jumia-${base}-${i + 1}.jpg`;
            urls.push(await uploadImage(file, buf));
          } catch (e) {
            console.log(`    image ${i + 1} failed: ${e.message}`);
          }
        }

        const short =
          p.description.length > 160
            ? p.description.slice(0, 157).replace(/\s\S*$/, '') + '…'
            : p.description;
        const features = p.description
          .split(/\n|\u2022|\r/)
          .map((s) => clean(s))
          .filter((s) => s.length > 8 && s.length < 120)
          .slice(0, 6);

        const row = {
          title: p.name,
          slug: `${base}-${Date.now().toString(36).slice(-4)}`,
          description: p.description || p.name,
          short_description: short || p.name,
          category_id: cat.id,
          price,
          sale_price: null,
          sku: p.sku || `JM-${Date.now().toString(36).toUpperCase()}-${got}`,
          stock_quantity: 25,
          track_inventory: true,
          allow_backorders: false,
          status: 'active',
          meta_title: p.name,
          meta_description: short || p.name,
          og_image_url: urls[0] || null,
          source_url: p.url || card.href || null,
          tags: [slug, 'jumia', p.brand?.toLowerCase()].filter(Boolean),
          specifications: p.category ? [{ label: 'Category', value: p.category }] : [],
          brand: p.brand || null,
          availability_status: 'in_stock',
          key_features: features,
          package_contents: [],
          warranty_info:
            /warranty/i.test(p.name)
              ? 'Warranty as stated in the product title. 7-day return window for dead-on-arrival items.'
              : '7-day return window for dead-on-arrival items.',
          delivery_info:
            'Nationwide delivery across Nigeria. Door delivery fee is based on your state and confirmed at checkout.',
          condition: 'new',
          is_international: false,
          is_featured: false,
        };

        const inserted = await rest('/rest/v1/products', {
          method: 'POST',
          headers: { ...H, Prefer: 'return=representation' },
          body: JSON.stringify(row),
        });
        const productId = inserted[0].id;

        for (let i = 0; i < urls.length; i++) {
          await rest('/rest/v1/product_images', {
            method: 'POST',
            headers: { ...H, Prefer: 'return=minimal' },
            body: JSON.stringify({
              product_id: productId,
              image_url: urls[i],
              sort_order: i,
              alt_text: p.name,
            }),
          });
        }

        existingTitles.add(slugify(p.name));
        counts[cat.id] = (counts[cat.id] || 0) + 1;
        got++;
        added++;
      } catch (e) {
        console.log(`  !! product failed: ${e.message}`);
      }
    }
    console.log(`[${slug}] added ${got} (category now has ${counts[cat.id] || 0})`);
  } catch (e) {
    console.log(`[${slug}] !! search failed: ${e.message}`);
  }
}

await browser.close();
console.log(`\nDONE. added=${added}${DRY ? ' (dry)' : ''}`);
