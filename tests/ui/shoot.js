'use strict';
/* Visual check of the launcher page with headless Chromium and a mock of the Electron bridge.
   Run: node tests/ui/shoot.js <path-to-playwright> <out-dir>
   Needs the repo served over http (the script starts its own static server on 8890). */
const fs = require('fs');
const path = require('path');
const http = require('http');
const REPO = path.resolve(__dirname, '..', '..');
const pw = require(process.argv[2] || 'playwright');
const OUT = process.argv[3] || '/tmp/shots';
fs.mkdirSync(OUT, { recursive: true });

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
  { id: 'jerusalem', kind: 'web', name: 'Road to Jerusalem', flagship: true, studio: 'Caravan Games', blurb: 'A 3D sword-fighting adventure around Jerusalem, about 1170. Errands, a long story, houses to buy, and quests with friends.', description: 'Ride into the Holy Land of about 1170. Road to Jerusalem is a 3D open-world adventure: take errands from the people of the city, fight with sword and shield, follow a long story, buy a house, and join quests with friends. It runs on Three.js, downloads once, then plays offline.', tags: ['Adventure', 'Open World', 'Sword Fighting', 'Story', 'Free'], builtIn: true, added: true, installed: true, art: 'art/jerusalem.svg', cover: 'art/covers/jerusalem.svg', banner: 'art/banners/jerusalem.svg', size: 0, controllerSupport: 'partial', steamDeck: 'unknown', seconds: 4320, lastPlayed: 1797000000, source: 'oasis', launches: 4, days: 3, reported: [{ id: 'first-errand', label: 'First errand', detail: 'Finished the first errand in the city', at: 1797000000000 }] },
  { id: 'age-of-sail', kind: 'upcoming', name: 'Age of Sail', flagship: true, studio: 'Caravan Games', blurb: 'Command a tall ship on the golden seas of the age of sail. The next flagship from Caravan Games.', description: 'The next flagship title from Caravan Games. Take command of a tall ship, read the wind, run out the guns and make your name on the trade routes of the age of sail. In development — follow it here and in the Oasis store for the first build.', tags: ['Naval', 'Adventure', 'Open World', 'In development'], builtIn: true, added: true, installed: false, art: 'art/age-of-sail.svg', cover: 'art/covers/age-of-sail.svg', banner: 'art/banners/age-of-sail.svg', size: 0, controllerSupport: 'unknown', steamDeck: 'unknown', seconds: 0, source: 'oasis' },
];
const storeGames = ['store-supertuxkart', 'store-openttd', 'store-0ad'].map(id => { const g = store.find(x => x.id === id); return { ...g, kind: 'store', name: g.name, blurb: g.shortDescription, builtIn: false, added: true, installed: id === 'store-openttd', source: 'oasis', downloadState: id === 'store-openttd' ? 'installed' : 'added', run: id === 'store-openttd' ? { type: 'run' } : null, seconds: id === 'store-openttd' ? 5400 : 0, lastPlayed: 1797000000, launches: id === 'store-openttd' ? 3 : 0, days: id === 'store-openttd' ? 2 : 0, reported: id === 'store-openttd' ? [{ id: 'first-profit', label: 'First profit', detail: '', at: 1797000000000 }] : [], size: id === 'store-openttd' ? 520000000 : id === 'store-supertuxkart' ? 450000000 : 190000000 }; });
const external = [
  { id: 'ext-1', kind: 'external', name: 'Counter-Strike 2', source: 'steam', appid: '730', needsSteam: true, art: '/store/art/frozen-bubble/icon.png', blurb: '', description: '', tags: ['steam'], builtIn: false, added: true, installed: true, controllerSupport: 'partial', steamDeck: 'verified', seconds: 0, sourceLabel: 'steam', size: 420000000 },
  { id: 'ext-2', kind: 'external', name: 'Celeste', source: 'itch', art: '/store/art/teeworlds/icon.png', blurb: '', description: '', tags: ['itch'], builtIn: false, added: true, installed: true, controllerSupport: 'full', steamDeck: 'playable', seconds: 0, size: 180000000 },
];
const lang = code => { try { return JSON.parse(fs.readFileSync(path.join(REPO, 'app/ui/i18n', code + '.json'), 'utf8')); } catch { return {}; } };
const strings = {}; for (const c of ['en', 'ar', 'he']) strings[c] = lang(c);
const storeLoc = {}; for (const c of ['en', 'ar', 'he']) storeLoc[c] = JSON.parse(fs.readFileSync(path.join(REPO, 'store/i18n', c + '.json'), 'utf8'));

const mock = `
(() => {
  const store = ${JSON.stringify(store)};
  const studio = ${JSON.stringify(studio)};
  const storeGames = ${JSON.stringify(storeGames)};
  const external = ${JSON.stringify(external)};
  const strings = ${JSON.stringify(strings)};
  const storeLoc = ${JSON.stringify(storeLoc)};
  const localizeOne = (g, loc) => {
    const key = g.slug || String(g.id).replace(/^store-/, '');
    const tr = (loc.games && loc.games[key]) || {};
    return { ...g, blurb: tr.shortDescription || g.blurb, shortDescription: tr.shortDescription || g.shortDescription, description: tr.description || g.description, tags: (g.tags || []).map(x => (loc.tags && loc.tags[x]) || x), tagKeys: g.tags || [] };
  };
  const localizedGames = lang => { const loc = storeLoc[lang] || storeLoc.en; return [...studio, ...storeGames, ...external].map(g => localizeOne(g, loc)); };
  const localizedStore = lang => { const loc = storeLoc[lang] || storeLoc.en; return store.map(g => localizeOne(g, loc)); };
  const reviews = { reviews: [{ id: 'r-1', by: 'maria', stars: 5, text: 'Racing with friends on the couch is the best. Works with a controller out of the box.', at: 1797000000, canHide: false }, { id: 'r-2', by: 'tom', stars: 4, text: 'Great tracks and a lot of fun. The AI is a little easy at first.', at: 1796000000, canHide: false }], score: 4.5, count: 2 };
  const posts = { posts: [{ id: 'p-1', by: 'maria', text: 'Anyone up for a race on Saturday?', at: 1797000000, parent: null, canHide: false }, { id: 'p-2', by: 'tom', text: 'I am in! Which track?', at: 1797000500, parent: 'p-1', canHide: false }] };
  const fresh = window.__fresh === true;
  let st = {
    account: null, version: '3.0.0', update: { version: '', busy: false }, server: { address: 'https://caravan-game.onrender.com', defaultAddress: 'https://caravan-game.onrender.com', custom: false, publicDefault: true }, release: { version: '3.1.0', name: 'Oasis by Caravan Games 3.1.0', notes: ['Oasis by Caravan Games 3.1.0','','## What is new','- Website and phone app in 11 languages.','- Your library on your account.','- Launcher updates from GitHub releases with a file check.'].join(String.fromCharCode(10)), url: 'https://github.com/cadetman11/oasis/releases/tag/v3.1.0', publishedAt: '2026-12-18T05:00:00Z', asset: { name: 'Oasis-Linux.zip', size: 119550227, verified: true } }, releaseDownload: { busy: false, path: '', bytes: 0, verified: '', error: '' }, online: true, offlineMode: false, owner: true, system: 'linux', platform: 'linux',
    note: '', people: [{ name: 'maria', avatar: '', online: true }, { name: 'tom', avatar: '', online: false }], found: null, chatWith: '', chat: null,
    games: [], store, downloads: [], speedLimitKB: 0,
    changelog: [{ version: '3.0.0', date: '2026-12-17', title: 'Oasis 3.0.0', changes: ['Welcome flow on first launch', 'Saved views on Home', 'Overlay panels fixed', 'Incremental game updates'] }],
    settings: { language: '', systemLanguage: 'en', offline: false, overlay: false, overlaySafe: true, biometricEnabled: false, biometricConfirm: false, welcomeDone: !fresh, guest: false, installDir: '', defaultGamesDir: '/home/lincoln/.local/share/oasis/games' },
    biometric: { available: true, label: 'Fingerprint', enabled: false, confirm: false, remember: '' }, overlay: { enabled: false, safeMode: true, open: false, shortcutOk: true, shortcut: 'CommandOrControl+Shift+O' },
    keyboard: { layout: 'us', label: 'us', source: 'Linux' }, scan: null, scanning: false, whatsNew: [], patches: { jerusalem: [{ type: 'install', version: '1.4.2', notes: 'Downloaded the full game.', at: 1796900000 }, { type: 'update', version: '1.4.2', notes: 'Updated to 1.4.2: 12 files changed.', at: 1796950000 }] }, logs: { file: '/tmp/oasis.log' },
  };
  const jobs = [
    { id: 'store-0ad', gameId: 'store-0ad', name: '0 A.D.', state: 'downloading', received: 148000000, total: 420000000, speed: 5242880, error: '', kind: 'dmg', addedAt: Date.now() - 60000 },
    { id: 'store-widelands', gameId: 'store-widelands', name: 'Widelands', state: 'paused', received: 22000000, total: 180000000, speed: 0, error: '', kind: 'appimage', addedAt: Date.now() - 30000 },
    { id: 'store-xonotic', gameId: 'store-xonotic', name: 'Xonotic', state: 'queued', received: 0, total: 0, speed: 0, error: '', kind: 'zip', addedAt: Date.now() },
  ];
  let emptyRev = false;
  const stateOut = (extra = {}) => ({ ...st, ...extra });
  window.oasis = {
    i18n: async code => strings[code] || strings.en,
    copy: async () => true,
    watch: () => {},
    do: async (what, d = {}) => {
      if (what === 'state') return stateOut();
      if (what === 'signIn') {
        if (d.password === 'wrong') return stateOut({ error: 'That password is not right.' });
        if (d.name === 'offline') return stateOut({ error: 'No connection to the Oasis server. It can take a minute to wake up; try again.' });
        st = { ...st, account: { name: 'lincoln', face: '', bio: 'Making games at Caravan Games.', background: 'dome', equipped: { jerusalem: 'knight' }, unlocked: { jerusalem: ['pilgrim', 'knight'], 'age-of-sail': [], 'store-openttd': ['explorer'] }, owner: true }, games: [...studio, ...storeGames, ...external], downloads: jobs };
        return stateOut();
      }
      if (what === 'edgeCases') {
        const longName = 'The Extraordinarily Long Adventure of the Desert Caravan and the Golden Lantern of Jerusalem';
        const longDesc = 'A very long description of a game with many words. '.repeat(30) + 'SupercalifragilisticexpialidociousWithoutAnySpacesAtAllToCheckWrapping.';
        st.games = [
          ...studio,
          { id: 'ext-long', kind: 'external', name: longName, source: 'standalone', art: 'art/other.svg', blurb: longDesc.slice(0, 200), description: longDesc, tags: ['Adventure', 'AReallyLongTagWithoutSpacesToCheckWrapping'], builtIn: false, added: true, installed: true, controllerSupport: 'full', steamDeck: 'verified', seconds: 0, size: 1000 },
          { ...storeGames[0], downloadState: 'error', downloadError: 'The download finished, but installing failed. Try again.', installed: false, run: null },
        ];
        st.store = st.store.map((g, i) => i === 0 ? { ...g, name: longName, shortDescription: longDesc.slice(0, 160), developer: 'A Studio With A Very Long Name That Keeps Going And Going' } : g);
        st.downloads = [
          { id: 'store-xonotic', gameId: 'store-xonotic', name: longName, state: 'error', received: 1200000, total: 5000000, speed: 0, error: 'No connection to the download server. Check your internet and try again.', kind: 'zip', addedAt: Date.now() },
          { id: 'store-widelands', gameId: 'store-widelands', name: 'Widelands', state: 'paused', received: 22000000, total: 180000000, speed: 0, error: '', kind: 'appimage', addedAt: Date.now() - 30000 },
        ];
        st.scan = { results: Array.from({ length: 12 }, (_, i) => ({ id: 'ext-s' + i, name: 'Installed Game With A Fairly Long Name ' + (i + 1), source: ['steam', 'gog', 'itch', 'standalone'][i % 4], needsSteam: i % 4 === 0, art: '/store/art/supertuxkart/icon.png' })) };
        return stateOut();
      }
      if (what === 'signOut') { st = { ...st, account: null, games: [] }; return stateOut(); }
      if (what === 'freshAccount') { st = { ...st, account: { name: 'lincoln', face: '', bio: '', background: 'dome', equipped: {}, unlocked: {}, owner: false }, games: [...studio.map(g => ({ ...g, installed: false, seconds: 0, lastPlayed: 0 })), ...storeGames.map(g => ({ ...g, installed: false, added: false, downloadState: '', run: null, seconds: 0 }))], downloads: [] }; return stateOut(); }
      if (what === 'downloadPauseAll') { jobs.forEach(j => { if (['downloading', 'queued'].includes(j.state)) j.state = 'paused'; }); st.downloads = jobs.map(j => ({ ...j })); return stateOut(); }
      if (what === 'downloadResumeAll') { jobs.forEach(j => { if (j.state === 'paused') j.state = 'queued'; }); st.downloads = jobs.map(j => ({ ...j })); return stateOut(); }
      if (what === 'downloadsClear') { for (let i = jobs.length - 1; i >= 0; i--) if (['done', 'error'].includes(jobs[i].state)) jobs.splice(i, 1); st.downloads = jobs.map(j => ({ ...j })); return stateOut(); }
      if (what === 'manyGames') {
        const names = ['Desert', 'Harbor', 'Sky', 'Night', 'Gold'];
        st.games = Array.from({ length: 200 }, (_, i) => ({ id: 'many-' + i, kind: i % 3 === 0 ? 'store' : i % 3 === 1 ? 'external' : 'program', name: 'Game Title ' + String(i + 1).padStart(3, '0') + ' — ' + names[i % 5], developer: 'Studio ' + ((i % 9) + 1), art: store[i % 20].cover, cover: store[i % 20].cover, blurb: '', description: '', tags: ['Adventure'], builtIn: false, added: true, installed: i % 4 === 0, controllerSupport: i % 2 ? 'full' : 'none', steamDeck: 'unknown', seconds: (i * 137) % 9000, lastPlayed: 1797000000 - i * 1000, size: 1000000 * (i + 1), source: 'steam', downloadState: '' }));
        return stateOut();
      }
      if (what === 'queueJobs') {
        jobs.length = 0;
        jobs.push(
          { id: 'store-0ad', gameId: 'store-0ad', name: '0 A.D.', state: 'downloading', received: 148000000, total: 420000000, speed: 5242880, error: '', kind: 'dmg', addedAt: Date.now() - 60000 },
          { id: 'store-widelands', gameId: 'store-widelands', name: 'Widelands', state: 'queued', received: 22000000, total: 180000000, speed: 0, error: '', kind: 'appimage', addedAt: Date.now() - 30000 },
          { id: 'store-xonotic', gameId: 'store-xonotic', name: 'Xonotic', state: 'queued', received: 0, total: 0, speed: 0, error: '', kind: 'zip', addedAt: Date.now() },
          { id: 'store-teeworlds', gameId: 'store-teeworlds', name: 'Teeworlds', state: 'done', received: 100, total: 100, speed: 0, error: '', kind: 'zip', addedAt: Date.now() - 90000 });
        st.downloads = jobs.map(j => ({ ...j })); return stateOut();
      }
      if (what === 'getReviews') return stateOut(emptyRev ? { reviews: [], score: 0, count: 0 } : reviews);
      if (what === 'emptyReviews') { emptyRev = true; return stateOut(); }
      if (what === 'emptyAll') { st = { ...st, downloads: [], people: [], found: null, games: studio }; return stateOut(); }
      if (what === 'getPosts') return stateOut(posts);
      if (what === 'storeAdd') { st.store = st.store.map(g => g.id === d.id ? { ...g, inLibrary: true } : g); return stateOut({ said: 'Added to your library.' }); }
      if (what === 'storeInstall') return stateOut({ said: 'The download is in the queue.' });
      if (what === 'scan') { st.scan = { results: [{ id: 'ext-a', name: 'SuperTuxKart', source: 'standalone', needsSteam: false, art: '/store/art/supertuxkart/icon.png' }, { id: 'ext-b', name: 'Endless Sky', source: 'steam', needsSteam: true, appid: '404410', art: '/store/art/endless-sky/icon.png' }, { id: 'ext-c', name: 'Veloren', source: 'itch', art: '/store/art/veloren/icon.png' }] }; return stateOut({ said: 'Scan finished.' }); }
      if (what === 'addFound') { const add = d.ids === 'all' ? st.scan.results : st.scan.results.filter(r => d.ids.includes(r.id)); st.games = [...st.games, ...add.map(r => ({ id: r.id, kind: 'external', name: r.name, source: r.source, art: r.art, installed: true, added: true, controllerSupport: 'unknown', steamDeck: 'unknown', tags: [r.source], blurb: '', description: '', builtIn: false }))]; return stateOut({ said: add.length + ' games added to your library.' }); }
      if (what === 'storage') { const dir = st.settings.installDir || '/home/lincoln/.local/share/oasis/games'; return { total: 6322000000, games: [ { id: 'jerusalem', name: 'Road to Jerusalem', kind: 'web', bytes: 842000000, note: '', folder: dir + '/jerusalem' }, { id: 'store-openttd', name: 'OpenTTD', kind: 'store', bytes: 1280000000, note: '', folder: dir + '/store-openttd' }, { id: 'store-0ad', name: '0 A.D.', kind: 'store', bytes: 4200000000, note: '', folder: dir + '/store-0ad' }, { id: 'store-xonotic', name: 'Xonotic', kind: 'store', bytes: null, note: 'flatpak', folder: '' } ], folder: dir, defaultFolder: '/home/lincoln/.local/share/oasis/games', custom: !!st.settings.installDir }; }
      if (what === 'downloadRelease') { st = { ...st, releaseDownload: { busy: false, path: '/home/lincoln/.local/share/oasis/updates/Oasis-Linux.zip', bytes: 119550227, verified: 'sha256', sha256: 'a5e82b9ee61fae42b2f3c034312a08f53d465fe48071962612b726107c7e45ef' } }; return stateOut(); }
      if (what === 'openReleaseFile') return stateOut({ note: 'Opened the update file.' });
      if (what === 'updatesList') return { games: [ { id: 'jerusalem', name: 'Road to Jerusalem', kind: 'web', have: '1.4.2', latest: '1.5.0' }, { id: 'store-0ad', name: '0 A.D.', kind: 'store', have: '0 A.D. 0.0.26 (64-bit)', latest: '0 A.D. 0.27 (64-bit)' } ] };
      if (what === 'chooseInstallDir') { st.settings = { ...st.settings, installDir: '/home/lincoln/Games/Oasis' }; return { dir: st.settings.installDir }; }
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
      if (what === 'updateSettings') { const patch = { ...d }; delete patch.id; delete patch.password; st.settings = { ...st.settings, ...patch }; if ('offline' in d) st.offlineMode = d.offline; if ('biometricConfirm' in d) st.biometric = { ...st.biometric, confirm: d.biometricConfirm }; if ('overlay' in d) st.overlay = { ...st.overlay, enabled: d.overlay }; if ('overlaySafe' in d) st.overlay = { ...st.overlay, safeMode: d.overlaySafe }; if ('speedLimitKB' in d) st.speedLimitKB = Number(d.speedLimitKB) || 0; if ('language' in d) { st.games = localizedGames(st.settings.language); st.store = localizedStore(st.settings.language); } return stateOut(); }
      if (what === 'enableBiometric') { st.biometric = { ...st.biometric, enabled: d.on }; return stateOut({ said: 'Fingerprint ' + (d.on ? 'is on.' : 'is off.') }); }
      if (what === 'setProfile') { if (d.equipped) st.account = { ...st.account, equipped: d.equipped }; if (d.background) st.account = { ...st.account, background: d.background }; if (d.bio != null) st.account = { ...st.account, bio: d.bio }; return stateOut({ said: 'Profile saved.' }); }
      if (what === 'play') return stateOut({ said: 'Starting the game.' });
      if (what === 'overlay') return stateOut({ said: 'Overlay toggled.' });
      if (what === 'log') return stateOut({ log: '[2026-12-17] Oasis by Caravan Games 3.0.0 starting' });
      if (what === 'downloadPause' || what === 'downloadResume' || what === 'downloadCancel' || what === 'downloadRemove') return stateOut();
      return stateOut({ said: '' });
    },
  };
})();`;

(async () => {
  await new Promise(r => server.listen(8890, '127.0.0.1', r));
  const browser = await pw.chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const VW = Number(process.env.SHOOT_W || 1280), VH = Number(process.env.SHOOT_H || 820);
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const step = m => console.log('STEP', m);
  const errors = [];
  page.on('pageerror', e => { errors.push('PAGEERROR ' + e.message); console.log('PAGEERROR', e.message); }); page.on('crash', () => console.log('PAGE CRASHED'));
  page.on('console', m => { if (m.type() === 'error') { errors.push('CONSOLE ' + m.text().slice(0, 200)); console.log('CONSOLE', m.text().slice(0, 300)); } });
  await page.addInitScript({ content: mock });
  const tBoot = Date.now();
  await page.goto('http://127.0.0.1:8890/app/ui/index.html');
  await page.waitForSelector('#name');
  console.log('SPEED launcher startup to door ms', Date.now() - tBoot);
  await page.waitForTimeout(700);
  console.log('shot', '01-door.png'); await page.screenshot({ path: path.join(OUT, '01-door.png') });
  const tShell = Date.now();
  await page.fill('#name', 'lincoln'); await page.fill('#password', 'caravan123'); await page.click('#signButton');
  await page.waitForSelector('#shell:not([hidden])');
  console.log('SPEED launcher sign in to home ms', Date.now() - tShell);
  await page.waitForTimeout(500);
  console.log('shot', '02-home.png'); await page.screenshot({ path: path.join(OUT, '02-home.png') });
  // Round 12 speed: store list load and store search timing
  const sp = await page.evaluate(() => {
    const nav = [...document.querySelectorAll('.navbtn')].find(b => b.textContent.includes('Store'));
    const t0 = performance.now(); nav.click();
    const storeMs = Math.round(performance.now() - t0);
    const tiles = document.querySelectorAll('.shoprow .tile').length;
    const count = document.getElementById('storeCount')?.textContent || '';
    const input = document.getElementById('storeSearch');
    const t1 = performance.now(); input.value = 'tux'; input.dispatchEvent(new Event('input', { bubbles: true }));
    const searchMs = Math.round(performance.now() - t1);
    const resultCount = document.getElementById('storeCount')?.textContent || '';
    const resultTiles = document.querySelectorAll('.shoprow .tile').length;
    input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true }));
    return { storeMs, tiles, count, searchMs, resultCount, resultTiles };
  });
  console.log('SPEED store list ms', sp.storeMs, 'tiles', sp.tiles, 'count', sp.count.trim(), ' | store search tux ms', sp.searchMs, 'count', sp.resultCount.trim(), 'tiles', sp.resultTiles);
  await page.waitForTimeout(200);
  await page.click('.navbtn:has-text("Home")'); await page.waitForTimeout(250);
  await page.click('.flagship-card'); await page.waitForTimeout(300);
  console.log('shot', '03-road-to-jerusalem.png'); await page.screenshot({ path: path.join(OUT, '03-road-to-jerusalem.png') });
  await page.click('.navbtn:has-text("Library")'); await page.waitForTimeout(300);
  console.log('shot', '04-library.png'); await page.screenshot({ path: path.join(OUT, '04-library.png') });
  await page.click('#view button:has-text("Scan this computer")'); await page.waitForTimeout(400);
  console.log('shot', '05-library-scan.png'); await page.screenshot({ path: path.join(OUT, '05-library-scan.png') });
  await page.click('button:has-text("Add all")'); await page.waitForTimeout(300);
  await page.click('.navbtn:has-text("Store")'); await page.waitForTimeout(300);
  console.log('shot', '06-store.png'); await page.screenshot({ path: path.join(OUT, '06-store.png') });
  await page.click('.tile >> nth=0'); await page.waitForTimeout(400);
  console.log('shot', '07-store-detail.png'); await page.screenshot({ path: path.join(OUT, '07-store-detail.png') });
  await page.click('.tab:has-text("Reviews")'); await page.waitForTimeout(500);
  console.log('shot', '08-store-reviews.png'); await page.screenshot({ path: path.join(OUT, '08-store-reviews.png') });
  await page.click('.tab:has-text("Discussion")'); await page.waitForTimeout(500);
  console.log('shot', '09-store-discussion.png'); await page.screenshot({ path: path.join(OUT, '09-store-discussion.png') });
  await page.click('.tab:has-text("About")'); await page.waitForTimeout(300);
  await page.click('.navbtn:has-text("Downloads")'); await page.waitForTimeout(400);
  console.log('shot', '10-downloads.png'); await page.screenshot({ path: path.join(OUT, '10-downloads.png') });
  await page.click('.navbtn:has-text("Profile")'); await page.waitForTimeout(400);
  console.log('shot', '11-profile.png'); await page.screenshot({ path: path.join(OUT, '11-profile.png'), fullPage: false });
  await page.click('.navbtn:has-text("Settings")'); await page.waitForTimeout(300);
  console.log('shot', '12-settings.png'); await page.screenshot({ path: path.join(OUT, '12-settings.png') });
  await page.selectOption('#setLang', 'ar'); await page.waitForTimeout(600);
  await page.click('.navbtn >> nth=0'); await page.waitForTimeout(500);
  console.log('shot', '13-home-arabic-rtl.png'); await page.screenshot({ path: path.join(OUT, '13-home-arabic-rtl.png') });
  await page.click('.navbtn >> nth=8'); await page.waitForTimeout(300);
  await page.selectOption('#setLang', 'en'); await page.waitForTimeout(500);
  await page.click('.navbtn >> nth=2'); await page.waitForTimeout(300);
  await page.click('.navbtn >> nth=9'); await page.waitForTimeout(500);
  console.log('shot', '14-big-picture.png'); await page.screenshot({ path: path.join(OUT, '14-big-picture.png') });
  await page.click('.bigbar > button:last-child'); await page.waitForTimeout(350);
  await page.click('.navbtn:has-text("Friends")'); await page.waitForTimeout(350);
  console.log('shot', '15-friends.png'); await page.screenshot({ path: path.join(OUT, '15-friends.png') });
  await page.click('.navbtn:has-text("Store")'); await page.waitForTimeout(300);
  await page.fill('#storeSearch', 'zzzz'); await page.waitForTimeout(300);
  console.log('shot', '16-store-empty.png'); await page.screenshot({ path: path.join(OUT, '16-store-empty.png') });
  await page.fill('#storeSearch', ''); await page.waitForTimeout(200);
  await page.click('.navbtn:has-text("Settings")'); await page.waitForTimeout(300);
  await page.selectOption('#setLang', 'he'); await page.waitForTimeout(600);
  await page.click('.navbtn >> nth=1'); await page.waitForTimeout(350);
  await page.click('.tile >> nth=0'); await page.waitForTimeout(450);
  console.log('shot', '17-store-hebrew-rtl.png'); await page.screenshot({ path: path.join(OUT, '17-store-hebrew-rtl.png') });
  await page.click('.navbtn >> nth=8'); await page.waitForTimeout(300);
  await page.selectOption('#setLang', 'en'); await page.waitForTimeout(600);
  await page.click('.navbtn >> nth=9'); await page.waitForTimeout(500);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250);
  console.log('shot', '18-big-focus.png'); await page.screenshot({ path: path.join(OUT, '18-big-focus.png') });
  // big picture: shoulder tabs, spatial focus, store detail
  await page.keyboard.press('e'); await page.waitForTimeout(450);
  await page.keyboard.press('q'); await page.waitForTimeout(500);
  console.log('shot', '19-big-home.png'); await page.screenshot({ path: path.join(OUT, '19-big-home.png') });
  await page.keyboard.press('e'); await page.waitForTimeout(500);
  console.log('shot', '20-big-library.png'); await page.screenshot({ path: path.join(OUT, '20-big-library.png') });
  await page.focus('.tile >> nth=0'); await page.waitForTimeout(150); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(450);
  console.log('shot', '21-big-library-focus.png'); await page.screenshot({ path: path.join(OUT, '21-big-library-focus.png') });
  await page.keyboard.press('e'); await page.waitForTimeout(500);
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(300);
  console.log('shot', '22-big-store.png'); await page.screenshot({ path: path.join(OUT, '22-big-store.png') });
  await page.keyboard.press('Enter'); await page.waitForTimeout(600);
  console.log('shot', '23-big-store-detail.png'); await page.screenshot({ path: path.join(OUT, '23-big-store-detail.png') });
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  // Age of Sail page
  await page.click('.hero-side.flagship-card'); await page.waitForTimeout(450);
  console.log('shot', '24-age-of-sail.png'); await page.screenshot({ path: path.join(OUT, '24-age-of-sail.png') });
  await page.click('.backbtn'); await page.waitForTimeout(350);
  // toast on add to library
  await page.click('.navbtn:has-text("Store")'); await page.waitForTimeout(350);
  await page.click('.tile >> nth=0'); await page.waitForTimeout(450);
  await page.click('button:has-text("Add to library")'); await page.waitForTimeout(400);
  console.log('shot', '26-toast.png'); await page.screenshot({ path: path.join(OUT, '26-toast.png') });
  // round 4: quick search, library sort, store tag filter, home your-games strip, settings sections, RTL dialogs
  await page.click('.navbtn:has-text("Home")'); await page.waitForTimeout(400);
  console.log('shot', '31-home-your-games.png'); await page.screenshot({ path: path.join(OUT, '31-home-your-games.png') });
  await page.keyboard.press('Control+k'); await page.waitForTimeout(450);
  await page.fill('#globalSearch', 'tux'); await page.waitForTimeout(450);
  console.log('SEARCH tux', await page.locator('#searchResults .tile').count());
  console.log('shot', '32-quick-search.png'); await page.screenshot({ path: path.join(OUT, '32-quick-search.png') });
  await page.fill('#globalSearch', 'racing'); await page.waitForTimeout(400);
  console.log('shot', '33-quick-search-tag.png'); await page.screenshot({ path: path.join(OUT, '33-quick-search-tag.png') });
  await page.fill('#globalSearch', 'zzzz'); await page.waitForTimeout(350);
  console.log('shot', '34-quick-search-empty.png'); await page.screenshot({ path: path.join(OUT, '34-quick-search-empty.png') });
  await page.click('.navbtn:has-text("Library")'); await page.waitForTimeout(400);
  await page.selectOption('#libSort', 'size'); await page.waitForTimeout(350);
  const sizeOrder = await page.locator('#view .tile b').allInnerTexts();
  console.log('SORT size', sizeOrder.join(' | '));
  console.log('shot', '35-library-sort-size.png'); await page.screenshot({ path: path.join(OUT, '35-library-sort-size.png') });
  await page.selectOption('#libSort', 'lastPlayed'); await page.waitForTimeout(300);
  console.log('SORT lastPlayed', (await page.locator('#view .tile b').allInnerTexts()).join(' | '));
  await page.selectOption('#libSort', 'playtime'); await page.waitForTimeout(300);
  console.log('SORT playtime', (await page.locator('#view .tile b').allInnerTexts()).join(' | '));
  await page.selectOption('#libSort', 'name'); await page.waitForTimeout(250);
  console.log('SORT name', (await page.locator('#view .tile b').allInnerTexts()).join(' | '));
  await page.click('.navbtn:has-text("Store")'); await page.waitForTimeout(350);
  const beforeTag = await page.locator('.tile').count();
  await page.click('.chips .chip:has-text("Racing")'); await page.waitForTimeout(400);
  const afterTag = await page.locator('.tile').count();
  console.log('TAGFILTER', beforeTag, '->', afterTag, await page.locator('#storeCount').innerText());
  console.log('shot', '36-store-tag-filtered.png'); await page.screenshot({ path: path.join(OUT, '36-store-tag-filtered.png') });
  await page.click('.chips .chip >> nth=0'); await page.waitForTimeout(250);
  await page.click('.navbtn:has-text("Settings")'); await page.waitForTimeout(450);
  console.log('shot', '37-settings-top.png'); await page.screenshot({ path: path.join(OUT, '37-settings-top.png') });
  await page.selectOption('#setSpeed', '1024'); await page.waitForTimeout(400);
  console.log('SPEED', await page.locator('#setSpeed').inputValue());
  await page.locator('.setsec').nth(3).scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  console.log('shot', '38-settings-mid.png'); await page.screenshot({ path: path.join(OUT, '38-settings-mid.png') });
  await page.selectOption('#setLang', 'mc'); await page.waitForTimeout(650);
  await page.locator('#setLang').scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  console.log('shot', '39-settings-monaco.png'); await page.screenshot({ path: path.join(OUT, '39-settings-monaco.png') });
  await page.selectOption('#setLang', 'ar'); await page.waitForTimeout(650);
  await page.evaluate(() => showLog('سجل Oasis', 'line one 123\nline two 456')); await page.waitForTimeout(350);
  console.log('shot', '40-arabic-log-dialog.png'); await page.screenshot({ path: path.join(OUT, '40-arabic-log-dialog.png') });
  await page.click('#logClose'); await page.waitForTimeout(200);
  await page.evaluate(() => { promptAsk({ title: 'أدخل الاسم', text: 'اكتب اسم اللعبة', value: 'لعبة' }); }); await page.waitForTimeout(350);
  console.log('shot', '41-arabic-prompt-dialog.png'); await page.screenshot({ path: path.join(OUT, '41-arabic-prompt-dialog.png') });
  await page.click('#promptCancel'); await page.waitForTimeout(200);
  await page.selectOption('#setLang', 'en'); await page.waitForTimeout(600);
  await page.click('.navbtn:has-text("Store")'); await page.waitForTimeout(350);
  await page.click('.tile >> nth=0'); await page.waitForTimeout(400);
  // empty reviews
  await page.evaluate(() => window.oasis.do('emptyReviews'));
  await page.click('.tab:has-text("Reviews")'); await page.waitForTimeout(550);
  console.log('shot', '27-reviews-empty.png'); await page.screenshot({ path: path.join(OUT, '27-reviews-empty.png') });
  // empty library, downloads and friends
  await page.evaluate(() => window.oasis.do('emptyAll'));
  await page.click('.navbtn:has-text("Downloads")'); await page.waitForTimeout(350);
  await page.click('#view button:has-text("Apply")'); await page.waitForTimeout(450);
  console.log('shot', '28-downloads-empty.png'); await page.screenshot({ path: path.join(OUT, '28-downloads-empty.png') });
  await page.click('.navbtn:has-text("Friends")'); await page.waitForTimeout(400);
  console.log('shot', '29-friends-empty.png'); await page.screenshot({ path: path.join(OUT, '29-friends-empty.png') });
  await page.click('.navbtn:has-text("Library")'); await page.waitForTimeout(350);
  await page.click('.chip:has-text("From Steam")'); await page.waitForTimeout(400);
  console.log('shot', '30-library-empty.png'); await page.screenshot({ path: path.join(OUT, '30-library-empty.png') });
  // round 5: edge cases, keyboard and window sizes
  await page.click('.navbtn:has-text("Settings")'); await page.waitForTimeout(300);
  await page.click('button:has-text("Sign out")'); await page.waitForTimeout(450);
  await page.fill('#name', 'lincoln'); await page.fill('#password', 'wrong'); await page.click('#signButton'); await page.waitForTimeout(450);
  console.log('shot', '42-signin-wrong-password.png'); await page.screenshot({ path: path.join(OUT, '42-signin-wrong-password.png') });
  await page.fill('#name', 'offline'); await page.fill('#password', 'whatever1'); await page.click('#signButton'); await page.waitForTimeout(450);
  console.log('shot', '43-signin-server-unreachable.png'); await page.screenshot({ path: path.join(OUT, '43-signin-server-unreachable.png') });
  await page.fill('#name', 'lincoln'); await page.fill('#password', 'caravan123'); await page.click('#signButton');
  await page.waitForSelector('#shell:not([hidden])'); await page.waitForTimeout(450);
  await page.evaluate(() => window.oasis.do('edgeCases'));
  await page.evaluate(() => { act('refresh'); }); await page.waitForTimeout(500);
  await page.click('.navbtn:has-text("Home")'); await page.waitForTimeout(400);
  console.log('shot', '44-long-names-home.png'); await page.screenshot({ path: path.join(OUT, '44-long-names-home.png') });
  await page.click('.navbtn:has-text("Library")'); await page.waitForTimeout(400);
  await page.click('.chips .chip >> nth=0'); await page.waitForTimeout(350);
  console.log('shot', '45-long-names-library.png'); await page.screenshot({ path: path.join(OUT, '45-long-names-library.png') });
  await page.click('.tile:has-text("Extraordinarily")'); await page.waitForTimeout(450);
  console.log('shot', '46-long-description-game.png'); await page.screenshot({ path: path.join(OUT, '46-long-description-game.png') });
  await page.click('.backbtn'); await page.waitForTimeout(350);
  await page.click('.navbtn:has-text("Downloads")'); await page.waitForTimeout(400);
  console.log('shot', '47-download-failed-retry.png'); await page.screenshot({ path: path.join(OUT, '47-download-failed-retry.png') });
  await page.click('.navbtn:has-text("Library")'); await page.waitForTimeout(400);
  console.log('shot', '48-scan-many-games.png'); await page.screenshot({ path: path.join(OUT, '48-scan-many-games.png') });
  await page.click('.navbtn:has-text("Store")'); await page.waitForTimeout(350);
  await page.click('.tile >> nth=0'); await page.waitForTimeout(450);
  console.log('shot', '49-store-error-state.png'); await page.screenshot({ path: path.join(OUT, '49-store-error-state.png') });
  await page.click('.backbtn'); await page.waitForTimeout(350);
  await page.focus('.tile >> nth=0'); await page.keyboard.press('Space'); await page.waitForTimeout(450);
  console.log('KEY space opens detail:', await page.locator('.detailhero').count());
  await page.locator('.shots .shotbtn >> nth=0').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(350);
  console.log('KEY enter opens screenshot dialog:', await page.evaluate(() => document.getElementById('shotDialog').open));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  console.log('KEY escape closes dialog:', !(await page.evaluate(() => document.getElementById('shotDialog').open)));
  await page.click('.backbtn'); await page.waitForTimeout(400);
  console.log('FOCUS after back:', await page.evaluate(() => document.activeElement && document.activeElement.className));
  // round 6: downloads queue controls, smart collection counts, saved views
  await page.evaluate(() => { act('queueJobs'); }); await page.waitForTimeout(400);
  await page.click('.navbtn:has-text("Downloads")'); await page.waitForTimeout(400);
  console.log('DL queue badges:', await page.locator('.badge.queuepos').allInnerTexts());
  console.log('shot', '52-downloads-queue.png'); await page.screenshot({ path: path.join(OUT, '52-downloads-queue.png') });
  await page.click('#view button:has-text("Pause all")'); await page.waitForTimeout(450);
  console.log('DL after pause all:', await page.locator('.dljob .badge').allInnerTexts());
  console.log('shot', '53-downloads-paused.png'); await page.screenshot({ path: path.join(OUT, '53-downloads-paused.png') });
  await page.click('#view button:has-text("Resume all")'); await page.waitForTimeout(450);
  console.log('DL after resume all:', await page.locator('.dljob .badge').allInnerTexts());
  console.log('shot', '54-downloads-resumed.png'); await page.screenshot({ path: path.join(OUT, '54-downloads-resumed.png') });
  await page.click('#view button:has-text("Clear finished")'); await page.waitForTimeout(400);
  console.log('DL after clear finished:', await page.locator('.dljob').count(), 'jobs');
  console.log('shot', '55-downloads-cleared.png'); await page.screenshot({ path: path.join(OUT, '55-downloads-cleared.png') });
  await page.click('.navbtn:has-text("Library")'); await page.waitForTimeout(400);
  console.log('LIB chips:', (await page.locator('.chips .chip').allInnerTexts()).slice(0, 9).join(' | '));
  console.log('shot', '56-library-counts.png'); await page.screenshot({ path: path.join(OUT, '56-library-counts.png') });
  await page.click('.navbtn:has-text("Home")'); await page.waitForTimeout(400);
  await page.locator('.views').scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  console.log('HOME views:', (await page.locator('.viewcard').allInnerTexts()).map(s => s.replace(/\n/g, ' ')).join(' | '));
  console.log('shot', '57-home-saved-views.png'); await page.screenshot({ path: path.join(OUT, '57-home-saved-views.png') });
  // round 6: first-run welcome flow, guest mode and fresh account Home
  const freshCtx = await browser.newContext({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 });
  const fp = await freshCtx.newPage(); fp.setDefaultTimeout(8000);
  fp.on('pageerror', e => { errors.push('FRESH PAGEERROR ' + e.message); console.log('FRESH PAGEERROR', e.message); });
  fp.on('console', m => { if (m.type() === 'error') { errors.push('FRESH CONSOLE ' + m.text().slice(0, 200)); console.log('FRESH CONSOLE', m.text().slice(0, 300)); } });
  await fp.addInitScript({ content: 'window.__fresh = true;' });
  await fp.addInitScript({ content: mock });
  await fp.goto('http://127.0.0.1:8890/app/ui/index.html'); await fp.waitForTimeout(800);
  console.log('WELCOME open on first run:', await fp.evaluate(() => document.getElementById('welcome').open), 'step:', await fp.locator('#welcomeStepLabel').innerText());
  console.log('shot', '60-welcome-language.png'); await fp.screenshot({ path: path.join(OUT, '60-welcome-language.png') });
  await fp.click('#welcomeNext'); await fp.waitForTimeout(350);
  console.log('shot', '61-welcome-account.png'); await fp.screenshot({ path: path.join(OUT, '61-welcome-account.png') });
  await fp.click('#welcomeNext'); await fp.waitForTimeout(350);
  console.log('shot', '62-welcome-scan.png'); await fp.screenshot({ path: path.join(OUT, '62-welcome-scan.png') });
  await fp.click('#welcomeScan'); await fp.waitForTimeout(600);
  console.log('WELCOME scan note:', await fp.locator('#welcomeScanNote').innerText());
  console.log('shot', '63-welcome-scan-done.png'); await fp.screenshot({ path: path.join(OUT, '63-welcome-scan-done.png') });
  await fp.click('#welcomeNext'); await fp.waitForTimeout(350);
  console.log('shot', '64-welcome-done.png'); await fp.screenshot({ path: path.join(OUT, '64-welcome-done.png') });
  await fp.click('#welcomeStart'); await fp.waitForTimeout(500);
  console.log('WELCOME closed after start:', !(await fp.evaluate(() => document.getElementById('welcome').open)), 'door shown:', await fp.evaluate(() => !document.getElementById('door').hidden));
  await freshCtx.close();
  // guest mode: continue offline from the welcome flow
  const gCtx = await browser.newContext({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 });
  const gp = await gCtx.newPage(); gp.setDefaultTimeout(8000);
  gp.on('pageerror', e => { errors.push('GUEST PAGEERROR ' + e.message); console.log('GUEST PAGEERROR', e.message); });
  gp.on('console', m => { if (m.type() === 'error') { errors.push('GUEST CONSOLE ' + m.text().slice(0, 200)); console.log('GUEST CONSOLE', m.text().slice(0, 300)); } });
  await gp.addInitScript({ content: 'window.__fresh = true;' });
  await gp.addInitScript({ content: mock });
  await gp.goto('http://127.0.0.1:8890/app/ui/index.html'); await gp.waitForTimeout(700);
  await gp.click('#welcomeNext'); await gp.waitForTimeout(300);
  await gp.click('#welcomeOffline'); await gp.waitForTimeout(700);
  console.log('GUEST shell shown:', await gp.evaluate(() => !document.getElementById('shell').hidden), 'me:', (await gp.locator('#me').innerText()).replace(/\n/g, ' '));
  console.log('shot', '65-guest-home.png'); await gp.screenshot({ path: path.join(OUT, '65-guest-home.png') });
  await gp.click('.navbtn:has-text("Friends")'); await gp.waitForTimeout(400);
  console.log('shot', '66-guest-friends.png'); await gp.screenshot({ path: path.join(OUT, '66-guest-friends.png') });
  await gp.click('.navbtn:has-text("Settings")'); await gp.waitForTimeout(400);
  console.log('shot', '67-guest-settings.png'); await gp.screenshot({ path: path.join(OUT, '67-guest-settings.png') });
  await gCtx.close();
  // fresh signed-in account: Home should feel alive
  const fCtx = await browser.newContext({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 });
  const ap = await fCtx.newPage(); ap.setDefaultTimeout(8000);
  ap.on('pageerror', e => { errors.push('ACCOUNT PAGEERROR ' + e.message); console.log('ACCOUNT PAGEERROR', e.message); });
  ap.on('console', m => { if (m.type() === 'error') { errors.push('ACCOUNT CONSOLE ' + m.text().slice(0, 200)); console.log('ACCOUNT CONSOLE', m.text().slice(0, 300)); } });
  await ap.addInitScript({ content: 'window.__fresh = true;' });
  await ap.addInitScript({ content: mock });
  await ap.goto('http://127.0.0.1:8890/app/ui/index.html'); await ap.waitForTimeout(700);
  await ap.click('#welcomeSkip'); await ap.waitForTimeout(400);
  console.log('WELCOME skipped -> door:', await ap.evaluate(() => !document.getElementById('door').hidden));
  await ap.fill('#name', 'lincoln'); await ap.fill('#password', 'caravan123'); await ap.click('#signButton');
  await ap.waitForSelector('#shell:not([hidden])'); await ap.waitForTimeout(400);
  await ap.evaluate(() => { act('freshAccount'); }); await ap.waitForTimeout(600);
  console.log('FRESH HOME sections:', (await ap.locator('#view h2').allInnerTexts()).join(' | '));
  console.log('shot', '68-fresh-home.png'); await ap.screenshot({ path: path.join(OUT, '68-fresh-home.png') });
  await ap.locator('.whatsnew').scrollIntoViewIfNeeded(); await ap.waitForTimeout(350);
  console.log('shot', '69-fresh-home-lower.png'); await ap.screenshot({ path: path.join(OUT, '69-fresh-home-lower.png') });
  await ap.locator('.viewcard >> nth=0').scrollIntoViewIfNeeded(); await ap.waitForTimeout(200);
  await ap.click('.viewcard >> nth=0'); await ap.waitForTimeout(450);
  console.log('SAVED VIEW opened:', await ap.locator('#view h1').innerText(), 'chips:', (await ap.locator('.chips .chip').allInnerTexts()).slice(0, 5).join(' | '));
  console.log('shot', '70-saved-view-open.png'); await ap.screenshot({ path: path.join(OUT, '70-saved-view-open.png') });
  await fCtx.close();
  // round 7: shopfront, game pages, library grid/list and a 200-game library
  const rCtx = await browser.newContext({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 });
  const rp = await rCtx.newPage(); rp.setDefaultTimeout(8000);
  rp.on('pageerror', e => { errors.push('R7 PAGEERROR ' + e.message); console.log('R7 PAGEERROR', e.message); });
  rp.on('console', m => { if (m.type() === 'error') { errors.push('R7 CONSOLE ' + m.text().slice(0, 200)); console.log('R7 CONSOLE', m.text().slice(0, 300)); } });
  await rp.addInitScript({ content: mock });
  await rp.goto('http://127.0.0.1:8890/app/ui/index.html'); await rp.waitForTimeout(500);
  await rp.fill('#name', 'lincoln'); await rp.fill('#password', 'caravan123'); await rp.click('#signButton');
  await rp.waitForSelector('#shell:not([hidden])'); await rp.waitForTimeout(500);
  await rp.click('.flagship-card'); await rp.waitForTimeout(600);
  const firstScreen = async pg => pg.evaluate(() => { const bar = document.querySelector('.gamebar'); const r = bar && bar.getBoundingClientRect(); return { barVisible: !!r && r.bottom <= innerHeight, barBottom: r ? Math.round(r.bottom) : null, h: innerHeight }; });
  console.log('GAME jerusalem first screen:', JSON.stringify(await firstScreen(rp)), 'score:', await rp.locator('.gamebar .scorebadge').innerText().catch(() => 'none'), 'plats:', await rp.locator('.gamebar .plat.on').count());
  console.log('shot', '80-game-jerusalem.png'); await rp.screenshot({ path: path.join(OUT, '80-game-jerusalem.png') });
  await rp.click('.backbtn'); await rp.waitForTimeout(350);
  await rp.click('.navbtn:has-text("Home")'); await rp.waitForTimeout(450);
  await rp.click('.hero-side'); await rp.waitForTimeout(700);
  console.log('GAME age-of-sail first screen:', JSON.stringify(await firstScreen(rp)));
  console.log('shot', '81-game-age-of-sail.png'); await rp.screenshot({ path: path.join(OUT, '81-game-age-of-sail.png') });
  await rp.click('.backbtn'); await rp.waitForTimeout(350);
  await rp.click('.navbtn:has-text("Store")'); await rp.waitForTimeout(700);
  console.log('SHOP hero:', await rp.locator('.shophero h2').innerText(), 'rows:', (await rp.locator('.shoprow h2').allInnerTexts()).join(' | '));
  console.log('shot', '71-store-front.png'); await rp.screenshot({ path: path.join(OUT, '71-store-front.png') });
  await rp.click('.shopctl button[aria-label="Next"]'); await rp.waitForTimeout(500);
  console.log('SHOP hero next:', await rp.locator('.shophero h2').innerText());
  console.log('shot', '72-store-hero-next.png'); await rp.screenshot({ path: path.join(OUT, '72-store-hero-next.png') });
  await rp.locator('.shoprow:has-text("Racing") button:has-text("See all")').click(); await rp.waitForTimeout(450);
  console.log('SHOP racing row tiles:', await rp.locator('.grid .tile').count(), 'heading:', await rp.locator('#view h2').first().innerText());
  console.log('shot', '73-store-racing-row.png'); await rp.screenshot({ path: path.join(OUT, '73-store-racing-row.png') });
  await rp.click('button:has-text("Back to the store front")'); await rp.waitForTimeout(500);
  await rp.locator('.shophero button:has-text("Open the Oasis Store page")').click(); await rp.waitForTimeout(700);
  console.log('STORE detail:', await rp.locator('h1').first().innerText(), 'actions visible:', await rp.evaluate(() => { const a = document.querySelector('.actions'); const r = a && a.getBoundingClientRect(); return !!r && r.bottom <= innerHeight; }), 'score:', await rp.locator('.detailmeta .scorebadge').innerText().catch(() => 'none'));
  console.log('shot', '74-store-detail.png'); await rp.screenshot({ path: path.join(OUT, '74-store-detail.png') });
  await rp.click('.navbtn:has-text("Library")'); await rp.waitForTimeout(600);
  console.log('LIB grid tiles:', await rp.locator('.libgrid .tile').count(), 'covers:', await rp.locator('.libgrid .tile .art.portrait img.cover').count());
  console.log('shot', '83-library-grid.png'); await rp.screenshot({ path: path.join(OUT, '83-library-grid.png') });
  await rp.click('.viewtoggle button[aria-label="List view"]'); await rp.waitForTimeout(500);
  console.log('LIB list rows:', await rp.locator('.liblist .librow').count());
  console.log('shot', '84-library-list.png'); await rp.screenshot({ path: path.join(OUT, '84-library-list.png') });
  await rp.click('.viewtoggle button[aria-label="Grid view"]'); await rp.waitForTimeout(350);
  const manyMs = await rp.evaluate(async () => { const t0 = performance.now(); await act('manyGames'); return Math.round(performance.now() - t0); });
  await rp.waitForTimeout(400);
  console.log('LIB 200 games: first render ms', manyMs, 'tiles shown', await rp.locator('.libgrid .tile').count(), 'total text', await rp.locator('.store-count').last().innerText(), 'more:', await rp.locator('.showmore button').innerText());
  console.log('shot', '85-library-200-grid.png'); await rp.screenshot({ path: path.join(OUT, '85-library-200-grid.png') });
  await rp.click('.showmore button'); await rp.waitForTimeout(450);
  console.log('LIB after show more:', await rp.locator('.libgrid .tile').count(), 'more label:', await rp.locator('.showmore button').innerText());
  await rp.click('.viewtoggle button[aria-label="List view"]'); await rp.waitForTimeout(450);
  console.log('LIB 200 list rows:', await rp.locator('.liblist .librow').count());
  console.log('shot', '86-library-200-list.png'); await rp.screenshot({ path: path.join(OUT, '86-library-200-list.png') });
  await rp.click('.viewtoggle button[aria-label="Grid view"]'); await rp.waitForTimeout(300);
  await rCtx.close();
  for (const [w, h, tag] of [[940, 620, 'small'], [1920, 1080, 'large']]) {
    const sCtx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const sp = await sCtx.newPage(); sp.setDefaultTimeout(8000);
    sp.on('pageerror', e => { errors.push('R7 ' + tag + ' PAGEERROR ' + e.message); console.log('R7 ' + tag + ' PAGEERROR', e.message); });
    await sp.addInitScript({ content: mock });
    await sp.goto('http://127.0.0.1:8890/app/ui/index.html'); await sp.waitForTimeout(500);
    await sp.fill('#name', 'lincoln'); await sp.fill('#password', 'caravan123'); await sp.click('#signButton');
    await sp.waitForSelector('#shell:not([hidden])'); await sp.waitForTimeout(500);
    await sp.click('.navbtn:has-text("Store")'); await sp.waitForTimeout(650);
    console.log('shot', '90-' + tag + '-store-front.png'); await sp.screenshot({ path: path.join(OUT, '90-' + tag + '-store-front.png') });
    await sp.click('.navbtn:has-text("Library")'); await sp.waitForTimeout(550);
    console.log('shot', '91-' + tag + '-library.png'); await sp.screenshot({ path: path.join(OUT, '91-' + tag + '-library.png') });
    await sp.click('.navbtn:has-text("Home")'); await sp.waitForTimeout(450);
    await sp.click('.flagship-card'); await sp.waitForTimeout(650);
    console.log('shot', '92-' + tag + '-game.png'); await sp.screenshot({ path: path.join(OUT, '92-' + tag + '-game.png') });
    await sCtx.close();
  }
  for (const [w, h, name] of [[940, 620, '50-small-window.png'], [1920, 1080, '51-large-window.png']]) {
    const c2 = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const p2 = await c2.newPage(); await p2.addInitScript({ content: mock });
    await p2.goto('http://127.0.0.1:8890/app/ui/index.html'); await p2.waitForTimeout(500);
    await p2.fill('#name', 'lincoln'); await p2.fill('#password', 'caravan123'); await p2.click('#signButton');
    await p2.waitForSelector('#shell:not([hidden])'); await p2.waitForTimeout(500);
    console.log('shot', name); await p2.screenshot({ path: path.join(OUT, name) });
    await p2.click('.navbtn:has-text("Settings")'); await p2.waitForTimeout(400);
    console.log('shot', name.replace('.png', '-settings.png')); await p2.screenshot({ path: path.join(OUT, name.replace('.png', '-settings.png')) });
    await c2.close();
  }
  // round 8: updates, storage, install folder, achievements and screenshots, art text in ar/he
  const eCtx = await browser.newContext({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 });
  const ep = await eCtx.newPage(); ep.setDefaultTimeout(8000);
  ep.on('pageerror', e => { errors.push('R8 PAGEERROR ' + e.message); console.log('R8 PAGEERROR', e.message); });
  ep.on('console', m => { if (m.type() === 'error') { errors.push('R8 CONSOLE ' + m.text().slice(0, 200)); console.log('R8 CONSOLE', m.text().slice(0, 300)); } });
  await ep.addInitScript({ content: mock });
  await ep.goto('http://127.0.0.1:8890/app/ui/index.html'); await ep.waitForTimeout(500);
  await ep.fill('#name', 'lincoln'); await ep.fill('#password', 'caravan123'); await ep.click('#signButton');
  await ep.waitForSelector('#shell:not([hidden])'); await ep.waitForTimeout(500);
  await ep.click('.navbtn:has-text("Updates")'); await ep.waitForTimeout(650);
  console.log('UPDATES rows:', await ep.locator('.updaterow').count(), '|', (await ep.locator('.updaterow .grow .small').allInnerTexts()).join(' | '));
  console.log('shot', '94-updates.png'); await ep.screenshot({ path: path.join(OUT, '94-updates.png') });
  await ep.click('.navbtn:has-text("Storage")'); await ep.waitForTimeout(750);
  console.log('STORAGE total:', await ep.locator('.storagetotal .bigsize').innerText(), 'rows:', await ep.locator('.storagerow').count(), 'action buttons:', await ep.locator('.storageacts button').count());
  console.log('shot', '95-storage.png'); await ep.screenshot({ path: path.join(OUT, '95-storage.png') });
  await ep.click('.navbtn:has-text("Settings")'); await ep.waitForTimeout(450);
  await ep.locator('.panel:has-text("Install folder")').first().scrollIntoViewIfNeeded(); await ep.waitForTimeout(250);
  console.log('shot', '96-settings-folder.png'); await ep.screenshot({ path: path.join(OUT, '96-settings-folder.png') });
  await ep.locator('button:has-text("Change folder")').click(); await ep.waitForTimeout(500);
  console.log('SETTINGS install folder:', await ep.locator('.panel:has-text("Install folder") code.pathline').first().innerText(), 'reset button:', await ep.locator('button:has-text("Use default folder")').count());
  console.log('shot', '97-settings-folder-custom.png'); await ep.screenshot({ path: path.join(OUT, '97-settings-folder-custom.png') });
  await ep.locator('button:has-text("Use default folder")').click(); await ep.waitForTimeout(350);
  await ep.click('.navbtn:has-text("Home")'); await ep.waitForTimeout(450);
  await ep.click('.flagship-card'); await ep.waitForTimeout(650);
  console.log('GAME screenshots empty text:', await ep.locator('.noshots').innerText(), '| achievements:', await ep.locator('.achhead .badge').innerText(), 'rows:', await ep.locator('.achrow').count(), 'unlocked:', await ep.locator('.achrow.on').count());
  await ep.locator('.achsection').scrollIntoViewIfNeeded(); await ep.waitForTimeout(350);
  console.log('shot', '98-game-achievements-jerusalem.png'); await ep.screenshot({ path: path.join(OUT, '98-game-achievements-jerusalem.png') });
  await ep.click('.navbtn:has-text("Library")'); await ep.waitForTimeout(600);
  await ep.locator('.libgrid .tile:has-text("OpenTTD")').first().click(); await ep.waitForTimeout(800);
  console.log('STORE detail screenshots:', await ep.locator('.shots img').count(), 'achievements:', await ep.locator('.achhead .badge').innerText(), 'rows:', await ep.locator('.achrow').count(), 'unlocked:', await ep.locator('.achrow.on').count());
  await ep.locator('.achsection').scrollIntoViewIfNeeded(); await ep.waitForTimeout(350);
  console.log('shot', '99-store-detail-gallery-achievements.png'); await ep.screenshot({ path: path.join(OUT, '99-store-detail-gallery-achievements.png') });
  // Round 9: update available with real release notes, and achievements counted by Oasis plus reported ones
  await ep.click('.navbtn:has-text("Settings")'); await ep.waitForTimeout(450);
  await ep.locator('.relbox').scrollIntoViewIfNeeded(); await ep.waitForTimeout(300);
  console.log('UPDATE release panel:', (await ep.locator('.relbox').innerText()).replace(/\n+/g, ' | ').slice(0, 260));
  console.log('shot', '100-update-available.png'); await ep.screenshot({ path: path.join(OUT, '100-update-available.png') });
  await ep.locator('.relbox button:has-text("What\'s new")').click(); await ep.waitForTimeout(450);
  console.log('WHATSNEW title:', await ep.locator('#whatsTitle').innerText(), '| notes:', (await ep.locator('.release-notes').innerText()).slice(0, 140).replace(/\n/g, ' / '));
  console.log('shot', '101-release-notes.png'); await ep.screenshot({ path: path.join(OUT, '101-release-notes.png') });
  await ep.locator('#whatsClose').click(); await ep.waitForTimeout(300);
  await ep.locator('.relbox button:has-text("Download for Linux")').click(); await ep.waitForTimeout(500);
  console.log('UPDATE downloaded:', (await ep.locator('.relbox').innerText()).replace(/\n+/g, ' | ').slice(0, 260));
  console.log('shot', '102-update-downloaded.png'); await ep.screenshot({ path: path.join(OUT, '102-update-downloaded.png') });
  await ep.click('.navbtn:has-text("Home")'); await ep.waitForTimeout(450);
  await ep.click('.flagship-card'); await ep.waitForTimeout(650);
  console.log('ACH jerusalem:', (await ep.locator('.achpanel').innerText()).replace(/\n+/g, ' | ').slice(0, 300));
  await ep.locator('.achsection').scrollIntoViewIfNeeded(); await ep.waitForTimeout(300);
  console.log('shot', '103-achievements-milestones.png'); await ep.screenshot({ path: path.join(OUT, '103-achievements-milestones.png') });
  await eCtx.close();
  for (const code of ['ar', 'he']) {
    const idCode = code === 'ar' ? '93' : '94';
    for (const [w, h, size] of [[940, 620, 'small'], [1920, 1080, 'large']]) {
      const lCtx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      const lp = await lCtx.newPage(); lp.setDefaultTimeout(8000);
      lp.on('pageerror', e => { errors.push('R8 ' + code + ' ' + size + ' PAGEERROR ' + e.message); console.log('R8 PAGEERROR', e.message); });
      await lp.addInitScript({ content: mock });
      await lp.goto('http://127.0.0.1:8890/app/ui/index.html'); await lp.waitForTimeout(500);
      await lp.fill('#name', 'lincoln'); await lp.fill('#password', 'caravan123'); await lp.click('#signButton');
      await lp.waitForSelector('#shell:not([hidden])'); await lp.waitForTimeout(500);
      await lp.click('.navbtn >> nth=8'); await lp.waitForTimeout(300);
      await lp.selectOption('#setLang', code); await lp.waitForTimeout(700);
      await lp.click('.navbtn >> nth=1'); await lp.waitForTimeout(750);
      console.log('shot', idCode + '-' + code + '-' + size + '-store.png'); await lp.screenshot({ path: path.join(OUT, idCode + '-' + code + '-' + size + '-store.png') });
      await lp.locator('.shophero .in button.main').click(); await lp.waitForTimeout(800);
      console.log('shot', idCode + '-' + code + '-' + size + '-store-detail.png'); await lp.screenshot({ path: path.join(OUT, idCode + '-' + code + '-' + size + '-store-detail.png') });
      await lCtx.close();
    }
  }
  for (const [w, h, size] of [[1280, 820, '1280'], [940, 620, '940']]) {
    for (const code of ['en', 'ar', 'he']) {
      const cctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      const cp = await cctx.newPage(); cp.setDefaultTimeout(8000);
      cp.on('pageerror', e => { errors.push('R13 ' + code + ' ' + size + ' PAGEERROR ' + e.message); console.log('R13 PAGEERROR', e.message); });
      await cp.addInitScript({ content: mock });
      await cp.goto('http://127.0.0.1:8890/app/ui/index.html'); await cp.waitForTimeout(500);
      await cp.selectOption('#doorLang', code); await cp.waitForTimeout(500);
      await cp.click('#doorServer'); await cp.waitForSelector('#serverDialog[open]');
      await cp.fill('#setServer', 'http://127.0.0.1:8787');
      await cp.click('#testServer'); await cp.waitForTimeout(500);
      const status = await cp.locator('#serverStatus').textContent();
      if (!status || status.includes('settings.')) { errors.push('R13 door status ' + code + ' ' + size + ': ' + status); console.log('R13 BAD STATUS', code, size, status); }
      console.log('shot', '104-' + size + '-' + code + '-door-server.png'); await cp.screenshot({ path: path.join(OUT, '104-' + size + '-' + code + '-door-server.png') });
      await cp.click('#saveServer'); await cp.waitForTimeout(450);
      await cp.fill('#name', 'lincoln'); await cp.fill('#password', 'caravan123'); await cp.click('#signButton');
      await cp.waitForSelector('#shell:not([hidden])'); await cp.waitForTimeout(450);
      await cp.click('.navbtn >> nth=8'); await cp.waitForTimeout(450);
      for (let i = 0; i < 6; i++) { try { await cp.locator('#setServer').scrollIntoViewIfNeeded({ timeout: 1200 }); break; } catch { await cp.waitForTimeout(200); } }
      console.log('shot', '105-' + size + '-' + code + '-settings-connection.png'); await cp.screenshot({ path: path.join(OUT, '105-' + size + '-' + code + '-settings-connection.png') });
      await cp.fill('#setServer', 'https://caravan-game.onrender.com');
      await cp.click('#testServer'); await cp.waitForTimeout(500);
      const st2 = await cp.locator('#serverStatus').textContent();
      if (!st2 || st2.includes('settings.')) { errors.push('R13 notdeployed ' + code + ' ' + size + ': ' + st2); console.log('R13 BAD NOTDEPLOYED', code, size, st2); }
      await cctx.close();
    }
  }
  console.log('screens done. errors:', errors.length ? errors : 'none');
  await browser.close(); server.close();
})().catch(e => { console.error('SHOOT FAIL', e); process.exit(1); });
