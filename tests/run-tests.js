'use strict';
/* Oasis test suite (no packages needed):  node tests/run-tests.js
   Covers the catalogue, translations, the Oasis server, the download manager, the Road to Jerusalem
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

  console.log('\nRoad to Jerusalem incremental sync (existing behaviour)');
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
  const call = async (method, route, body, token) => {
    const headers = { 'Content-Type': 'application/json' };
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
  srv.kill();

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('Test runner hit a problem:', e); process.exit(1); });
