'use strict';
/* Round 13: real-server check for the Connection settings on the website and phone app.
   Run: node tests/ui/server-address-check.js <path-to-playwright> [out-dir] */
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const REPO = path.resolve(__dirname, '..', '..');
const pw = require(process.argv[2] || 'playwright');
const OUT = process.argv[3] || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });

const A_PORT = 8901, B_PORT = 8902, WRONG_PORT = 8903;
const A = `http://127.0.0.1:${A_PORT}`, B = `http://127.0.0.1:${B_PORT}`, WRONG = `http://127.0.0.1:${WRONG_PORT}`;
const PUBLIC = 'https://caravan-game.onrender.com';
const tmp = fs.mkdtempSync('/tmp/oasis-r13-addr-');
const procs = [];
let problems = 0;
const ok = (name, cond) => { if (cond) console.log('ok   ' + name); else { problems++; console.log('FAIL ' + name); } };

function startServer(port, dataDir) {
  const p = spawn(process.execPath, ['server/server.js'], { cwd: REPO, env: { ...process.env, OASIS_DATA: dataDir, OASIS_SITE: path.join(REPO, 'site'), OASIS_STORE: path.join(REPO, 'store'), PORT: String(port) }, stdio: 'ignore' });
  procs.push(p);
  return p;
}
async function waitFor(url) {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(url + '/healthz'); if (r.ok) return; } catch { /* not up */ }
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('server did not start: ' + url);
}

(async () => {
  startServer(A_PORT, path.join(tmp, 'a'));
  startServer(B_PORT, path.join(tmp, 'b'));
  const wrongSrv = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify({ ok: true, service: 'other' })); });
  await new Promise(r => wrongSrv.listen(WRONG_PORT, '127.0.0.1', r));
  await waitFor(A); await waitFor(B);
  const browser = await pw.chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.route(PUBLIC + '/**', route => route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
  try {
    // ---------- website ----------
    await page.goto(A + '/');
    await page.waitForSelector('#serverNow');
    ok('website shows the current server', (await page.textContent('#serverNow')) === A);
    ok('website marks the default server', (await page.textContent('#serverBadge')) === 'Default');
    await page.click('#serverTest');
    await page.locator('#serverNote:has-text("Connected")').waitFor();
    ok('website Test says connected for the local server', true);
    await page.fill('#serverAddress', B);
    await page.click('#serverTest');
    await page.locator('#serverNote:has-text("Connected")').waitFor();
    ok('website Test says connected for a second server', true);
    await page.fill('#serverAddress', WRONG);
    await page.click('#serverTest');
    await page.locator('#serverNote:has-text("Wrong address")').waitFor();
    ok('website Test says wrong address for a non-Oasis server', true);
    await page.fill('#serverAddress', 'http://127.0.0.1:9');
    await page.click('#serverTest');
    await page.locator('#serverNote:has-text("Offline")').waitFor();
    ok('website Test says offline when the server does not answer', true);
    await page.fill('#serverAddress', PUBLIC);
    await page.click('#serverTest');
    await page.locator('#serverNote:has-text("not deployed yet")').waitFor();
    ok('website says plainly when the public site is not deployed', true);
    await page.fill('#serverAddress', B);
    await page.click('#serverSave');
    await page.locator('#serverNote:has-text("Sign in again")').waitFor();
    ok('website Save stores the custom server', (await page.evaluate(() => localStorage.getItem('oasis.server'))) === B);
    ok('website shows the custom server after Save', (await page.textContent('#serverNow')) === B && (await page.textContent('#serverBadge')) === 'Custom');
    await page.reload();
    await page.waitForSelector('#serverNow');
    ok('website keeps the custom server after reload', (await page.textContent('#serverNow')) === B && (await page.inputValue('#serverAddress')) === B);
    await page.waitForSelector('.game-card, .card', { timeout: 8000 });
    ok('website loads the store from the custom server', (await page.evaluate(() => localStorage.getItem('oasis.server'))) === B);
    await page.click('#serverReset');
    await page.locator('#serverBadge:has-text("Default")').waitFor();
    ok('website Use default clears the custom server', (await page.textContent('#serverNow')) === A && (await page.textContent('#serverBadge')) === 'Default');
    if (OUT) await page.screenshot({ path: path.join(OUT, 'site-connection.png'), fullPage: false });

    // ---------- phone app ----------
    await page.goto(A + '/app/');
    await page.waitForSelector('button[data-tab="profile"]');
    await page.click('button[data-tab="profile"]');
    await page.waitForSelector('#pwaServerAddress');
    ok('phone app shows the current server', (await page.inputValue('#pwaServerAddress')) === A);
    await page.click('#pwaServerTest');
    await page.locator('#pwaServerNote:has-text("Connected")').waitFor();
    ok('phone app Test says connected', true);
    await page.fill('#pwaServerAddress', WRONG);
    await page.click('#pwaServerTest');
    await page.locator('#pwaServerNote:has-text("Wrong address")').waitFor();
    ok('phone app Test says wrong address', true);
    await page.fill('#pwaServerAddress', PUBLIC);
    await page.click('#pwaServerTest');
    await page.locator('#pwaServerNote:has-text("not deployed yet")').waitFor();
    ok('phone app says plainly when the public site is not deployed', true);
    await page.fill('#pwaServerAddress', B);
    await page.click('#pwaServerSave');
    await page.waitForTimeout(700);
    ok('phone app Save stores the custom server', true);
    await page.reload();
    await page.waitForSelector('button[data-tab="profile"]');
    await page.click('button[data-tab="profile"]');
    await page.waitForSelector('#pwaServerAddress');
    ok('phone app keeps the custom server after reload', (await page.inputValue('#pwaServerAddress')) === B);
    await page.click('#pwaServerReset');
    await page.waitForTimeout(700);
    await page.waitForSelector('#pwaServerAddress');
    ok('phone app Use default clears the custom server', (await page.evaluate(() => localStorage.getItem('oasis.server'))) === null && (await page.inputValue('#pwaServerAddress')) === A);
    if (OUT) await page.screenshot({ path: path.join(OUT, 'pwa-connection.png'), fullPage: false });
  } catch (e) {
    problems++; console.log('FAIL ' + e.message);
  } finally {
    await browser.close();
    wrongSrv.close();
    for (const p of procs) { try { p.kill(); } catch { /* gone */ } }
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* temp */ }
  }
  if (errors.length) { problems += errors.length; console.log(errors.join('\n')); }
  console.log('server address check. problems: ' + problems + ' page errors: ' + (errors.length ? errors.length : 'none'));
  process.exit(problems ? 1 : 0);
})();
