'use strict';
/* Visual check of the overlay page with headless Chromium and a mock of the overlay bridge.
   Run: node tests/ui/overlay-shot.js <path-to-playwright> <out-dir>
   Serves the repo on 8892 and screenshots every overlay panel. */
const fs = require('fs');
const path = require('path');
const http = require('http');
const REPO = path.resolve(__dirname, '..', '..');
const pw = require(process.argv[2] || 'playwright');
const OUT = process.argv[3] || '/tmp/overlay-shots';
fs.mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
  const file = path.resolve(REPO, rel);
  if (!file.startsWith(REPO) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const mock = `
(() => {
  const state = {
    account: { name: 'lincoln' },
    people: [{ name: 'maria', online: true }, { name: 'tom', online: false }, { name: 'yusuf', online: true }],
    overlay: { enabled: true, safeMode: true, open: true, shortcutOk: true, shortcut: 'CommandOrControl+Shift+O' },
  };
  let saved = '';
  window.oasisOverlay = {
    watch: cb => { window.__watch = cb; },
    do: async (what, d = {}) => {
      if (what === 'state') return state;
      if (what === 'noteLoad') return { text: 'Remember: buy arrows in the market before the long ride.' };
      if (what === 'noteSave') { saved = d.text; return { ok: true }; }
      if (what === 'friends') return { people: state.people };
      if (what === 'chat') return { messages: [{ text: 'Ready for a race?', mine: false }, { text: 'Yes, give me 5 minutes.', mine: true }, { text: 'I will open a room on the desert track.', mine: false }] };
      if (what === 'sendMessage') return { ok: true };
      if (what === 'achievements') return { playtime: { jerusalem: 4320, 'age-of-sail': 0 }, unlocked: { jerusalem: ['pilgrim', 'knight'] } };
      if (what === 'hide') return {};
      return {};
    },
  };
})();`;

(async () => {
  await new Promise(r => server.listen(8892, '127.0.0.1', r));
  const browser = await pw.chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 980, height: 640 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', e => { errors.push('PAGEERROR ' + e.message); console.log('PAGEERROR', e.message); });
  page.on('console', m => { if (m.type() === 'error') { errors.push('CONSOLE ' + m.text().slice(0, 200)); console.log('CONSOLE', m.text().slice(0, 300)); } });
  await page.addInitScript({ content: mock });
  await page.goto('http://127.0.0.1:8892/app/ui/overlay.html');
  await page.waitForTimeout(600);
  console.log('shot', '01-overlay-browser.png'); await page.screenshot({ path: path.join(OUT, '01-overlay-browser.png') });
  console.log('BROWSER url:', await page.locator('#urlInput').inputValue(), 'toolbar buttons:', await page.locator('#urlForm button').count());
  await page.click('#tabs button[data-tab="achievements"]'); await page.waitForTimeout(500);
  console.log('ACH rows:', await page.locator('#achievements .row').count(), 'unlocked:', await page.locator('#achievements .row .done').count());
  console.log('shot', '02-overlay-achievements.png'); await page.screenshot({ path: path.join(OUT, '02-overlay-achievements.png') });
  await page.click('#tabs button[data-tab="notes"]'); await page.waitForTimeout(400);
  console.log('NOTE loaded:', JSON.stringify(await page.locator('#note').inputValue()));
  await page.fill('#note', 'Remember: buy arrows in the market before the long ride. Also find the blacksmith.');
  await page.waitForTimeout(700);
  console.log('NOTE state:', await page.locator('#noteState').innerText());
  console.log('shot', '03-overlay-notepad.png'); await page.screenshot({ path: path.join(OUT, '03-overlay-notepad.png') });
  await page.click('#tabs button[data-tab="fps"]'); await page.waitForTimeout(1300);
  console.log('FPS shown:', await page.locator('#fpsBig').innerText());
  console.log('shot', '04-overlay-fps.png'); await page.screenshot({ path: path.join(OUT, '04-overlay-fps.png') });
  await page.click('#tabs button[data-tab="friends"]'); await page.waitForTimeout(500);
  console.log('FRIENDS listed:', await page.locator('#friendList li').count());
  await page.click('#friendList li button >> nth=0'); await page.waitForTimeout(500);
  console.log('CHAT messages:', await page.locator('#chatMsgs li').count(), 'head:', await page.locator('#chatHead').innerText());
  console.log('shot', '05-overlay-friends-chat.png'); await page.screenshot({ path: path.join(OUT, '05-overlay-friends-chat.png') });
  await page.fill('#chatInput', 'See you there!'); await page.click('#chatForm button'); await page.waitForTimeout(400);
  console.log('CHAT input cleared:', (await page.locator('#chatInput').inputValue()) === '');
  // narrow window
  await page.setViewportSize({ width: 680, height: 520 }); await page.waitForTimeout(400);
  console.log('shot', '06-overlay-narrow.png'); await page.screenshot({ path: path.join(OUT, '06-overlay-narrow.png') });
  console.log('overlay screens done. errors:', errors.length ? errors : 'none');
  await browser.close(); server.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('OVERLAY SHOT FAIL', e); process.exit(1); });
