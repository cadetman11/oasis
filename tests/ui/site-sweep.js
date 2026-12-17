'use strict';
/* Round 13 bug sweep: website and phone app in English, Arabic and Hebrew at three sizes.
   Run: node tests/ui/site-sweep.js <base-url> <out-dir> <path-to-playwright> */
const fs = require('fs');
const path = require('path');
const BASE = process.argv[2] || 'http://127.0.0.1:8899';
const OUT = process.argv[3] || '/tmp/site-sweep';
const pw = require(process.argv[4] || '/tmp/tools/node_modules/playwright');
fs.mkdirSync(OUT, { recursive: true });

const SIZES = [[1280, 900, '1280'], [940, 700, '940'], [390, 844, '390']];
const LANGS = ['en', 'ar', 'he'];
let problems = 0;

const check = () => {
  const out = [];
  const vw = window.innerWidth;
  if (document.documentElement.scrollWidth > vw + 1) out.push('PAGE scrollWidth ' + document.documentElement.scrollWidth + ' > ' + vw);
  const sel = 'button, a, .badge, .chip, h1, h2, h3, p, label, .card, .game-card, .cover-card, .note, .hint, code, input, select, span, b';
  for (const el of document.querySelectorAll(sel)) {
    if (!el.offsetParent || el.classList.contains('sr') || el.classList.contains('brand')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right > vw + 1 || r.left < -1) { out.push('OUT ' + el.tagName + '.' + String(el.className).slice(0, 24) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); continue; }
    const cs = getComputedStyle(el);
    if (cs.textOverflow === 'ellipsis') continue;
    if (el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll') {
      out.push('CLIP ' + el.tagName + '.' + String(el.className).slice(0, 24) + ' ' + el.scrollWidth + '>' + el.clientWidth + ' "' + String(el.textContent || '').trim().slice(0, 36) + '"');
    }
  }
  const txt = document.body.innerText;
  const raw = (txt.match(/\b(?:web|settings|sign|nav|profile|store|common)\.[a-zA-Z][a-zA-Z.]+/g) || []);
  return { out: out.slice(0, 10), raw: [...new Set(raw)].slice(0, 10) };
};

(async () => {
  const browser = await pw.chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const errors = [];
  for (const [w, h, size] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push('SITE ' + size + ' PAGEERROR ' + e.message));
    await page.goto(BASE + '/');
    await page.waitForSelector('#serverNow');
    for (const lang of LANGS) {
      await page.selectOption('#langSelect', lang);
      await page.waitForTimeout(500);
      await page.locator('#serverPanel').scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      const res = await page.evaluate(check);
      if (res.out.length || res.raw.length) { problems += res.out.length + res.raw.length; console.log('SITE ' + size + ' ' + lang + ': ' + [...res.out, ...res.raw.map(k => 'RAWKEY ' + k)].join(' | ')); }
      await page.screenshot({ path: path.join(OUT, `site-${size}-${lang}-connection.png`) });
      await page.click('#serverTest');
      await page.waitForTimeout(700);
      const note = await page.textContent('#serverNote');
      if (!note || /web\./.test(note)) { problems++; console.log('SITE ' + size + ' ' + lang + ': bad server note "' + note + '"'); }
    }
    await ctx.close();

    const pctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const pwa = await pctx.newPage();
    pwa.setDefaultTimeout(8000);
    pwa.on('pageerror', e => errors.push('PWA ' + size + ' PAGEERROR ' + e.message));
    await pwa.goto(BASE + '/app/');
    await pwa.waitForSelector('#langSelect');
    for (const lang of LANGS) {
      await pwa.selectOption('#langSelect', lang);
      await pwa.waitForTimeout(450);
      await pwa.click('button[data-tab="profile"]');
      await pwa.waitForSelector('#pwaServerAddress');
      await pwa.waitForTimeout(150);
      const res = await pwa.evaluate(check);
      if (res.out.length || res.raw.length) { problems += res.out.length + res.raw.length; console.log('PWA ' + size + ' ' + lang + ': ' + [...res.out, ...res.raw.map(k => 'RAWKEY ' + k)].join(' | ')); }
      await pwa.screenshot({ path: path.join(OUT, `pwa-${size}-${lang}-profile.png`) });
      await pwa.click('#pwaServerTest');
      await pwa.waitForTimeout(700);
      const note = await pwa.textContent('#pwaServerNote');
      if (!note || /web\./.test(note)) { problems++; console.log('PWA ' + size + ' ' + lang + ': bad server note "' + note + '"'); }
    }
    await pctx.close();
  }
  await browser.close();
  if (errors.length) { problems += errors.length; console.log(errors.join('\n')); }
  console.log('site sweep. problems: ' + problems + ' page errors: ' + (errors.length ? errors.length : 'none'));
  process.exit(problems ? 1 : 0);
})().catch(e => { console.error('SITE SWEEP FAIL', e); process.exit(1); });
