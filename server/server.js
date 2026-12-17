'use strict';
/* Oasis account and store server. Plain Node, no packages. Data lives in JSON files (OASIS_DATA).
   Serves the API under /api/, the caravan-game website (site/), the PWA (site/app/), and store art.
   Run: PORT=8787 node server/server.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = process.env.OASIS_DATA || path.join(__dirname, 'data');
const SITE_DIR = process.env.OASIS_SITE || path.join(ROOT, 'site');
const STORE_DIR = process.env.OASIS_STORE || path.join(ROOT, 'store');
const PORT = Number(process.env.PORT) || 8787;
const FILE = path.join(DATA_DIR, 'oasis-db.json');

const empty = () => ({ accounts: {}, sessions: {}, reviews: {}, posts: {}, reports: {}, downloads: {}, uploads: [], messages: {} });
let db = empty();
function load() {
  try { db = { ...empty(), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; } catch { db = empty(); }
}
function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = FILE + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
  fs.renameSync(tmp, FILE);
}
load();

const now = () => Math.floor(Date.now() / 1000);
const rand = n => crypto.randomBytes(n).toString('hex');
const key = name => String(name || '').trim().toLowerCase();
const validName = n => /^[A-Za-z0-9_ -]{2,16}$/.test(String(n || '').trim());
function hashPassword(password, salt = rand(16)) {
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return { salt, hash };
}
function checkPassword(account, password) {
  const { hash } = hashPassword(password, account.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(account.hash, 'hex'));
}
function isOwner(account) {
  if (!account) return false;
  const wanted = process.env.OASIS_OWNER;
  if (wanted) return key(account.name) === key(wanted);
  return account.owner === true;
}
function publicAccount(a) {
  return { name: a.name, owner: !!isOwner(a), bio: a.bio || '', avatar: a.avatar || '', background: a.background || '',
    equipped: a.equipped || {}, unlocked: a.unlocked || {}, playtime: a.playtime || {}, lastPlayed: a.lastPlayed || {},
    createdAt: a.createdAt, friends: a.friends || [], key: undefined };
}
function sessionAccount(req) {
  const auth = String(req.headers.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const entry = token && db.sessions[token];
  const name = entry && entry.name;
  if (!name || !db.accounts[name]) return null;
  if (entry.expires < now()) { delete db.sessions[token]; return null; }
  return db.accounts[name];
}
function newSession(name) {
  const token = rand(24);
  db.sessions[token] = { name, expires: now() + 30 * 86400 };
  return token;
}
function send(res, status, body, headers = {}) {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(data);
}
const ok = (res, extra = {}) => send(res, 200, { ok: true, ...extra });
const fail = (res, status, error) => send(res, status, { ok: false, error });
function readBody(req, limit = 2e6) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(Object.assign(new Error('Request is too big.'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(Object.assign(new Error('Bad JSON.'), { status: 400 })); } });
    req.on('error', reject);
  });
}

/* ---------- catalogue ---------- */
let catalogCache = null;
function catalog() {
  if (catalogCache) return catalogCache;
  try { catalogCache = JSON.parse(fs.readFileSync(path.join(STORE_DIR, 'games.json'), 'utf8')); } catch { catalogCache = { games: [] }; }
  return catalogCache;
}
function gameById(id) {
  if (id === 'jerusalem' || id === 'age-of-sail' || id === 'casino') return { id, name: id === 'jerusalem' ? 'Road to Jerusalem' : id === 'age-of-sail' ? 'Age of Sail' : 'Play Chip Casino' };
  return (catalog().games || []).find(g => g.id === id || g.slug === id);
}

/* ---------- API ---------- */
const routes = [];
const route = (method, pattern, handler) => routes.push({ method, pattern, handler });

route('GET', /^\/healthz$/, async (req, res) => ok(res, { service: 'oasis', time: now() }));

route('POST', /^\/api\/oasis\/register$/, async (req, res, m, body) => {
  const name = String(body.name || '').trim();
  if (!validName(name)) return fail(res, 400, 'Use 2 to 16 letters, numbers, spaces, - or _.');
  if (String(body.password || '').length < 8) return fail(res, 400, 'Use a password of 8 characters or more.');
  const id = key(name);
  if (db.accounts[id]) return fail(res, 409, 'That name is taken. Sign in, or pick another name.');
  const { salt, hash } = hashPassword(body.password);
  const first = Object.keys(db.accounts).length === 0;
  const account = { name, salt, hash, key: rand(24), createdAt: now(), bio: '', avatar: '', background: '', equipped: {}, unlocked: {}, playtime: {}, lastPlayed: {},
    friends: [], owner: first && !process.env.OASIS_OWNER };
  db.accounts[id] = account;
  const token = newSession(id);
  save();
  ok(res, { session: token, name: account.name, key: account.key, account: publicAccount(account) });
});

function signInAccount(body) {
  const name = String(body.name || '').trim(), id = key(name);
  const account = db.accounts[id];
  if (!account) return { status: 404, error: 'No account with that name. Choose a name and a password to make one.' };
  if (body.key && body.key === account.key) return { account };
  if (!body.password) return { status: 401, error: 'Enter your password.', needsPassword: true };
  if (!checkPassword(account, body.password)) return { status: 401, error: 'That password is not right.' };
  return { account };
}

route('POST', /^\/api\/oasis\/signin$/, async (req, res, m, body) => {
  const got = signInAccount(body);
  if (got.error) return fail(res, got.status, got.error);
  const token = newSession(key(got.account.name));
  save();
  ok(res, { session: token, name: got.account.name, key: got.account.key, account: publicAccount(got.account) });
});

route('POST', /^\/api\/oasis\/signout$/, async (req, res) => {
  const auth = String(req.headers.authorization || '');
  if (auth.startsWith('Bearer ')) delete db.sessions[auth.slice(7)];
  save(); ok(res);
});

route('GET', /^\/api\/oasis\/me$/, async (req, res) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  ok(res, { account: publicAccount(a) });
});

route('POST', /^\/api\/oasis\/profile$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  if (typeof body.bio === 'string') a.bio = body.bio.slice(0, 300);
  if (typeof body.avatar === 'string') {
    if (body.avatar && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(body.avatar)) return fail(res, 400, 'Use a PNG, JPEG or WebP picture.');
    if (body.avatar.length > 300000) return fail(res, 400, 'That picture is too big. Use one under 200 KB.');
    a.avatar = body.avatar;
  }
  if (typeof body.background === 'string') {
    if (body.background && !/^[a-z0-9_-]{1,60}$/.test(body.background)) return fail(res, 400, 'Unknown background.');
    a.background = body.background;
  }
  if (body.equipped && typeof body.equipped === 'object') {
    a.equipped = {};
    for (const [game, choice] of Object.entries(body.equipped)) {
      if (typeof choice !== 'string' || !/^[a-z0-9_-]{1,40}$/i.test(choice)) continue;
      if (!a.unlocked?.[game]?.includes(choice)) return fail(res, 403, 'That item is still locked. Play the game to unlock it.');
      a.equipped[game] = choice;
    }
  }
  save(); ok(res, { account: publicAccount(a) });
});

route('POST', /^\/api\/oasis\/unlock$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  const game = String(body.game || ''), item = String(body.item || '');
  if (!/^[a-z0-9-]{1,40}$/.test(game) || !/^[a-z0-9_-]{1,40}$/i.test(item)) return fail(res, 400, 'Unknown unlock.');
  a.unlocked ||= {}; a.unlocked[game] ||= [];
  if (!a.unlocked[game].includes(item)) a.unlocked[game].push(item);
  save(); ok(res, { unlocked: a.unlocked });
});

route('POST', /^\/api\/oasis\/playtime$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  const game = String(body.game || '').slice(0, 60), seconds = Math.min(86400, Math.max(0, Number(body.seconds) || 0));
  if (!game) return fail(res, 400, 'Missing game.');
  a.playtime ||= {}; a.lastPlayed ||= {};
  a.playtime[game] = Math.round((a.playtime[game] || 0) + seconds);
  a.lastPlayed[game] = now();
  save(); ok(res, { playtime: a.playtime, lastPlayed: a.lastPlayed });
});

/* friends */
route('GET', /^\/api\/oasis\/friends$/, async (req, res) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  const list = (a.friends || []).filter(n => db.accounts[n]).map(n => {
    const f = db.accounts[n];
    return { name: f.name, avatar: f.avatar || '', owner: !!isOwner(f), friends: (f.friends || []).includes(key(a.name)), online: Object.values(db.sessions).some(s => s.name === n && s.expires > now()) };
  });
  ok(res, { friends: list });
});
route('GET', /^\/api\/oasis\/people$/, async (req, res, m, body, url) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  const q = key(url.searchParams.get('q') || '');
  if (q.length < 2) return ok(res, { people: [] });
  const me = key(a.name);
  const people = Object.values(db.accounts).filter(x => key(x.name) !== me && key(x.name).includes(q)).slice(0, 20)
    .map(x => ({ name: x.name, avatar: x.avatar || '', friends: (a.friends || []).includes(key(x.name)), addedYou: (x.friends || []).includes(me) }));
  ok(res, { people });
});
route('POST', /^\/api\/oasis\/friends\/add$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  const other = db.accounts[key(body.name)];
  if (!other) return fail(res, 404, 'No account with that name.');
  if (other === a) return fail(res, 400, 'You cannot add yourself.');
  a.friends ||= [];
  if (!a.friends.includes(key(other.name))) a.friends.push(key(other.name));
  save(); ok(res, { friends: publicAccount(a).friends });
});
route('POST', /^\/api\/oasis\/friends\/remove$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  a.friends = (a.friends || []).filter(n => n !== key(body.name));
  save(); ok(res, { friends: a.friends });
});
route('POST', /^\/api\/oasis\/messages$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  const to = db.accounts[key(body.to)];
  if (!to) return fail(res, 404, 'No account with that name.');
  if (!(a.friends || []).includes(key(to.name)) || !(to.friends || []).includes(key(a.name))) return fail(res, 403, 'You both need to add each other first.');
  const text = String(body.text || '').trim().slice(0, 500);
  if (!text) return fail(res, 400, 'Write a message first.');
  const convo = [key(a.name), key(to.name)].sort().join('|');
  db.messages[convo] ||= [];
  db.messages[convo].push({ from: a.name, text, at: now() });
  db.messages[convo] = db.messages[convo].slice(-200);
  save(); ok(res);
});
route('GET', /^\/api\/oasis\/messages$/, async (req, res, m, body, url) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  const other = db.accounts[key(url.searchParams.get('with') || '')];
  if (!other) return fail(res, 404, 'No account with that name.');
  const convo = [key(a.name), key(other.name)].sort().join('|');
  ok(res, { messages: (db.messages[convo] || []).map(x => ({ ...x, mine: x.from === a.name })) });
});

/* ---------- reviews and discussions ---------- */
function visible(item, viewer) {
  return !item.hidden || (viewer && (isOwner(viewer) || key(viewer.name) === key(item.by)));
}
function summariseReviews(gameId, viewer) {
  const list = (db.reviews[gameId] || []).filter(r => visible(r, viewer));
  const score = list.length ? list.reduce((s, r) => s + r.stars, 0) / list.length : 0;
  return { reviews: list.map(r => ({ ...r, mine: !!viewer && key(viewer.name) === key(r.by), canHide: !!viewer && (isOwner(viewer) || key(viewer.name) === key(r.by)) })), score: Math.round(score * 10) / 10, count: list.length };
}
route('GET', /^\/api\/oasis\/games\/([a-z0-9-]{1,60})\/reviews$/, async (req, res, m) => {
  const viewer = sessionAccount(req);
  ok(res, summariseReviews(m[1], viewer));
});
route('POST', /^\/api\/oasis\/games\/([a-z0-9-]{1,60})\/reviews$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first to write a review.');
  const gameId = m[1];
  if (!gameById(gameId)) return fail(res, 404, 'Unknown game.');
  const stars = Math.round(Number(body.stars));
  const text = String(body.text || '').trim().slice(0, 600);
  if (!(stars >= 1 && stars <= 5)) return fail(res, 400, 'Choose 1 to 5 stars.');
  if (text.length < 3) return fail(res, 400, 'Write a short review.');
  db.reviews[gameId] ||= [];
  const old = db.reviews[gameId].find(r => key(r.by) === key(a.name));
  if (old) Object.assign(old, { stars, text, at: now(), hidden: false, edited: true });
  else db.reviews[gameId].push({ id: 'r-' + rand(6), by: a.name, stars, text, at: now(), hidden: false });
  save(); ok(res, summariseReviews(gameId, a));
});
function reportItem(res, collection, id, by, reason, viewer) {
  const list = db[collection];
  const gameId = Object.keys(list).find(g => list[g].some(x => x.id === id));
  if (!gameId) return fail(res, 404, 'That item no longer exists.');
  const item = list[gameId].find(x => x.id === id);
  if (!item) return fail(res, 404, 'That item no longer exists.');
  const r = { id: 'x-' + rand(6), item: id, gameId, by, reason: String(reason || '').slice(0, 300), at: now() };
  db.reports[id] = r;
  // three reports hide an item until the owner looks at it
  const reports = Object.values(db.reports).filter(x => x.item === id);
  if (reports.length >= 3 && !isOwner(viewer) && key(viewer?.name) !== key(item.by)) item.hidden = true;
  save(); ok(res, { reported: true });
}
route('POST', /^\/api\/oasis\/reviews\/(r-[0-9a-f]{12})\/report$/, async (req, res, m, body) => {
  const a = sessionAccount(req); if (!a) return fail(res, 401, 'Sign in first.');
  reportItem(res, 'reviews', m[1], a.name, body.reason, a);
});
route('POST', /^\/api\/oasis\/reviews\/(r-[0-9a-f]{12})\/hide$/, async (req, res, m) => {
  const a = sessionAccount(req); if (!a) return fail(res, 401, 'Sign in first.');
  const gameId = Object.keys(db.reviews).find(g => db.reviews[g].some(x => x.id === m[1]));
  if (!gameId) return fail(res, 404, 'That review no longer exists.');
  const item = db.reviews[gameId].find(x => x.id === m[1]);
  if (!isOwner(a) && key(a.name) !== key(item.by)) return fail(res, 403, 'Only its author or the owner can hide it.');
  item.hidden = true; save(); ok(res, summariseReviews(gameId, a));
});
function summarisePosts(gameId, viewer) {
  const list = (db.posts[gameId] || []).filter(p => visible(p, viewer));
  return { posts: list.map(p => ({ ...p, mine: !!viewer && key(viewer.name) === key(p.by), canHide: !!viewer && (isOwner(viewer) || key(viewer.name) === key(p.by)) })) };
}
route('GET', /^\/api\/oasis\/games\/([a-z0-9-]{1,60})\/posts$/, async (req, res, m) => {
  const viewer = sessionAccount(req);
  ok(res, summarisePosts(m[1], viewer));
});
route('POST', /^\/api\/oasis\/games\/([a-z0-9-]{1,60})\/posts$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first to post.');
  const gameId = m[1];
  if (!gameById(gameId)) return fail(res, 404, 'Unknown game.');
  const text = String(body.text || '').trim().slice(0, 1500);
  if (text.length < 2) return fail(res, 400, 'Write a message first.');
  const parent = body.parent ? String(body.parent).slice(0, 30) : null;
  db.posts[gameId] ||= [];
  if (parent && !db.posts[gameId].some(p => p.id === parent)) return fail(res, 404, 'The post you reply to no longer exists.');
  db.posts[gameId].push({ id: 'p-' + rand(6), by: a.name, text, parent, at: now(), hidden: false });
  save(); ok(res, summarisePosts(gameId, a));
});
route('POST', /^\/api\/oasis\/posts\/(p-[0-9a-f]{12})\/report$/, async (req, res, m, body) => {
  const a = sessionAccount(req); if (!a) return fail(res, 401, 'Sign in first.');
  reportItem(res, 'posts', m[1], a.name, body.reason, a);
});
route('POST', /^\/api\/oasis\/posts\/(p-[0-9a-f]{12})\/hide$/, async (req, res, m) => {
  const a = sessionAccount(req); if (!a) return fail(res, 401, 'Sign in first.');
  const gameId = Object.keys(db.posts).find(g => db.posts[g].some(x => x.id === m[1]));
  if (!gameId) return fail(res, 404, 'That post no longer exists.');
  const item = db.posts[gameId].find(x => x.id === m[1]);
  if (!isOwner(a) && key(a.name) !== key(item.by)) return fail(res, 403, 'Only its author or the owner can hide it.');
  item.hidden = true; save(); ok(res, summarisePosts(gameId, a));
});

/* ---------- store, downloads, studio uploads ---------- */
route('GET', /^\/api\/oasis\/store$/, async (req, res) => {
  const games = (catalog().games || []).map(g => ({
    ...g,
    downloadsCount: db.downloads[g.id]?.total || 0,
    iconUrl: '/store/' + g.icon, screenshotUrls: (g.screenshots || []).map(s => '/store/' + s),
    licenseText: readLicense(g.licenseFile),
  }));
  ok(res, { updated: catalog().updated, games });
});
function readLicense(rel) {
  try { return fs.readFileSync(path.join(STORE_DIR, String(rel || '').replace(/^\/+/, '')), 'utf8').slice(0, 20000); } catch { return ''; }
}
route('POST', /^\/api\/oasis\/downloads\/event$/, async (req, res, m, body) => {
  const game = gameById(body.game);
  const platform = ['mac', 'win', 'linux', 'web'].includes(body.platform) ? body.platform : 'unknown';
  if (!game || !/^(store|jerusalem|age-of-sail|casino)/.test(String(body.game))) return fail(res, 400, 'Unknown game.');
  db.downloads[body.game] ||= { total: 0, platforms: {} };
  db.downloads[body.game].total++;
  db.downloads[body.game].platforms[platform] = (db.downloads[body.game].platforms[platform] || 0) + 1;
  save(); ok(res, { count: db.downloads[body.game].total });
});
route('GET', /^\/api\/oasis\/studio\/stats$/, async (req, res) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  if (!isOwner(a)) return fail(res, 403, 'Only the studio owner can see this.');
  const accounts = Object.values(db.accounts).map(x => ({ name: x.name, createdAt: x.createdAt, owner: !!isOwner(x), playtime: Object.values(x.playtime || {}).reduce((s, n) => s + n, 0), friends: (x.friends || []).length }));
  const store = (catalog().games || []).map(g => ({ id: g.id, name: g.name, downloads: db.downloads[g.id]?.total || 0, platforms: db.downloads[g.id]?.platforms || {}, reviews: (db.reviews[g.id] || []).filter(r => !r.hidden).length }));
  const totals = { accounts: accounts.length, downloads: Object.values(db.downloads).reduce((s, d) => s + d.total, 0), uploads: db.uploads.length, reports: Object.keys(db.reports).length };
  ok(res, { totals, accounts, store, uploads: db.uploads, reports: Object.values(db.reports).sort((x, y) => y.at - x.at).slice(0, 50) });
});
route('GET', /^\/api\/oasis\/studio\/uploads$/, async (req, res) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  const visibleUploads = isOwner(a) ? db.uploads : db.uploads.filter(u => u.published);
  ok(res, { uploads: visibleUploads });
});
route('POST', /^\/api\/oasis\/studio\/uploads$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  if (!isOwner(a)) return fail(res, 403, 'Only the studio owner can upload.');
  const kind = String(body.kind || '');
  if (!['launcher-build', 'store-game', 'game-art', 'site-update'].includes(kind)) return fail(res, 400, 'Unknown upload kind.');
  const title = String(body.title || '').trim().slice(0, 100);
  if (!title) return fail(res, 400, 'Give the upload a title.');
  const url = String(body.url || '').trim().slice(0, 500);
  if (url && !/^https:\/\//.test(url)) return fail(res, 400, 'The link must start with https://');
  const upload = { id: 'u-' + rand(6), kind, title, version: String(body.version || '').slice(0, 30), notes: String(body.notes || '').slice(0, 2000),
    url, platform: ['mac', 'win', 'linux', 'all'].includes(body.platform) ? body.platform : 'all', game: String(body.game || '').slice(0, 60),
    published: body.published !== false, by: a.name, at: now() };
  db.uploads.unshift(upload);
  db.uploads = db.uploads.slice(0, 200);
  save(); ok(res, { upload });
});
route('DELETE', /^\/api\/oasis\/studio\/uploads\/(u-[0-9a-f]{12})$/, async (req, res, mm) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in first.');
  if (!isOwner(a)) return fail(res, 403, 'Only the studio owner can delete uploads.');
  db.uploads = db.uploads.filter(u => u.id !== mm[1]);
  save(); ok(res);
});

/* ---------- old launcher protocol (kept so older launchers still sign in) ---------- */
route('POST', /^\/api\/studio\/signin$/, async (req, res, m, body) => {
  const name = String(body.name || '').trim();
  if (!name) return fail(res, 400, 'Enter your name.');
  let account = db.accounts[key(name)];
  if (!account) {
    if (String(body.password || '').length < 8) return fail(res, 400, 'Use a password of 8 characters or more.');
    const made = await onRegister(name, body.password);
    account = made;
  } else {
    const got = signInAccount(body);
    if (got.error) return send(res, got.status, { error: got.error, upgrade: false });
  }
  const token = newSession(key(account.name));
  save();
  ok(res, { session: token, name: account.name, key: account.key });
});
let onRegister = async (name, password) => {
  const { salt, hash } = hashPassword(password);
  const first = Object.keys(db.accounts).length === 0;
  const account = { name, salt, hash, key: rand(24), createdAt: now(), bio: '', avatar: '', background: '', equipped: {}, unlocked: {}, playtime: {}, lastPlayed: {}, friends: [], owner: first && !process.env.OASIS_OWNER };
  db.accounts[key(name)] = account;
  return account;
};
route('POST', /^\/api\/studio\/launcher$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'Sign in again.');
  const other = String(body.name || '').trim();
  if (body.do === 'search' && other) {
    return ok(res, { found: Object.values(db.accounts).filter(x => key(x.name) !== key(a.name) && key(x.name).includes(key(other))).slice(0, 20).map(x => ({ name: x.name })) });
  }
  if (body.do === 'friend' && other) { const o = db.accounts[key(other)]; if (o) { a.friends ||= []; if (!a.friends.includes(key(o.name))) a.friends.push(key(o.name)); save(); } }
  if (body.do === 'unfriend' && other) { a.friends = (a.friends || []).filter(n => n !== key(other)); save(); }
  ok(res, { owner: isOwner(a), people: (a.friends || []).map(n => db.accounts[n]).filter(Boolean).map(x => ({ name: x.name, online: true, picture: 0 })),
    games: (catalog().games || []).map(g => ({ id: g.id, kind: 'program', name: g.name, blurb: g.shortDescription, url: g.projectUrl, files: {}, run: {}, by: 'Oasis Store' })),
    played: a.playtime || {}, picture: 0, upgrade: false });
});

/* ---------- static files ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
function safeJoin(base, rel) {
  const file = path.resolve(base, '.' + path.sep + rel);
  return file.startsWith(path.resolve(base) + path.sep) ? file : null;
}
function serveStatic(req, res, url) {
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { return fail(res, 400, 'Bad path.'); }
  let base = SITE_DIR, rel = pathname.replace(/^\/+/, '');
  if (pathname.startsWith('/store/')) { base = STORE_DIR; rel = pathname.slice(7); }
  else if (pathname === '/app') { res.writeHead(302, { Location: '/app/' }); return res.end(); }
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  let file = safeJoin(base, rel);
  if (!file) return send(res, 403, 'Forbidden', { 'Content-Type': 'text/plain' });
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    if (base === SITE_DIR && !path.extname(rel)) { const alt = safeJoin(SITE_DIR, rel + '.html'); if (alt && fs.existsSync(alt)) file = alt; else return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' }); }
    else return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
  }
  const stat = fs.statSync(file), type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Cache-Control': /\.(png|jpg|jpeg|webp|svg|woff2)$/i.test(file) ? 'public, max-age=86400' : 'no-store' };
  if (path.basename(file) === 'sw.js') headers['Service-Worker-Allowed'] = '/app/';
  const range = req.headers.range && /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
  if (range) {
    const start = Number(range[1]), end = range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
    if (start > end || start >= stat.size) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); return res.end(); }
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...headers, 'Content-Length': stat.size, 'Accept-Ranges': 'bytes' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  if (!url.pathname.startsWith('/api/') && req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', { 'Content-Type': 'text/plain' });
  for (const r of routes) {
    if (r.method !== req.method) continue;
    const m = r.pattern.exec(url.pathname);
    if (!m) continue;
    return Promise.resolve()
      .then(async () => {
        const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? await readBody(req) : {};
        await r.handler(req, res, m, body, url);
      })
      .catch(e => { if (!res.headersSent) fail(res, e.status || 500, e.status ? e.message : 'The server hit a problem.'); if (!e.status) console.error(e); });
  }
  if (url.pathname.startsWith('/api/')) return fail(res, 404, 'No such address.');
  return serveStatic(req, res, url);
}

if (require.main === module) {
  http.createServer(handler).listen(PORT, '0.0.0.0', () => console.log(`Oasis server on http://localhost:${PORT}  (data: ${DATA_DIR})`));
}
module.exports = { handler, empty };
