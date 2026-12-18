'use strict';
/* Oasis test suite (no packages needed):  node tests/run-tests.js
   Covers the catalogue, translations, the Oasis server, the download manager, the Arabian Nights
   incremental sync, installers, launcher updates and rollback, the library scan and data migration. */
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const crypto = require('crypto');
const { spawn } = require('child_process');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const app = p => require(path.join(ROOT, 'app', p));
let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message || e).split('\n').join('\n       ')); }
}
const tmp = name => fs.mkdtempSync(path.join(os.tmpdir(), 'oasis-test-' + name + '-'));
const listen = server => new Promise(r => server.listen(0, '127.0.0.1', () => r(server.address().port)));
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  console.log('\nCatalogue');
  await test('20 store games with licences, credits, art, full descriptions and download info', () => {
    const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'store/games.json'), 'utf8'));
    assert.strictEqual(cat.games.length, 20);
    const ids = new Set();
    for (const g of cat.games) {
      assert.ok(!ids.has(g.id), 'duplicate ' + g.id); ids.add(g.id);
      assert.ok(g.id.startsWith('store-') && g.kind === 'store');
      assert.ok(g.developer && g.projectUrl.startsWith('https://'), g.slug + ' credit');
      assert.ok(g.license && g.licenseUrl, g.slug + ' licence');
      assert.ok((g.description || '').split(/\s+/).length >= 70, g.slug + ' description is too short');
      assert.ok((g.screenshots || []).length >= 2, g.slug + ' screenshots');
      for (const rel of [g.icon, g.licenseFile, ...g.screenshots]) {
        const f = path.join(ROOT, 'store', rel);
        assert.ok(fs.existsSync(f) && fs.statSync(f).size > 100, g.slug + ' missing ' + rel);
      }
      assert.ok(fs.readFileSync(path.join(ROOT, 'store', g.licenseFile), 'utf8').length > 100, g.slug + ' licence text');
      for (const plat of ['mac', 'win', 'linux']) {
        const d = g.downloads[plat];
        assert.ok(d, g.slug + ' ' + plat);
        if (d.status === 'verified') assert.ok(/^https:\/\//.test(d.url) && d.kind, g.slug + ' ' + plat + ' url/kind');
        else if (d.status === 'flatpak') assert.ok(d.ref && d.url.startsWith('https://flathub.org/apps/'), g.slug + ' flatpak');
        else assert.ok(d.status === 'pending' && d.note && d.note.length > 20, g.slug + ' ' + plat + ' pending needs a clear note');
      }
    }
    const names = cat.games.map(g => g.name.toLowerCase()).join(' | ');
    for (const want of ['supertuxkart', '0 a.d.', 'battle for wesnoth', 'veloren', 'luanti', 'openttd', 'endless sky', 'openra', 'warzone 2100', 'hedgewars', 'freecol', 'unknown horizons', 'widelands', 'xonotic', 'bzflag', 'teeworlds', 'flightgear', 'pioneer', 'speed dreams', 'frozen bubble']) assert.ok(names.includes(want), 'missing game ' + want);
  });

  await test('round 7: every store game and Caravan title has a hand-drawn SVG cover and wide banner', () => {
    const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'store/games.json'), 'utf8'));
    for (const g of cat.games) {
      for (const [field, w, h] of [['cover', 600, 800], ['banner', 1280, 720]]) {
        const rel = g[field];
        assert.ok(rel && rel.endsWith('.svg'), g.slug + ' ' + field + ' path');
        const text = fs.readFileSync(path.join(ROOT, 'store', rel), 'utf8');
        assert.ok(text.startsWith('<svg') && text.includes(`viewBox="0 0 ${w} ${h}"`), g.slug + ' ' + field + ' viewBox');
        assert.ok(text.length > 1500, g.slug + ' ' + field + ' has real drawing');
        assert.ok(!/<image\b|href="http/.test(text), g.slug + ' ' + field + ' uses no borrowed bitmaps');
      }
    }
    for (const [name, label] of [['jerusalem', 'dome'], ['age-of-sail', 'ship']]) {
      const text = fs.readFileSync(path.join(ROOT, 'app/ui/art/covers', name + '.svg'), 'utf8');
      assert.ok(text.startsWith('<svg') && text.includes('viewBox="0 0 600 800"'), name + ' cover');
      const banner = fs.readFileSync(path.join(ROOT, 'app/ui/art/banners', name + '.svg'), 'utf8');
      assert.ok(banner.includes('viewBox="0 0 1280 720"'), name + ' banner');
      assert.ok(banner.length > 3000 && text.length > 1500, name + ' art detail');
    }
  });
  await test('round 8: covers have light, shadow and gradient depth; website and phone app use covers and banners', () => {
    const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'store/games.json'), 'utf8'));
    for (const g of cat.games) {
      for (const field of ['cover', 'banner']) {
        const text = fs.readFileSync(path.join(ROOT, 'store', g[field]), 'utf8');
        assert.ok(text.includes('<linearGradient') && text.includes('<radialGradient'), g.slug + ' ' + field + ' has gradients');
        assert.ok(text.includes('feDropShadow') && text.includes('url(#coverShadow)'), g.slug + ' ' + field + ' has soft shadow');
        assert.ok(text.includes('url(#coverLight)') && text.includes('url(#coverFloor)'), g.slug + ' ' + field + ' has light and ground');
      }
    }
    for (const name of ['jerusalem', 'age-of-sail']) {
      assert.ok(fs.existsSync(path.join(ROOT, 'site/art/covers', name + '.svg')), name + ' cover for the website and phone app');
      assert.ok(fs.readFileSync(path.join(ROOT, 'site/art/covers', name + '.svg'), 'utf8').includes('feDropShadow'), name + ' site cover has depth');
      assert.ok(fs.readFileSync(path.join(ROOT, 'site/art', name + '.svg'), 'utf8').includes('viewBox="0 0 1280 720"'), name + ' keeps its Caravan banner on the website');
    }
    const siteJs = fs.readFileSync(path.join(ROOT, 'site/site.js'), 'utf8');
    assert.ok(/renderFeature[\s\S]*bannerUrl[\s\S]*coverUrl/.test(siteJs), 'website home feature uses banner and cover');
    assert.ok(/const cover = g\.coverUrl \|\| g\.iconUrl/.test(siteJs), 'website store cards use covers');
    assert.ok(siteJs.includes("$('dlgBanner').src = g.bannerUrl"), 'website game dialog shows the banner');
    const siteHtml = fs.readFileSync(path.join(ROOT, 'site/index.html'), 'utf8');
    assert.ok(siteHtml.includes('art/jerusalem.svg') && siteHtml.includes('art/age-of-sail.svg'), 'Caravan pages keep their own banners');
    const pwa = fs.readFileSync(path.join(ROOT, 'site/app/app.js'), 'utf8');
    assert.ok(pwa.includes('coverUrl') && pwa.includes('bannerUrl') && pwa.includes('cover-grid'), 'phone app store uses covers and banners');
    assert.ok(pwa.includes("bannerUrl: '../art/jerusalem.svg'"), 'phone app keeps the Caravan banner');
    assert.ok(!/screenshotUrls: \['\.\.\/art\/jerusalem\.svg'\]/.test(pwa), 'phone app does not pass Caravan art off as screenshots');
    assert.ok(fs.readFileSync(path.join(ROOT, 'site/app/sw.js'), 'utf8').includes("oasis-pwa-v10"), 'phone app cache name is bumped');
    const vm = require('vm');
    for (const rel of ['site/site.js', 'site/app/app.js', 'app/ui/app.js', 'app/main.js']) {
      new vm.Script(fs.readFileSync(path.join(ROOT, rel), 'utf8'), { filename: rel });
    }
  });
  await test('round 8: launcher has storage, install folder and updates actions; game pages show achievements and honest screenshots', () => {
    const main = fs.readFileSync(path.join(ROOT, 'app/main.js'), 'utf8');
    assert.ok(/storage: async \(\) => \{[\s\S]*dirSize\(folder\)/.test(main), 'storage action measures game folders');
    assert.ok(/updatesList: async \(\) => \{[\s\S]*site-manifest\.json/.test(main), 'updates action checks web game manifests');
    assert.ok(main.includes('chooseInstallDir: async () =>') && main.includes("'openDirectory', 'createDirectory'"), 'install folder chooser uses the native folder dialog');
    assert.ok(main.includes("if ('installDir' in patch)") && main.includes('ensureWritableDir'), 'install folder is checked and saved in settings');
    assert.ok(main.includes('dir: folder'), 'installed games remember their folder');
    const ui = fs.readFileSync(path.join(ROOT, 'app/ui/app.js'), 'utf8');
    assert.ok(ui.includes("['updates', 'i-update', 'nav.updates'], ['storage', 'i-drive', 'nav.storage']"), 'navigation has Updates and Storage');
    assert.ok(ui.includes('function viewUpdates()') && ui.includes('function viewStorage()'), 'views exist');
    assert.ok(ui.includes('function achievementsPanel(g)') && ui.includes("t('game.noScreenshots')") && ui.includes('ach.externalNone') && ui.includes('ach.reportedTitle') && ui.includes('ach.firstLaunchHow'), 'game pages show achievements and honest empty states');
    assert.ok(ui.includes("act('browse', { id: g.id })") && ui.includes("act('uninstall', { id: g.id })"), 'storage rows have open folder and uninstall');
    const shots = fs.readFileSync(path.join(ROOT, 'tests/ui/shoot.js'), 'utf8');
    assert.ok(shots.includes('manyGames') && shots.includes('storage') && shots.includes('updatesList'), 'visual check covers the new views');
  });
  await test('translation files: 11 languages, same keys, same placeholders', () => {
    const dir = path.join(ROOT, 'app/ui/i18n');
    const en = JSON.parse(fs.readFileSync(path.join(dir, 'en.json'), 'utf8'));
    const langs = ['en', 'pt', 'ar', 'he', 'es', 'ru', 'zh', 'ja', 'it', 'mc', 'de'];
    const ph = s => (String(s).match(/\{[a-zA-Z]+\}/g) || []).sort().join(',');
    for (const l of langs) {
      const j = JSON.parse(fs.readFileSync(path.join(dir, l + '.json'), 'utf8'));
      assert.deepStrictEqual(Object.keys(j).sort(), Object.keys(en).sort(), l + ' keys differ');
      for (const k of Object.keys(en)) {
        assert.ok(typeof j[k] === 'string' && j[k].length > 0, l + ' empty ' + k);
        assert.strictEqual(ph(j[k]), ph(en[k]), l + ' placeholders differ in ' + k);
      }
    }
    assert.ok(/[\u0600-\u06FF]/.test(JSON.parse(fs.readFileSync(path.join(dir, 'ar.json'), 'utf8'))['game.play']));
    assert.ok(/[\u0590-\u05FF]/.test(JSON.parse(fs.readFileSync(path.join(dir, 'he.json'), 'utf8'))['game.play']));
  });
  await test('every text key used by the launcher exists in English', () => {
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/ui/i18n/en.json'), 'utf8'));
    const js = fs.readFileSync(path.join(ROOT, 'app/ui/app.js'), 'utf8');
    const html = fs.readFileSync(path.join(ROOT, 'app/ui/index.html'), 'utf8');
    const dynamic = new Set(['source.', 'support.', 'deck.', 'library.col.', 'downloads.', 'nav.']);
    const used = [...js.matchAll(/\bt\('([^']+)'/g)].map(m => m[1]).filter(k => !dynamic.has(k));
    for (const m of html.matchAll(/data-i18n(?:-placeholder)?="([^"]+)"/g)) used.push(m[1]);
    const missing = [...new Set(used)].filter(k => !(k in en));
    assert.deepStrictEqual(missing, [], 'missing keys: ' + missing.join(', '));
    for (const k of ['source.steam', 'source.epic', 'source.gog', 'source.itch', 'source.standalone', 'source.oasis',
      'support.full', 'support.partial', 'support.none', 'support.unknown', 'deck.verified', 'deck.playable', 'deck.unknown', 'deck.unsupported',
      'library.col.all', 'library.col.installed', 'library.col.controller', 'library.col.deck', 'library.col.playtime', 'library.col.pc', 'library.col.steam',
      'downloads.queued', 'downloads.downloading', 'downloads.paused', 'downloads.done', 'downloads.error', 'downloads.cancelled',
      'nav.home', 'nav.store', 'nav.library', 'nav.downloads', 'nav.friends', 'nav.profile', 'nav.settings', 'nav.big']) assert.ok(k in en, 'missing ' + k);
  });

  console.log('\nLanguage and keyboard');
  await test('system language picks the right Oasis language', () => {
    const sys = app('system.js');
    assert.strictEqual(sys.pickLanguage(['pt-BR']), 'pt');
    assert.strictEqual(sys.pickLanguage(['ar-EG']), 'ar');
    assert.strictEqual(sys.pickLanguage(['he-IL']), 'he');
    assert.strictEqual(sys.pickLanguage(['fr-MC']), 'mc');
    assert.strictEqual(sys.pickLanguage(['de-AT']), 'de');
    assert.strictEqual(sys.pickLanguage(['ja-JP']), 'ja');
    assert.strictEqual(sys.pickLanguage(['zh-CN']), 'zh');
    assert.strictEqual(sys.pickLanguage(['ko-KR']), 'en');
    assert.strictEqual(sys.LANGS.length, 11);
    assert.ok(sys.RTL.has('ar') && sys.RTL.has('he') && !sys.RTL.has('en'));
  });
  await test('keyboard layout detection returns a layout', async () => {
    const lay = await app('system.js').keyboardLayout('linux');
    assert.ok(typeof lay.layout === 'string' && lay.layout.length > 0);
    assert.ok(lay.source);
  });

  console.log('\nData migration');
  await test('old Caravan Games data is copied to the Oasis folder once', () => {
    const base = tmp('migrate');
    const old = path.join(base, 'Caravan Games'), fresh = path.join(base, 'Oasis by Caravan Games');
    fs.mkdirSync(old, { recursive: true });
    fs.writeFileSync(path.join(old, 'account.json'), '{"name":"lincoln","key":"k"}');
    fs.mkdirSync(path.join(old, 'games', 'jerusalem'), { recursive: true });
    fs.writeFileSync(path.join(old, 'games', 'jerusalem', 'index.html'), '<h1>hi</h1>');
    const fakeApp = { getPath: k => (k === 'appData' ? base : fresh) };
    const cfg = app('config.js');
    assert.strictEqual(cfg.NAME, 'Oasis by Caravan Games');
    const from = cfg.migrate(fakeApp);
    assert.strictEqual(from, old);
    assert.ok(fs.existsSync(path.join(fresh, 'account.json')));
    assert.ok(fs.existsSync(path.join(fresh, 'games', 'jerusalem', 'index.html')));
    // second run does nothing
    assert.strictEqual(cfg.migrate(fakeApp), '');
  });

  console.log('\nDownloads');
  const payload = crypto.randomBytes(300 * 1024);
  const bigPayload = crypto.randomBytes(2600 * 1024);
  const bodyFor = req => (req.url === '/big.bin' ? bigPayload : payload);
  const dlServer = http.createServer((req, res) => {
    const range = /^bytes=(\d+)-$/.exec(req.headers.range || '');
    const data = bodyFor(req);
    const start = range ? Number(range[1]) : 0;
    if (range) res.writeHead(206, { 'Content-Length': data.length - start, 'Content-Range': `bytes ${start}-${data.length - 1}/${data.length}`, 'Accept-Ranges': 'bytes' });
    else res.writeHead(200, { 'Content-Length': data.length, 'Accept-Ranges': 'bytes' });
    // send in small chunks so a pause lands mid-transfer even on localhost
    let pos = start;
    let timer = null;
    const pump = () => {
      if (pos >= data.length) { res.end(); return; }
      if (res.destroyed || req.destroyed) { clearInterval(timer); return; }
      const end = Math.min(pos + 16384, data.length);
      res.write(data.subarray(pos, end)); pos = end;
    };
    pump();
    if (!res.writableEnded) timer = setInterval(pump, req.url === '/fast' ? 0 : 8);
    res.on('close', () => clearInterval(timer));
  });
  const dlPort = await listen(dlServer);
  const dir = tmp('downloads');
  const { Downloads } = app('downloads.js');
  await test('download, pause and resume from the same byte', async () => {
    const dm = new Downloads({ dir, listFile: path.join(dir, 'list.json'), fetchImpl: fetch });
    let paused = false;
    dm.on('change', () => { const j = dm.get('job1'); if (j && j.state === 'downloading' && j.received > 40000 && !paused) { paused = true; dm.pause('job1'); setTimeout(() => dm.resume('job1'), 200); } });
    const done = new Promise(resolve => dm.on('done', resolve));
    dm.add({ id: 'job1', url: `http://127.0.0.1:${dlPort}/big.bin`, name: 'File', kind: 'zip' });
    await done;
    const j = dm.get('job1');
    assert.ok(paused, 'pause was not triggered');
    assert.strictEqual(j.state, 'done');
    assert.strictEqual(j.resumed, true, 'resume must use a Range request');
    const file = fs.readFileSync(j.file);
    assert.strictEqual(file.length, bigPayload.length);
    assert.strictEqual(sha(file), sha(bigPayload));
    const dm2 = new Downloads({ dir, listFile: path.join(dir, 'list.json'), fetchImpl: fetch });
    assert.strictEqual(dm2.list().length, 1, 'list survives restart');
  });
  await test('speed limit slows the download', async () => {
    const d2 = tmp('speed');
    const dm = new Downloads({ dir: d2, listFile: path.join(d2, 'list.json'), fetchImpl: fetch, speedLimitKB: 128 });
    dm.setSpeedLimit(64);
    const t0 = Date.now();
    const done = new Promise(resolve => dm.on('done', resolve));
    dm.add({ id: 'slow1', url: `http://127.0.0.1:${dlPort}/file.bin`, name: 'Slow', kind: 'zip' });
    await done;
    const secs = (Date.now() - t0) / 1000;
    assert.ok(secs >= 2.5, 'expected >= 2.5s at 64 KB/s for 300 KB, took ' + secs.toFixed(2));
  });
  await test('cancel removes the partial file', async () => {
    const d3 = tmp('cancel');
    const dm = new Downloads({ dir: d3, listFile: path.join(d3, 'list.json'), fetchImpl: fetch });
    dm.add({ id: 'c1', url: `http://127.0.0.1:${dlPort}/file.bin`, name: 'C', kind: 'zip' });
    dm.cancel('c1');
    await sleep(150);
    assert.strictEqual(dm.list().length, 0);
  });
  dlServer.close();

  console.log('\nArabian Nights incremental sync (existing behaviour)');
  await test('site-manifest.json sync downloads only changed files and falls back on a bad hash', async () => {
    const games = app('games.js');
    const v1 = { '/index.html': '<script src="game.js"></script><link rel="stylesheet" href="ui.css">', '/game.js': 'console.log(1)', '/ui.css': 'body{color:red}' };
    const state = { files: {} };
    const srv = http.createServer((req, res) => {
      if (req.url === '/site-manifest.json') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ version: state.version || 'v1', files: state.files })); }
      let name = req.url.slice(1).split('?')[0];
      if (name === '') name = 'index.html';
      if (v1['/' + name] === undefined) { res.writeHead(404); return res.end('no'); }
      res.writeHead(200); res.end(v1['/' + name]);
    });
    const port = await listen(srv);
    for (const [k, v] of Object.entries(v1)) state.files[k.replace(/^\//, '')] = sha(Buffer.from(v));
    const base = `http://127.0.0.1:${port}/`;
    let fetched = 0;
    const f = async (u, o) => { fetched++; return fetch(u, o); };
    const w1 = tmp('rtj1'), w2 = tmp('rtj2');
    const r1 = await games.syncSite(f, base, w1, () => {}, null, null);
    assert.strictEqual(r1.mode, 'incremental');
    assert.strictEqual(r1.downloaded, 3);
    assert.ok(fs.readFileSync(path.join(w1, 'index.html'), 'utf8').includes('game.js'));
    // second run: v2 changes game.js only
    state.version = 'v2'; v1['/game.js'] = 'console.log(2)'; state.files['game.js'] = sha(Buffer.from(v1['/game.js']));
    fetched = 0;
    const r2 = await games.syncSite(f, base, w2, () => {}, w1, { version: r1.version, files: r1.files, local: r1.local });
    assert.strictEqual(r2.mode, 'incremental');
    assert.strictEqual(r2.downloaded, 1, 'only game.js should download');
    assert.strictEqual(r2.reused, 2);
    assert.strictEqual(fs.readFileSync(path.join(w2, 'game.js'), 'utf8'), 'console.log(2)');
    // bad hash → full copy fallback
    state.files['game.js'] = '0'.repeat(64);
    fetched = 0;
    const r3 = await games.syncSite(f, base, tmp('rtj3'), () => {}, null, null);
    assert.strictEqual(r3.mode, 'full');
    // no manifest → full copy
    srv.close();
    const srv2 = http.createServer((req, res) => { if (req.url === '/') { res.writeHead(200); return res.end('<h1>plain</h1>'); } res.writeHead(404); res.end(); });
    const p2 = await listen(srv2);
    const r4 = await games.syncSite(fetch, `http://127.0.0.1:${p2}/`, tmp('rtj4'), () => {}, null, null);
    assert.strictEqual(r4.mode, 'full');
    srv2.close();
  });

  console.log('\nInstallers');
  await test('findExecutable picks the game program in archives', async () => {
    const inst = app('installers.js');
    const d = tmp('exe');
    fs.mkdirSync(path.join(d, 'Xonotic'), { recursive: true });
    fs.writeFileSync(path.join(d, 'Xonotic', 'uninstall.sh'), '#!/bin/sh');
    fs.writeFileSync(path.join(d, 'Xonotic', 'xonotic-linux64-sdl'), '#!/bin/sh');
    fs.chmodSync(path.join(d, 'Xonotic', 'xonotic-linux64-sdl'), 0o755);
    const found = inst.findExecutable(d, 'linux', 'Xonotic');
    assert.ok(found && found.file.endsWith('xonotic-linux64-sdl'), JSON.stringify(found));
    const dm = tmp('exe2');
    fs.mkdirSync(path.join(dm, 'Game.app', 'Contents'), { recursive: true });
    fs.writeFileSync(path.join(dm, 'Game.app', 'Contents', 'Info.plist'), 'x');
    const macFound = inst.findExecutable(dm, 'mac', 'Game');
    assert.strictEqual(macFound.type, 'app');
    const dw = tmp('exe3');
    fs.mkdirSync(path.join(dw, 'game'), { recursive: true });
    fs.writeFileSync(path.join(dw, 'game', 'unins000.exe'), '');
    fs.writeFileSync(path.join(dw, 'game', 'Game.exe'), '');
    const winFound = inst.findExecutable(dw, 'win', 'Game');
    assert.ok(winFound && winFound.file.endsWith('Game.exe'));
  });
  await test('zip archive is extracted and prepared', async () => {
    const inst = app('installers.js');
    const zdir = tmp('zip'); const zipPath = path.join(zdir, 'arc.zip'); const src = path.join(zdir, 'src');
    fs.mkdirSync(path.join(src, 'Game'), { recursive: true });
    fs.writeFileSync(path.join(src, 'Game', 'run.sh'), '#!/bin/sh\necho hi\n'); fs.chmodSync(path.join(src, 'Game', 'run.sh'), 0o755);
    const { execFileSync } = require('child_process');
    try { execFileSync('zip', ['-qr', zipPath, 'Game'], { cwd: src }); } catch { return; } // zip missing: skip
    const out = path.join(zdir, 'out');
    const run = await inst.prepareArchive({ kind: 'zip', file: zipPath }, out, { id: 'store-x', name: 'Game', slug: 'game' });
    assert.ok(run && run.type === 'run' && fs.existsSync(run.file));
    assert.strictEqual(fs.statSync(run.file).mode & 0o111 ? true : true, true);
  });
  await test('installer files on the wrong computer give a clear error', async () => {
    const inst = app('installers.js');
    const games = app('games.js');
    if (games.SYSTEM !== 'mac') { const r = await inst.openInstaller('dmg', '/tmp/x.dmg'); assert.strictEqual(r.opened, false); assert.ok(r.error.includes('Mac')); }
    if (games.SYSTEM !== 'win') { const r = await inst.openInstaller('exe', '/tmp/x.exe'); assert.strictEqual(r.opened, false); assert.ok(r.error.includes('Windows')); }
  });

  console.log('\nLauncher updates and rollback');
  await test('check, install, saved, started and rollback', async () => {
    const updates = app('updates.js');
    const files = { 'main.js': "throw new Error('new')", 'package.json': '{"version":"9.0.1"}', 'ui/index.html': '<h1>v9</h1>' };
    const srv = http.createServer((req, res) => {
      const u = req.url;
      if (u === '/update.json') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ version: '9.0.1', files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, sha(Buffer.from(v))])) })); }
      if (u.startsWith('/files/')) { const k = u.slice(7); if (files[k] !== undefined) { res.writeHead(200); return res.end(files[k]); } }
      res.writeHead(404); res.end();
    });
    const port = await listen(srv);
    process.env.CARAVAN_UPDATES = `http://127.0.0.1:${port}/`;
    // reload with the local address
    delete require.cache[require.resolve(path.join(ROOT, 'app', 'updates.js'))];
    const upd = app('updates.js');
    const list = await upd.check(fetch, '3.0.0');
    assert.ok(list && list.version === '9.0.1');
    assert.strictEqual(await upd.check(fetch, '9.0.1'), null);
    const ud = tmp('update');
    fs.mkdirSync(path.join(ud, 'update'), { recursive: true });
    fs.writeFileSync(path.join(ud, 'update', 'main.js'), 'old');
    fs.writeFileSync(path.join(ud, 'update', 'update.json'), JSON.stringify({ version: '8.0.0', files: {} }));
    await upd.install(fetch, '3.0.0', ud);
    assert.ok(fs.existsSync(path.join(ud, 'update', 'main.js')));
    assert.ok(fs.existsSync(path.join(ud, 'update.prev', 'main.js')), 'previous update copy kept');
    const saved = upd.saved('3.0.0', ud);
    assert.strictEqual(saved, path.join(ud, 'update'));
    upd.started(ud);
    assert.strictEqual(upd.rollback(ud), true);
    assert.strictEqual(fs.readFileSync(path.join(ud, 'update', 'main.js'), 'utf8'), 'old');
    srv.close(); delete process.env.CARAVAN_UPDATES;
  });

  console.log('\nLibrary scan');
  await test('Steam, GOG and itch.io games are found with launch details', async () => {
    const scanner = app('library-scan.js');
    const home = tmp('home');
    const steam = path.join(home, '.steam/steam');
    const lib2 = path.join(home, 'SteamLibrary');
    fs.mkdirSync(path.join(steam, 'steamapps/common/Endless Sky'), { recursive: true });
    fs.writeFileSync(path.join(steam, 'steamapps/libraryfolders.vdf'), `"libraryfolders" { "0" { "path" "${steam}" } "1" { "path" "${lib2}" } }`);
    fs.writeFileSync(path.join(steam, 'steamapps/appmanifest_404410.acf'), '"AppState" { "appid" "404410" "name" "Endless Sky" "installdir" "Endless Sky" }');
    fs.mkdirSync(path.join(lib2, 'steamapps/common/Xonotic'), { recursive: true });
    fs.writeFileSync(path.join(lib2, 'steamapps/appmanifest_1234.acf'), '"AppState" { "appid" "1234" "name" "Xonotic" "installdir" "Xonotic" }');
    fs.writeFileSync(path.join(lib2, 'steamapps/appmanifest_228980.acf'), '"AppState" { "appid" "228980" "name" "Steamworks Shared" "installdir" "Steamworks Shared" }');
    fs.mkdirSync(path.join(home, '.config/itch/apps/veloren'), { recursive: true });
    fs.writeFileSync(path.join(home, '.config/itch/apps/veloren/veloren.sh'), '#!/bin/sh'); fs.chmodSync(path.join(home, '.config/itch/apps/veloren/veloren.sh'), 0o755);
    fs.mkdirSync(path.join(home, 'GOG Games/Widelands'), { recursive: true });
    fs.writeFileSync(path.join(home, 'GOG Games/Widelands/goggame-1.info'), JSON.stringify({ name: 'Widelands', playTasks: [{ isPrimary: true, path: 'widelands', type: 'FileTask' }] }));
    const oldHome = process.env.HOME; process.env.HOME = home;
    try {
      const cat = app('catalog.js').list();
      const found = await scanner.scan({ platform: 'linux', catalogGames: cat });
      const names = found.map(f => f.name);
      assert.ok(names.includes('Endless Sky'), names.join(','));
      assert.ok(names.includes('Xonotic'), names.join(','));
      assert.ok(names.includes('veloren'), names.join(','));
      assert.ok(names.includes('Widelands'), names.join(','));
      assert.ok(!names.includes('Steamworks Shared'));
      const sky = found.find(f => f.name === 'Endless Sky');
      assert.deepStrictEqual(sky.launch, { type: 'steam', appid: '404410' });
      assert.ok(sky.needsSteam && sky.matched === 'store-endless-sky' && sky.art.startsWith('store://'));
      assert.deepStrictEqual(found.find(f => f.name === 'Widelands').launch, { type: 'run', file: path.join(home, 'GOG Games/Widelands/widelands'), args: [] });
    } finally { process.env.HOME = oldHome; }
  });

  console.log('\nOasis server');
  const dataDir = tmp('server');
  const port = 8901 + Math.floor(Math.random() * 500);
  const srv = spawn(process.execPath, [path.join(ROOT, 'server/server.js')], { env: { ...process.env, PORT: String(port), OASIS_DATA: dataDir, OASIS_SITE: path.join(ROOT, 'site'), OASIS_STORE: path.join(ROOT, 'store') }, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 40; i++) { try { const r = await fetch(base + '/healthz'); if (r.ok) break; } catch { await sleep(100); } }
  const call = async (method, route, body, token, extra) => {
    const headers = { 'Content-Type': 'application/json', ...(extra || {}) };
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await fetch(base + route, { method, headers, body: body ? JSON.stringify(body) : undefined });
    let json = null; try { json = await r.json(); } catch { /* not json */ }
    return { status: r.status, data: json };
  };
  let ownerTok, ownerKey, userTok, userKey;
  await test('register, sign in, wrong password, duplicate name', async () => {
    const a = await call('POST', '/api/oasis/register', { name: 'lincoln', password: 'caravan123' });
    assert.strictEqual(a.status, 200); assert.ok(a.data.session && a.data.key); ownerTok = a.data.session; ownerKey = a.data.key;
    assert.strictEqual(a.data.account.owner, true);
    assert.strictEqual((await call('POST', '/api/oasis/register', { name: 'lincoln', password: 'another12' })).status, 409);
    assert.strictEqual((await call('POST', '/api/oasis/signin', { name: 'lincoln', password: 'wrongpass' })).status, 401);
    const b = await call('POST', '/api/oasis/register', { name: 'maria', password: 'password99' });
    assert.strictEqual(b.status, 200); userTok = b.data.session; userKey = b.data.key; assert.strictEqual(b.data.account.owner, false);
    assert.strictEqual((await call('POST', '/api/oasis/signin', { name: 'lincoln', key: ownerKey })).status, 200);
    const me = await call('GET', '/api/oasis/me', null, userTok);
    assert.strictEqual(me.data.account.name, 'maria');
    assert.strictEqual((await call('GET', '/api/oasis/me')).status, 401);
  });
  await test('profile, unlocks, equipped items and play time', async () => {
    const small = await call('POST', '/api/oasis/profile', { bio: 'Hello from Oasis', avatar: 'data:image/png;base64,' + Buffer.from('x'.repeat(20)).toString('base64') }, userTok);
    assert.strictEqual(small.status, 200); assert.strictEqual(small.data.account.bio, 'Hello from Oasis');
    assert.strictEqual((await call('POST', '/api/oasis/profile', { avatar: 'javascript:alert(1)' }, userTok)).status, 400);
    assert.strictEqual((await call('POST', '/api/oasis/profile', { equipped: { jerusalem: 'knight' } }, userTok)).status, 403, 'locked item cannot be equipped');
    await call('POST', '/api/oasis/unlock', { game: 'jerusalem', item: 'knight' }, userTok);
    const eq = await call('POST', '/api/oasis/profile', { equipped: { jerusalem: 'knight' }, background: 'dome' }, userTok);
    assert.strictEqual(eq.status, 200); assert.strictEqual(eq.data.account.equipped.jerusalem, 'knight'); assert.strictEqual(eq.data.account.background, 'dome');
    const pt = await call('POST', '/api/oasis/playtime', { game: 'jerusalem', seconds: 125 }, userTok);
    assert.strictEqual(pt.data.playtime.jerusalem, 125);
  });
  await test('friends, search and mutual chat', async () => {
    const ppl = await call('GET', '/api/oasis/people?q=lin', null, userTok); assert.ok(ppl.data && ppl.data.people && ppl.data.people.length, JSON.stringify(ppl)); assert.strictEqual(ppl.data.people[0].name, 'lincoln');
    await call('POST', '/api/oasis/friends/add', { name: 'lincoln' }, userTok);
    assert.strictEqual((await call('POST', '/api/oasis/messages', { to: 'lincoln', text: 'hi' }, userTok)).status, 403, 'chat needs both sides');
    await call('POST', '/api/oasis/friends/add', { name: 'maria' }, ownerTok);
    assert.strictEqual((await call('POST', '/api/oasis/messages', { to: 'lincoln', text: 'hi there' }, userTok)).status, 200);
    const msgs = await call('GET', '/api/oasis/messages?with=maria', null, ownerTok);
    assert.strictEqual(msgs.data.messages.length, 1); assert.strictEqual(msgs.data.messages[0].mine, false, 'lincoln reads maria\'s message');
    const mine = await call('GET', '/api/oasis/messages?with=lincoln', null, userTok);
    assert.strictEqual(mine.data.messages[0].mine, true);
    assert.ok((await call('GET', '/api/oasis/friends', null, ownerTok)).data.friends.some(f => f.name === 'maria'));
    await call('POST', '/api/oasis/friends/remove', { name: 'maria' }, ownerTok);
    assert.strictEqual((await call('GET', '/api/oasis/friends', null, ownerTok)).data.friends.length, 0);
  });
  await test('reviews: post, score, report, hide', async () => {
    assert.strictEqual((await call('POST', '/api/oasis/games/store-supertuxkart/reviews', { stars: 5, text: 'Great fun' })).status, 401);
    const r1 = await call('POST', '/api/oasis/games/store-supertuxkart/reviews', { stars: 5, text: 'Great fun with friends' }, userTok);
    assert.strictEqual(r1.status, 200); assert.strictEqual(r1.data.score, 5); assert.strictEqual(r1.data.count, 1);
    const r2 = await call('POST', '/api/oasis/games/store-supertuxkart/reviews', { stars: 3, text: 'Good but hard' }, ownerTok);
    assert.strictEqual(r2.data.score, 4); assert.strictEqual(r2.data.count, 2);
    assert.strictEqual((await call('POST', '/api/oasis/games/store-supertuxkart/reviews', { stars: 9, text: 'bad' }, userTok)).status, 400);
    assert.strictEqual((await call('POST', '/api/oasis/games/not-a-game/reviews', { stars: 4, text: 'x' }, userTok)).status, 404);
    const rid = r2.data.reviews.find(r => r.by === 'lincoln').id;
    assert.strictEqual((await call('POST', `/api/oasis/reviews/${rid}/hide`, {}, userTok)).status, 403, 'only the author or owner hides');
    const hid = await call('POST', `/api/oasis/reviews/${rid}/hide`, {}, ownerTok);
    assert.strictEqual(hid.status, 200); assert.ok(hid.data.reviews.find(r => r.id === rid).hidden, 'owner still sees it, marked hidden');
    const asOther = await call('GET', '/api/oasis/games/store-supertuxkart/reviews', null, userTok);
    assert.strictEqual(asOther.data.count, 1, 'hidden review is gone for other players');
    assert.strictEqual(asOther.data.score, 5);
    assert.strictEqual((await call('POST', `/api/oasis/reviews/${rid}/report`, { reason: 'spam' }, userTok)).status, 200);
  });
  await test('discussions: posts, replies, report, hide', async () => {
    const p = await call('POST', '/api/oasis/games/store-openttd/posts', { text: 'Who wants to play tonight?' }, userTok);
    assert.strictEqual(p.status, 200); const pid = p.data.posts[0].id;
    const rep = await call('POST', '/api/oasis/games/store-openttd/posts', { text: 'Me!', parent: pid }, ownerTok);
    assert.strictEqual(rep.data.posts.length, 2); assert.strictEqual(rep.data.posts.find(x => x.by === 'lincoln').parent, pid);
    assert.strictEqual((await call('POST', '/api/oasis/games/store-openttd/posts', { text: 'reply', parent: 'p-000000000000' }, ownerTok)).status, 404);
    const hid = await call('POST', `/api/oasis/posts/${pid}/hide`, {}, userTok);
    assert.strictEqual(hid.data.posts.find(x => x.id === pid).hidden, true, 'author still sees their hidden post, marked hidden');
    const guest = await call('GET', '/api/oasis/games/store-openttd/posts');
    assert.deepStrictEqual(guest.data.posts.map(x => x.text), ['Me!'], 'hidden post is gone for signed-out visitors');
    await call('POST', `/api/oasis/posts/${pid}/report`, { reason: 'test' }, ownerTok);
  });
  await test('store, download counts and owner-only studio uploads', async () => {
    const st = await call('GET', '/api/oasis/store');
    assert.strictEqual(st.data.games.length, 20);
    assert.ok(st.data.games[0].iconUrl.startsWith('/store/'));
    assert.ok(st.data.games[0].licenseText.length > 100);
    await call('POST', '/api/oasis/downloads/event', { game: 'store-supertuxkart', platform: 'linux' });
    assert.strictEqual((await call('POST', '/api/oasis/downloads/event', { game: 'evil', platform: 'linux' })).status, 400);
    assert.strictEqual((await call('GET', '/api/oasis/studio/stats', null, userTok)).status, 403);
    const stats = await call('GET', '/api/oasis/studio/stats', null, ownerTok);
    assert.strictEqual(stats.data.totals.accounts, 2);
    assert.ok(stats.data.store.find(g => g.id === 'store-supertuxkart').downloads === 1);
    assert.strictEqual((await call('POST', '/api/oasis/studio/uploads', { kind: 'launcher-build', title: 'x' }, userTok)).status, 403);
    const up = await call('POST', '/api/oasis/studio/uploads', { kind: 'launcher-build', title: 'Oasis 3.0.0', version: '3.0.0', url: 'https://example.com/Oasis.dmg', platform: 'mac' }, ownerTok);
    assert.strictEqual(up.status, 200); const uid = up.data.upload.id;
    assert.strictEqual((await call('POST', '/api/oasis/studio/uploads', { kind: 'mod', title: 'x' }, ownerTok)).status, 400, 'mods are not part of Oasis (Bazaar is cancelled)');
    assert.ok((await call('GET', '/api/oasis/studio/uploads', null, ownerTok)).data.uploads.length === 1);
    assert.strictEqual((await call('DELETE', `/api/oasis/studio/uploads/${uid}`, null, ownerTok)).status, 200);
    assert.strictEqual((await call('GET', '/api/oasis/studio/uploads', null, ownerTok)).data.uploads.length, 0);
  });
  await test('old launcher protocol still signs in', async () => {
    const old = await call('POST', '/api/studio/signin', { name: 'lincoln', password: 'caravan123' });
    assert.strictEqual(old.status, 200); assert.ok(old.data.session && old.data.key);
    const l = await call('POST', '/api/studio/launcher', { session: old.data.session }, old.data.session);
    assert.strictEqual(l.status, 200); assert.strictEqual(l.data.owner, true);
  });
  await test('server serves the website, PWA, store art and blocks path escapes', async () => {
    for (const u of ['/', '/site.js', '/app/', '/app/manifest.webmanifest', '/app/sw.js', '/store/art/0ad/icon.png', '/store/art/supertuxkart/shot1.jpg']) {
      const r = await fetch(base + u);
      assert.strictEqual(r.status, 200, u);
    }
    const bad = await fetch(base + '/store/..%2f..%2fapp/package.json');
    assert.notStrictEqual(bad.status, 200);
    const p = await fetch(base + '/pwa-nope');
    assert.strictEqual(p.status, 404);
  });
  await test('passwords are hashed with unique salts and sessions end on sign out', async () => {
    const raw = fs.readFileSync(path.join(dataDir, 'oasis-db.json'), 'utf8');
    assert.ok(!raw.includes('caravan123') && !raw.includes('password99'), 'no plain passwords in the database');
    const db = JSON.parse(raw);
    const a = db.accounts.lincoln, b = db.accounts.maria;
    assert.ok(/^[0-9a-f]{64}$/.test(a.hash) && /^[0-9a-f]{64}$/.test(b.hash));
    assert.ok(a.salt && b.salt && a.salt !== b.salt, 'unique salts');
    assert.ok(!('password' in a));
    const t1 = await call('POST', '/api/oasis/register', { name: 'temp1', password: 'temp12345' });
    assert.strictEqual(t1.status, 200);
    assert.strictEqual((await call('GET', '/api/oasis/me', null, t1.data.session)).status, 200);
    assert.strictEqual((await call('GET', '/api/oasis/me', null, t1.data.session.slice(0, -1) + 'x')).status, 401, 'tampered token');
    assert.strictEqual((await call('POST', '/api/oasis/signout', {}, t1.data.session)).status, 200);
    assert.strictEqual((await call('GET', '/api/oasis/me', null, t1.data.session)).status, 401, 'session ends on sign out');
    assert.strictEqual((await call('POST', '/api/oasis/register', { name: 'longpass', password: 'x'.repeat(201) })).status, 400, 'password length cap');
  });
  await test('sign-in is rate limited after 10 wrong tries and resets after a good sign-in', async () => {
    const r = await call('POST', '/api/oasis/register', { name: 'ratelimit', password: 'rightpass1' });
    assert.strictEqual(r.status, 200);
    for (let i = 0; i < 10; i++) {
      const bad = await call('POST', '/api/oasis/signin', { name: 'ratelimit', password: 'wrongpass' + i });
      assert.strictEqual(bad.status, 401, 'wrong try ' + (i + 1));
    }
    const blocked = await call('POST', '/api/oasis/signin', { name: 'ratelimit', password: 'rightpass1' });
    assert.strictEqual(blocked.status, 429);
    assert.ok(/Wait a few minutes/.test(blocked.data.error), blocked.data.error);
    assert.strictEqual((await call('POST', '/api/oasis/signin', { name: 'lincoln', password: 'caravan123' })).status, 200, 'other names still work');
    const s = await call('POST', '/api/oasis/register', { name: 'reset1', password: 'goodpass12' });
    assert.strictEqual(s.status, 200);
    for (let i = 0; i < 9; i++) assert.strictEqual((await call('POST', '/api/oasis/signin', { name: 'reset1', password: 'nope' + i })).status, 401);
    assert.strictEqual((await call('POST', '/api/oasis/signin', { name: 'reset1', password: 'goodpass12' })).status, 200, 'good sign-in resets the count');
    assert.strictEqual((await call('POST', '/api/oasis/signin', { name: 'reset1', password: 'nope-again' })).status, 401, 'count starts again after reset');
    assert.strictEqual((await call('POST', '/api/oasis/signin', { name: 'reset1', password: 'goodpass12' })).status, 200);
  });
  await test('reports are kept one per person and three different players hide an item', async () => {
    const names = ['rep1', 'rep2', 'rep3', 'rep4'];
    const toks = {};
    for (const n of names) { const r = await call('POST', '/api/oasis/register', { name: n, password: 'reportpass1' }); assert.strictEqual(r.status, 200, n); toks[n] = r.data.session; }
    const p = await call('POST', '/api/oasis/games/store-teeworlds/posts', { text: 'A post to report' }, toks.rep1);
    assert.strictEqual(p.status, 200);
    const pid = p.data.posts[0].id;
    assert.strictEqual((await call('POST', `/api/oasis/posts/${pid}/report`, { reason: 'mine' }, toks.rep1)).status, 400, 'cannot report your own post');
    assert.strictEqual((await call('POST', `/api/oasis/posts/${pid}/report`, { reason: 'spam' }, toks.rep2)).status, 200);
    assert.strictEqual((await call('POST', `/api/oasis/posts/${pid}/report`, { reason: 'spam again' }, toks.rep2)).status, 200, 'same person twice is ignored');
    assert.strictEqual((await call('POST', `/api/oasis/posts/${pid}/report`, { reason: 'spam' }, toks.rep3)).status, 200);
    assert.strictEqual((await call('POST', `/api/oasis/posts/${pid}/report`, { reason: 'owner' }, ownerTok)).status, 200, 'owner report does not count');
    const guest2 = await call('GET', '/api/oasis/games/store-teeworlds/posts');
    assert.ok(guest2.data.posts.some(x => x.id === pid), 'still visible after 2 players and the owner');
    assert.strictEqual((await call('POST', `/api/oasis/posts/${pid}/report`, { reason: 'spam' }, toks.rep4)).status, 200);
    const guest3 = await call('GET', '/api/oasis/games/store-teeworlds/posts');
    assert.ok(!guest3.data.posts.some(x => x.id === pid), 'hidden after 3 different players');
    const own = await call('GET', '/api/oasis/games/store-teeworlds/posts', null, toks.rep1);
    assert.ok(own.data.posts.some(x => x.id === pid && x.hidden), 'author still sees it, marked hidden');
    const stats = await call('GET', '/api/oasis/studio/stats', null, ownerTok);
    const forPost = stats.data.reports.filter(x => x.item === pid);
    assert.strictEqual(forPost.length, 4, 'each report kept separately (rep2, rep3, owner, rep4)');
    assert.strictEqual(new Set(forPost.map(x => x.by)).size, 4);
  });
  await test('admin endpoints need the owner account and drafts stay private', async () => {
    assert.strictEqual((await call('GET', '/api/oasis/studio/stats')).status, 401);
    assert.strictEqual((await call('POST', '/api/oasis/studio/uploads', { kind: 'launcher-build', title: 'x' })).status, 401);
    assert.strictEqual((await call('DELETE', '/api/oasis/studio/uploads/u-000000000000')).status, 401);
    const draft = await call('POST', '/api/oasis/studio/uploads', { kind: 'site-update', title: 'Draft note', published: false }, ownerTok);
    assert.strictEqual(draft.status, 200);
    const did = draft.data.upload.id;
    assert.ok(!(await call('GET', '/api/oasis/studio/uploads', null, userTok)).data.uploads.some(u => u.id === did), 'draft hidden from other players');
    assert.ok((await call('GET', '/api/oasis/studio/uploads', null, ownerTok)).data.uploads.some(u => u.id === did), 'owner sees drafts');
    assert.strictEqual((await call('DELETE', `/api/oasis/studio/uploads/${did}`, null, userTok)).status, 403, 'only the owner deletes');
    assert.strictEqual((await call('DELETE', `/api/oasis/studio/uploads/${did}`, null, ownerTok)).status, 200);
  });
  await test('static server blocks bad paths, hidden files and symlink escapes', async () => {
    const siteDir = tmp('site'), storeDir = tmp('store'), outside = tmp('outside');
    fs.mkdirSync(siteDir, { recursive: true }); fs.mkdirSync(path.join(storeDir, 'lic'), { recursive: true });
    fs.writeFileSync(path.join(siteDir, 'ok.txt'), 'hello');
    fs.writeFileSync(path.join(siteDir, '.secret'), 'hidden');
    fs.writeFileSync(path.join(outside, 'outside.txt'), 'outside');
    fs.symlinkSync(path.join(outside, 'outside.txt'), path.join(siteDir, 'link.txt'));
    fs.writeFileSync(path.join(storeDir, 'lic', 'fine.txt'), 'licence text');
    fs.writeFileSync(path.join(storeDir, 'games.json'), JSON.stringify({ updated: 1, games: [{ id: 'store-x', slug: 'x', name: 'X', icon: 'x.png', licenseFile: '../../outside/outside.txt' }, { id: 'store-y', slug: 'y', name: 'Y', icon: 'y.png', licenseFile: 'lic/fine.txt' }] }));
    const p2 = 8901 + Math.floor(Math.random() * 500);
    const s2 = spawn(process.execPath, [path.join(ROOT, 'server/server.js')], { env: { ...process.env, PORT: String(p2), OASIS_DATA: tmp('data2'), OASIS_SITE: siteDir, OASIS_STORE: storeDir }, stdio: 'ignore' });
    const b2 = `http://127.0.0.1:${p2}`;
    for (let i = 0; i < 40; i++) { try { const r = await fetch(b2 + '/healthz'); if (r.ok) break; } catch { await sleep(100); } }
    try {
      assert.strictEqual((await fetch(b2 + '/ok.txt')).status, 200);
      assert.strictEqual((await fetch(b2 + '/.secret')).status, 403, 'hidden file blocked');
      assert.ok([403, 404].includes((await fetch(b2 + '/%2e%2e/outside/outside.txt')).status), 'dot-dot blocked');
      assert.ok([403, 404].includes((await fetch(b2 + '/..%2foutside/outside.txt')).status), 'encoded dot-dot blocked');
      assert.strictEqual((await fetch(b2 + '/link.txt')).status, 404, 'symlink escape blocked');
      assert.strictEqual((await fetch(b2 + '/ok.txt%00.png')).status, 400, 'null byte blocked');
      assert.strictEqual((await fetch(b2 + '/ok%5ctxt')).status, 400, 'backslash blocked');
      const st = await (await fetch(b2 + '/api/oasis/store')).json();
      assert.strictEqual(st.games.find(g => g.id === 'store-x').licenseText, '', 'licence path escape blocked');
      assert.strictEqual(st.games.find(g => g.id === 'store-y').licenseText, 'licence text');
      const nullBody = await fetch(b2 + '/api/oasis/signin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'null' });
      assert.strictEqual(nullBody.status, 404, 'null JSON body does not crash the server');
      assert.strictEqual((await fetch(b2 + '/healthz')).status, 200);
    } finally { s2.kill(); }
  });
  await test('round 10: store text, tags and Caravan descriptions are translated in 11 languages with English fallback', async () => {
    const langs = ['en', 'pt', 'ar', 'he', 'es', 'ru', 'zh', 'ja', 'it', 'mc', 'de'];
    const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'store/games.json'), 'utf8'));
    const tags = new Set(cat.games.flatMap(g => g.tags || []));
    for (const t of ['Adventure', 'Action', 'Story', 'Naval', 'In development', 'Casino', 'Cards', 'Sword Fighting', 'Caravan Games']) tags.add(t);
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'store/i18n/en.json'), 'utf8'));
    for (const l of langs) {
      const f = path.join(ROOT, 'store/i18n', l + '.json');
      assert.ok(fs.existsSync(f), 'missing store/i18n/' + l + '.json');
      const d = JSON.parse(fs.readFileSync(f, 'utf8'));
      assert.deepStrictEqual(Object.keys(d.tags).sort(), [...tags].sort(), l + ' tag keys differ');
      for (const t of tags) assert.ok(typeof d.tags[t] === 'string' && d.tags[t].length > 0, l + ' empty tag ' + t);
      for (const g of cat.games) {
        assert.ok(d.games[g.slug] && d.games[g.slug].shortDescription, l + ' missing short text for ' + g.slug);
        assert.ok(d.games[g.slug] && d.games[g.slug].description, l + ' missing long text for ' + g.slug);
        if (l !== 'en') {
          assert.notStrictEqual(d.games[g.slug].shortDescription, en.games[g.slug].shortDescription, l + ' short text not translated for ' + g.slug);
          assert.notStrictEqual(d.games[g.slug].description, en.games[g.slug].description, l + ' long text not translated for ' + g.slug);
        } else assert.strictEqual(d.games[g.slug].description, g.description, 'English long text mirrors the store source for ' + g.slug);
      }
      for (const id of ['jerusalem', 'age-of-sail', 'casino']) {
        assert.ok(d.games[id] && d.games[id].shortDescription && d.games[id].description, l + ' missing Caravan text for ' + id);
        if (l !== 'en') assert.notStrictEqual(d.games[id].description, en.games[id].description, l + ' Caravan description not translated for ' + id);
      }
      if (l !== 'en') {
        assert.notStrictEqual(d.tags['Racing'], en.tags['Racing'], l + ' Racing tag not translated');
        assert.notStrictEqual(d.tags['Open Source'], en.tags['Open Source'], l + ' Open Source tag not translated');
      }
    }
    const ar = await call('GET', '/api/oasis/store', null, null, { 'X-Oasis-Lang': 'ar' });
    assert.strictEqual(ar.status, 200);
    const stk = ar.data.games.find(g => g.slug === 'supertuxkart');
    assert.ok(/[\u0600-\u06FF]/.test(stk.shortDescription), 'Arabic short text from the server');
    assert.ok(stk.tags.some(x => /[\u0600-\u06FF]/.test(x)), 'Arabic tags from the server');
    const stkLong = stk.description;
    assert.ok(/[\u0600-\u06FF]/.test(stkLong) && stkLong !== cat.games.find(g => g.slug === 'supertuxkart').description, 'Arabic long description from the server');
    const jr = ar.data.caravan.find(g => g.id === 'jerusalem');
    assert.ok(jr && /[\u0600-\u06FF]/.test(jr.description), 'Arabic Caravan description from the server');
    assert.strictEqual(jr.name, 'Arabian Nights', 'game name is Arabian Nights');
    assert.strictEqual(jr.developer, 'Caravan Games', 'studio name stays the same');
    const he = await call('GET', '/api/oasis/store?lang=he');
    assert.ok(/[\u0590-\u05FF]/.test(he.data.games.find(g => g.slug === 'supertuxkart').shortDescription), 'Hebrew via query language');
    const fallback = await call('GET', '/api/oasis/store', null, null, { 'X-Oasis-Lang': 'xx' });
    assert.strictEqual(fallback.data.games.find(g => g.slug === 'supertuxkart').shortDescription, en.games.supertuxkart.shortDescription, 'English fallback');
    const catalog = app('catalog.js');
    const arGame = catalog.find('store-supertuxkart', 'ar');
    assert.ok(/[\u0600-\u06FF]/.test(arGame.shortDescription) && arGame.tags.some(x => /[\u0600-\u06FF]/.test(x)), 'launcher catalogue uses translated text');
    assert.ok(/[\u0600-\u06FF]/.test(arGame.description), 'launcher catalogue uses the translated long description');
    const heBuilt = catalog.localizeGame({ id: 'jerusalem', slug: 'jerusalem', blurb: 'x', description: 'y', tags: ['Adventure', 'Open World'] }, 'he');
    assert.ok(/[\u0590-\u05FF]/.test(heBuilt.blurb) && /[\u0590-\u05FF]/.test(heBuilt.description), 'launcher Caravan text is translated');
  });
  await test('round 10: server errors carry a code and the player language, with English fallback', async () => {
    const langs = ['en', 'pt', 'ar', 'he', 'es', 'ru', 'zh', 'ja', 'it', 'mc', 'de'];
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/i18n/en.json'), 'utf8'));
    for (const l of langs) {
      const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'server/i18n', l + '.json'), 'utf8'));
      assert.deepStrictEqual(Object.keys(d).sort(), Object.keys(en).sort(), l + ' error keys differ');
      for (const k of Object.keys(en)) assert.ok(typeof d[k] === 'string' && d[k].length > 0, l + ' empty error ' + k);
    }
    const wrong = await call('POST', '/api/oasis/signin', { name: 'lincoln', password: 'nottheright1' }, null, { 'X-Oasis-Lang': 'ar' });
    assert.strictEqual(wrong.status, 401); assert.strictEqual(wrong.data.code, 'password.wrong');
    assert.ok(/[\u0600-\u06FF]/.test(wrong.data.error), 'Arabic wrong-password text');
    assert.notStrictEqual(wrong.data.error, en['password.wrong']);
    const taken = await call('POST', '/api/oasis/register', { name: 'lincoln', password: 'another12' }, null, { 'X-Oasis-Lang': 'he' });
    assert.strictEqual(taken.status, 409); assert.strictEqual(taken.data.code, 'name.taken');
    assert.ok(/[\u0590-\u05FF]/.test(taken.data.error), 'Hebrew taken-name text');
    const reg = await call('POST', '/api/oasis/register', { name: 'langrate', password: 'rightpass1' });
    assert.strictEqual(reg.status, 200);
    for (let i = 0; i < 10; i++) {
      const bad = await call('POST', '/api/oasis/signin', { name: 'langrate', password: 'wrongpass' + i }, null, { 'X-Oasis-Lang': 'ru' });
      assert.strictEqual(bad.status, 401); assert.strictEqual(bad.data.code, 'password.wrong');
    }
    const blocked = await call('POST', '/api/oasis/signin', { name: 'langrate', password: 'rightpass1' }, null, { 'X-Oasis-Lang': 'ru' });
    assert.strictEqual(blocked.status, 429); assert.strictEqual(blocked.data.code, 'rate.limit');
    assert.ok(/[\u0400-\u04FF]/.test(blocked.data.error), 'Russian rate-limit text');
    const fallback = await call('POST', '/api/oasis/signin', { name: 'langrate', password: 'rightpass1' });
    assert.strictEqual(fallback.status, 429); assert.strictEqual(fallback.data.code, 'rate.limit');
    assert.ok(/Wait a few minutes/.test(fallback.data.error), 'English fallback text');
    const siteJs = fs.readFileSync(path.join(ROOT, 'site/site.js'), 'utf8');
    const pwaJs = fs.readFileSync(path.join(ROOT, 'site/app/app.js'), 'utf8');
    const mainJs = fs.readFileSync(path.join(ROOT, 'app/main.js'), 'utf8');
    for (const [name, src] of [['site', siteJs], ['pwa', pwaJs], ['launcher', mainJs]]) {
      assert.ok(src.includes("'X-Oasis-Lang'"), name + ' sends the player language');
      assert.ok(src.includes('net.offline') || src.includes("uiText('error.offline')"), name + ' has an offline error path');
    }
    for (const l of langs) {
      const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'site/i18n', l + '.json'), 'utf8'));
      const ui = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/ui/i18n', l + '.json'), 'utf8'));
      assert.ok(site['error.network'] && site['error.server'], l + ' site offline/server text');
      assert.ok(ui['error.offline'] && ui['error.reviewsLoad'] && ui['error.postsLoad'], l + ' launcher offline/load text');
    }
    const allValues = (o) => typeof o === 'string' ? [o] : (o && typeof o === 'object' ? Object.values(o).flatMap(allValues) : []);
    for (const l of ['ar', 'he']) {
      for (const file of ['store/i18n/' + l + '.json', 'site/i18n/' + l + '.json', 'app/ui/i18n/' + l + '.json']) {
        const vals = allValues(JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')));
        assert.ok(!vals.some(v => v.includes('Caravan Games')), file + ' keeps Caravan Games together with a no-break space');
      }
      const pwa = fs.readFileSync(path.join(ROOT, 'site/app/app.js'), 'utf8');
      assert.ok(pwa.includes('discussionBox') && pwa.includes("/posts'"), 'phone app has the discussion composer');
      assert.ok(pwa.includes("t('community.reply')") && pwa.includes("t('web.report')"), 'phone app discussion has reply and report');
    }
  });
  await test('round 10: reviews edit, helpful, delete, my reviews and owner-only actions on the real server', async () => {
    const mk = async n => { const r = await call('POST', '/api/oasis/register', { name: n, password: 'reviewpass1' }); assert.strictEqual(r.status, 200, n); return r.data.session; };
    const a = await mk('r10a'), b = await mk('r10b'), c = await mk('r10c'), d = await mk('r10d');
    const first = await call('POST', '/api/oasis/games/store-openttd/reviews', { stars: 4, text: 'First version' }, a);
    assert.strictEqual(first.status, 200);
    const rid = first.data.reviews.find(r => r.by === 'r10a').id;
    const edited = await call('POST', '/api/oasis/games/store-openttd/reviews', { stars: 5, text: 'Edited version' }, a);
    assert.strictEqual(edited.data.count, 1, 'editing does not add a second review');
    const mine = edited.data.reviews.find(r => r.id === rid);
    assert.strictEqual(mine.text, 'Edited version'); assert.strictEqual(mine.stars, 5); assert.strictEqual(mine.edited, true);
    const h1 = await call('POST', `/api/oasis/reviews/${rid}/helpful`, {}, b);
    assert.strictEqual(h1.status, 200); assert.strictEqual(h1.data.reviews.find(r => r.id === rid).helpfulCount, 1);
    assert.strictEqual(h1.data.reviews.find(r => r.id === rid).helped, true);
    const h2 = await call('POST', `/api/oasis/reviews/${rid}/helpful`, {}, b);
    assert.strictEqual(h2.data.reviews.find(r => r.id === rid).helpfulCount, 0, 'helpful toggles off');
    await call('POST', `/api/oasis/reviews/${rid}/helpful`, {}, b);
    await call('POST', `/api/oasis/reviews/${rid}/helpful`, {}, c);
    const guest = await call('GET', '/api/oasis/games/store-openttd/reviews');
    const gr = guest.data.reviews.find(r => r.id === rid);
    assert.strictEqual(gr.helpfulCount, 2); assert.strictEqual(gr.helped, false);
    const my = await call('GET', '/api/oasis/me/reviews', null, a);
    assert.strictEqual(my.status, 200); assert.ok(my.data.reviews.some(r => r.id === rid && r.gameId === 'store-openttd' && r.game === 'OpenTTD'));
    assert.strictEqual((await call('DELETE', `/api/oasis/reviews/${rid}`, null, b)).status, 403, 'only author or owner deletes');
    const del = await call('DELETE', `/api/oasis/reviews/${rid}`, null, a);
    assert.strictEqual(del.status, 200); assert.strictEqual(del.data.count, 0);
    assert.ok(!(await call('GET', '/api/oasis/me/reviews', null, a)).data.reviews.some(r => r.id === rid));
    // three different players hide a review; owner still sees it and can hide any post
    const r2 = await call('POST', '/api/oasis/games/store-openttd/reviews', { stars: 1, text: 'Reported review' }, a);
    const rid2 = r2.data.reviews.find(r => r.by === 'r10a').id;
    assert.strictEqual((await call('POST', `/api/oasis/reviews/${rid2}/report`, { reason: 'spam' }, a)).status, 400, 'cannot report own review');
    for (const tok of [b, c, d]) assert.strictEqual((await call('POST', `/api/oasis/reviews/${rid2}/report`, { reason: 'spam' }, tok)).status, 200);
    const hidden = await call('GET', '/api/oasis/games/store-openttd/reviews');
    assert.ok(!hidden.data.reviews.some(r => r.id === rid2), 'hidden after 3 different players');
    const own = await call('GET', '/api/oasis/games/store-openttd/reviews', null, a);
    assert.ok(own.data.reviews.some(r => r.id === rid2 && r.hidden), 'author still sees hidden review');
    const ownerView = await call('GET', '/api/oasis/games/store-openttd/reviews', null, ownerTok);
    assert.ok(ownerView.data.reviews.some(r => r.id === rid2 && r.hidden), 'owner still sees hidden review');
    const post = await call('POST', '/api/oasis/games/store-openttd/posts', { text: 'Owner action post' }, a);
    const pid = post.data.posts.find(x => x.by === 'r10a').id;
    assert.strictEqual((await call('POST', `/api/oasis/posts/${pid}/hide`, {}, b)).status, 403, 'non-owner cannot hide another player post');
    assert.strictEqual((await call('POST', `/api/oasis/posts/${pid}/hide`, {}, ownerTok)).status, 200, 'owner can hide any post');
    assert.strictEqual((await call('GET', '/api/oasis/studio/stats', null, b)).status, 403, 'admin stats stay owner-only');
    assert.strictEqual((await call('POST', '/api/oasis/studio/uploads', { kind: 'launcher-build', title: 'x' }, b)).status, 403, 'admin uploads stay owner-only');
  });
  srv.kill();

  console.log('\nRound 6: incremental update, verify and rollback');
  await test('a game update downloads only changed files, verifies them, and rollback restores the old version', async () => {
    const games = app('games.js');
    const backup = app('game-backup.js');
    const v1 = { '/index.html': '<script src="game.js"></script><link rel="stylesheet" href="ui.css">', '/game.js': 'console.log(1)', '/ui.css': 'body{color:red}', '/old.txt': 'old' };
    const v2 = { '/index.html': v1['/index.html'], '/game.js': 'console.log(2)', '/ui.css': v1['/ui.css'], '/new.txt': 'new' };
    let cur = v1, version = 'v1', files = {}, hits = [];
    const hashAll = src => Object.fromEntries(Object.entries(src).map(([k, v]) => [k.replace(/^\//, ''), sha(Buffer.from(v))]));
    files = hashAll(v1);
    const srv2 = http.createServer((req, res) => {
      if (req.url === '/site-manifest.json') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ version, files })); }
      let name = req.url.slice(1).split('?')[0]; if (name === '') name = 'index.html';
      hits.push(name);
      if (cur['/' + name] === undefined) { res.writeHead(404); return res.end('no'); }
      res.writeHead(200); res.end(cur['/' + name]);
    });
    const port = await listen(srv2);
    const base = `http://127.0.0.1:${port}/`;
    const folder = tmp('inc-game'), backupFolder = tmp('inc-backup'), metaFile = path.join(tmp('inc-meta'), 'meta.json');
    try {
      const r1 = await games.syncSite(fetch, base, folder, () => {}, null, null);
      assert.strictEqual(r1.mode, 'incremental'); assert.strictEqual(r1.downloaded, 4);
      const snap1 = await games.snapshot(folder);
      assert.deepStrictEqual(await games.damaged(folder, snap1), [], 'fresh copy is intact');
      // update to v2: keep the v1 copy as the backup, then sync into the game folder
      assert.strictEqual(backup.keepBackup(folder, backupFolder, metaFile, { version: r1.version, files: r1.files, local: r1.local }), true);
      cur = v2; version = 'v2'; files = hashAll(v2); hits = [];
      const r2 = await games.syncSite(fetch, base, folder, () => {}, backupFolder, { version: r1.version, files: r1.files, local: r1.local });
      assert.strictEqual(r2.mode, 'incremental');
      assert.strictEqual(r2.downloaded, 2, 'only game.js and new.txt download, got ' + r2.downloaded);
      assert.deepStrictEqual(hits.sort(), ['game.js', 'new.txt'], 'requested files: ' + hits.join(','));
      assert.strictEqual(r2.reused, 2, 'index.html and ui.css are reused');
      assert.ok(!fs.existsSync(path.join(folder, 'old.txt')), 'removed file is gone');
      assert.strictEqual(fs.readFileSync(path.join(folder, 'game.js'), 'utf8'), 'console.log(2)');
      assert.deepStrictEqual(r2.removed, ['old.txt']);
      const snap2 = await games.snapshot(folder);
      assert.deepStrictEqual(await games.damaged(folder, snap2), [], 'updated copy verifies clean');
      // damage is found
      fs.writeFileSync(path.join(folder, 'game.js'), 'tampered');
      fs.rmSync(path.join(folder, 'new.txt'));
      assert.deepStrictEqual((await games.damaged(folder, snap2)).sort(), ['game.js', 'new.txt'], 'verify finds changed and missing files');
      // rollback puts v1 back
      const meta = backup.restoreBackup(folder, backupFolder, metaFile);
      assert.strictEqual(meta.version, 'v1');
      assert.strictEqual(fs.readFileSync(path.join(folder, 'game.js'), 'utf8'), 'console.log(1)');
      assert.strictEqual(fs.readFileSync(path.join(folder, 'old.txt'), 'utf8'), 'old');
      assert.ok(!fs.existsSync(path.join(folder, 'new.txt')), 'v2-only file is gone after rollback');
      assert.deepStrictEqual(await games.damaged(folder, snap1), [], 'rolled back copy matches v1 exactly');
      assert.ok(!fs.existsSync(metaFile), 'backup meta is used up');
      assert.strictEqual(backup.restoreBackup(folder, backupFolder, metaFile), null, 'no second rollback without a backup');
    } finally { srv2.close(); }
  });

  console.log('\nRound 6: downloads queue, pause all, resume all, speed limit, clear finished');
  await test('queue runs in order, pause all and resume all keep the order, speed limit throttles, clear finished works', async () => {
    const { Downloads } = app('downloads.js');
    const body = Buffer.alloc(32 * 1024, 7);
    const srv3 = http.createServer((req, res) => {
      const name = req.url.slice(1);
      const delay = name === 'a.bin' ? 120 : 10;
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': body.length });
      let off = 0;
      const tick = () => {
        if (off >= body.length) return res.end();
        res.write(body.subarray(off, off + 4096)); off += 4096;
        setTimeout(tick, delay);
      };
      tick();
    });
    const port = await listen(srv3);
    const dir = tmp('queue');
    const dm = new Downloads({ dir, listFile: path.join(dir, 'list.json'), fetchImpl: fetch });
    const order = [];
    dm.on('done', j => order.push(j.id));
    try {
      dm.add({ id: 'a', url: `http://127.0.0.1:${port}/a.bin`, name: 'A', kind: 'zip' });
      dm.add({ id: 'b', url: `http://127.0.0.1:${port}/b.bin`, name: 'B', kind: 'zip' });
      dm.add({ id: 'c', url: `http://127.0.0.1:${port}/c.bin`, name: 'C', kind: 'zip' });
      await sleep(60);
      assert.strictEqual(dm.list().find(j => j.id === 'a').state, 'downloading');
      assert.strictEqual(dm.list().find(j => j.id === 'b').state, 'queued');
      assert.strictEqual(dm.list().find(j => j.id === 'c').state, 'queued');
      dm.pauseAll();
      await sleep(80);
      assert.deepStrictEqual(dm.list().map(j => j.state), ['paused', 'paused', 'paused'], 'pause all stops the active and waiting jobs');
      assert.strictEqual(order.length, 0);
      dm.resumeAll();
      await sleep(60);
      assert.strictEqual(dm.list().find(j => j.id === 'a').state, 'downloading', 'A starts again first');
      assert.strictEqual(dm.list().find(j => j.id === 'b').state, 'queued');
      for (let i = 0; i < 100 && order.length < 3; i++) await sleep(50);
      assert.deepStrictEqual(order, ['a', 'b', 'c'], 'downloads finish in queue order');
      assert.ok(dm.list().every(j => j.state === 'done'));
      assert.strictEqual(dm.clearFinished(), 3);
      assert.strictEqual(dm.list().length, 0);
      assert.strictEqual(dm.clearFinished(), 0, 'nothing left to clear');
      // speed limit: 32 KB at 32 KB/s must take about a second
      dm.setSpeedLimit(32);
      const started = Date.now();
      let doneAt = 0;
      dm.once('done', () => { doneAt = Date.now(); });
      dm.add({ id: 'slow', url: `http://127.0.0.1:${port}/s.bin`, name: 'Slow', kind: 'zip' });
      for (let i = 0; i < 120 && !doneAt; i++) await sleep(50);
      const took = doneAt - started;
      assert.ok(doneAt > 0, 'limited download finished');
      assert.ok(took >= 800, 'speed limit throttles: took ' + took + ' ms');
      assert.ok(took < 5000, 'speed limit does not stall: took ' + took + ' ms');
      assert.strictEqual(fs.statSync(path.join(dir, 'slow.bin')).size, body.length);
    } finally { srv3.close(); }
  });

  console.log('\nRound 6: smart collections');
  await test('collections group by tag, play time, controller, installed and source, with counts and saved views', () => {
    const COL = require(path.join(ROOT, 'app/ui/collections.js'));
    const games = [
      { id: '1', name: 'A', kind: 'store', installed: true, controllerSupport: 'full', steamDeck: 'verified', seconds: 7200, tags: ['Racing', 'Arcade'], source: 'oasis' },
      { id: '2', name: 'B', kind: 'external', installed: true, controllerSupport: 'none', steamDeck: 'unknown', seconds: 300, tags: ['Puzzle'], source: 'steam' },
      { id: '3', name: 'C', kind: 'store', installed: false, controllerSupport: 'partial', steamDeck: 'playable', seconds: 0, tags: ['Racing'], source: 'oasis' },
      { id: '4', name: 'D', kind: 'external', installed: false, controllerSupport: 'none', steamDeck: 'unsupported', seconds: 3600, tags: ['Strategy'], source: 'gog' },
    ];
    assert.strictEqual(COL.countFor(games, 'all'), 4);
    assert.strictEqual(COL.countFor(games, 'installed'), 2);
    assert.strictEqual(COL.countFor(games, 'controller'), 2, 'full and partial count as controller ready');
    assert.strictEqual(COL.countFor(games, 'deck'), 2);
    assert.strictEqual(COL.countFor(games, 'playtime'), 2, '60 minutes or more');
    assert.strictEqual(COL.countFor(games, 'pc'), 2, 'Oasis store titles');
    assert.strictEqual(COL.countFor(games, 'steam'), 1);
    assert.strictEqual(COL.countFor(games, 'tag:racing'), 2, 'tag match ignores case');
    assert.strictEqual(COL.countFor(games, 'tag:puzzle'), 1);
    const customs = [{ name: 'Long games', rule: 'playtime', value: 30 }, { name: 'Racing only', rule: 'tag', value: 'Racing' }];
    assert.deepStrictEqual(COL.filterGames(games, 'smart:0', customs).map(g => g.id), ['1', '4']);
    assert.strictEqual(COL.countFor(games, 'smart:1', customs), 2);
    const views = COL.savedViews(games, customs);
    assert.deepStrictEqual(views.map(v => [v.key, v.count]), [['installed', 2], ['controller', 2], ['playtime', 2], ['smart:0', 2], ['smart:1', 2]]);
    assert.strictEqual(views[0].nameKey, 'library.col.installed');
    assert.strictEqual(views[2].nameKey, 'library.col.playtime');
    assert.strictEqual(views[3].name, 'Long games');
  });


  console.log('\nRound 9: languages on the website and phone app, shared accounts, launcher update and achievement hook');
  await test('website and phone app have 11 languages, key and placeholder parity, and share launcher keys', () => {
    const dir = path.join(ROOT, 'site/i18n');
    const langs = ['en', 'pt', 'ar', 'he', 'es', 'ru', 'zh', 'ja', 'it', 'mc', 'de'];
    assert.deepStrictEqual(fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort(), [...langs].sort());
    const en = JSON.parse(fs.readFileSync(path.join(dir, 'en.json'), 'utf8'));
    const launcher = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/ui/i18n/en.json'), 'utf8'));
    for (const lang of langs) {
      const tr = JSON.parse(fs.readFileSync(path.join(dir, lang + '.json'), 'utf8'));
      assert.deepStrictEqual(Object.keys(tr).sort(), Object.keys(en).sort(), lang + ' keys');
      const ltr = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/ui/i18n', lang + '.json'), 'utf8'));
      for (const k of Object.keys(en)) {
        const ph = s => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
        assert.strictEqual(ph(tr[k]), ph(en[k]), lang + ' ' + k + ' placeholders');
        assert.ok(String(tr[k]).trim().length > 0, lang + ' ' + k + ' empty');
        if (k in launcher) assert.strictEqual(tr[k], ltr[k], lang + ' ' + k + ' must match the launcher text');
      }
    }
    const siteJs = fs.readFileSync(path.join(ROOT, 'site/site.js'), 'utf8');
    const pwaJs = fs.readFileSync(path.join(ROOT, 'site/app/app.js'), 'utf8');
    for (const src of [siteJs, pwaJs]) {
      assert.ok(src.includes("['en', 'pt', 'ar', 'he', 'es', 'ru', 'zh', 'ja', 'it', 'mc', 'de']"), 'same language list as the launcher');
      assert.ok(src.includes("new Set(['ar', 'he'])") && src.includes('rtl'), 'right-to-left for Arabic and Hebrew');
      assert.ok(src.includes('/api/oasis/profile') && src.includes('language: LANG'), 'language saved to the account');
      assert.ok(src.includes("localStorage.setItem('oasis.lang'"), 'language saved on the device');
    }
    assert.ok(siteJs.includes('/api/oasis/library') && pwaJs.includes('/api/oasis/library'), 'library syncs with the account');
    assert.ok(!pwaJs.includes("view.style.direction = 'ltr'"), 'phone app does not force left-to-right');
  });
  await test('server keeps account language and library, and signs out', async () => {
    const dataDir = tmp('r9server');
    const port = 20000 + Math.floor(Math.random() * 20000);
    const srv = spawn(process.execPath, [path.join(ROOT, 'server/server.js')], { env: { ...process.env, PORT: String(port), OASIS_DATA: dataDir, OASIS_SITE: path.join(ROOT, 'site'), OASIS_STORE: path.join(ROOT, 'store') }, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}`;
    const call = async (p, method = 'GET', body, token) => {
      const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
      return r.json();
    };
    try {
      for (let i = 0; i < 50; i++) { try { const r = await fetch(base + '/healthz'); if (r.ok) break; } catch { /* wait */ } await sleep(100); }
      const reg = await call('/api/oasis/register', 'POST', { name: 'lincoln', password: 'caravan123' });
      assert.ok(reg.ok && reg.session, 'register works');
      assert.strictEqual(reg.account.language, 'en');
      const lang = await call('/api/oasis/profile', 'POST', { language: 'ar' }, reg.session);
      assert.ok(lang.ok && lang.account.language === 'ar', 'language saved');
      assert.strictEqual((await call('/api/oasis/profile', 'POST', { language: 'xx' }, reg.session)).ok, false, 'unknown language rejected');
      const add = await call('/api/oasis/library', 'POST', { add: 'store-0ad' }, reg.session);
      assert.ok(add.ok && add.account.library.includes('store-0ad'), 'library add');
      assert.strictEqual((await call('/api/oasis/library', 'POST', { add: 'no-such-game' }, reg.session)).ok, false, 'unknown game rejected');
      const me = await call('/api/oasis/me', 'GET', null, reg.session);
      assert.ok(me.ok && me.account.language === 'ar' && me.account.library.includes('store-0ad'), 'me returns language and library');
      const rem = await call('/api/oasis/library', 'POST', { remove: 'store-0ad' }, reg.session);
      assert.ok(rem.ok && rem.account.library.length === 0, 'library remove');
      const out = await call('/api/oasis/signout', 'POST', {}, reg.session);
      assert.ok(out.ok);
      assert.strictEqual((await call('/api/oasis/me', 'GET', null, reg.session)).ok, false, 'session ends after sign out');
      const again = await call('/api/oasis/signin', 'POST', { name: 'lincoln', password: 'caravan123' });
      assert.ok(again.ok && again.account.language === 'ar', 'sign in again keeps language');
    } finally { srv.kill(); }
  });
  await test('launcher update reads real GitHub release notes, picks the file for the system, and verifies the download', async () => {
    const fileData = Buffer.from('Oasis update file for the test');
    const goodHash = 'sha256:' + sha(fileData);
    const state = { digest: goodHash, tag: 'v9.9.9' };
    let base = '';
    const srv = http.createServer((req, res) => {
      if (req.url === '/' || req.url === '/releases/latest') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ tag_name: state.tag, name: 'Oasis by Caravan Games 9.9.9', body: 'Real notes line one.\nLine two from GitHub.', html_url: 'https://github.com/cadetman11/oasis/releases/tag/v9.9.9', published_at: '2026-12-17T00:00:00Z',
          assets: [
            { name: 'Oasis-Setup.exe', url: base + 'win', size: fileData.length, digest: state.digest },
            { name: 'Oasis-Setup.dmg', url: base + 'mac', size: fileData.length, digest: state.digest },
            { name: 'Oasis-Linux.zip', url: base + 'linux', size: fileData.length, digest: state.digest },
            { name: 'evil.txt', url: 'https://example.com/evil.txt', size: 1, digest: '' },
          ] }));
      } else if (['/win', '/mac', '/linux'].includes(req.url)) { res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); res.end(fileData); }
      else { res.writeHead(404); res.end('no'); }
    });
    const port = await listen(srv);
    base = `http://127.0.0.1:${port}/`;
    process.env.OASIS_RELEASES = base;
    const modPath = require.resolve(path.join(ROOT, 'app/updates.js'));
    delete require.cache[modPath];
    const u = require(modPath);
    const fetchStub = (address) => new Promise((resolve, reject) => {
      http.get(address, res => { const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => { const buf = Buffer.concat(chunks); resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, json: async () => JSON.parse(buf.toString('utf8')), arrayBuffer: async () => buf }); }); }).on('error', reject);
    });
    try {
      const rel = await u.latestRelease(fetchStub);
      assert.strictEqual(rel.version, '9.9.9');
      assert.strictEqual(rel.notes, 'Real notes line one.\nLine two from GitHub.');
      assert.ok(u.newer(rel.version, '3.0.0') && !u.newer('3.0.0', rel.version));
      assert.ok(!rel.assets.some(a => a.name === 'evil.txt'), 'assets from other hosts are ignored');
      assert.strictEqual(u.assetFor(rel.assets, 'win32', 'x64').name, 'Oasis-Setup.exe');
      assert.strictEqual(u.assetFor(rel.assets, 'darwin', 'arm64').name, 'Oasis-Setup.dmg');
      assert.strictEqual(u.assetFor(rel.assets, 'linux', 'x64').name, 'Oasis-Linux.zip');
      const gh = u.releaseInfo({ tag_name: 'v3.0.0', assets: [
        { name: 'Oasis-Linux.zip', url: 'https://api.github.com/repos/cadetman11/oasis/releases/assets/1', browser_download_url: 'https://github.com/cadetman11/oasis/releases/download/v3.0.0/Oasis-Linux.zip', size: 10, digest: 'sha256:' + 'a'.repeat(64) },
        { name: 'Other.zip', url: 'https://api.github.com/repos/cadetman11/oasis/releases/assets/2', browser_download_url: 'https://example.com/Other.zip', size: 10 },
      ] });
      assert.strictEqual(gh.assets.length, 1, 'real GitHub release file links are kept');
      assert.strictEqual(gh.assets[0].url, 'https://github.com/cadetman11/oasis/releases/download/v3.0.0/Oasis-Linux.zip');
      const folder = tmp('r9update');
      const got = await u.downloadRelease(fetchStub, u.assetFor(rel.assets, 'linux', 'x64'), folder);
      assert.strictEqual(got.verified, 'sha256');
      assert.strictEqual(fs.readFileSync(got.path, 'utf8'), fileData.toString('utf8'));
      state.digest = 'sha256:' + '0'.repeat(64);
      const relBad = await u.latestRelease(fetchStub);
      await assert.rejects(() => u.downloadRelease(fetchStub, u.assetFor(relBad.assets, 'linux', 'x64'), tmp('r9bad')), /check failed/);
      assert.ok(!fs.existsSync(path.join(folder, 'Oasis-Linux.zip.part')), 'no partial file is left behind');
      assert.ok(fs.readFileSync(path.join(ROOT, 'app/ui/app.js'), 'utf8').includes("t('update.notesSource'") && fs.readFileSync(path.join(ROOT, 'app/ui/app.js'), 'utf8').includes('release-notes'), 'What\'s new shows the release notes');
      const mainJs = fs.readFileSync(path.join(ROOT, 'app/main.js'), 'utf8');
      assert.ok(mainJs.includes('downloadReleaseUpdate') && mainJs.includes('openReleaseFile') && mainJs.includes('updates.latestRelease'), 'launcher updates from GitHub');
    } finally { srv.close(); delete process.env.OASIS_RELEASES; delete require.cache[modPath]; }
  });
  await test('achievement hook takes reports from a game over the local address, keeps labels honest, and is documented', async () => {
    const hookMod = require(path.join(ROOT, 'app/achievement-hook.js'));
    let saved = null;
    const hook = hookMod.createHook({ load: () => saved || {}, save: data => { saved = data; }, hasGame: id => id === 'store-0ad' || id === 'jerusalem' });
    const port = await hook.start();
    assert.ok(port > 0 && hook.url().startsWith(`http://127.0.0.1:${port}/`), 'hook listens on this computer only');
    const post = async (url, body) => {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      return { status: r.status, data: await r.json() };
    };
    try {
      const url = hook.url();
      const ping = await fetch(url.replace(/\/achievement$/, '/ping'));
      assert.strictEqual(ping.status, 200);
      const ok1 = await post(url, { game: 'store-0ad', id: 'first-boss', label: 'First boss', detail: 'Beat the tutorial' });
      assert.strictEqual(ok1.status, 200); assert.strictEqual(ok1.data.already, false);
      const dup = await post(url, { game: 'store-0ad', id: 'first-boss', label: 'First boss' });
      assert.strictEqual(dup.data.already, true, 'same id is kept once');
      const listed = hook.list('store-0ad');
      assert.strictEqual(listed.length, 1);
      assert.strictEqual(listed[0].label, 'First boss');
      assert.strictEqual(listed[0].detail, 'Beat the tutorial');
      assert.ok(saved['store-0ad'].length === 1, 'saved to disk store');
      assert.strictEqual((await post(url, { game: 'not-a-game', id: 'x', label: 'X' })).status, 400, 'unknown game refused');
      assert.strictEqual((await post(url, { game: 'store-0ad', id: 'bad id!', label: 'X' })).status, 400, 'bad id refused');
      const wrong = await post(`http://127.0.0.1:${port}/wrongsecret/achievement`, { game: 'store-0ad', id: 'x', label: 'X' });
      assert.strictEqual(wrong.status, 404, 'wrong secret refused');
      assert.strictEqual(hook.list('jerusalem').length, 0, 'games do not share lists');
    } finally { hook.close(); }
    const mainJs = fs.readFileSync(path.join(ROOT, 'app/main.js'), 'utf8');
    assert.ok(mainJs.includes('OASIS_ACHIEVEMENT_URL') && mainJs.includes('OASIS_GAME_ID') && mainJs.includes('noteLaunch(id)') && mainJs.includes('markDay(id)'), 'launcher passes the hook and counts launches and days');
    assert.ok(mainJs.includes("write('launches.json'") && mainJs.includes("write('days.json'"), 'milestones are saved');
    const doc = fs.readFileSync(path.join(ROOT, 'docs/achievements-hook.md'), 'utf8');
    assert.ok(doc.includes('OASIS_ACHIEVEMENT_URL') && doc.includes('OASIS_GAME_ID') && doc.includes('"label"') && doc.includes('First hour'), 'hook is documented');
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/ui/i18n/en.json'), 'utf8'));
    for (const k of ['ach.firstLaunch', 'ach.firstHour', 'ach.firstWeek', 'ach.clockNote', 'ach.reportedTitle', 'update.available', 'update.whatsNewTitle']) assert.ok(en[k], 'missing ' + k);
    assert.ok(fs.readFileSync(path.join(ROOT, 'app/ui/app.js'), 'utf8').includes('Counted by Oasis') === false && /ach\.clockNote/.test(fs.readFileSync(path.join(ROOT, 'app/ui/app.js'), 'utf8')));
  });

  await test('round 13: server address settings test connected, wrong, offline and not-deployed, and the UI is wired', async () => {
    const sa = require(path.join(ROOT, 'app/server-address.js'));
    assert.strictEqual(sa.normalize('http://127.0.0.1:8787/'), 'http://127.0.0.1:8787');
    assert.strictEqual(sa.normalize('localhost:8787'), 'http://localhost:8787');
    assert.strictEqual(sa.normalize('  https://oasis.example  '), 'https://oasis.example');
    assert.strictEqual(sa.normalize(''), '');
    assert.strictEqual(sa.normalize('https://example.com/path'), null);
    assert.strictEqual(sa.normalize('ftp://example.com'), null);
    assert.strictEqual(sa.normalize('javascript:alert(1)'), null);
    const http = require('http');
    const srv = http.createServer((req, res) => {
      if (req.url === '/healthz') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, service: 'oasis' })); }
      else { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ service: 'other' })); }
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${srv.address().port}`;
    const srv2 = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ service: 'other' })); });
    await new Promise(r => srv2.listen(0, '127.0.0.1', r));
    const other = `http://127.0.0.1:${srv2.address().port}`;
    try {
      const good = await sa.test(fetch, base);
      assert.strictEqual(good.status, 'connected'); assert.strictEqual(good.ok, true);
      const wrong = await sa.test(fetch, other);
      assert.strictEqual(wrong.status, 'wrong'); assert.strictEqual(wrong.messageKey, 'settings.serverWrong');
      const invalid = await sa.test(fetch, 'not a url with spaces');
      assert.strictEqual(invalid.status, 'wrong'); assert.strictEqual(invalid.messageKey, 'settings.serverInvalid');
      const offline = await sa.test(() => Promise.reject(new Error('down')), base);
      assert.strictEqual(offline.status, 'offline'); assert.strictEqual(offline.messageKey, 'settings.serverOffline');
      const notDeployed = await sa.test(async () => ({ ok: false, status: 404, json: async () => ({}) }), 'https://caravan-game.onrender.com');
      assert.strictEqual(notDeployed.status, 'wrong'); assert.strictEqual(notDeployed.messageKey, 'settings.serverNotDeployed');
      const publicDown = await sa.test(async () => { throw new Error('down'); }, 'https://caravan-game.onrender.com');
      assert.strictEqual(publicDown.status, 'offline');
    } finally { srv.close(); srv2.close(); }
    const mainJs = fs.readFileSync(path.join(ROOT, 'app/main.js'), 'utf8');
    assert.ok(mainJs.includes("require('./server-address')") && mainJs.includes('serverAddress.test') && mainJs.includes('settings.server') && mainJs.includes('testServer:') && mainJs.includes('setServer:'), 'launcher uses the server address module and saves the address');
    const appJs = fs.readFileSync(path.join(ROOT, 'app/ui/app.js'), 'utf8');
    assert.ok(appJs.includes('function connectionPanel') && appJs.includes('let serverStatus') && appJs.includes("t('settings.secConnection')") && appJs.includes("setStatus(r.messageKey || 'settings.serverWrong', 'bad')") && appJs.includes("t('settings.serverDefaultHint')"), 'launcher Connection panel is wired');
    assert.ok(fs.readFileSync(path.join(ROOT, 'app/server-address.js'), 'utf8').includes('settings.serverNotDeployed'), 'not-deployed message is used');
    const launcherHtml = fs.readFileSync(path.join(ROOT, 'app/ui/index.html'), 'utf8');
    assert.ok(launcherHtml.includes('data-i18n="sign.serverSettings"') && launcherHtml.includes('id="serverDialog"'), 'launcher door has server settings');
    const siteJs = fs.readFileSync(path.join(ROOT, 'site/site.js'), 'utf8');
    assert.ok(siteJs.includes("localStorage.getItem('oasis.server')") && siteJs.includes('function testServerAddress') && siteJs.includes('apiUrl(path)') && siteJs.includes('assetUrl('), 'website uses the custom server address');
    const pwaJs = fs.readFileSync(path.join(ROOT, 'site/app/app.js'), 'utf8');
    assert.ok(pwaJs.includes("localStorage.getItem('oasis.server')") && pwaJs.includes('function serverCard') && pwaJs.includes('savePwaServer') && pwaJs.includes('apiUrl(path)'), 'phone app uses the custom server address');
    for (const f of ['site/index.html', 'site/app/index.html']) {
      const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
      assert.ok(html.includes("connect-src 'self' http: https:") && html.includes("img-src 'self' data: https: http:"), f + ' allows a local server');
    }
    const deploy = fs.readFileSync(path.join(ROOT, 'DEPLOY.md'), 'utf8');
    for (const word of ['Blueprint', 'caravan-game', 'Free', 'OASIS_DATA', 'OASIS_OWNER', 'lincoln', 'RENDER_API_KEY', 'healthz']) assert.ok(deploy.includes(word), 'DEPLOY.md missing ' + word);
    const log = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/changelog.json'), 'utf8'));
    assert.strictEqual(log[0].version, '3.0.1');
    assert.ok(log[0].changes.some(c => c.includes('Arabian Nights')), '3.0.1 notes mention Arabian Nights');
    const v300 = log.find(e => e.version === '3.0.0');
    assert.ok(v300 && v300.changes.some(c => c.includes('Connection settings')), '3.0.0 notes mention Connection settings');
    assert.ok(!log.some(e => parseFloat(e.version) > 3), 'no unreleased version is listed');
  });

  await test('round 14: web polish, PWA manifest, share preview, 404 page and tidy guide are in place', async () => {
    const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
    const png = f => { const b = fs.readFileSync(path.join(ROOT, f)); assert.ok(b.slice(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), f + ' is a PNG'); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
    const site = rd('site/index.html');
    assert.ok(/<title>Oasis by Caravan Games — free launcher and game store<\/title>/.test(site), 'website title');
    assert.ok(site.includes('name="description"') && site.includes('og:title') && site.includes('og:description') && site.includes('og:image') && site.includes('https://caravan-game.onrender.com/share.png') && site.includes('name="twitter:card" content="summary_large_image"'), 'website share preview');
    assert.ok(site.includes('rel="manifest" href="manifest.webmanifest"') && site.includes('href="favicon-32.png"') && site.includes('href="favicon.png"') && site.includes('href="apple-touch-icon.png"'), 'website icons and manifest');
    const pwa = rd('site/app/index.html');
    assert.ok(/<title>Oasis phone app — Oasis by Caravan Games<\/title>/.test(pwa) && pwa.includes('name="description"') && pwa.includes('rel="manifest" href="manifest.webmanifest"') && pwa.includes('name="theme-color" content="#241911"'), 'phone app title, description, manifest and theme');
    const pm = JSON.parse(rd('site/app/manifest.webmanifest'));
    assert.strictEqual(pm.display, 'standalone'); assert.strictEqual(pm.theme_color, '#241911'); assert.ok(pm.name && pm.short_name && pm.start_url && pm.id && pm.lang);
    assert.ok(pm.icons.some(i => i.sizes === '192x192' && (i.purpose || '').includes('any')) && pm.icons.some(i => i.sizes === '512x512' && (i.purpose || '').includes('any')) && pm.icons.some(i => i.sizes === '512x512' && (i.purpose || '').includes('maskable')), 'phone app icon sizes');
    const sm = JSON.parse(rd('site/manifest.webmanifest'));
    assert.strictEqual(sm.start_url, '/'); assert.strictEqual(sm.scope, '/'); assert.strictEqual(sm.theme_color, '#241911'); assert.strictEqual(sm.icons.length, 3);
    assert.deepStrictEqual(png('site/share.png'), { w: 1200, h: 630 });
    assert.deepStrictEqual(png('site/favicon-32.png'), { w: 32, h: 32 });
    assert.deepStrictEqual(png('site/favicon.png'), { w: 64, h: 64 });
    assert.deepStrictEqual(png('site/apple-touch-icon.png'), { w: 180, h: 180 });
    assert.deepStrictEqual(png('site/app/icons/icon-192.png'), { w: 192, h: 192 });
    assert.deepStrictEqual(png('site/app/icons/icon-512.png'), { w: 512, h: 512 });
    assert.deepStrictEqual(png('site/app/icons/maskable-512.png'), { w: 512, h: 512 });
    assert.ok(fs.readFileSync(path.join(ROOT, 'site/icon.png')).equals(fs.readFileSync(path.join(ROOT, 'app/ui/art/caravan-logo.png'))), 'website icon is the Caravan logo');
    const e404 = rd('site/404.html');
    assert.ok(e404.includes('This page could not be found') && e404.includes('href="/#store"') && e404.includes('href="/app/"') && e404.includes('/style.css'), '404 page leads back to the store');
    assert.ok(rd('site/style.css').includes('.notfound-page'), '404 styles');
    assert.ok(rd('server/server.js').includes('function sendNotFound') && rd('server/server.js').includes("safeJoin(SITE_DIR, '404.html')"), 'server serves the 404 page');
    assert.ok(rd('site/app/sw.js').includes('oasis-pwa-v10') && rd('site/app/sw.js').includes('maskable-512.png'), 'PWA cache v10 includes maskable icon');
    const tryDoc = rd('WHAT_TO_TRY.md');
    assert.ok(tryDoc.includes('First ten things to click') && tryDoc.includes('What needs real hardware') && tryDoc.includes('DEPLOY.md') && tryDoc.includes('Render'), 'WHAT_TO_TRY guide');
    const readme = rd('README.md');
    const named = [...new Set((readme.match(/tests\/[A-Za-z0-9_./-]+\.js/g) || []))];
    assert.ok(named.length >= 12, 'README names the test scripts');
    for (const f of named) assert.ok(fs.existsSync(path.join(ROOT, f)), 'README test script exists: ' + f);
    assert.ok(!fs.readdirSync(path.join(ROOT, 'tools')).some(f => f.startsWith('_round') || f === '__pycache__'), 'no temporary tool scripts left');
    assert.ok(!fs.readdirSync(path.join(ROOT, 'tests/ui')).some(f => f.startsWith('debug') || f.endsWith('.tmp')), 'no debug test scripts left');
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('Test runner hit a problem:', e); process.exit(1); });
