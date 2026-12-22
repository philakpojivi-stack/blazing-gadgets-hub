/**
 * Seeds the starter catalogue into Supabase.
 *
 * Usage:  node scripts/seed-starter-catalogue.mjs
 * Reads NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from .env.local.
 *
 * The catalogue below is starter content so the storefront has real, buyable
 * products on day one. Review titles, prices, stock and photos in
 * Admin → Products, or delete any item that is not part of your range.
 */
import fs from 'node:fs';
import path from 'node:path';

function loadEnv() {
  const file = path.resolve('.env.local');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
}
loadEnv();

const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_BASE || !KEY) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const headers = {
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  'Content-Type': 'application/json',
  Prefer: 'return=representation',
};

async function api(pathname, options = {}) {
  const res = await fetch(`${URL_BASE}/rest/v1/${pathname}`, { headers, ...options });
  const text = await res.text();
  if (!res.ok) throw new Error(`${options.method || 'GET'} ${pathname} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}

const DELIVERY =
  'Nationwide delivery across Nigeria. Delivery cost and timeline are confirmed at checkout before you pay.';
const WARRANTY =
  '7-day return window for dead-on-arrival items. Manufacturer warranty applies where stated on the box.';

const PRODUCTS = [
  {
    title: 'HP 15.6" Laptop — Intel Core i5, 8GB RAM, 256GB SSD',
    slug: 'hp-15-6-laptop-intel-core-i5-8gb-256gb-ssd',
    category: 'laptops',
    brand: 'HP',
    price: 620000,
    sale_price: 585000,
    stock: 6,
    image: '/products/laptop.jpg',
    short_description:
      'Slim everyday laptop for study, remote work and light design — fast SSD storage and a full-HD 15.6" display.',
    description:
      'A dependable everyday laptop built for students, remote workers and small business owners. The 8GB of RAM keeps browser tabs, documents and video calls running smoothly, while the 256GB SSD boots in seconds and holds your files safely. Full-HD 15.6" display, full-size keyboard and long battery life make it a practical pick for work from anywhere.',
    key_features: [
      'Intel Core i5 processor for smooth multitasking',
      '8GB RAM + 256GB SSD for quick boot and file access',
      '15.6" Full-HD anti-glare display',
      'Slim chassis with full-size keyboard and numeric pad',
      'HD webcam and dual microphones for clear video calls',
    ],
    specifications: [
      { label: 'Processor', value: 'Intel Core i5' },
      { label: 'Memory', value: '8GB RAM' },
      { label: 'Storage', value: '256GB NVMe SSD' },
      { label: 'Display', value: '15.6" Full HD (1920 x 1080)' },
      { label: 'Ports', value: 'USB-C, 2x USB-A, HDMI, 3.5mm audio' },
      { label: 'Wireless', value: 'Wi-Fi 5 + Bluetooth' },
    ],
    use_cases: ['Study and assignments', 'Remote work and video calls', 'Small business admin'],
    package_contents: ['HP laptop', 'Power adapter', 'Quick start guide'],
    tags: ['laptop', 'computers', 'study', 'remote work', 'featured'],
    featured: true,
  },
  {
    title: 'Oraimo 20000mAh Fast Charging Power Bank',
    slug: 'oraimo-20000mah-fast-charging-power-bank',
    category: 'power-banks-and-chargers',
    brand: 'Oraimo',
    price: 28500,
    sale_price: 24900,
    stock: 24,
    image: '/products/power-bank.png',
    short_description:
      '20000mAh slim power bank with digital battery display and dual outputs — charges your phone up to 4 times.',
    description:
      'Keep your devices alive through outages and long travel days. The 20000mAh cell fills a typical smartphone up to four times, the digital display shows exactly how much charge is left, and dual USB outputs let you power two devices at once. Slim enough for a backpack side pocket.',
    key_features: [
      '20000mAh high-capacity battery',
      'Digital LED percentage display',
      'Dual USB output + USB-C input',
      'Fast charging support for Android and iPhone',
      'Short-circuit, over-current and over-charge protection',
    ],
    specifications: [
      { label: 'Capacity', value: '20000mAh' },
      { label: 'Outputs', value: '2x USB-A, 1x USB-C input' },
      { label: 'Display', value: 'Digital battery percentage' },
      { label: 'Safety', value: 'Multi-protection charging circuit' },
    ],
    use_cases: ['Power cuts and travel', 'Remote work backup', 'Charging two devices at once'],
    package_contents: ['Power bank', 'USB charging cable', 'User manual'],
    tags: ['power bank', 'charging', 'travel', 'power', 'featured'],
    featured: true,
  },
  {
    title: 'itel 6.6" Android Smartphone — 64GB, 4GB RAM, 5000mAh',
    slug: 'itel-6-6-android-smartphone-64gb-4gb-ram-5000mah',
    category: 'smartphones',
    brand: 'itel',
    price: 112000,
    sale_price: 104500,
    stock: 15,
    image: '/products/smartphone.png',
    short_description:
      'Big 6.6" display, 5000mAh battery and 64GB storage — a reliable everyday Android phone at a clear price.',
    description:
      'A dependable everyday smartphone with a large 6.6" display, a 5000mAh battery that lasts a full working day and 64GB of storage for photos, apps and offline music. Dual SIM keeps your work and personal lines on one device.',
    key_features: [
      '6.6" HD+ display for video and browsing',
      '5000mAh battery with all-day use',
      '64GB internal storage, expandable via microSD',
      '4GB RAM for smooth multitasking',
      'Dual SIM standby + fingerprint and face unlock',
    ],
    specifications: [
      { label: 'Display', value: '6.6" HD+' },
      { label: 'Memory', value: '4GB RAM + 64GB storage' },
      { label: 'Battery', value: '5000mAh' },
      { label: 'SIM', value: 'Dual SIM' },
      { label: 'Camera', value: 'Dual rear + front selfie camera' },
    ],
    use_cases: ['Everyday communication', 'Mobile banking and social media', 'Students and first-time smartphone users'],
    package_contents: ['Smartphone', 'Charger and cable', 'Protective case', 'User guide'],
    tags: ['smartphone', 'phones', 'android', 'featured'],
    featured: true,
  },
  {
    title: 'Oraimo FreePods Wireless Earbuds',
    slug: 'oraimo-freepods-wireless-earbuds',
    category: 'headphones-and-earbuds',
    brand: 'Oraimo',
    price: 24500,
    sale_price: 19900,
    stock: 30,
    image: '/products/earbuds.png',
    short_description:
      'True wireless earbuds with ENC calls, deep bass and a pocket charging case — up to 24 hours total playtime.',
    description:
      'Clean, balanced sound with a bass-forward tuning that suits afrobeats, podcasts and calls. Environmental noise cancellation keeps your voice clear on calls, and the compact case tops the buds up on the go for up to 24 hours of combined playtime.',
    key_features: [
      'True wireless stereo sound with deep bass',
      'ENC microphone for clearer calls',
      'Touch controls for music and calls',
      'Pocket charging case — up to 24 hours total playtime',
      'Bluetooth 5.3 for a stable connection',
    ],
    specifications: [
      { label: 'Bluetooth', value: 'Bluetooth 5.3' },
      { label: 'Playtime', value: 'Up to 6 hours per charge, 24 hours with case' },
      { label: 'Charging', value: 'USB-C' },
      { label: 'Water resistance', value: 'Sweat resistant' },
    ],
    use_cases: ['Music and podcasts', 'Calls on the go', 'Gym and commute'],
    package_contents: ['Earbuds pair', 'Charging case', 'USB-C cable', 'Ear tips', 'User manual'],
    tags: ['earbuds', 'audio', 'wireless', 'featured'],
    featured: true,
  },
  {
    title: 'Oraimo 65W GaN Fast Charger',
    slug: 'oraimo-65w-gan-fast-charger',
    category: 'power-banks-and-chargers',
    brand: 'Oraimo',
    price: 18500,
    sale_price: null,
    stock: 20,
    image: '/products/charger.png',
    short_description:
      'Compact 65W GaN wall charger with dual USB-C ports — fast-charges laptops, tablets and phones from one plug.',
    description:
      'One small charger that can power a laptop, a tablet and a phone. GaN technology keeps the block compact while delivering up to 65W, and the dual USB-C ports share power intelligently between devices.',
    key_features: [
      '65W total output with GaN technology',
      'Dual USB-C ports with smart power sharing',
      'Compact travel-friendly body',
      'Works with laptops, tablets, iPhones and Android phones',
    ],
    specifications: [
      { label: 'Output', value: '65W max' },
      { label: 'Ports', value: '2x USB-C' },
      { label: 'Technology', value: 'GaN' },
      { label: 'Plug', value: 'UK 3-pin' },
    ],
    use_cases: ['Charging a laptop and phone together', 'Travel and office use', 'Replacing bulky laptop chargers'],
    package_contents: ['65W GaN charger', 'User manual'],
    tags: ['charger', 'gan', 'usb-c', 'accessories'],
    featured: true,
  },
  {
    title: 'itel 32" Smart Android LED TV',
    slug: 'itel-32-smart-android-led-tv',
    category: 'tvs-and-home-theatre',
    brand: 'itel',
    price: 138000,
    sale_price: 129500,
    stock: 5,
    image: '/products/smart-tv.png',
    short_description:
      '32" HD smart TV with Android apps, Wi-Fi and HDMI — stream YouTube, Netflix and DStv Bouquet from one screen.',
    description:
      'A compact smart TV for bedrooms, living rooms and shop displays. Built-in Wi-Fi and Android apps let you stream directly without extra boxes, while HDMI and USB inputs let you connect a decoder, console or sound bar.',
    key_features: [
      '32" HD LED panel with slim bezel',
      'Built-in Wi-Fi and Android smart apps',
      'HDMI + USB inputs for decoders and flash drives',
      'Wall-mount ready and stand included',
    ],
    specifications: [
      { label: 'Screen size', value: '32 inches' },
      { label: 'Resolution', value: 'HD Ready (1366 x 768)' },
      { label: 'Smart features', value: 'Wi-Fi, Android apps store' },
      { label: 'Inputs', value: '2x HDMI, USB, AV, LAN' },
    ],
    use_cases: ['Bedroom and living room entertainment', 'Streaming and movies', 'Shop and office displays'],
    package_contents: ['32" Smart TV', 'Remote control', 'Stand and screws', 'Power cable', 'User guide'],
    tags: ['tv', 'smart tv', 'home entertainment', 'featured'],
    featured: true,
  },
  {
    title: 'Oraimo Watch Smartwatch — 1.85" HD Display, 100+ Sports Modes',
    slug: 'oraimo-watch-smartwatch-1-85-hd-display-100-sports-modes',
    category: 'smartwatches-and-wearables',
    brand: 'Oraimo',
    price: 32000,
    sale_price: 27500,
    stock: 18,
    image: '/products/smartwatch.png',
    short_description:
      'Big-screen smartwatch with Bluetooth calling, heart-rate tracking and up to 7 days of battery.',
    description:
      'A sharp 1.85" HD smartwatch that handles calls over Bluetooth, tracks heart rate and sleep, and logs 100+ sport modes. The battery lasts up to a week on a single charge, so you can wear it continuously.',
    key_features: [
      '1.85" HD display with responsive touch',
      'Bluetooth calling with built-in microphone and speaker',
      'Heart-rate, sleep and activity tracking',
      '100+ sport modes',
      'Up to 7 days battery life',
    ],
    specifications: [
      { label: 'Display', value: '1.85" HD' },
      { label: 'Battery', value: 'Up to 7 days typical use' },
      { label: 'Calling', value: 'Bluetooth calling' },
      { label: 'Sensors', value: 'Heart rate, sleep, step counter' },
      { label: 'Water resistance', value: 'IP67' },
    ],
    use_cases: ['Fitness tracking', 'Call and message alerts', 'Daily timekeeping'],
    package_contents: ['Smartwatch', 'Magnetic charging cable', 'User manual'],
    tags: ['smartwatch', 'wearables', 'fitness', 'featured'],
    featured: true,
  },
  {
    title: '6-in-1 USB-C Hub — HDMI, USB 3.0, SD/TF Card Reader',
    slug: '6-in-1-usb-c-hub-hdmi-usb-3-0-sd-tf-card-reader',
    category: 'hubs-and-docking',
    brand: 'Baseus',
    price: 15500,
    sale_price: null,
    stock: 35,
    image: '/products/usb-hub.png',
    short_description:
      'Turn one USB-C port into HDMI, 3x USB, SD and microSD readers — the travel dock for laptops and tablets.',
    description:
      'The accessory every modern laptop owner needs. Plug the hub into a USB-C port and add an HDMI display output, three USB-A ports for your keyboard, mouse or flash drive, plus SD and microSD card readers for photo transfers.',
    key_features: [
      'HDMI output for a second monitor or projector',
      '3x USB-A 3.0 ports for drives and peripherals',
      'SD + microSD card readers',
      'Compact aluminium body with short braided cable',
      'Plug and play — no drivers required',
    ],
    specifications: [
      { label: 'Ports', value: '1x HDMI, 3x USB-A 3.0, SD, microSD' },
      { label: 'Interface', value: 'USB-C' },
      { label: 'Body', value: 'Aluminium alloy' },
      { label: 'Compatibility', value: 'USB-C laptops and tablets' },
    ],
    use_cases: ['Remote work desk setup', 'Photo and video transfers', 'Presentations and second screens'],
    package_contents: ['6-in-1 USB-C hub', 'User manual'],
    tags: ['usb-c', 'hub', 'accessories', 'remote work'],
    featured: true,
  },
  {
    title: '128GB microSD Memory Card — Class 10, A1',
    slug: '128gb-microsd-memory-card-class-10-a1',
    category: 'memory-cards-and-flash',
    brand: 'Omni',
    price: 12500,
    sale_price: 10500,
    stock: 40,
    image: '/products/memory-card.png',
    short_description:
      'Class 10 128GB microSD card for phones, cameras, dashcams and Nintendo Switch — with SD adapter.',
    description:
      'Fast, reliable storage expansion for your phone, camera or dashcam. Class 10 / U1 speed is enough for 1080p recording and quick photo transfers, and the bundle includes a full-size SD adapter for laptops and card readers.',
    key_features: [
      '128GB capacity',
      'Class 10, U1, A1 speed rating',
      'Includes SD adapter',
      'Works in phones, cameras, dashcams and game consoles',
    ],
    specifications: [
      { label: 'Capacity', value: '128GB' },
      { label: 'Speed class', value: 'Class 10 / U1 / A1' },
      { label: 'Included', value: 'microSD to SD adapter' },
    ],
    use_cases: ['Phone storage expansion', 'Cameras and dashcams', 'Offline movies and music'],
    package_contents: ['128GB microSD card', 'SD adapter'],
    tags: ['memory card', 'storage', 'accessories', 'deals'],
    featured: true,
  },
  {
    title: '1.5KVA Solar Hybrid Inverter — Pure Sine Wave',
    slug: '1-5kva-solar-hybrid-inverter-pure-sine-wave',
    category: 'solar-and-inverters',
    brand: 'Sure-V',
    price: 420000,
    sale_price: 395000,
    stock: 4,
    image: '/products/inverter.png',
    short_description:
      '1.5KVA pure sine wave hybrid inverter for homes and small shops — runs fans, TVs, laptops and lights through outages.',
    description:
      'A practical backup power solution for homes, shops and small offices. The 1.5KVA pure sine wave output is safe for sensitive electronics such as laptops, TVs and routers, and the hybrid design supports both mains charging and solar panels.',
    key_features: [
      '1.5KVA / 1200W pure sine wave output',
      'Hybrid: mains + solar charging',
      'LCD status display with battery level',
      'Safe for TVs, laptops, routers and fans',
      'Smart battery charging and overload protection',
    ],
    specifications: [
      { label: 'Capacity', value: '1.5KVA / 1200W' },
      { label: 'Output', value: 'Pure sine wave 230V' },
      { label: 'Input', value: 'Mains AC + solar panel input' },
      { label: 'Battery', value: 'Works with 12V battery (sold separately)' },
    ],
    use_cases: ['Home backup power', 'Small shop and office', 'Running routers, fans, TV and laptops'],
    package_contents: ['1.5KVA hybrid inverter', 'User manual'],
    warranty_info: '12-month manufacturer warranty on inverter unit.',
    tags: ['inverter', 'solar', 'power backup', 'featured'],
    featured: true,
  },
];

async function main() {
  const cats = await api('categories?select=id,slug,name,parent_id');
  const catBySlug = new Map(cats.map((c) => [c.slug, c]));

  // ensure storage images are reachable in production: everything lives in /public/products
  let created = 0;
  let updated = 0;

  for (const p of PRODUCTS) {
    const category = catBySlug.get(p.category);
    if (!category) {
      console.warn('Skipping (category missing):', p.slug, p.category);
      continue;
    }
    const existing = await api(`products?slug=eq.${encodeURIComponent(p.slug)}&select=id`);
    const row = {
      title: p.title,
      slug: p.slug,
      description: p.description,
      short_description: p.short_description,
      category_id: category.id,
      brand: p.brand,
      price: p.price,
      sale_price: p.sale_price ?? null,
      sku: `BGH-${p.slug.slice(0, 12).toUpperCase().replace(/[^A-Z0-9]/g, '-')}`,
      stock_quantity: p.stock,
      track_inventory: true,
      allow_backorders: false,
      status: 'active',
      is_featured: Boolean(p.featured),
      availability_status: 'in_stock',
      key_features: p.key_features,
      use_cases: p.use_cases,
      compatibility: [],
      package_contents: p.package_contents,
      specifications: p.specifications,
      warranty_info: p.warranty_info || WARRANTY,
      delivery_info: DELIVERY,
      tags: p.tags,
      meta_title: p.title,
      meta_description: p.short_description,
    };

    let productId;
    if (existing && existing.length > 0) {
      productId = existing[0].id;
      await api(`products?id=eq.${productId}`, { method: 'PATCH', body: JSON.stringify(row) });
      updated += 1;
    } else {
      const inserted = await api('products', { method: 'POST', body: JSON.stringify(row) });
      productId = inserted[0].id;
      created += 1;
    }

    await api(`product_images?product_id=eq.${productId}`, { method: 'DELETE' });
    await api('product_images', {
      method: 'POST',
      body: JSON.stringify([
        { product_id: productId, image_url: p.image, sort_order: 0, alt_text: p.title },
      ]),
    });
  }

  console.log(`Starter catalogue seeded: ${created} created, ${updated} updated.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
