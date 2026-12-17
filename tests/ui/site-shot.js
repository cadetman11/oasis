'use strict';
/* Screenshots the caravan-game website and the phone PWA against a running Oasis server.
   FONTCONFIG_FILE=/tmp/fonts.conf node tests/ui/site-shot.js [base] [outDir] */
const path = require('path');
const { chromium } = require('/tmp/tools/node_modules/playwright');
(async () => {
  const base = process.argv[2] || 'http://127.0.0.1:8899';
  const out = process.argv[3] || '/tmp/shots';
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('site ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('site console ' + m.text().slice(0, 150)); });
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, 'site-home.png'), fullPage: true });
  await page.locator('#store').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'site-store.png') });
  const chip = page.locator('#storeFilters .chip').nth(1);
  if (await chip.count()) { await chip.click(); await page.waitForTimeout(350); await page.screenshot({ path: path.join(out, 'site-store-filtered.png') }); await page.locator('#storeFilters .chip').first().click(); await page.waitForTimeout(200); }
  await page.fill('#authName', 'lincoln'); await page.fill('#authPassword', 'caravan123');
  await page.click('#authSubmit'); await page.waitForTimeout(700);
  if (!(await page.locator('#profilePanel').isVisible())) {
    await page.click('#tabRegister'); await page.fill('#authName', 'lincoln'); await page.fill('#authPassword', 'caravan123');
    await page.click('#authSubmit'); await page.waitForTimeout(700);
  }
  await page.waitForSelector('#profilePanel:not([hidden])');
  await page.locator('#profilePanel').scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, 'site-account.png') });
  const tile = page.locator('#storeGrid button, #storeGrid [role="button"], #storeGrid article').first();
  if (await tile.count()) { await tile.click(); await page.waitForTimeout(400); await page.screenshot({ path: path.join(out, 'site-game-dialog.png') }); }
  await ctx.close();

  /* website on a phone */
  const mweb = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const wp = await mweb.newPage();
  wp.on('pageerror', e => errors.push('site phone ' + e.message));
  await wp.goto(base + '/', { waitUntil: 'networkidle' });
  await wp.waitForTimeout(500);
  await wp.screenshot({ path: path.join(out, 'site-phone-home.png') });
  await wp.locator('#store').scrollIntoViewIfNeeded();
  await wp.waitForTimeout(400);
  await wp.screenshot({ path: path.join(out, 'site-phone-store.png') });
  await wp.fill('#authName', 'lincoln'); await wp.fill('#authPassword', 'caravan123');
  await wp.click('#authSubmit'); await wp.waitForTimeout(800);
  if (!(await wp.locator('#profilePanel').isVisible())) {
    await wp.click('#tabRegister'); await wp.fill('#authName', 'lincoln'); await wp.fill('#authPassword', 'caravan123');
    await wp.click('#authSubmit'); await wp.waitForTimeout(800);
  }
  await wp.waitForSelector('#profilePanel:not([hidden])');
  await wp.locator('#profilePanel').scrollIntoViewIfNeeded(); await wp.waitForTimeout(400);
  await wp.screenshot({ path: path.join(out, 'site-phone-profile.png') });
  await mweb.close();

  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await mctx.newPage();
  mp.on('pageerror', e => errors.push('pwa ' + e.message));
  await mp.goto(base + '/app/', { waitUntil: 'networkidle' });
  await mp.waitForTimeout(500);
  await mp.screenshot({ path: path.join(out, 'pwa-start.png'), fullPage: true });
  if (await mp.locator('#openAuth').count()) { await mp.click('#openAuth'); await mp.waitForTimeout(300); }
  if (await mp.locator('#authName').count()) {
    await mp.fill('#authName', 'lincoln'); await mp.fill('#authPass', 'caravan123');
    await mp.click('#authGo'); await mp.waitForTimeout(800);
  }
  await mp.screenshot({ path: path.join(out, 'pwa-home.png'), fullPage: true });
  await mp.click('.tabs button[data-tab="store"]'); await mp.waitForTimeout(500);
  await mp.screenshot({ path: path.join(out, 'pwa-store.png'), fullPage: true });
  const pill = mp.locator('.pill').nth(1);
  if (await pill.count()) { await pill.click(); await mp.waitForTimeout(350); await mp.screenshot({ path: path.join(out, 'pwa-store-filtered.png') }); }
  console.log('site errors:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})().catch(e => { console.error('SITE SHOOT FAIL', e.message); process.exit(1); });
