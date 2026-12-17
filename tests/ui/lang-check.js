'use strict';
/* Checks all 11 launcher languages for cut-off text, overflow and missing keys.
   Run: node tests/ui/lang-check.js <path-to-playwright> [out-dir]
   Screens: sign-in, Home, game page, Store, store detail, Settings. */
const fs = require('fs');
const path = require('path');
const http = require('http');
const REPO = path.resolve(__dirname, '..', '..');
const pw = require(process.argv[2] || 'playwright');
const OUT = process.argv[3] || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
  const file = path.resolve(REPO, rel);
  if (!file.startsWith(REPO) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('no'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const catalog = JSON.parse(fs.readFileSync(path.join(REPO, 'store/games.json'), 'utf8')).games;
const store = catalog.map(g => ({ ...g, art: '/store/' + g.icon, icon: '/store/' + g.icon, cover: '/store/' + g.cover, banner: '/store/' + g.banner, screenshots: g.screenshots.map(s => '/store/' + s), licenseFile: '', downloadInfo: g.downloads.linux, downloadAvailable: g.downloads.linux.status === 'verified', inLibrary: false, downloadState: '', description: g.description, shortDescription: g.shortDescription, blurb: g.shortDescription }));
const studio = [
  { id: 'jerusalem', kind: 'web', name: 'Road to Jerusalem', flagship: true, studio: 'Caravan Games', blurb: 'A 3D sword-fighting adventure around Jerusalem, about 1170. Errands, a long story, houses to buy, and quests with friends.', description: 'Ride into the Holy Land of about 1170. Road to Jerusalem is a 3D open-world adventure: take errands from the people of the city, fight with sword and shield, follow a long story, buy a house, and join quests with friends. It runs on Three.js, downloads once, then plays offline.', tags: ['Adventure', 'Open World', 'Sword Fighting', 'Story', 'Free'], builtIn: true, added: true, installed: true, art: 'art/jerusalem.svg', cover: 'art/covers/jerusalem.svg', banner: 'art/banners/jerusalem.svg', size: 0, controllerSupport: 'partial', steamDeck: 'unknown', seconds: 4320, lastPlayed: 1797000000, source: 'oasis' },
  { id: 'age-of-sail', kind: 'upcoming', name: 'Age of Sail', flagship: true, studio: 'Caravan Games', blurb: 'Command a tall ship on the golden seas of the age of sail. The next flagship from Caravan Games.', description: 'The next flagship title from Caravan Games. Take command of a tall ship, read the wind, run out the guns and make your name on the trade routes of the age of sail. In development — follow it here and in the Oasis store for the first build.', tags: ['Naval', 'Adventure', 'Open World', 'In development'], builtIn: true, added: true, installed: false, art: 'art/age-of-sail.svg', cover: 'art/covers/age-of-sail.svg', banner: 'art/banners/age-of-sail.svg', size: 0, controllerSupport: 'unknown', steamDeck: 'unknown', seconds: 0, source: 'oasis' },
];
const storeGames = ['store-supertuxkart', 'store-openttd', 'store-0ad'].map(id => { const g = store.find(x => x.id === id); return { ...g, kind: 'store', name: g.name, blurb: g.shortDescription, builtIn: false, added: true, installed: id === 'store-openttd', source: 'oasis', downloadState: id === 'store-openttd' ? 'installed' : 'added', run: id === 'store-openttd' ? { type: 'run' } : null, seconds: id === 'store-openttd' ? 5400 : 0, lastPlayed: 1797000000, size: 1000 }; });
const langs = ['en', 'pt', 'ar', 'he', 'es', 'ru', 'zh', 'ja', 'it', 'mc', 'de'];
const strings = {}; for (const c of langs) strings[c] = JSON.parse(fs.readFileSync(path.join(REPO, 'app/ui/i18n', c + '.json'), 'utf8'));
const storeLoc = {}; for (const c of langs) storeLoc[c] = JSON.parse(fs.readFileSync(path.join(REPO, 'store/i18n', c + '.json'), 'utf8'));

const mock = `
(() => {
  const store = ${JSON.stringify(store)};
  const studio = ${JSON.stringify(studio)};
  const storeGames = ${JSON.stringify(storeGames)};
  const strings = ${JSON.stringify(strings)};
  const storeLoc = ${JSON.stringify(storeLoc)};
  const localizeOne = (g, loc) => {
    const key = g.slug || String(g.id).replace(/^store-/, '');
    const tr = (loc.games && loc.games[key]) || {};
    return { ...g, blurb: tr.shortDescription || g.blurb, shortDescription: tr.shortDescription || g.shortDescription, description: tr.description || g.description, tags: (g.tags || []).map(x => (loc.tags && loc.tags[x]) || x), tagKeys: g.tags || [] };
  };
  const localizedGames = lang => {
    const loc = storeLoc[lang] || storeLoc.en;
    return [...studio, ...storeGames].map(g => localizeOne(g, loc));
  };
  const localizedStore = lang => {
    const loc = storeLoc[lang] || storeLoc.en;
    return store.map(g => localizeOne(g, loc));
  };
  const reviews = { reviews: [{ id: 'r-1', by: 'maria', stars: 5, text: 'Racing with friends on the couch is the best. Works with a controller out of the box.', at: 1797000000, canHide: false }], score: 5, count: 1 };
  const posts = { posts: [{ id: 'p-1', by: 'maria', text: 'Anyone up for a race on Saturday?', at: 1797000000, parent: null, canHide: false }] };
  let st = {
    account: { name: 'lincoln', face: '', bio: 'Making games at Caravan Games.', background: 'dome', equipped: { jerusalem: 'knight' }, unlocked: { jerusalem: ['pilgrim', 'knight'] }, owner: true },
    version: '3.0.0', update: { version: '', busy: false }, server: { address: 'https://caravan-game.onrender.com', defaultAddress: 'https://caravan-game.onrender.com', custom: false, publicDefault: true }, release: { version: '3.1.0', name: 'Oasis by Caravan Games 3.1.0', notes: ['Real release notes from GitHub.','- Website and phone app in 11 languages.'].join(String.fromCharCode(10)), url: 'https://github.com/cadetman11/oasis/releases/tag/v3.1.0', publishedAt: '2026-12-18T05:00:00Z', asset: { name: 'Oasis-Linux.zip', size: 119550227, verified: true } }, releaseDownload: { busy: false, path: '', bytes: 0, verified: '', error: '' }, online: true, offlineMode: false, owner: true, system: 'linux', platform: 'linux',
    note: '', people: [{ name: 'maria', avatar: '', online: true }], found: null, chatWith: '', chat: null,
    games: [...studio, ...storeGames], store, downloads: [{ id: 'store-0ad', gameId: 'store-0ad', name: '0 A.D.', state: 'downloading', received: 148000000, total: 420000000, speed: 5242880, error: '', kind: 'dmg', addedAt: Date.now() - 60000 }], speedLimitKB: 0,
    settings: { language: 'en', systemLanguage: 'en', offline: false, overlay: false, overlaySafe: true, biometricEnabled: false, biometricConfirm: false, welcomeDone: true, guest: false, installDir: '', defaultGamesDir: '/home/lincoln/.local/share/oasis/games' }, changelog: [],
    biometric: { available: true, label: 'Fingerprint', enabled: false, confirm: false, remember: '' }, overlay: { enabled: false, safeMode: true, open: false, shortcut: 'CommandOrControl+Shift+O' },
    keyboard: { layout: 'us', label: 'us', source: 'Linux' }, scan: null, scanning: false, whatsNew: [], patches: { jerusalem: [{ type: 'install', version: '1.4.2', notes: 'Downloaded the full game.', at: 1796900000 }] }, logs: { file: '/tmp/oasis.log' },
  };
  const stateOut = (extra = {}) => ({ ...st, ...extra });
  window.oasis = {
    i18n: async code => strings[code] || strings.en,
    copy: async () => true,
    watch: () => {},
    do: async (what, d = {}) => {
      if (what === 'state') return stateOut();
      if (what === 'signIn') { st = { ...st, account: { name: 'lincoln', face: '', bio: 'Making games at Caravan Games.', background: 'dome', equipped: { jerusalem: 'knight' }, unlocked: { jerusalem: ['pilgrim', 'knight'] }, owner: true }, games: localizedGames(st.settings.language) }; return stateOut(); }
      if (what === 'signOut') { st = { ...st, account: null, games: [] }; return stateOut(); }
      if (what === 'getReviews') return stateOut(reviews);
      if (what === 'getPosts') return stateOut(posts);
      if (what === 'testServer') {
        const a = String(d.address || '').trim();
        if (!a || !(a.startsWith('http://') || a.startsWith('https://'))) return { ok: false, status: 'wrong', messageKey: 'settings.serverInvalid' };
        if (a.includes('onrender.com')) return { ok: false, status: 'wrong', notDeployed: true, messageKey: 'settings.serverNotDeployed' };
        if (a.includes('offline')) return { ok: false, status: 'offline', messageKey: 'settings.serverOffline' };
        return { ok: true, status: 'connected', address: a };
      }
      if (what === 'setServer') {
        const a = String(d.address || '').trim();
        if (a && !(a.startsWith('http://') || a.startsWith('https://'))) return { errorKey: 'settings.serverInvalid' };
        const next = a || st.server.defaultAddress;
        const changed = next !== st.server.address;
        st.server = { ...st.server, address: next, custom: next !== st.server.defaultAddress };
        return { ok: true, address: next, changed };
      }
      if (what === 'updateSettings') { const patch = { ...d }; delete patch.id; delete patch.password; st.settings = { ...st.settings, ...patch }; st.games = localizedGames(st.settings.language); st.store = localizedStore(st.settings.language); return stateOut(); }
      if (what === 'storage') { const dir = st.settings.installDir || '/home/lincoln/.local/share/oasis/games'; return { total: 6322000000, games: [ { id: 'jerusalem', name: 'Road to Jerusalem', kind: 'web', bytes: 842000000, note: '', folder: dir + '/jerusalem' }, { id: 'store-openttd', name: 'OpenTTD', kind: 'store', bytes: 1280000000, note: '', folder: dir + '/store-openttd' }, { id: 'store-0ad', name: '0 A.D.', kind: 'store', bytes: 4200000000, note: '', folder: dir + '/store-0ad' }, { id: 'store-xonotic', name: 'Xonotic', kind: 'store', bytes: null, note: 'flatpak', folder: '' } ], folder: dir, defaultFolder: '/home/lincoln/.local/share/oasis/games', custom: !!st.settings.installDir }; }
      if (what === 'updatesList') return { games: [ { id: 'jerusalem', name: 'Road to Jerusalem', kind: 'web', have: '1.4.2', latest: '1.5.0' }, { id: 'store-0ad', name: '0 A.D.', kind: 'store', have: '0 A.D. 0.0.26 (64-bit)', latest: '0 A.D. 0.27 (64-bit)' } ] };
      if (what === 'chooseInstallDir') { st.settings = { ...st.settings, installDir: '/home/lincoln/Games/Oasis' }; return { dir: st.settings.installDir }; }
      if (what === 'log') return stateOut({ log: 'log' });
      return stateOut({ said: '' });
    },
  };
})();`;

const check = () => {
  const out = [];
  const vw = window.innerWidth;
  if (document.documentElement.scrollWidth > vw + 1) out.push('PAGE scrollWidth ' + document.documentElement.scrollWidth + ' > ' + vw);
  const sel = 'button, a, .badge, .chip, h1, h2, h3, p, label, .navbtn, .tile, .panel, .listrow, .dljob, .empty-text, .small, b, span, select, input, .setsec';
  for (const el of document.querySelectorAll(sel)) {
    if (!el.offsetParent && el.tagName !== 'BODY') continue;
    if (el.closest('.rowrail')) continue;   // horizontal shelf: cards scroll inside it on purpose
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.right > vw + 1 || r.left < -1) { out.push('OUT ' + el.tagName + '.' + String(el.className).slice(0, 30) + ' ' + Math.round(r.left) + '..' + Math.round(r.right)); continue; }
    const cs = getComputedStyle(el);
    if (cs.textOverflow === 'ellipsis') continue;
    if (el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll') {
      out.push('CLIP ' + el.tagName + '.' + String(el.className).slice(0, 30) + ' ' + el.scrollWidth + '>' + el.clientWidth + ' "' + String(el.textContent || '').trim().slice(0, 40) + '"');
    }
  }
  const txt = document.body.innerText;
  const raw = (txt.match(/\b[a-z]+\.[a-zA-Z][a-zA-Z.]+\b/g) || []).filter(k => !/\.(com|org|net|io|games|dev|app|edu|gov|co|uk|de|fr|png|svg|json|js|css|html|md|zip|exe|dmg|txt|log|sh)\b/.test(k));
  return { out: out.slice(0, 14), raw: [...new Set(raw)].slice(0, 14) };
};

(async () => {
  await new Promise(r => server.listen(8891, '127.0.0.1', r));
  const browser = await pw.chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.addInitScript({ content: mock });
  await page.goto('http://127.0.0.1:8891/app/ui/index.html');
  await page.waitForSelector('#shell:not([hidden])');
  await page.waitForTimeout(500);
  let problems = 0;
  const report = (lang, screen, res) => {
    const bad = res.out.length + res.raw.length;
    if (bad) { problems += bad; console.log('  ' + lang + ' ' + screen + ': ' + [...res.out, ...res.raw.map(k => 'RAWKEY ' + k)].join(' | ')); }
  };
  for (const code of langs) {
    await page.click('.navbtn >> nth=8'); await page.waitForTimeout(250);
    await page.selectOption('#setLang', code); await page.waitForTimeout(650);
    report(code, 'settings', await page.evaluate(check));
    if (OUT) await page.screenshot({ path: path.join(OUT, code + '-settings.png') });
    await page.click('.navbtn >> nth=4'); await page.waitForTimeout(550);
    report(code, 'updates', await page.evaluate(check));
    if (OUT) await page.screenshot({ path: path.join(OUT, code + '-updates.png') });
    await page.click('.navbtn >> nth=5'); await page.waitForTimeout(650);
    report(code, 'storage', await page.evaluate(check));
    if (OUT) await page.screenshot({ path: path.join(OUT, code + '-storage.png') });
    await page.click('.navbtn >> nth=0'); await page.waitForTimeout(400);
    report(code, 'home', await page.evaluate(check));
    if (OUT) await page.screenshot({ path: path.join(OUT, code + '-home.png') });
    await page.click('.flagship-card >> nth=0'); await page.waitForTimeout(400);
    report(code, 'game', await page.evaluate(check));
    if (code === 'ar' || code === 'he') {
      const want = storeLoc[code].games.jerusalem.description.slice(0, 22);
      const got = await page.locator('#view').innerText();
      if (!got.includes(want)) { problems++; console.log('  ' + code + ' game: Caravan description is not translated'); }
    }
    if (OUT) await page.screenshot({ path: path.join(OUT, code + '-game.png') });
    await page.click('.backbtn'); await page.waitForTimeout(300);
    await page.click('.navbtn >> nth=1'); await page.waitForTimeout(400);
    report(code, 'store', await page.evaluate(check));
    if (code === 'ar' || code === 'he') {
      const want = storeLoc[code].games.supertuxkart.shortDescription.slice(0, 22);
      const got = await page.locator('#view').innerText();
      if (!got.includes(want)) { problems++; console.log('  ' + code + ' store: short description is not translated'); }
      const tag = storeLoc[code].tags['Racing'];
      await page.fill('#storeSearch', tag); await page.waitForTimeout(450);
      const res = await page.locator('#view').innerText();
      if (!res.includes('SuperTuxKart')) { problems++; console.log('  ' + code + ' store: tag search failed for ' + tag); }
      report(code, 'store-tag-search', await page.evaluate(check));
      if (OUT) await page.screenshot({ path: path.join(OUT, code + '-store-tag-search.png') });
      await page.fill('#storeSearch', ''); await page.waitForTimeout(350);
    }
    if (OUT) await page.screenshot({ path: path.join(OUT, code + '-store.png') });
    await page.click('.tile >> nth=0'); await page.waitForTimeout(450);
    report(code, 'store-detail', await page.evaluate(check));
    if (code === 'ar' || code === 'he') {
      const want = storeLoc[code].games.supertuxkart.shortDescription.slice(0, 22);
      const got = await page.locator('#view').innerText();
      if (!got.includes(want)) { problems++; console.log('  ' + code + ' store-detail: short description is not translated'); }
    }
    if (OUT) await page.screenshot({ path: path.join(OUT, code + '-store-detail.png') });
    await page.click('.navbtn >> nth=8'); await page.waitForTimeout(300);
    await page.click('button:has-text("' + (strings[code]['settings.signOut'] || 'Sign out') + '")'); await page.waitForTimeout(400);
    await page.selectOption('#doorLang', code); await page.waitForTimeout(650);
    report(code, 'signin', await page.evaluate(check));
    if (OUT) await page.screenshot({ path: path.join(OUT, code + '-signin.png') });
    await page.fill('#name', 'lincoln'); await page.fill('#password', 'caravan123'); await page.click('#signButton');
    await page.waitForSelector('#shell:not([hidden])'); await page.waitForTimeout(350);
  }
  console.log('languages checked:', langs.length, 'problems:', problems, 'page errors:', errors.length ? errors : 'none');
  await browser.close(); server.close();
  process.exit(problems || errors.length ? 1 : 0);
})().catch(e => { console.error('LANG CHECK FAIL', e); process.exit(1); });
