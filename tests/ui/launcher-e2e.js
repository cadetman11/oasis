'use strict';
/* Round 12: launcher side against a fresh real Oasis server, the real GitHub release and a real game file.
   node tests/ui/launcher-e2e.js [out-dir] */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const OUT = process.argv[2] || '';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const PORT = 8895;
const base = 'http://127.0.0.1:' + PORT;
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');

(async () => {
  const dataDir = fs.mkdtempSync('/tmp/oasis-lance-e2e-');
  const dlDir = fs.mkdtempSync('/tmp/oasis-lance-dl-');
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
  const startupMs = Date.now() - started;
  console.log('server fresh start ms', startupMs, 'data', dataDir);
  const problems = [];
  const ok = (cond, msg) => { if (!cond) { problems.push(msg); console.log('FAIL', msg); } else console.log('ok  ', msg); };
  const api = async (method, route, body, token, lang) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    if (lang) headers['X-Oasis-Lang'] = lang;
    const r = await fetch(base + route, { method, headers, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };
  const bench = async (label, route, n, token, lang) => {
    const times = [];
    for (let i = 0; i < n; i++) {
      const t = performance.now();
      const r = await fetch(base + route, { headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(lang ? { 'X-Oasis-Lang': lang } : {}) } });
      await r.arrayBuffer();
      if (!r.ok) throw new Error(label + ' HTTP ' + r.status);
      times.push(performance.now() - t);
    }
    const sorted = [...times].sort((a, b) => a - b);
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    const out = { avg: +avg.toFixed(2), median: +sorted[Math.floor(sorted.length / 2)].toFixed(2), min: +sorted[0].toFixed(2), max: +sorted[sorted.length - 1].toFixed(2) };
    console.log('TIME', label, 'x' + n, JSON.stringify(out));
    return out;
  };
  try {
    if (!up) throw new Error('server did not start');
    const tag = Math.random().toString(36).slice(2, 6);
    const name1 = 'lance' + tag, name2 = 'lance2' + tag;

    /* 1. launcher account sign in on the real server */
    const reg = await api('POST', '/api/oasis/register', { name: name1, password: 'caravan123', language: 'en' });
    ok(reg.status === 200 && !!reg.data.session, 'launcher account registers against the real server');
    const t1 = reg.data.session;
    const signin = await api('POST', '/api/oasis/signin', { name: name1, password: 'caravan123' });
    ok(signin.status === 200 && signin.data.account.name === name1, 'launcher signs in with the account');
    const t1b = signin.data.session || t1;
    const me0 = await api('GET', '/api/oasis/me', null, t1b);
    ok(me0.status === 200 && me0.data.account.name === name1 && me0.data.account.language === 'en', 'server returns the signed-in profile');

    /* 2. library add and sync with the account */
    const add = await api('POST', '/api/oasis/library', { add: 'store-supertuxkart' }, t1b);
    ok(add.status === 200, 'library add reaches the server');
    const me1 = await api('GET', '/api/oasis/me', null, t1b);
    ok((me1.data.account.library || []).includes('store-supertuxkart'), 'account library has the added game');
    const t2 = (await api('POST', '/api/oasis/register', { name: name2, password: 'caravan123' })).data.session;
    const me2 = await api('GET', '/api/oasis/me', null, t2);
    ok(!(me2.data.account.library || []).includes('store-supertuxkart'), 'another account does not get the game');
    const sync = await api('POST', '/api/oasis/library', { set: ['store-supertuxkart', 'store-teeworlds'] }, t1b);
    const me3 = await api('GET', '/api/oasis/me', null, t1b);
    ok(sync.status === 200 && ['store-supertuxkart', 'store-teeworlds'].every(id => me3.data.account.library.includes(id)), 'library sync set keeps both games');

    /* 3. launcher review, edit, helpful */
    const game = 'store-supertuxkart';
    await api('POST', `/api/oasis/games/${game}/reviews`, { stars: 5, text: 'Launcher review from a player' }, t1b);
    let rv = await api('GET', `/api/oasis/games/${game}/reviews`, null, t1b);
    let mine = rv.data.reviews.find(r => r.mine);
    ok(!!mine && mine.text === 'Launcher review from a player' && mine.stars === 5 && mine.edited !== true, 'launcher writes a review');
    await api('POST', `/api/oasis/games/${game}/reviews`, { stars: 4, text: 'Launcher review edited once' }, t1b);
    rv = await api('GET', `/api/oasis/games/${game}/reviews`, null, t1b);
    mine = rv.data.reviews.find(r => r.mine);
    ok(rv.data.reviews.length === 1 && mine.text === 'Launcher review edited once' && mine.stars === 4 && mine.edited === true, 'launcher edits the same review');
    const help = await api('POST', `/api/oasis/reviews/${mine.id}/helpful`, {}, t2);
    ok(help.status === 200, 'second account marks the launcher review helpful');
    rv = await api('GET', `/api/oasis/games/${game}/reviews`, null, t1b);
    mine = rv.data.reviews.find(r => r.id === mine.id);
    const rvHelper = await api('GET', `/api/oasis/games/${game}/reviews`, null, t2);
    const asHelper = rvHelper.data.reviews.find(r => r.id === mine.id);
    ok(mine.helpfulCount === 1 && asHelper.helped === true, 'review shows one helpful mark');

    /* 4. launcher discussion post and reply */
    await api('POST', `/api/oasis/games/${game}/posts`, { text: 'Launcher discussion post' }, t1b);
    let ps = await api('GET', `/api/oasis/games/${game}/posts`, null, t1b);
    const top = ps.data.posts.find(p => p.mine && p.text === 'Launcher discussion post');
    ok(!!top, 'launcher posts a discussion message');
    await api('POST', `/api/oasis/games/${game}/posts`, { text: 'Launcher reply to the post', parent: top.id }, t1b);
    ps = await api('GET', `/api/oasis/games/${game}/posts`, null, t1b);
    const reply = ps.data.posts.find(p => p.parent === top.id);
    ok(!!reply && reply.text === 'Launcher reply to the post', 'launcher posts a reply in the discussion');
    const hide = await api('POST', `/api/oasis/posts/${top.id}/hide`, {}, t1b);
    const psGuest = await api('GET', `/api/oasis/games/${game}/posts`);
    const ps2 = await api('GET', `/api/oasis/games/${game}/posts`, null, t1b);
    const ownHidden = ps2.data.posts.find(p => p.id === top.id);
    ok(hide.status === 200 && !psGuest.data.posts.some(p => p.id === top.id) && ownHidden && ownHidden.hidden === true, 'author hides the discussion post from other players');

    /* 5. language change to Arabic and back */
    const profAr = await api('POST', '/api/oasis/profile', { language: 'ar' }, t1b);
    ok(profAr.status === 200 && profAr.data.account.language === 'ar', 'profile language changes to Arabic');
    const meAr = await api('GET', '/api/oasis/me', null, t1b);
    ok(meAr.data.account.language === 'ar', 'server keeps the Arabic language');
    const stAr = await api('GET', '/api/oasis/store', null, null, 'ar');
    const arGame = stAr.data.games.find(g => g.id === game);
    ok(stAr.status === 200 && arGame && /[\u0600-\u06FF]/.test(arGame.shortDescription) && /[\u0600-\u06FF]/.test(arGame.description), 'store list loads in Arabic for the launcher');
    const arName = (arGame.tags || []).join(' ');
    ok(arName.length > 0, 'Arabic store game has localized tags');
    const catalog = require(path.join(ROOT, 'app/catalog.js'));
    const catGame = catalog.find(game, 'ar');
    ok(catGame && /[\u0600-\u06FF]/.test(catGame.description || ''), 'launcher catalog localizes the store game in Arabic');
    await api('POST', '/api/oasis/profile', { language: 'en' }, t1b);
    const stEn = await api('GET', '/api/oasis/store', null, null, 'en');
    const enGame = stEn.data.games.find(g => g.id === game);
    ok(enGame && /Free open-source/.test(enGame.shortDescription) && /SuperTuxKart/.test(enGame.description) && !/[\u0600-\u06FF]/.test(enGame.description), 'store list returns to English');
    const catalogEn = catalog.find(game, 'en');
    ok(catalogEn && /Free open-source/.test(catalogEn.shortDescription || '') && /SuperTuxKart/.test(catalogEn.description || ''), 'launcher catalog returns to English');

    /* 6. self-update check against the real GitHub release */
    const updates = require(path.join(ROOT, 'app/updates.js'));
    const pkg = require(path.join(ROOT, 'app/package.json'));
    let rel = null;
    try { rel = await updates.latestRelease(fetch); } catch (e) { ok(false, 'real GitHub release check failed: ' + e.message); }
    if (rel) {
      console.log('GITHUB release', rel.version, 'assets', rel.assets.map(a => a.name).join(', '), 'published', rel.publishedAt);
      ok(rel.version === pkg.version, 'real GitHub release version matches the launcher (' + rel.version + ')');
      ok(rel.notes.length > 20, 'real GitHub release notes load');
      for (const [plat, arch, want] of [['linux', 'x64', 'Oasis-Linux.zip'], ['win32', 'x64', 'Oasis-Setup.exe'], ['darwin', 'arm64', 'Oasis-Setup.dmg']]) {
        const a = updates.assetFor(rel.assets, plat, arch);
        ok(!!a && a.name === want && a.size > 1e6 && /^sha256:[0-9a-f]{64}$/.test(a.digest), `real GitHub release has ${want} with size and SHA-256`);
        if (a) {
          let head = null;
          try { head = await fetch(a.browserUrl, { method: 'HEAD', redirect: 'follow', headers: { 'User-Agent': 'Oasis-Launcher' } }); } catch { /* checked next */ }
          ok(!!head && head.ok && Number(head.headers.get('content-length')) === a.size, `${want} download link answers with the right size`);
        }
      }
      ok(updates.newer('3.1.0', pkg.version) && !updates.newer(rel.version, pkg.version), 'real GitHub release check says 3.1.0 is newer and 3.0.0 is not');
    }

    /* 7. download a real store game file with the launcher Downloads class and verify it */
    const storeData = JSON.parse(fs.readFileSync(path.join(ROOT, 'store/games.json'), 'utf8'));
    const tee = storeData.games.find(g => g.slug === 'teeworlds');
    const dlInfo = tee && tee.downloads && tee.downloads.win;
    ok(!!dlInfo && dlInfo.status === 'verified' && /^https:\/\/github\.com\//.test(dlInfo.url), 'store game has a verified real download link');
    if (dlInfo) {
      const { Downloads } = require(path.join(ROOT, 'app/downloads.js'));
      const dl = new Downloads({ dir: dlDir, listFile: path.join(dlDir, 'downloads.json'), fetchImpl: (address, options) => fetch(address, options), maxBytes: 60e6 });
      const target = path.join(dlDir, 'Teeworlds-win64.zip');
      const t0 = Date.now();
      dl.add({ id: 'store-teeworlds-win', gameId: 'store-teeworlds', name: 'Teeworlds', url: dlInfo.url, kind: 'zip', file: target });
      let job = null;
      for (let i = 0; i < 240; i++) {
        job = dl.get('store-teeworlds-win');
        if (job && ['done', 'error', 'cancelled'].includes(job.state)) break;
        await new Promise(r => setTimeout(r, 500));
      }
      const ms = Date.now() - t0;
      ok(job && job.state === 'done', 'launcher Downloads finishes the real Teeworlds file');
      if (job && job.state === 'done') {
        const buf = fs.readFileSync(target);
        const fileSha = sha(buf);
        const headLen = Number(dlInfo.url && (await fetch(dlInfo.url, { method: 'HEAD', redirect: 'follow', headers: { 'User-Agent': 'Oasis-Launcher' } })).headers.get('content-length'));
        console.log('DOWNLOAD Teeworlds bytes', buf.length, 'total', job.total, 'ms', ms, 'sha256', fileSha);
        ok(buf.length === job.total && buf.length === headLen && buf.length > 1e6, 'download size matches the server size');
        let zipCheck = '';
        try {
          zipCheck = execFileSync('python3', ['-c', 'import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1])\nprint("files",len(z.namelist()),"bad",z.testzip())', target], { encoding: 'utf8' }).trim();
        } catch (e) { zipCheck = 'ERR ' + e.message; }
        console.log('ZIP check', zipCheck);
        ok(/^files [1-9]\d* bad None$/.test(zipCheck), 'downloaded Teeworlds file is a valid zip archive');
        const saved = JSON.parse(fs.readFileSync(path.join(dlDir, 'downloads.json'), 'utf8')).jobs.find(j => j.id === 'store-teeworlds-win');
        ok(saved && saved.state === 'done' && saved.received === buf.length, 'download record is saved for the launcher');
      } else if (job) {
        console.log('download job state', job.state, job.error);
      }
    }

    /* 8. server speed on this small machine */
    const speed = {};
    speed.health = await bench('GET /healthz', '/healthz', 30);
    speed.storeEn = await bench('GET /api/oasis/store en', '/api/oasis/store', 20, null, 'en');
    speed.storeAr = await bench('GET /api/oasis/store ar', '/api/oasis/store', 15, null, 'ar');
    speed.reviews = await bench('GET reviews', `/api/oasis/games/${game}/reviews`, 20, t1b);
    speed.posts = await bench('GET posts', `/api/oasis/games/${game}/posts`, 20, t1b);
    speed.me = await bench('GET /api/oasis/me', '/api/oasis/me', 20, t1b);
    console.log('SERVERSPEED', JSON.stringify({ startupMs, ...speed }));
    ok(Object.values(speed).every(x => x.avg < 250), 'server answers stay under 250 ms on average');
    if (OUT) fs.writeFileSync(path.join(OUT, 'launcher-e2e.json'), JSON.stringify({ startupMs, ...speed, problems }, null, 2));
  } finally {
    srv.kill();
    try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch { /* ignore */ }
    try { fs.rmSync(dlDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  console.log('LAUNCHER E2E problems:', problems.length);
  process.exit(problems.length ? 1 : 0);
})().catch(e => { console.error('LAUNCHER E2E FAIL', e); process.exit(1); });
