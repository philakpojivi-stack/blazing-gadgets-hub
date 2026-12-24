/* Measure hero slider geometry on mobile after autoplay advances to slide 2. */
const puppeteer = require('puppeteer-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  await page.goto('https://www.blazinggadgetshub.com.ng/', { waitUntil: 'networkidle2', timeout: 45000 });
  await new Promise((r) => setTimeout(r, 9000)); // autoplay interval ~6s + settle

  const m = await page.evaluate(() => {
    const section = document.querySelector('[aria-roledescription="carousel"]');
    if (!section) return { error: 'no carousel' };
    const track = section.querySelector('.relative.flex');
    const slides = track ? Array.from(track.children) : [];
    const h1 = section.querySelector('h1');
    const badge = section.querySelector('p');
    const dots = Array.from(section.querySelectorAll('button')).map((b) => b.getBoundingClientRect());
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) };
    };
    return {
      viewport: document.documentElement.clientWidth,
      trackTransform: track ? getComputedStyle(track).transform : null,
      trackWidth: rect(track),
      slideWidths: slides.map((s) => rect(s)?.width),
      h1: rect(h1),
      badge: rect(badge),
      dotCenters: dots.slice(0, 8).map((r) => Math.round(r.left + r.width / 2)),
    };
  });
  console.log(JSON.stringify(m, null, 2));
  await browser.close();
})().catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
