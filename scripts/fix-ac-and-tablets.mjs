/**
 * Fix air-conditioner copy (descriptions read like a spec dump / inverter
 * product) and replace the two tablet products (they were phones from a bad
 * search) with real Samsung + Xiaomi tablets scraped from Jumia.
 *
 *   node scripts/fix-ac-and-tablets.mjs
 */
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const env = {};
for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const SUPABASE = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = Object.entries(env).find(([k]) => /SERVICE/i.test(k))?.[1];
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
  const t = await res.text();
  return t ? JSON.parse(t) : null;
}

/* ------------------------------------------------ 1. Air conditioner copy */
{
  const cats = await rest('/rest/v1/categories?select=id,slug');
  const acCat = cats.find((c) => c.slug === 'air-conditioners');
  const prods = await rest(`/rest/v1/products?select=id,title,slug&category_id=eq.${acCat.id}`);

  for (const p of prods) {
    const patch = {};
    if (/aeon/i.test(p.title)) {
      patch.description =
        'Cool your room fast and keep running costs low. The Aeon 1.5HP Split Inverter Air Conditioner delivers 12,000 BTU of cooling with an inverter compressor that adjusts its speed to hold your set temperature instead of switching on and off. Three fan speeds, a wide 16-32°C temperature range and quiet operation (down to 34 dB) make it comfortable for bedrooms, living rooms and small offices. A free installation kit and 2-year manufacturer warranty are included.';
      patch.short_description =
        '12,000 BTU (1.5HP) inverter split air conditioner with quiet operation, free installation kit and 2-year warranty.';
      patch.title = 'Aeon 1.5HP Split Inverter Air Conditioner (ASA12IJJ) + Free Installation Kit - White';
      patch.key_features = [
        '12,000 BTU (1.5HP) cooling capacity',
        'Inverter compressor for steady, energy-saving cooling',
        'Three fan speeds: High / Medium / Low',
        'Set temperature range 16-32°C',
        'Quiet operation from 34 dB',
        'Free installation kit + 2-year warranty',
      ];
      patch.specifications = [
        { label: 'Model', value: 'ASA12IJJ' },
        { label: 'Cooling capacity', value: '12,000 BTU (1.5HP)' },
        { label: 'Function', value: 'Cooling only' },
        { label: 'Power supply', value: '220-240V, 1Ph, 50Hz · 1006W' },
        { label: 'Noise level', value: '38 / 36 / 34 dB' },
        { label: 'Fan speeds', value: 'High / Medium / Low' },
      ];
    }
    if (/nexus/i.test(p.title)) {
      patch.title = 'Nexus 1HP Inverter Split Air Conditioner + Installation Kit (NX-MSHFA-09CR410) - White';
      patch.description =
        'Stay cool through the hottest afternoons with the Nexus 1HP Inverter Split Air Conditioner. Intelligent inverter control holds the room at your chosen temperature while the energy-saving A+ compressor and copper coil cut running costs. It runs quietly enough for bedrooms, and the removable panel and filter make cleaning simple. A complete installation kit is included, so everything needed for a standard split-unit install is in the box.';
      patch.short_description =
        '1HP inverter split air conditioner with intelligent control, energy-saving A+ compressor and full installation kit.';
      patch.key_features = [
        '1HP cooling capacity',
        'Intelligent inverter control',
        'Energy-saving A+ rating with copper coil',
        'Quiet operation, ideal for bedrooms',
        'Removable panel and washable filter',
        'Complete installation kit included',
      ];
      patch.specifications = [
        { label: 'Model', value: 'NX-MSHFA-09CR410' },
        { label: 'Cooling capacity', value: '1HP' },
        { label: 'Type', value: 'Split unit air conditioner (cooling)' },
        { label: 'Compressor', value: 'Inverter, copper coil' },
        { label: 'Energy rating', value: 'A+' },
        { label: 'Colour', value: 'White' },
      ];
    }
    if (Object.keys(patch).length) {
      await rest(`/rest/v1/products?id=eq.${p.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      console.log('AC fixed:', patch.title);
    }
  }
}

/* --------------------------------------- 2. Real tablets from Jumia NG */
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
  if (!res.ok) throw new Error(`upload ${name} -> ${res.status}`);
  return `${SUPABASE}/storage/v1/object/public/product-images/${name}`;
}

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: 'new',
  args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--lang=en-NG'],
});

async function jumiaPick(query, matcher) {
  const page = await browser.newPage();
  await page.setUserAgent(UA);
  await page.setViewport({ width: 1366, height: 900 });
  await page.goto(`https://www.jumia.com.ng/catalog/?q=${encodeURIComponent(query)}`, {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  await sleep(3500);
  const cards = await page.evaluate(() =>
    [...document.querySelectorAll('article.prd')].slice(0, 15).map((a) => ({
      name: a.querySelector('h3.name')?.innerText?.trim() || '',
      price: a.querySelector('div.prc')?.innerText?.trim() || '',
      href: a.querySelector('a.core')?.href || '',
    }))
  );
  await page.close();
  const candidates = cards.filter((c) => c.name && matcher.test(c.name)).slice(0, 6);
  if (candidates.length === 0) throw new Error(`no Jumia result for "${query}"`);

  for (const pick of candidates) {
  const d = await browser.newPage();
  await d.setUserAgent(UA);
  await d.setViewport({ width: 1366, height: 900 });
  await d.goto(pick.href, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4000);
  let ldRaw = null;
  let gallery = [];
  for (let attempt = 0; attempt < 3 && !ldRaw; attempt++) {
    ldRaw = await d.evaluate(() => {
      const s = document.querySelector('script[type="application/ld+json"]');
      return s ? s.textContent : null;
    });
    if (!ldRaw) {
      await sleep(3500);
      await d.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
      await sleep(3000);
    }
  }
  gallery = await d.evaluate(() =>
    [...document.querySelectorAll('#imgs img')]
      .map((i) => i.getAttribute('data-src') || i.src || '')
      .filter(Boolean)
      .slice(0, 5)
  );
  const domTitle = await d.evaluate(() => document.querySelector('h1.-fs20')?.innerText?.trim() || null);
  await d.close();
  const ld = parseLd(ldRaw || '');
  if (!ld || !ld.offers?.price) {
    // Third-party seller page: no JSON-LD. Use listing price + DOM title + gallery.
    if (!gallery.length || !pick.price) {
      console.log(`  skip (no images/price): ${pick.name.slice(0, 50)}`);
      continue;
    }
    const brandGuess = clean(pick.name).split(/\s+/)[0] || '';
    return {
      name: clean(domTitle || pick.name),
      brand: brandGuess,
      description:
        `${clean(domTitle || pick.name)} — genuine ${brandGuess} tablet for study, streaming, browsing and everyday ` +
        'productivity. Sharp display, long battery life and expandable storage, with front and rear cameras for video calls. ' +
        'Ships with charger and USB cable. Nationwide delivery across Nigeria with pay-on-delivery available.',
      price: Number(pick.price.replace(/[^0-9.]/g, '').replace(/\.(?=\d{3}\b)/g, '')) || 0,
      images: gallery,
      sourceUrl: pick.href,
    };
  }
  return {
    name: clean(ld.name),
    brand: clean(ld.brand?.name || ''),
    description: clean(ld.description || ''),
    price: Number(ld.offers?.price || 0),
    images: gallery.length ? gallery : [].concat(ld.image?.url || ld.image || []),
    sourceUrl: ld.url || pick.href,
  };
  }
  throw new Error(`no scannable result for "${query}"`);
}

const cats = await rest('/rest/v1/categories?select=id,slug');
const tabCat = cats.find((c) => c.slug === 'tablets');
const tabProds = await rest(`/rest/v1/products?select=id,title,slug&category_id=eq.${tabCat.id}`);

const samsung = await jumiaPick('samsung galaxy tab a9', /\btab\b/i);
const xiaomi = await jumiaPick('xiaomi redmi pad', /redmi pad|pad\b/i);
console.log('Samsung pick:', samsung.name, '| price', samsung.price);
console.log('Xiaomi pick:', xiaomi.name, '| price', xiaomi.price);

const picks = [samsung, xiaomi];
for (let i = 0; i < picks.length && i < tabProds.length; i++) {
  const prod = tabProds[i];
  const p = picks[i];
  if (!p.price || !p.name) continue;
  const price = Math.round(p.price * 1.1);
  const base = clean(p.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);

  const urls = [];
  for (let k = 0; k < Math.min(4, p.images.length); k++) {
    try {
      const buf = await downloadImage(p.images[k]);
      urls.push(await uploadImage(`${base}-${k + 1}.jpg`, buf));
    } catch (e) {
      console.log(`  image ${k + 1} failed: ${e.message}`);
    }
  }

  const short =
    p.description.length > 160 ? p.description.slice(0, 157).replace(/\s\S*$/, '') + '…' : p.description;
  await rest(`/rest/v1/products?id=eq.${prod.id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      title: p.name,
      slug: `${base}-${Date.now().toString(36).slice(-4)}`,
      description: p.description || p.name,
      short_description: short || p.name,
      brand: p.brand || null,
      price,
      sale_price: null,
      og_image_url: urls[0] || null,
      source_url: p.sourceUrl || null,
    }),
  });

  await rest(`/rest/v1/product_images?product_id=eq.${prod.id}`, { method: 'DELETE' });
  for (let k = 0; k < urls.length; k++) {
    await rest('/rest/v1/product_images', {
      method: 'POST',
      headers: { ...H, Prefer: 'return=minimal' },
      body: JSON.stringify({ product_id: prod.id, image_url: urls[k], sort_order: k, alt_text: p.name }),
    });
  }
  console.log(`updated tablet: ${p.name} | N${price} | ${urls.length} images`);
}

await browser.close();
console.log('DONE');
