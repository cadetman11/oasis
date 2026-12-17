'use strict';
/* Round 10 end-to-end check against a real Oasis server: store text in Arabic/Hebrew,
   localized errors (wrong password, taken name, offline), profile avatar/library/friends/reviews,
   reviews edit/helpful/delete, discussion post/report/hide, owner-only admin, phone sign-in.
   node tests/ui/site-round10-check.js [base] [outDir] */
const fs = require('fs');
const path = require('path');
const { chromium } = require('/tmp/tools/node_modules/playwright');
const base = process.argv[2] || 'http://127.0.0.1:8899';
const OUT = process.argv[3] || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK3Q6wAAAABJRU5ErkJggg==', 'base64');

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const errors = [], problems = [];
  const ok = (cond, msg) => { if (!cond) { problems.push(msg); console.log('FAIL', msg); } else console.log('ok  ', msg); };
  const api = async (method, route, body, token, lang) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    if (lang) headers['X-Oasis-Lang'] = lang;
    const r = await fetch(base + route, { method, headers, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };
  const reg = async name => {
    let r = await api('POST', '/api/oasis/register', { name, password: 'caravan123' });
    if (r.status === 409) r = await api('POST', '/api/oasis/signin', { name, password: 'caravan123' });
    return r.data.session;
  };
  const tag = Math.random().toString(36).slice(2, 6);
  const ownerTok = await reg('lincoln');
  const u2 = 'r10b' + tag, u3 = 'r10c' + tag, u4 = 'r10d' + tag;
  const t2 = await reg(u2), t3 = await reg(u3), t4 = await reg(u4);
  const ar = JSON.parse(fs.readFileSync(path.join(__dirname, '../../site/i18n/ar.json'), 'utf8'));
  const he = JSON.parse(fs.readFileSync(path.join(__dirname, '../../site/i18n/he.json'), 'utf8'));
  const storeAr = JSON.parse(fs.readFileSync(path.join(__dirname, '../../store/i18n/ar.json'), 'utf8'));
  const storeHe = JSON.parse(fs.readFileSync(path.join(__dirname, '../../store/i18n/he.json'), 'utf8'));

  /* ---------- desktop website ---------- */
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push('site ' + e.message));
  page.on('dialog', d => d.accept());
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);

  /* wrong password in Arabic and taken name in Hebrew on the website */
  await page.selectOption('#langSelect', 'ar'); await page.waitForTimeout(600);
  await page.fill('#authName', 'lincoln'); await page.fill('#authPassword', 'wrongpass99'); await page.click('#authSubmit');
  await page.waitForTimeout(700);
  const wrongNote = await page.locator('#authNote').innerText();
  ok(wrongNote.includes(ar['error.passwordWrong'] || '') || /[\u0600-\u06FF]/.test(wrongNote), 'website wrong password shows Arabic text');
  ok(!/password\.wrong/.test(wrongNote), 'website wrong password does not show a raw code');
  await page.click('#tabRegister'); await page.fill('#authName', 'lincoln'); await page.fill('#authPassword', 'caravan123'); await page.click('#authSubmit');
  await page.waitForTimeout(700);
  const takenNote = await page.locator('#authNote').innerText();
  ok(/[\u0600-\u06FF]/.test(takenNote), 'website taken name shows Arabic text');
  await page.selectOption('#langSelect', 'he'); await page.waitForTimeout(600);
  await page.click('#tabRegister'); await page.fill('#authName', 'lincoln'); await page.fill('#authPassword', 'caravan123'); await page.click('#authSubmit');
  await page.waitForTimeout(700);
  ok(/[\u0590-\u05FF]/.test(await page.locator('#authNote').innerText()), 'website taken name shows Hebrew text');
  await page.selectOption('#langSelect', 'en'); await page.waitForTimeout(600);

  /* register u1 on the website */
  const u1 = 'r10a' + tag;
  await page.click('#tabRegister'); await page.fill('#authName', u1); await page.fill('#authPassword', 'caravan123'); await page.click('#authSubmit');
  await page.waitForSelector('#profilePanel:not([hidden])');
  await page.waitForTimeout(500);
  const t1 = await page.evaluate(() => localStorage.getItem('oasis.session'));
  ok(!!t1, 'website registers a new player');

  /* profile: avatar, bio, library, friends, reviews */
  await page.locator('#profilePanel').scrollIntoViewIfNeeded();
  await page.setInputFiles('#avatarFile', { name: 'avatar.png', mimeType: 'image/png', buffer: PNG });
  await page.waitForSelector('#profileAvatar img');
  await page.waitForTimeout(500);
  ok((await page.locator('#profileAvatar img').getAttribute('src') || '').startsWith('data:image/'), 'website profile avatar uploads and shows');
  await page.fill('#profileBio', 'Round ten bio from the website');
  await page.click('#saveProfile'); await page.waitForTimeout(500);
  ok((await page.locator('#profileNote').innerText()).length > 0, 'website profile bio saves with a note');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(700);
  ok((await page.locator('#profileBio').inputValue()) === 'Round ten bio from the website', 'website bio stays after reload');
  ok(await page.locator('#profileAvatar img').count() === 1, 'website avatar stays after reload');

  /* library */
  await page.locator('#store').scrollIntoViewIfNeeded();
  await page.locator('#storeGrid .game-card:has-text("SuperTuxKart")').first().click();
  await page.waitForSelector('#gameDialog[open]');
  await page.locator('#dlgAddNote button').click(); await page.waitForTimeout(500);
  await page.locator('#dlgClose').click();
  ok((await page.locator('#profileLibrary').innerText()).includes('SuperTuxKart'), 'website profile library shows the added game');

  /* friends: search, add, remove, add again */
  await page.locator('#profilePanel').scrollIntoViewIfNeeded();
  await page.fill('#friendSearch', u2); await page.waitForTimeout(700);
  const addBtn = page.locator('#friendResults button').first();
  ok(await addBtn.count() === 1, 'website friend search finds another player');
  await addBtn.click(); await page.waitForTimeout(600);
  ok((await page.locator('#profileFriends').innerText()).includes(u2), 'website adds a friend');
  await page.locator('#profileFriends button').first().click(); await page.waitForTimeout(600);
  ok(!(await page.locator('#profileFriends').innerText()).includes(u2), 'website removes a friend');
  await page.fill('#friendSearch', u2); await page.waitForTimeout(700);
  await page.locator('#friendResults button').first().click(); await page.waitForTimeout(600);
  ok((await page.locator('#profileFriends').innerText()).includes(u2), 'website adds the friend again');

  /* review: write, helpful, edit, delete */
  await page.locator('#store').scrollIntoViewIfNeeded();
  await page.locator('#storeGrid .game-card:has-text("SuperTuxKart")').first().click();
  await page.waitForSelector('#gameDialog[open]');
  await page.fill('#reviewText', 'Round ten review from the website');
  await page.selectOption('#reviewStars', '4');
  await page.click('#reviewForm button[type="submit"]'); await page.waitForTimeout(700);
  ok((await page.locator('#dlgReviews').innerText()).includes('Round ten review from the website'), 'website writes a review on the real server');
  ok((await page.locator('#profileReviews').innerText()).includes('Round ten review from the website'), 'website profile lists my review');
  const revs = await api('GET', '/api/oasis/games/store-supertuxkart/reviews');
  const myRev = revs.data.reviews.find(r => r.by === u1);
  ok(!!myRev, 'review is on the server');
  await api('POST', `/api/oasis/reviews/${myRev.id}/helpful`, {}, t2);
  await page.locator('#dlgClose').click();
  await page.locator('#storeGrid .game-card:has-text("SuperTuxKart")').first().click();
  await page.waitForSelector('#gameDialog[open]'); await page.waitForTimeout(600);
  ok((await page.locator('#dlgReviews').innerText()).includes('1'), 'website review shows a helpful count');
  await page.locator('#dlgReviews button:has-text("Edit")').first().click(); await page.waitForTimeout(400);
  ok((await page.locator('#reviewText').inputValue()) === 'Round ten review from the website', 'website edit fills the review form');
  await page.fill('#reviewText', 'Round ten review edited on the website');
  await page.click('#reviewForm button[type="submit"]'); await page.waitForTimeout(700);
  ok((await page.locator('#dlgReviews').innerText()).includes('Round ten review edited on the website'), 'website edits the review');
  ok((await page.locator('#dlgReviews').innerText()).includes('edited') || (await page.locator('#dlgReviews').innerText()).includes('Edited'), 'website marks the review as edited');
  await page.locator('#dlgReviews button:has-text("Delete")').first().click(); await page.waitForTimeout(700);
  ok(!(await page.locator('#dlgReviews').innerText()).includes('Round ten review edited on the website'), 'website deletes the review');

  /* discussion: post, report by three players, hidden for a guest, owner-only hide */
  await page.fill('#postText', 'Round ten discussion post from the website');
  await page.click('#postForm button[type="submit"]'); await page.waitForTimeout(700);
  ok((await page.locator('#dlgPosts').innerText()).includes('Round ten discussion post from the website'), 'website posts in the discussion');
  const posts = await api('GET', '/api/oasis/games/store-supertuxkart/posts');
  const myPost = posts.data.posts.find(p => p.by === u1 && p.text.includes('Round ten discussion post'));
  ok(!!myPost, 'discussion post is on the server');
  ok((await api('POST', `/api/oasis/posts/${myPost.id}/hide`, {}, t2)).status === 403, 'non-owner cannot hide another player post');
  ok((await api('POST', `/api/oasis/posts/${myPost.id}/hide`, {}, ownerTok)).status === 200, 'owner can hide any post');
  await page.locator('#dlgClose').click();
  const guestCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const gp = await guestCtx.newPage();
  await gp.goto(base + '/', { waitUntil: 'networkidle' }); await gp.waitForTimeout(500);
  await gp.locator('#store').scrollIntoViewIfNeeded();
  await gp.locator('#storeGrid .game-card:has-text("SuperTuxKart")').first().click();
  await gp.waitForSelector('#gameDialog[open]'); await gp.waitForTimeout(700);
  ok(!(await gp.locator('#dlgPosts').innerText()).includes('Round ten discussion post from the website'), 'hidden post is not shown to guests');
  await guestCtx.close();

  /* review report/hide after three different players */
  const r2 = await api('POST', '/api/oasis/games/store-supertuxkart/reviews', { stars: 1, text: 'Round ten reported review' }, t1);
  const rid2 = r2.data.reviews.find(r => r.by === u1).id;
  for (const tok of [t2, t3, t4]) await api('POST', `/api/oasis/reviews/${rid2}/report`, { reason: 'spam' }, tok);
  const guestRevs = await api('GET', '/api/oasis/games/store-supertuxkart/reviews');
  ok(!guestRevs.data.reviews.some(r => r.id === rid2), 'review is hidden after three different players report it');
  const ownRevs = await api('GET', '/api/oasis/games/store-supertuxkart/reviews', null, t1);
  ok(ownRevs.data.reviews.some(r => r.id === rid2 && r.hidden), 'author still sees the hidden review');
  ok((await api('GET', '/api/oasis/studio/stats', null, t1)).status === 403, 'admin stats are owner-only');
  ok((await api('GET', '/api/oasis/studio/stats', null, ownerTok)).status === 200, 'owner can open admin stats');
  await api('DELETE', `/api/oasis/reviews/${rid2}`, null, t1);

  /* profile screenshot desktop */
  await page.locator('#profilePanel').scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
  if (OUT) await page.screenshot({ path: path.join(OUT, 'site-profile-desktop.png') });

  /* store in Arabic and Hebrew: cards, tags, search, game page */
  for (const [code, dict, storeDict] of [['ar', ar, storeAr], ['he', he, storeHe]]) {
    await page.selectOption('#langSelect', code); await page.waitForTimeout(900);
    await page.locator('#store').scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
    const grid = await page.locator('#storeGrid').innerText();
    ok(/[\u0600-\u06FF]/.test(grid) || /[\u0590-\u05FF]/.test(grid), 'website store cards are translated in ' + code);
    const filters = await page.locator('#storeFilters').innerText();
    const racing = storeDict.tags['Racing'];
    ok(filters.includes(racing), 'website store tag shelf is translated in ' + code);
    await page.fill('#storeSearch', racing); await page.waitForTimeout(500);
    ok((await page.locator('#storeGrid .game-card').count()) > 0 && (await page.locator('#storeGrid').innerText()).includes('SuperTuxKart'), 'website tag search works in ' + code);
    if (OUT) await page.screenshot({ path: path.join(OUT, 'site-store-' + code + '.png') });
    await page.locator('#storeGrid .game-card:has-text("SuperTuxKart")').first().click();
    await page.waitForSelector('#gameDialog[open]'); await page.waitForTimeout(500);
    const short = await page.locator('#dlgShort').innerText();
    ok(short === storeDict.games.supertuxkart.shortDescription, 'website game page short text is translated in ' + code);
    ok((await page.locator('#dlgDesc').innerText()) === storeDict.games.supertuxkart.description, 'website game page long text is translated in ' + code);
    ok((await page.locator('#dlgTags').innerText()).includes(racing), 'website game page tags are translated in ' + code);
    if (OUT && code === 'ar') await page.screenshot({ path: path.join(OUT, 'site-game-ar.png') });
    await page.locator('#dlgClose').click();
    await page.fill('#storeSearch', ''); await page.waitForTimeout(300);
  }
  await page.selectOption('#langSelect', 'en'); await page.waitForTimeout(700);

  /* offline error in Arabic on the website */
  const offCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const op = await offCtx.newPage();
  op.on('pageerror', e => errors.push('offline ' + e.message));
  await op.goto(base + '/', { waitUntil: 'networkidle' }); await op.waitForTimeout(400);
  await op.selectOption('#langSelect', 'ar'); await op.waitForTimeout(600);
  await op.route('**/api/oasis/signin', r => r.abort());
  await op.fill('#authName', 'lincoln'); await op.fill('#authPassword', 'caravan123'); await op.click('#authSubmit');
  await op.waitForTimeout(700);
  ok((await op.locator('#authNote').innerText()).includes(ar['error.network']), 'website offline error is in Arabic');
  if (OUT) await op.screenshot({ path: path.join(OUT, 'site-offline-ar.png') });
  await offCtx.close();

  /* phone website: sign in and profile */
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await mctx.newPage();
  mp.setDefaultTimeout(10000);
  mp.on('pageerror', e => errors.push('site phone ' + e.message));
  await mp.goto(base + '/', { waitUntil: 'networkidle' }); await mp.waitForTimeout(500);
  await mp.fill('#authName', u1); await mp.fill('#authPassword', 'caravan123'); await mp.click('#authSubmit');
  await mp.waitForSelector('#profilePanel:not([hidden])'); await mp.waitForTimeout(700);
  ok((await mp.locator('#navAccount').innerText()) === u1, 'website signs in on a phone');
  ok(await mp.locator('#profileAvatar img').count() === 1, 'phone website profile shows the avatar');
  ok((await mp.locator('#profileLibrary').innerText()).includes('SuperTuxKart'), 'phone website profile shows the library');
  ok((await mp.locator('#profileFriends').innerText()).includes(u2), 'phone website profile shows friends');
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(overflow <= 1, 'phone website profile has no sideways scroll (' + overflow + ')');
  await mp.locator('#profilePanel').scrollIntoViewIfNeeded(); await mp.waitForTimeout(400);
  if (OUT) await mp.screenshot({ path: path.join(OUT, 'site-profile-phone.png') });
  await mctx.close();

  /* phone app: sign in, Arabic/Hebrew store, Caravan detail, helpful/edit/delete, offline */
  const actx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const ap = await actx.newPage();
  ap.setDefaultTimeout(10000);
  ap.on('pageerror', e => errors.push('pwa ' + e.message));
  ap.on('dialog', d => d.accept());
  await ap.goto(base + '/app/', { waitUntil: 'networkidle' }); await ap.waitForTimeout(600);
  await ap.click('#openAuth'); await ap.fill('#authName', u1); await ap.fill('#authPass', 'caravan123'); await ap.click('#authGo');
  await ap.waitForSelector('#auth[hidden]', { state: 'attached' }); await ap.waitForTimeout(900);
  ok((await ap.locator('#openAuth').innerText()) === u1, 'phone app signs in on a phone');
  await ap.selectOption('#langSelect', 'he'); await ap.waitForTimeout(900);
  await ap.click('.tabs button[data-tab="store"]'); await ap.waitForTimeout(700);
  const pwaStore = await ap.locator('#view').innerText();
  ok(/[\u0590-\u05FF]/.test(pwaStore), 'phone app store cards are translated in Hebrew');
  ok(pwaStore.includes(storeHe.games.jerusalem.shortDescription.slice(0, 18)), 'phone app Caravan card uses Hebrew text');
  if (OUT) await ap.screenshot({ path: path.join(OUT, 'pwa-store-he.png'), fullPage: true });
  await ap.locator('.cover-card:has-text("Road to Jerusalem")').first().click(); await ap.waitForTimeout(800);
  const detail = await ap.locator('#detailBody').innerText();
  ok(detail.includes(storeHe.games.jerusalem.description.slice(0, 24)), 'phone app Caravan game page uses Hebrew description');
  await ap.click('#closeDetail'); await ap.waitForTimeout(300);
  await ap.selectOption('#langSelect', 'ar'); await ap.waitForTimeout(900);
  await ap.click('.tabs button[data-tab="store"]'); await ap.waitForTimeout(700);
  const pwaAr = await ap.locator('#view').innerText();
  ok(/[\u0600-\u06FF]/.test(pwaAr), 'phone app store cards are translated in Arabic');
  const pwaSearch = ap.locator('#view input[type="search"]');
  await pwaSearch.fill(storeAr.tags['Racing']); await ap.waitForTimeout(500);
  ok((await ap.locator('#view').innerText()).includes('SuperTuxKart'), 'phone app tag search works in Arabic');
  await pwaSearch.fill(''); await ap.waitForTimeout(400);
  await ap.locator('.cover-card:has-text("SuperTuxKart")').first().click(); await ap.waitForTimeout(800);
  ok((await ap.locator('#detailBody').innerText()).includes(storeAr.games.supertuxkart.shortDescription.slice(0, 18)), 'phone app game page uses Arabic short text');
  ok((await ap.locator('#detailBody').innerText()).includes(storeAr.games.supertuxkart.description.slice(0, 28)), 'phone app game page uses Arabic long text');
  if (OUT) await ap.screenshot({ path: path.join(OUT, 'pwa-game-ar.png'), fullPage: true });
  await ap.click('#closeDetail'); await ap.waitForTimeout(300);

  /* phone app discussion: post, reply, report */
  await ap.selectOption('#langSelect', 'en'); await ap.waitForTimeout(900);
  await ap.click('.tabs button[data-tab="store"]'); await ap.waitForTimeout(700);
  await ap.locator('.cover-card:has-text("SuperTuxKart")').first().click(); await ap.waitForTimeout(900);
  const discBox = ap.locator('#detailBody form textarea').last();
  await discBox.fill('Round eleven phone discussion post');
  await ap.locator('#detailBody form').last().locator('button[type="submit"]').click(); await ap.waitForTimeout(900);
  ok((await ap.locator('#detailBody').innerText()).includes('Round eleven phone discussion post'), 'phone app posts in the discussion');
  const postNode = ap.locator('#detailBody .review', { hasText: 'Round eleven phone discussion post' }).first();
  await postNode.locator('button:has-text("Reply")').click(); await ap.waitForTimeout(300);
  await discBox.fill('Round eleven phone reply');
  await ap.locator('#detailBody form').last().locator('button[type="submit"]').click(); await ap.waitForTimeout(900);
  ok((await ap.locator('#detailBody').innerText()).includes('Round eleven phone reply'), 'phone app replies in the discussion');
  await ap.click('#closeDetail'); await ap.waitForTimeout(300);
  await actx.close();
  const ap2ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const ap2 = await ap2ctx.newPage();
  ap2.setDefaultTimeout(10000);
  ap2.on('pageerror', e => errors.push('pwa report ' + e.message));
  ap2.on('dialog', d => d.accept('spam'));
  await ap2.goto(base + '/app/', { waitUntil: 'networkidle' }); await ap2.waitForTimeout(600);
  await ap2.click('#openAuth'); await ap2.fill('#authName', u2); await ap2.fill('#authPass', 'caravan123'); await ap2.click('#authGo');
  await ap2.waitForSelector('#auth[hidden]', { state: 'attached' }); await ap2.waitForTimeout(900);
  await ap2.click('.tabs button[data-tab="store"]'); await ap2.waitForTimeout(700);
  await ap2.locator('.cover-card:has-text("SuperTuxKart")').first().click(); await ap2.waitForTimeout(900);
  await ap2.locator('#detailBody .review', { hasText: 'Round eleven phone discussion post' }).first().locator('button:has-text("Report")').click();
  await ap2.waitForTimeout(700);
  ok((await ap2.locator('#toast').innerText()).length > 0 || (await ap2.locator('#detailBody').innerText()).includes('Report'), 'phone app reports a discussion post');
  await ap2ctx.close();

  /* phone app offline error in Arabic */
  const aoff = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const aop = await aoff.newPage();
  aop.on('pageerror', e => errors.push('pwa offline ' + e.message));
  await aop.goto(base + '/app/', { waitUntil: 'networkidle' }); await aop.waitForTimeout(500);
  await aop.selectOption('#langSelect', 'ar'); await aop.waitForTimeout(700);
  await aop.click('#openAuth'); await aop.waitForTimeout(300);
  await aop.route('**/api/oasis/signin', r => r.abort());
  await aop.fill('#authName', 'lincoln'); await aop.fill('#authPass', 'caravan123'); await aop.click('#authGo');
  await aop.waitForTimeout(700);
  ok((await aop.locator('#authNote').innerText()).includes(ar['error.network']), 'phone app offline error is in Arabic');
  await aoff.close();

  await ctx.close();
  console.log('round 10 site check. problems:', problems.length, 'page errors:', errors.length ? errors : 'none');
  await browser.close();
  process.exit(problems.length || errors.length ? 1 : 0);
})().catch(e => { console.error('ROUND 10 SITE CHECK FAIL', e.message); process.exit(1); });
