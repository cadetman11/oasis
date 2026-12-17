'use strict';
/* Round 12: full new-player journey against a fresh real Oasis server and a clean data folder.
   Starts its own server, then drives the website, another player and the phone app.
   node tests/ui/e2e-journey.js [out-dir] */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('/tmp/tools/node_modules/playwright');
const ROOT = path.resolve(__dirname, '..', '..');
const OUT = process.argv[2] || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const PORT = 8896;
const base = 'http://127.0.0.1:' + PORT;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK3Q6wAAAABJRU5ErkJggg==', 'base64');

(async () => {
  const dataDir = fs.mkdtempSync('/tmp/oasis-e2e-');
  const srv = spawn(process.execPath, ['server/server.js'], {
    cwd: ROOT,
    env: { ...process.env, OASIS_DATA: dataDir, OASIS_SITE: path.join(ROOT, 'site'), OASIS_STORE: path.join(ROOT, 'store'), PORT: String(PORT) },
    stdio: 'ignore',
  });
  const started = Date.now();
  let up = false;
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(base + '/healthz'); if (r.ok) { up = true; break; } } catch { /* waiting */ }
    await new Promise(r => setTimeout(r, 100));
  }
  console.log('server fresh start ms', Date.now() - started, 'data', dataDir);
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
  const tag = Math.random().toString(36).slice(2, 6);
  const name1 = 'e2e' + tag, name2 = 'e2e2' + tag, name3 = 'e2e3' + tag, name4 = 'e2e4' + tag;
  try {
    if (!up) throw new Error('server did not start');
    const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const p1 = await ctx1.newPage();
    p1.setDefaultTimeout(10000);
    p1.on('pageerror', e => errors.push('site ' + e.message));
    p1.on('dialog', d => d.accept('spam'));

    /* 1. open the website as a brand new visitor */
    await p1.goto(base + '/', { waitUntil: 'networkidle' }); await p1.waitForTimeout(400);
    ok((await p1.title()).includes('Oasis'), 'website opens on a clean server');
    ok(await p1.locator('#storeGrid .game-card').count() >= 20, 'store shows all 20 games');

    /* 2. register a new account */
    await p1.click('#tabRegister'); await p1.fill('#authName', name1); await p1.fill('#authPassword', 'caravan123');
    await p1.click('#authSubmit'); await p1.waitForSelector('#profilePanel:not([hidden])'); await p1.waitForTimeout(600);
    ok((await p1.locator('#navAccount').innerText()) === name1, 'new account registers on the website');
    const regMe = await api('GET', '/api/oasis/me', null, await p1.evaluate(() => localStorage.getItem('oasis.session')));
    ok(regMe.status === 200 && regMe.data.account.name === name1, 'server has the new account');

    /* 3. browse the store, search and open a game page */
    await p1.locator('#store').scrollIntoViewIfNeeded(); await p1.waitForTimeout(350);
    await p1.fill('#storeSearch', 'SuperTuxKart'); await p1.waitForTimeout(450);
    ok((await p1.locator('#storeGrid').innerText()).includes('SuperTuxKart'), 'store search finds SuperTuxKart');
    await p1.fill('#storeSearch', ''); await p1.waitForTimeout(300);
    await p1.locator('#storeGrid .game-card:has-text("SuperTuxKart")').first().click();
    await p1.waitForSelector('#gameDialog[open]'); await p1.waitForTimeout(600);
    const shortText = await p1.locator('#dlgShort').innerText();
    const longText = await p1.locator('#dlgDesc').innerText();
    ok(shortText.length > 10 && longText.length > 80, 'game page shows short and long text');
    ok((await p1.locator('#dlgDownloads').innerText()).length > 10, 'game page shows download links');

    /* 4. post a review and edit it */
    await p1.fill('#reviewText', 'E2E review from a new player');
    await p1.selectOption('#reviewStars', '4');
    await p1.click('#reviewForm button[type="submit"]'); await p1.waitForTimeout(800);
    let dlgReviews = await p1.locator('#dlgReviews').innerText();
    ok(dlgReviews.includes('E2E review from a new player') && dlgReviews.includes('(you)'), 'new player posts a review');
    await p1.locator('#dlgReviews button:has-text("Edit")').first().click(); await p1.waitForTimeout(350);
    ok((await p1.locator('#reviewText').inputValue()) === 'E2E review from a new player', 'Edit fills the review form');
    await p1.fill('#reviewText', 'E2E review edited after a second look');
    await p1.click('#reviewForm button[type="submit"]'); await p1.waitForTimeout(800);
    dlgReviews = await p1.locator('#dlgReviews').innerText();
    ok(dlgReviews.includes('E2E review edited after a second look') && /edited/i.test(dlgReviews), 'the review edits and is marked edited');
    const revs = await api('GET', '/api/oasis/games/store-supertuxkart/reviews');
    const myRev = revs.data.reviews.find(r => r.by === name1);
    ok(revs.data.count === 1 && myRev && myRev.edited === true, 'server keeps one edited review');

    /* 5. second player signs in and marks the review helpful */
    const reg2 = await api('POST', '/api/oasis/register', { name: name2, password: 'caravan123' });
    ok(reg2.status === 200, 'second player registers');
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const p2 = await ctx2.newPage();
    p2.setDefaultTimeout(10000);
    p2.on('pageerror', e => errors.push('site2 ' + e.message));
    p2.on('dialog', d => d.accept('spam'));
    await p2.goto(base + '/', { waitUntil: 'networkidle' }); await p2.waitForTimeout(400);
    await p2.fill('#authName', name2); await p2.fill('#authPassword', 'caravan123'); await p2.click('#authSubmit');
    await p2.waitForSelector('#profilePanel:not([hidden])'); await p2.waitForTimeout(600);
    ok((await p2.locator('#navAccount').innerText()) === name2, 'second player signs in on the website');
    await p2.locator('#store').scrollIntoViewIfNeeded(); await p2.waitForTimeout(350);
    await p2.locator('#storeGrid .game-card:has-text("SuperTuxKart")').first().click();
    await p2.waitForSelector('#gameDialog[open]'); await p2.waitForTimeout(700);
    const p2Rev = p2.locator('#dlgReviews li', { hasText: 'E2E review edited after a second look' });
    ok(await p2Rev.count() === 1, 'second player sees the edited review');
    await p2Rev.locator('button:has-text("Helpful")').click(); await p2.waitForTimeout(800);
    const revs2 = await api('GET', '/api/oasis/games/store-supertuxkart/reviews', null, reg2.data.session);
    const helped = revs2.data.reviews.find(r => r.by === name1);
    ok(helped.helpfulCount === 1 && helped.helped === true, 'second player marks the review helpful');
    ok((await p2Rev.innerText()).includes('Helpful (1)'), 'page shows the helpful count');

    /* 6. first player starts a discussion; second player reports the post */
    await p1.fill('#postText', 'E2E discussion post from a new player');
    await p1.click('#postForm button[type="submit"]'); await p1.waitForTimeout(800);
    ok((await p1.locator('#dlgPosts').innerText()).includes('E2E discussion post from a new player'), 'new player starts a discussion');
    await p2.locator('#dlgClose').click(); await p2.waitForTimeout(250);
    await p2.locator('#storeGrid .game-card:has-text("SuperTuxKart")').first().click();
    await p2.waitForSelector('#gameDialog[open]'); await p2.waitForTimeout(700);
    const postLi = p2.locator('#dlgPosts li', { hasText: 'E2E discussion post from a new player' });
    ok(await postLi.count() === 1, 'second player sees the discussion post');
    await postLi.locator('button:has-text("Report")').click(); await p2.waitForTimeout(700);
    ok((await p2.locator('#postNote').innerText()).length > 0, 'second player reports the post');
    const posts = await api('GET', '/api/oasis/games/store-supertuxkart/posts');
    const myPost = posts.data.posts.find(p => p.text.includes('E2E discussion post from a new player'));
    ok(!!myPost, 'discussion post is stored on the server');
    const t3 = (await api('POST', '/api/oasis/register', { name: name3, password: 'caravan123' })).data.session;
    const t4 = (await api('POST', '/api/oasis/register', { name: name4, password: 'caravan123' })).data.session;
    await api('POST', `/api/oasis/posts/${myPost.id}/report`, { reason: 'spam' }, t3);
    await api('POST', `/api/oasis/posts/${myPost.id}/report`, { reason: 'spam' }, t4);
    const guestPosts = await api('GET', '/api/oasis/games/store-supertuxkart/posts');
    ok(!guestPosts.data.posts.some(p => p.id === myPost.id), 'post hides after three different players report it');
    const posts2 = await api('GET', '/api/oasis/games/store-supertuxkart/posts', null, await p1.evaluate(() => localStorage.getItem('oasis.session')));
    ok(posts2.data.posts.some(p => p.id === myPost.id && p.mine), 'author still sees the hidden post');
    await p1.locator('#dlgClose').click(); await p1.waitForTimeout(250);

    /* 7. add a game to the library */
    await p1.locator('#storeGrid .game-card:has-text("SuperTuxKart")').first().click();
    await p1.waitForSelector('#gameDialog[open]'); await p1.waitForTimeout(600);
    await p1.locator('#dlgAddNote button').click(); await p1.waitForTimeout(700);
    ok((await p1.locator('#dlgAddNote').innerText()).toLowerCase().includes('remove'), 'game adds to the account library');
    await p1.locator('#dlgClose').click(); await p1.waitForTimeout(250);
    ok((await p1.locator('#profileLibrary').innerText()).includes('SuperTuxKart'), 'profile shows the library game');

    /* 8. search for a player and add a friend */
    await p1.locator('#profilePanel').scrollIntoViewIfNeeded(); await p1.waitForTimeout(350);
    await p1.fill('#friendSearch', name2); await p1.waitForTimeout(850);
    ok(await p1.locator('#friendResults button').count() === 1, 'player search finds the second player');
    await p1.locator('#friendResults button').first().click(); await p1.waitForTimeout(700);
    ok((await p1.locator('#profileFriends').innerText()).includes(name2), 'new player adds a friend');
    ok((await p1.locator('#friendNote').innerText()).length > 0, 'friend add shows a note');

    /* 9. upload an avatar and save a bio */
    await p1.setInputFiles('#avatarFile', { name: 'avatar.png', mimeType: 'image/png', buffer: PNG });
    await p1.waitForSelector('#profileAvatar img'); await p1.waitForTimeout(600);
    ok((await p1.locator('#profileAvatar img').getAttribute('src') || '').startsWith('data:image/'), 'profile avatar uploads and shows');
    await p1.fill('#profileBio', 'New player bio from the E2E journey');
    await p1.click('#saveProfile'); await p1.waitForTimeout(600);
    ok((await p1.locator('#profileBio').inputValue()) === 'New player bio from the E2E journey', 'profile bio saves');
    if (OUT) await p1.screenshot({ path: path.join(OUT, 'e2e-profile.png') });

    /* 10. change language to Arabic and back to English */
    await p1.selectOption('#langSelect', 'ar'); await p1.waitForTimeout(1000);
    ok((await p1.locator('html').getAttribute('lang')) === 'ar' && (await p1.locator('html').getAttribute('dir')) === 'rtl', 'website switches to Arabic right-to-left');
    const gridAr = await p1.locator('#storeGrid').innerText();
    ok(/[\u0600-\u06FF]/.test(gridAr), 'Arabic store loads after the language change');
    if (OUT) await p1.screenshot({ path: path.join(OUT, 'e2e-arabic.png') });
    await p1.selectOption('#langSelect', 'en'); await p1.waitForTimeout(1000);
    ok((await p1.locator('html').getAttribute('lang')) === 'en' && (await p1.locator('html').getAttribute('dir')) === 'ltr', 'website switches back to English left-to-right');
    ok((await p1.locator('#storeGrid').innerText()).includes('SuperTuxKart') && !/[\u0600-\u06FF]/.test(await p1.locator('#storeGrid').innerText()), 'English store returns');

    /* 11. sign in on the phone app with the same account */
    const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const mp = await mctx.newPage();
    mp.setDefaultTimeout(10000);
    mp.on('pageerror', e => errors.push('pwa ' + e.message));
    await mp.goto(base + '/app/', { waitUntil: 'networkidle' }); await mp.waitForTimeout(600);
    await mp.click('#openAuth'); await mp.fill('#authName', name1); await mp.fill('#authPass', 'caravan123'); await mp.click('#authGo');
    await mp.waitForSelector('#auth[hidden]', { state: 'attached' }); await mp.waitForTimeout(1100);
    ok((await mp.locator('#openAuth').innerText()) === name1, 'phone app signs in with the website account');
    ok((await mp.locator('#view').innerText()).includes('SuperTuxKart'), 'phone app shows the library added on the website');
    await mp.click('.tabs button[data-tab="store"]'); await mp.waitForTimeout(700);
    ok(await mp.locator('.cover-card').count() >= 20, 'phone app browses the store');
    await mp.locator('.cover-card:has-text("SuperTuxKart")').first().click(); await mp.waitForTimeout(900);
    const detail = await mp.locator('#detailBody').innerText();
    ok(detail.includes('E2E review edited after a second look') && detail.includes('Helpful (1)'), 'phone app shows the edited review and helpful count');
    ok(detail.includes('E2E discussion post from a new player'), 'phone app shows the discussion post for its author');
    const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(overflow <= 1, 'phone app has no sideways scroll (' + overflow + ')');
    if (OUT) await mp.screenshot({ path: path.join(OUT, 'e2e-phone-game.png'), fullPage: true });
    await mp.click('#closeDetail'); await mp.waitForTimeout(300);
    await mp.click('.tabs button[data-tab="profile"]'); await mp.waitForTimeout(600);
    ok((await mp.locator('#view textarea').inputValue()) === 'New player bio from the E2E journey', 'phone app profile has the bio saved on the website');
    ok(await mp.locator('#view img.avatar, #view .avatar img').count() >= 1, 'phone app profile shows the avatar');
    await mctx.close();
    await ctx2.close(); await ctx1.close();
  } finally {
    await browser.close();
    srv.kill();
    try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  console.log('E2E journey. problems:', problems.length, 'page errors:', errors.length ? errors : 'none');
  process.exit(problems.length || errors.length ? 1 : 0);
})().catch(e => { console.error('E2E JOURNEY FAIL', e); process.exit(1); });
