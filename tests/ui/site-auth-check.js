'use strict';
/* Shared account check on the website and phone app against a running Oasis server.
   node tests/ui/site-auth-check.js [base] */
const path = require('path');
const { chromium } = require('/tmp/tools/node_modules/playwright');
(async () => {
  const base = process.argv[2] || 'http://127.0.0.1:8899';
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const errors = [];
  const problems = [];
  const ok = (cond, msg) => { if (!cond) { problems.push(msg); console.log('FAIL', msg); } else console.log('ok  ', msg); };
  const name = 'r9' + Math.random().toString(36).slice(2, 8);
  const gameName = '0 A.D.';
  const reviewText = 'Round nine shared account review';

  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('site ' + e.message));
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);

  /* register on the website */
  await page.click('#tabRegister');
  await page.fill('#authName', name);
  await page.fill('#authPassword', 'caravan123');
  await page.click('#authSubmit');
  await page.waitForSelector('#profilePanel:not([hidden])');
  ok((await page.locator('#navAccount').innerText()) === name, 'website shows the signed-in name in the header');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  ok(await page.locator('#profilePanel').isVisible(), 'website session stays after a reload');
  ok((await page.locator('#profileName').innerText()).includes(name), 'reloaded website shows the player');

  /* library on the website */
  await page.locator('#store').scrollIntoViewIfNeeded();
  await page.locator('#storeGrid .game-card:has-text("' + gameName + '")').first().click();
  await page.waitForSelector('#gameDialog[open]');
  await page.locator('#dlgAddNote button').click();
  await page.waitForTimeout(500);
  ok((await page.locator('#dlgAddNote button').innerText()).toLowerCase().includes('remove'), 'game added to the account library on the website');
  await page.locator('#dlgClose').click();

  /* review on the website */
  await page.locator('#storeGrid .game-card:has-text("' + gameName + '")').first().click();
  await page.waitForSelector('#gameDialog[open]');
  await page.fill('#reviewText', reviewText);
  await page.selectOption('#reviewStars', '4');
  await page.click('#reviewForm button[type="submit"]');
  await page.waitForTimeout(700);
  ok((await page.locator('#dlgReviews').innerText()).includes(name), 'review shows the signed-in player');
  ok((await page.locator('#dlgReviews').innerText()).includes('(you)'), 'own review is marked (you)');
  await page.locator('#dlgClose').click();
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  ok((await page.locator('#profileLibrary').innerText()).includes(gameName), 'library game stays after reload');
  await page.locator('#store').scrollIntoViewIfNeeded();
  await page.locator('#storeGrid .game-card:has-text("' + gameName + '")').first().click();
  await page.waitForSelector('#gameDialog[open]');
  await page.waitForTimeout(500);
  ok((await page.locator('#dlgReviews').innerText()).includes(reviewText) && (await page.locator('#dlgReviews').innerText()).includes(name), 'review stays after reload with the player name');

  /* language saved to the account: choose Portuguese on this device */
  await page.locator('#dlgClose').click();
  await page.selectOption('#langSelect', 'pt');
  await page.waitForTimeout(700);
  ok((await page.locator('#navAccount').innerText()) === name, 'language change keeps the session');

  /* phone app: fresh device, same account */
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await mctx.newPage();
  mp.on('pageerror', e => errors.push('pwa ' + e.message));
  await mp.goto(base + '/app/', { waitUntil: 'networkidle' });
  await mp.waitForTimeout(500);
  await mp.click('#openAuth');
  await mp.fill('#authName', name);
  await mp.fill('#authPass', 'caravan123');
  await mp.click('#authGo');
  await mp.waitForSelector('#auth[hidden]', { state: 'attached' });
  await mp.waitForTimeout(900);
  ok((await mp.locator('#openAuth').innerText()) === name, 'phone app signs in with the same account');
  ok((await mp.locator('html').getAttribute('lang')) === 'pt', 'phone app takes the language saved on the account on a new device');
  ok(await mp.evaluate(() => document.documentElement.dir) === 'ltr', 'Portuguese is left-to-right');
  await mp.reload({ waitUntil: 'networkidle' });
  await mp.waitForTimeout(900);
  ok((await mp.locator('#openAuth').innerText()) === name, 'phone app session stays after a reload');
  const viewText = async () => (await mp.locator('#view').innerText());
  ok((await viewText()).includes(gameName), 'phone app library shows the game added on the website');
  await mp.click('.tabs button[data-tab="store"]');
  await mp.waitForTimeout(500);
  await mp.locator('.cover-card:has-text("' + gameName + '")').first().click();
  await mp.waitForTimeout(900);
  ok((await mp.locator('#detailBody').innerText()).includes(reviewText) && (await mp.locator('#detailBody').innerText()).includes(name), 'phone app review shows the signed-in player');
  ok((await mp.locator('#detailBody').innerText()).includes('(você)'), 'phone app marks own review in the chosen language');
  await mp.click('#closeDetail');

  /* phone app language saved to the account */
  await mp.selectOption('#langSelect', 'he');
  await mp.waitForTimeout(800);
  ok((await mp.locator('html').getAttribute('dir')) === 'rtl', 'Hebrew switches the phone app to right-to-left');
  await mp.reload({ waitUntil: 'networkidle' });
  await mp.waitForTimeout(800);
  ok((await mp.locator('html').getAttribute('dir')) === 'rtl', 'Hebrew stays right-to-left after reload');

  /* sign out on the phone app and check after reload */
  await mp.click('.tabs button[data-tab="profile"]');
  await mp.waitForTimeout(500);
  await mp.locator('#view button:has-text("התנתקות")').click();
  await mp.waitForTimeout(600);
  await mp.reload({ waitUntil: 'networkidle' });
  await mp.waitForTimeout(800);
  ok((await mp.locator('#openAuth').innerText()) === 'התחברות', 'phone app stays signed out after sign out and reload');

  /* website: new device with no saved language uses the account language (Hebrew chosen on the phone) */
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p3 = await ctx3.newPage();
  p3.on('pageerror', e => errors.push('site2 ' + e.message));
  await p3.goto(base + '/', { waitUntil: 'networkidle' });
  await p3.waitForTimeout(400);
  await p3.fill('#authName', name);
  await p3.fill('#authPassword', 'caravan123');
  await p3.click('#authSubmit');
  await p3.waitForSelector('#profilePanel:not([hidden])');
  await p3.waitForTimeout(700);
  ok((await p3.locator('html').getAttribute('dir')) === 'rtl' && (await p3.locator('html').getAttribute('lang')) === 'he', 'website on a new device signs in and takes Hebrew from the account');
  ok((await p3.locator('#profileLibrary').innerText()).includes(gameName), 'website on a new device shows the account library');
  await p3.click('#signOut');
  await p3.waitForTimeout(600);
  ok(!(await p3.locator('#profilePanel').isVisible()) && (await p3.locator('#authPanel').isVisible()), 'website sign out shows the sign-in form again');
  await p3.reload({ waitUntil: 'networkidle' });
  await p3.waitForTimeout(500);
  ok(!(await p3.locator('#profilePanel').isVisible()), 'website stays signed out after sign out and reload');

  await ctx.close(); await mctx.close(); await ctx3.close();
  console.log('site and phone account check. problems:', problems.length, 'page errors:', errors.length ? errors : 'none');
  await browser.close();
  process.exit(problems.length || errors.length ? 1 : 0);
})().catch(e => { console.error('SITE AUTH CHECK FAIL', e.message); process.exit(1); });
