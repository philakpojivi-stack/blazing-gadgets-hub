/* Overflow + label-overlap audit for live pages (run with Windows node). */
const puppeteer = require('puppeteer-core');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'https://www.blazinggadgetshub.com.ng';

async function auditPage(page, url, label) {
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 });
  await new Promise((r) => setTimeout(r, 2500));
  const report = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out = { vw, scrollWidth: document.documentElement.scrollWidth, offenders: [], overlaps: [] };
    const els = document.querySelectorAll('body *');
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.right > vw + 2 || r.left < -2) {
        const cls = String(el.className?.baseVal ?? el.className ?? '').slice(0, 90);
        out.offenders.push(`${el.tagName}.${cls} L=${Math.round(r.left)} R=${Math.round(r.right)} W=${Math.round(r.width)}`);
      }
    }
    // inputs whose floating label overlaps typed/placeholder text or sibling text
    document.querySelectorAll('input, textarea, select').forEach((inp) => {
      const ir = inp.getBoundingClientRect();
      if (!ir.width) return;
      const parent = inp.closest('div');
      if (!parent) return;
      Array.from(parent.querySelectorAll('label, span')).forEach((lab) => {
        if (lab.contains(inp) || inp.contains(lab)) return;
        const lr = lab.getBoundingClientRect();
        const intersect =
          !(lr.right < ir.left || lr.left > ir.right || lr.bottom < ir.top || lr.top > ir.bottom);
        if (intersect && lab.textContent.trim()) {
          out.overlaps.push(
            `"${lab.textContent.trim().slice(0, 40)}" over ${inp.tagName}[name=${inp.name || inp.id || '?'}] ` +
              `value="${String(inp.value).slice(0, 24)}" ph="${String(inp.placeholder).slice(0, 24)}"`
          );
        }
      });
    });
    out.offenders = [...new Set(out.offenders)].slice(0, 12);
    out.overlaps = [...new Set(out.overlaps)].slice(0, 12);
    return out;
  });
  console.log(`\n===== ${label} (${url})`);
  console.log(`viewport=${report.vw} scrollWidth=${report.scrollWidth}`);
  if (report.offenders.length) console.log('OFFENDERS:\n  ' + report.offenders.join('\n  '));
  else console.log('OFFENDERS: none');
  if (report.overlaps.length) console.log('OVERLAPS:\n  ' + report.overlaps.join('\n  '));
  else console.log('OVERLAPS: none');
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu'],
  });
  const page = await browser.newPage();

  // mobile home (hero overflow)
  await page.setViewport({ width: 390, height: 844 });
  await auditPage(page, `${BASE}/`, 'HOME mobile 390');

  // track order page (reported overlap)
  await auditPage(page, `${BASE}/order-lookup`, 'TRACK ORDER mobile 390');

  // contact + checkout forms on mobile
  await auditPage(page, `${BASE}/contact`, 'CONTACT mobile 390');
  await auditPage(page, `${BASE}/checkout`, 'CHECKOUT mobile 390');
  await auditPage(page, `${BASE}/account/login`, 'LOGIN mobile 390');

  // desktop sanity on home
  await page.setViewport({ width: 1440, height: 900 });
  await auditPage(page, `${BASE}/`, 'HOME desktop 1440');

  await browser.close();
})().catch((e) => {
  console.error('AUDIT FAILED:', e.message);
  process.exit(1);
});
