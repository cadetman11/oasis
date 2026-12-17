'use strict';
/* Screenshots the Oasis Admin Mac app UI in a headless browser, with a mock of the Electron bridge.
   node tests/ui/admin-shot.js [outDir] [playwrightPath] */
const http = require('http');
const fs = require('fs');
const path = require('path');
const out = process.argv[2] || '/tmp/admin-shots';
const pw = process.argv[3] || '/tmp/tools/node_modules/playwright';
const { chromium } = require(pw);
const root = path.join(__dirname, '..', '..', 'admin', 'ui');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(root, rel === '/' ? 'index.html' : rel);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const mockStats = {
  ok: true,
  totals: { accounts: 37, downloads: 14820, uploads: 4, reports: 2 },
  accounts: [
    { name: 'lincoln', createdAt: 1730000000, owner: true, playtime: 128400, friends: 6 },
    { name: 'miriam', createdAt: 1763100000, owner: false, playtime: 48200, friends: 3 },
    { name: 'yusuf', createdAt: 1762500000, owner: false, playtime: 24900, friends: 4 },
    { name: 'sara', createdAt: 1761900000, owner: false, playtime: 9300, friends: 1 },
    { name: 'tariq', createdAt: 1761000000, owner: false, playtime: 31200, friends: 2 },
    { name: 'noor', createdAt: 1759800000, owner: false, playtime: 600, friends: 0 },
    { name: 'dawud', createdAt: 1758000000, owner: false, playtime: 7200, friends: 1 },
    { name: 'hana', createdAt: 1755000000, owner: false, playtime: 1800, friends: 0 },
  ],
  store: [
    { id: 'super-tux-kart', name: 'SuperTuxKart', downloads: 4210, platforms: { mac: 1120, win: 2280, linux: 620, web: 190 }, reviews: 14 },
    { id: '0-a-d', name: '0 A.D.', downloads: 3380, platforms: { mac: 940, win: 1760, linux: 540, web: 140 }, reviews: 11 },
    { id: 'openra', name: 'OpenRA', downloads: 2210, platforms: { mac: 510, win: 1280, linux: 360, web: 60 }, reviews: 8 },
    { id: 'openrct2', name: 'OpenRCT2', downloads: 1180, platforms: { mac: 330, win: 640, linux: 180, web: 30 }, reviews: 5 },
    { id: 'hedgewars', name: 'Hedgewars', downloads: 860, platforms: { mac: 210, win: 430, linux: 190, web: 30 }, reviews: 4 },
    { id: 'warzone-2100', name: 'Warzone 2100', downloads: 620, platforms: { mac: 120, win: 380, linux: 110, web: 10 }, reviews: 3 },
    { id: 'teeworlds', name: 'Teeworlds', downloads: 410, platforms: { mac: 90, win: 240, linux: 70, web: 10 }, reviews: 2 },
    { id: 'endless-sky', name: 'Endless Sky', downloads: 380, platforms: { mac: 110, win: 210, linux: 60, web: 0 }, reviews: 2 },
  ],
  uploads: [
    { id: 'u-a1b2c3d4e5f6', kind: 'launcher-build', title: 'Oasis 3.0.0 for macOS, Windows and Linux', version: '3.0.0', platform: 'all', game: 'Oasis', url: 'https://github.com/cadetman11/oasis/releases/tag/v3.0.0', notes: 'Espresso and gold design, big picture mode, quick search, new settings sections.', by: 'lincoln', at: 1763800000, published: true },
    { id: 'u-112233aabbcc', kind: 'store-game', title: 'SuperTuxKart update', version: '1.5', platform: 'all', game: 'SuperTuxKart', url: 'https://github.com/supertuxkart/stk-code/releases', notes: 'New macOS build link and credits.', by: 'lincoln', at: 1763400000, published: true },
    { id: 'u-445566ddeeff', kind: 'site-update', title: 'Website store redesign', version: '2026.12', platform: 'all', game: 'Oasis', url: 'https://caravan-game.onrender.com/', notes: 'Store cards now show platform marks and a short note.', by: 'lincoln', at: 1763000000, published: true },
    { id: 'u-778899001122', kind: 'game-art', title: 'Age of Sail banner draft', version: '1', platform: 'all', game: 'Age of Sail', url: '', notes: 'Not ready to show yet.', by: 'lincoln', at: 1762600000, published: false },
  ],
  reports: [
    { id: 'r-1', gameId: 'openra', item: 'review by guest22', by: 'miriam', reason: 'Spam link in the review text.', at: 1763700000 },
    { id: 'r-2', gameId: 'hedgewars', item: 'review by tariq', by: 'sara', reason: 'Rude words.', at: 1763300000 },
  ],
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 780 } });
  await ctx.addInitScript(stats => {
    let state = stats;
    window.oasisAdmin = {
      config: async () => ({ server: 'https://caravan-game.onrender.com', name: 'lincoln' }),
      saveConfig: async v => ({ server: v.server, name: v.name }),
      openExternal: async () => ({ ok: true }),
      api: async req => {
        if (req.route === '/api/oasis/signin') return req.body && req.body.password === 'caravan123' ? { ok: true, session: 'mock-session', name: 'lincoln' } : { ok: false, error: 'Wrong name or password.' };
        if (req.route === '/api/oasis/studio/stats') return state;
        if (req.route === '/api/oasis/studio/uploads' && req.method === 'POST') {
          const u = Object.assign({ id: 'u-' + Math.random().toString(16).slice(2, 14).padEnd(12, '0'), by: 'lincoln', at: Math.floor(Date.now() / 1000) }, req.body);
          state = Object.assign({}, state, { uploads: [u, ...state.uploads] });
          return { ok: true, upload: u };
        }
        if (req.method === 'DELETE') { state = Object.assign({}, state, { uploads: state.uploads.filter(u => !req.route.endsWith(u.id)) }); return { ok: true }; }
        return { ok: false, error: 'Unknown route' };
      },
    };
  }, mockStats);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('admin ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('admin console ' + m.text().slice(0, 150)); });
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(out, 'admin-login.png') });
  await page.fill('#name', 'lincoln'); await page.fill('#password', 'caravan123');
  await page.click('#loginButton');
  await page.waitForSelector('#shell:not([hidden])');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, 'admin-overview.png') });
  await page.click('#tabs button[data-tab="accounts"]'); await page.waitForTimeout(300);
  await page.fill('#fAccountsQ', 'a'); await page.waitForTimeout(200);
  await page.selectOption('#fAccountsRole', 'player'); await page.selectOption('#fAccountsSort', 'playtime'); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(out, 'admin-accounts.png') });
  await page.click('#tabs button[data-tab="downloads"]'); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'admin-downloads.png') });
  await page.selectOption('#fDownloadsPlat', 'linux'); await page.fill('#fDownloadsQ', 'tux'); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(out, 'admin-downloads-filtered.png') });
  await page.click('#tabs button[data-tab="uploads"]'); await page.waitForTimeout(300);
  await page.selectOption('#fUploadsKind', 'launcher-build'); await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(out, 'admin-uploads.png') });
  await page.click('#tabs button[data-tab="reports"]'); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'admin-reports.png') });
  console.log('admin errors:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
  server.close();
})().catch(e => { console.error('ADMIN SHOOT FAIL', e.message); process.exit(1); });
