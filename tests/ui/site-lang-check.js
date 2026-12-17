'use strict';
/* All 11 languages on the website and phone app: text keys load, no raw keys, no cut-off or overflowing text.
   node tests/ui/site-lang-check.js [base] [outDir]  (needs a running Oasis server) */
const fs = require('fs');
const path = require('path');
const { chromium } = require('/tmp/tools/node_modules/playwright');
const LANGS = ['en', 'pt', 'ar', 'he', 'es', 'ru', 'zh', 'ja', 'it', 'mc', 'de'];
const RTL = new Set(['ar', 'he']);
const SHOTS = new Set(['en', 'ar', 'he', 'de', 'ru']);
const check = () => {
  const vw = window.innerWidth;
  const out = [];
  if (document.documentElement.scrollWidth > vw + 1) out.push('document scrollWidth ' + document.documentElement.scrollWidth + ' > ' + vw);
  const scrollsX = el => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === 'auto' || o === 'scroll') return true;
    }
    return false;
  };
  const visible = el => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    if (!el.getClientRects().length) return false;
    if (el.closest('[hidden]') || el.closest('dialog:not([open])')) return false;
    if (scrollsX(el)) return false;
    return true;
  };
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    if (el.classList.contains('sr')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const cs = getComputedStyle(el);
    if ((cs.position === 'fixed' || cs.position === 'absolute') && r.width > vw) continue;
    if (r.right > vw + 1.5 || r.left < -1.5) {
      if (r.width <= vw * 1.6) out.push('offscreen <' + el.tagName.toLowerCase() + '.' + String(el.className || '').slice(0, 26) + '> "' + (el.textContent || '').trim().slice(0, 22) + '" ' + Math.round(r.left) + '..' + Math.round(r.right));
    }
    if ((cs.overflowX === 'hidden' || cs.overflowX === 'clip') && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2) {
      out.push('clipped <' + el.tagName.toLowerCase() + '.' + String(el.className || '').slice(0, 26) + '> "' + (el.textContent || '').trim().slice(0, 26) + '"');
    }
  }
  const raw = (document.body.innerText || '').match(/\b(?:web|nav|sign|store|game|profile|friends|reviews|tabs|common|settings|error|status)\.[a-zA-Z][a-zA-Z0-9]+\b/g) || [];
  for (const k of [...new Set(raw)]) out.push('RAWKEY ' + k);
  return { out: [...new Set(out)].slice(0, 14), lang: document.documentElement.lang, dir: document.documentElement.dir };
};
(async () => {
  const base = process.argv[2] || 'http://127.0.0.1:8899';
  const out = process.argv[3] || '';
  if (out) fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const errors = [];
  let problems = 0;
  const report = (code, screen, res) => {
    const bad = res.out.length;
    if (bad) { problems += bad; console.log('  ' + code + ' ' + screen + ': ' + res.out.join(' | ')); }
  };
  const shot = async (page, name, full) => { if (out && SHOTS.has(name.split('-')[0])) await page.screenshot({ path: path.join(out, name + '.png'), fullPage: !!full }); };

  /* website */
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', e => errors.push('site ' + e.message));
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  for (const code of LANGS) {
    await page.selectOption('#langSelect', code);
    await page.waitForTimeout(650);
    let res = await page.evaluate(check);
    if (res.lang !== code || res.dir !== (RTL.has(code) ? 'rtl' : 'ltr')) { problems++; console.log('  ' + code + ' home: wrong lang/dir ' + res.lang + '/' + res.dir); }
    report(code, 'home', res);
    await shot(page, code + '-home');
    await page.locator('#store').scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
    report(code, 'store', await page.evaluate(check));
    await shot(page, code + '-store');
    await page.locator('#storeGrid .game-card').first().click();
    await page.waitForSelector('#gameDialog[open]'); await page.waitForTimeout(350);
    report(code, 'game', await page.evaluate(check));
    await shot(page, code + '-game');
    await page.locator('#dlgClose').click(); await page.waitForTimeout(200);
    await page.locator('#account').scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
    report(code, 'signin', await page.evaluate(check));
    await shot(page, code + '-signin');
    await page.locator('#download').scrollIntoViewIfNeeded(); await page.waitForTimeout(250);
    report(code, 'download', await page.evaluate(check));
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  await ctx.close();

  /* website on a phone */
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const wp = await mctx.newPage();
  wp.setDefaultTimeout(9000);
  wp.on('pageerror', e => errors.push('site phone ' + e.message));
  await wp.goto(base + '/', { waitUntil: 'networkidle' });
  for (const code of ['en', 'ar', 'he', 'de', 'ru', 'pt', 'es', 'it', 'mc', 'zh', 'ja']) {
    await wp.selectOption('#langSelect', code);
    await wp.waitForTimeout(600);
    report(code, 'phone-site-home', await wp.evaluate(check));
    if (out && SHOTS.has(code)) await wp.screenshot({ path: path.join(out, code + '-phone-site.png') });
    await wp.locator('#store').scrollIntoViewIfNeeded(); await wp.waitForTimeout(300);
    report(code, 'phone-site-store', await wp.evaluate(check));
    await wp.evaluate(() => window.scrollTo(0, 0));
  }
  await mctx.close();

  /* phone app */
  const actx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const ap = await actx.newPage();
  ap.setDefaultTimeout(9000);
  ap.on('pageerror', e => errors.push('pwa ' + e.message));
  await ap.goto(base + '/app/', { waitUntil: 'networkidle' });
  await ap.waitForTimeout(500);
  for (const code of LANGS) {
    await ap.selectOption('#langSelect', code);
    await ap.waitForTimeout(700);
    let res = await ap.evaluate(check);
    if (res.lang !== code || res.dir !== (RTL.has(code) ? 'rtl' : 'ltr')) { problems++; console.log('  ' + code + ' pwa: wrong lang/dir ' + res.lang + '/' + res.dir); }
    report(code, 'pwa-library', res);
    await shot(ap, code + '-pwa-library');
    await ap.click('.tabs button[data-tab="store"]'); await ap.waitForTimeout(450);
    report(code, 'pwa-store', await ap.evaluate(check));
    await ap.locator('.cover-card').nth(1).click(); await ap.waitForTimeout(650);
    report(code, 'pwa-game', await ap.evaluate(check));
    await shot(ap, code + '-pwa-game');
    await ap.click('#closeDetail'); await ap.waitForTimeout(250);
    await ap.click('#openAuth'); await ap.waitForTimeout(350);
    report(code, 'pwa-signin', await ap.evaluate(check));
    await ap.click('#closeAuth'); await ap.waitForTimeout(200);
    await ap.click('.tabs button[data-tab="profile"]'); await ap.waitForTimeout(450);
    report(code, 'pwa-profile', await ap.evaluate(check));
    await ap.click('.tabs button[data-tab="library"]'); await ap.waitForTimeout(300);
  }
  await actx.close();
  console.log('languages checked:', LANGS.length, 'screens: website + phone site + phone app, problems:', problems, 'page errors:', errors.length ? errors : 'none');
  await browser.close();
  process.exit(problems || errors.length ? 1 : 0);
})().catch(e => { console.error('SITE LANG CHECK FAIL', e.message); process.exit(1); });
