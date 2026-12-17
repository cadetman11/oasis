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
const MAX_PASSWORD = 200;
function checkPassword(account, password) {
  try {
    if (!account || typeof account.salt !== 'string' || typeof account.hash !== 'string' || !/^[0-9a-f]{64}$/.test(account.hash)) return false;
    const { hash } = hashPassword(password, account.salt);
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(account.hash, 'hex'));
  } catch { return false; }
}
function safeEqual(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

/* ---------- rate limiting for sign-in and new accounts (in memory) ---------- */
const RATE_WINDOW = 10 * 60 * 1000;
const RATE_MAX = 10;
const RATE_REGISTER_MAX = 20;
const TOO_MANY = 'rate.limit';
const tries = new Map();
function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket.remoteAddress || 'unknown';
}
const rateKey = (req, scope, id) => scope + '|' + clientIp(req) + '|' + id;
function tooMany(k) {
  const t = tries.get(k);
  if (!t) return false;
  if (t.until <= Date.now()) { tries.delete(k); return false; }
  return t.count >= (k.startsWith('register|') ? RATE_REGISTER_MAX : RATE_MAX);
}
function noteFail(k) {
  const t0 = Date.now();
  if (tries.size > 2000) for (const [x, v] of tries) if (v.until <= t0) tries.delete(x);
  const t = tries.get(k);
  if (!t || t.until <= t0) tries.set(k, { count: 1, until: t0 + RATE_WINDOW });
  else t.count++;
}
function clearTries(k) { tries.delete(k); }
function isOwner(account) {
  if (!account) return false;
  const wanted = process.env.OASIS_OWNER;
  if (wanted) return key(account.name) === key(wanted);
  return account.owner === true;
}
const LANGUAGES = ['en', 'pt', 'ar', 'he', 'es', 'ru', 'zh', 'ja', 'it', 'mc', 'de'];
function publicAccount(a) {
  return { name: a.name, owner: !!isOwner(a), bio: a.bio || '', avatar: a.avatar || '', background: a.background || '',
    equipped: a.equipped || {}, unlocked: a.unlocked || {}, playtime: a.playtime || {}, lastPlayed: a.lastPlayed || {},
    createdAt: a.createdAt, friends: a.friends || [], language: a.language || 'en', library: a.library || [], key: undefined };
}
function cleanLibrary(list) {
  const out = [];
  for (const id of Array.isArray(list) ? list : []) {
    const s = String(id);
    if (/^[a-z0-9-]{1,60}$/.test(s) && !out.includes(s)) out.push(s);
    if (out.length >= 200) break;
  }
  return out;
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
function pruneSessions() {
  const t = now();
  for (const [token, entry] of Object.entries(db.sessions)) if (!entry || entry.expires < t) delete db.sessions[token];
}
function newSession(name) {
  pruneSessions();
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
const ERROR_LANGS = ['en', 'pt', 'ar', 'he', 'es', 'ru', 'zh', 'ja', 'it', 'mc', 'de'];
const errorTables = {};
function errorTable(code) {
  if (errorTables[code]) return errorTables[code];
  try { return (errorTables[code] = JSON.parse(fs.readFileSync(path.join(__dirname, 'i18n', code + '.json'), 'utf8'))); }
  catch { return {}; }
}
function errorText(res, key) {
  const lang = ERROR_LANGS.includes(res._oasisLang) ? res._oasisLang : 'en';
  const table = errorTable(lang);
  return table[key] || errorTable('en')[key] || 'server.problem';
}
const fail = (res, status, code) => send(res, status, { ok: false, error: errorText(res, code), code });
function readBody(req, limit = 2e6) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(Object.assign(new Error('Request is too big.'), { status: 413, code: 'request.big' })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(Object.assign(new Error('Bad JSON.'), { status: 400, code: 'request.bad' })); } });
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

/* ---------- store text in the player's language (English stays the fallback) ---------- */
const STORE_LANGS = ['en', 'pt', 'ar', 'he', 'es', 'ru', 'zh', 'ja', 'it', 'mc', 'de'];
const storeLocCache = {};
function storeLoc(lang) {
  const code = STORE_LANGS.includes(lang) ? lang : 'en';
  if (storeLocCache[code]) return storeLocCache[code];
  try { return (storeLocCache[code] = JSON.parse(fs.readFileSync(path.join(STORE_DIR, 'i18n', code + '.json'), 'utf8'))); }
  catch { return (storeLocCache[code] = {}); }
}
function pickLang(req, url) {
  const h = String(req.headers['x-oasis-lang'] || '').toLowerCase();
  const q = String((url && url.searchParams.get('lang')) || '').toLowerCase();
  const pick = STORE_LANGS.includes(h) ? h : (STORE_LANGS.includes(q) ? q : 'en');
  return pick;
}
const CARAVAN_BASE = [
  { id: 'jerusalem', slug: 'jerusalem', name: 'Road to Jerusalem', developer: 'Caravan Games', studio: 'Caravan Games', flagship: true, free: true,
    shortDescription: 'A 3D sword-fighting adventure around Jerusalem, about 1170. Errands, a long story, houses to buy, and quests with friends.',
    description: 'Ride into the Holy Land of about 1170. Road to Jerusalem is a 3D open-world adventure: take errands from the people of the city, fight with sword and shield, follow a long story, buy a house, and join quests with friends. It runs on Three.js, downloads once, then plays offline.',
    tags: ['Adventure', 'Open World', 'Sword Fighting', 'Story', 'Free'] },
  { id: 'age-of-sail', slug: 'age-of-sail', name: 'Age of Sail', developer: 'Caravan Games', studio: 'Caravan Games', flagship: true, free: true,
    shortDescription: 'Command a tall ship on the golden seas of the age of sail. The next flagship from Caravan Games.',
    description: 'The next flagship title from Caravan Games. Take command of a tall ship, read the wind, run out the guns and make your name on the trade routes of the age of sail. In development — follow it here and in the Oasis store for the first build.',
    tags: ['Naval', 'Adventure', 'Open World', 'In development', 'Caravan Games'] },
  { id: 'casino', slug: 'casino', name: 'Play Chip Casino', developer: 'Caravan Games', studio: 'Caravan Games', free: true,
    shortDescription: 'Cards, tables, races, poker and more with pretend chips, never real money. Shared with friends, so it needs the internet.',
    description: 'Cards, tables, races, poker and more with pretend chips, never real money. Play Chip Casino is shared with friends, so it needs the internet.',
    tags: ['Casino', 'Cards', 'Multiplayer', 'Free'] },
];
function localizeTags(tags, loc) {
  const map = (loc && loc.tags) || {};
  return (Array.isArray(tags) ? tags : []).map(tag => map[tag] || tag);
}
function localizedStoreGame(g, lang) {
  const loc = storeLoc(lang) || {};
  const t = (loc.games && loc.games[g.slug]) || {};
  return { ...g, shortDescription: t.shortDescription || g.shortDescription,
    description: (loc.games && loc.games[g.slug] && t.description) || g.description, tags: localizeTags(g.tags, loc) };
}
function caravanGames(lang) {
  const loc = storeLoc(lang) || {};
  return CARAVAN_BASE.map(c => {
    const t = (loc.games && loc.games[c.id]) || {};
    return { ...c, shortDescription: t.shortDescription || c.shortDescription, description: t.description || c.description, tags: localizeTags(c.tags, loc) };
  });
}

/* ---------- API ---------- */
const routes = [];
const route = (method, pattern, handler) => routes.push({ method, pattern, handler });

route('GET', /^\/healthz$/, async (req, res) => ok(res, { service: 'oasis', time: now() }));

route('POST', /^\/api\/oasis\/register$/, async (req, res, m, body) => {
  const regLimit = rateKey(req, 'register', '');
  if (tooMany(regLimit)) return fail(res, 429, TOO_MANY);
  noteFail(regLimit);
  const name = String(body.name || '').trim();
  if (!validName(name)) return fail(res, 400, 'name.invalid');
  if (String(body.password || '').length < 8) return fail(res, 400, 'pass.short');
  if (String(body.password || '').length > MAX_PASSWORD) return fail(res, 400, 'pass.long');
  const id = key(name);
  if (db.accounts[id]) return fail(res, 409, 'name.taken');
  const { salt, hash } = hashPassword(body.password);
  const first = Object.keys(db.accounts).length === 0;
  const account = { name, salt, hash, key: rand(24), createdAt: now(), bio: '', avatar: '', background: '', equipped: {}, unlocked: {}, playtime: {}, lastPlayed: {},
    friends: [], owner: first && !process.env.OASIS_OWNER, language: LANGUAGES.includes(body.language) ? body.language : 'en', library: [] };
  db.accounts[id] = account;
  const token = newSession(id);
  save();
  ok(res, { session: token, name: account.name, key: account.key, account: publicAccount(account) });
});

function signInAccount(req, body) {
  const name = String(body.name || '').trim(), id = key(name);
  const account = db.accounts[id];
  const limit = rateKey(req, 'signin', id);
  if (tooMany(limit)) return { status: 429, code: 'rate.limit' };
  if (!account) { noteFail(limit); return { status: 404, code: 'signin.noAccount' }; }
  if (body.key && account.key && safeEqual(body.key, account.key)) { clearTries(limit); return { account }; }
  if (!body.password) return { status: 401, code: 'password.enter', needsPassword: true };
  if (String(body.password).length > MAX_PASSWORD || !checkPassword(account, body.password)) { noteFail(limit); return { status: 401, code: 'password.wrong' }; }
  clearTries(limit);
  return { account };
}

route('POST', /^\/api\/oasis\/signin$/, async (req, res, m, body) => {
  const got = signInAccount(req, body);
  if (got.code) return fail(res, got.status, got.code);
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
  if (!a) return fail(res, 401, 'signin.first');
  ok(res, { account: publicAccount(a) });
});

route('POST', /^\/api\/oasis\/profile$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  if (typeof body.bio === 'string') a.bio = body.bio.slice(0, 300);
  if (body.language !== undefined) {
    if (!LANGUAGES.includes(body.language)) return fail(res, 400, 'lang.unknown');
    a.language = body.language;
  }
  if (typeof body.avatar === 'string') {
    if (body.avatar && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(body.avatar)) return fail(res, 400, 'picture.bad');
    if (body.avatar.length > 300000) return fail(res, 400, 'picture.big');
    a.avatar = body.avatar;
  }
  if (typeof body.background === 'string') {
    if (body.background && !/^[a-z0-9_-]{1,60}$/.test(body.background)) return fail(res, 400, 'background.unknown');
    a.background = body.background;
  }
  if (body.equipped && typeof body.equipped === 'object') {
    a.equipped = {};
    for (const [game, choice] of Object.entries(body.equipped)) {
      if (typeof choice !== 'string' || !/^[a-z0-9_-]{1,40}$/i.test(choice)) continue;
      if (!a.unlocked?.[game]?.includes(choice)) return fail(res, 403, 'item.locked');
      a.equipped[game] = choice;
    }
  }
  save(); ok(res, { account: publicAccount(a) });
});

/* Games a player added to their library. Visible on every device signed in to the same account. */
route('POST', /^\/api\/oasis\/library$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  let list = cleanLibrary(a.library);
  if (typeof body.add === 'string') {
    const id = body.add;
    if (!/^[a-z0-9-]{1,60}$/.test(id) || !gameById(id)) return fail(res, 404, 'game.unknown');
    if (!list.includes(id)) list.push(id);
  } else if (typeof body.remove === 'string') {
    list = list.filter(x => x !== body.remove);
  } else if (Array.isArray(body.set)) {
    list = cleanLibrary(body.set).filter(id => gameById(id));
  } else return fail(res, 400, 'library.say');
  a.library = list;
  save(); ok(res, { library: list, account: publicAccount(a) });
});

route('POST', /^\/api\/oasis\/unlock$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  const game = String(body.game || ''), item = String(body.item || '');
  if (!/^[a-z0-9-]{1,40}$/.test(game) || !/^[a-z0-9_-]{1,40}$/i.test(item)) return fail(res, 400, 'unlock.unknown');
  a.unlocked ||= {}; a.unlocked[game] ||= [];
  if (!a.unlocked[game].includes(item)) a.unlocked[game].push(item);
  save(); ok(res, { unlocked: a.unlocked });
});

route('POST', /^\/api\/oasis\/playtime$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  const game = String(body.game || '').slice(0, 60), seconds = Math.min(86400, Math.max(0, Number(body.seconds) || 0));
  if (!game) return fail(res, 400, 'game.missing');
  a.playtime ||= {}; a.lastPlayed ||= {};
  a.playtime[game] = Math.round((a.playtime[game] || 0) + seconds);
  a.lastPlayed[game] = now();
  save(); ok(res, { playtime: a.playtime, lastPlayed: a.lastPlayed });
});

/* friends */
route('GET', /^\/api\/oasis\/friends$/, async (req, res) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  const list = (a.friends || []).filter(n => db.accounts[n]).map(n => {
    const f = db.accounts[n];
    return { name: f.name, avatar: f.avatar || '', owner: !!isOwner(f), friends: (f.friends || []).includes(key(a.name)), online: Object.values(db.sessions).some(s => s.name === n && s.expires > now()) };
  });
  ok(res, { friends: list });
});
route('GET', /^\/api\/oasis\/people$/, async (req, res, m, body, url) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  const q = key(url.searchParams.get('q') || '');
  if (q.length < 2) return ok(res, { people: [] });
  const me = key(a.name);
  const people = Object.values(db.accounts).filter(x => key(x.name) !== me && key(x.name).includes(q)).slice(0, 20)
    .map(x => ({ name: x.name, avatar: x.avatar || '', friends: (a.friends || []).includes(key(x.name)), addedYou: (x.friends || []).includes(me) }));
  ok(res, { people });
});
route('POST', /^\/api\/oasis\/friends\/add$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  const other = db.accounts[key(body.name)];
  if (!other) return fail(res, 404, 'friend.none');
  if (other === a) return fail(res, 400, 'friend.self');
  a.friends ||= [];
  if (!a.friends.includes(key(other.name))) a.friends.push(key(other.name));
  save(); ok(res, { friends: publicAccount(a).friends });
});
route('POST', /^\/api\/oasis\/friends\/remove$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  a.friends = (a.friends || []).filter(n => n !== key(body.name));
  save(); ok(res, { friends: a.friends });
});
route('POST', /^\/api\/oasis\/messages$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  const to = db.accounts[key(body.to)];
  if (!to) return fail(res, 404, 'friend.none');
  if (!(a.friends || []).includes(key(to.name)) || !(to.friends || []).includes(key(a.name))) return fail(res, 403, 'friend.mutual');
  const text = String(body.text || '').trim().slice(0, 500);
  if (!text) return fail(res, 400, 'message.empty');
  const convo = [key(a.name), key(to.name)].sort().join('|');
  db.messages[convo] ||= [];
  db.messages[convo].push({ from: a.name, text, at: now() });
  db.messages[convo] = db.messages[convo].slice(-200);
  save(); ok(res);
});
route('GET', /^\/api\/oasis\/messages$/, async (req, res, m, body, url) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  const other = db.accounts[key(url.searchParams.get('with') || '')];
  if (!other) return fail(res, 404, 'friend.none');
  const convo = [key(a.name), key(other.name)].sort().join('|');
  ok(res, { messages: (db.messages[convo] || []).map(x => ({ ...x, mine: x.from === a.name })) });
});

/* ---------- reviews and discussions ---------- */
function visible(item, viewer) {
  return !item.hidden || (viewer && (isOwner(viewer) || key(viewer.name) === key(item.by)));
}
function reviewOut(r, viewer) {
  const helpedBy = Array.isArray(r.helpful) ? r.helpful : [];
  return { ...r, helpful: undefined, helpfulCount: helpedBy.length, helped: !!viewer && helpedBy.includes(key(viewer.name)),
    mine: !!viewer && key(viewer.name) === key(r.by), canHide: !!viewer && (isOwner(viewer) || key(viewer.name) === key(r.by)) };
}
function summariseReviews(gameId, viewer) {
  const list = (db.reviews[gameId] || []).filter(r => visible(r, viewer));
  const score = list.length ? list.reduce((s, r) => s + r.stars, 0) / list.length : 0;
  return { reviews: list.map(r => reviewOut(r, viewer)), score: Math.round(score * 10) / 10, count: list.length };
}
function findReview(id) {
  const gameId = Object.keys(db.reviews).find(g => db.reviews[g].some(x => x.id === id));
  if (!gameId) return null;
  return { gameId, item: db.reviews[gameId].find(x => x.id === id) };
}
route('GET', /^\/api\/oasis\/me\/reviews$/, async (req, res) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  const mine = [];
  for (const [gameId, list] of Object.entries(db.reviews)) {
    for (const r of list) if (key(r.by) === key(a.name)) mine.push({ ...reviewOut(r, a), gameId, game: gameById(gameId)?.name || gameId });
  }
  ok(res, { reviews: mine.sort((x, y) => y.at - x.at) });
});
route('GET', /^\/api\/oasis\/games\/([a-z0-9-]{1,60})\/reviews$/, async (req, res, m) => {
  const viewer = sessionAccount(req);
  ok(res, summariseReviews(m[1], viewer));
});
route('POST', /^\/api\/oasis\/games\/([a-z0-9-]{1,60})\/reviews$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'review.signin');
  const gameId = m[1];
  if (!gameById(gameId)) return fail(res, 404, 'game.unknown');
  const stars = Math.round(Number(body.stars));
  const text = String(body.text || '').trim().slice(0, 600);
  if (!(stars >= 1 && stars <= 5)) return fail(res, 400, 'review.stars');
  if (text.length < 3) return fail(res, 400, 'review.short');
  db.reviews[gameId] ||= [];
  const old = db.reviews[gameId].find(r => key(r.by) === key(a.name));
  if (old) Object.assign(old, { stars, text, at: now(), hidden: false, edited: true });
  else db.reviews[gameId].push({ id: 'r-' + rand(6), by: a.name, stars, text, at: now(), hidden: false, helpful: [] });
  save(); ok(res, summariseReviews(gameId, a));
});
route('POST', /^\/api\/oasis\/reviews\/(r-[0-9a-f]{12})\/helpful$/, async (req, res, m) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  const found = findReview(m[1]);
  if (!found || !visible(found.item, a)) return fail(res, 404, 'review.gone');
  if (!Array.isArray(found.item.helpful)) found.item.helpful = [];
  const who = key(a.name);
  found.item.helpful = found.item.helpful.includes(who) ? found.item.helpful.filter(x => x !== who) : [...found.item.helpful, who];
  save(); ok(res, summariseReviews(found.gameId, a));
});
route('DELETE', /^\/api\/oasis\/reviews\/(r-[0-9a-f]{12})$/, async (req, res, m) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  const found = findReview(m[1]);
  if (!found) return fail(res, 404, 'review.gone');
  if (!isOwner(a) && key(a.name) !== key(found.item.by)) return fail(res, 403, 'hide.denied');
  db.reviews[found.gameId] = db.reviews[found.gameId].filter(x => x.id !== m[1]);
  for (const [id, rep] of Object.entries(db.reports)) if (rep && rep.item === m[1]) delete db.reports[id];
  save(); ok(res, summariseReviews(found.gameId, a));
});
function reportItem(res, collection, id, by, reason, viewer) {
  const list = db[collection];
  const gameId = Object.keys(list).find(g => list[g].some(x => x.id === id));
  if (!gameId) return fail(res, 404, 'item.gone');
  const item = list[gameId].find(x => x.id === id);
  if (!item) return fail(res, 404, 'item.gone');
  if (key(by) === key(item.by)) return fail(res, 400, 'report.own');
  // one report per person for each item
  const already = Object.values(db.reports).some(x => x && x.item === id && key(x.by) === key(by));
  if (!already) {
    const r = { id: 'x-' + rand(6), item: id, gameId, by, reason: String(reason || '').slice(0, 300), at: now() };
    db.reports[r.id] = r;
  }
  // three different players hide an item until the owner looks at it
  const reporters = new Set(Object.values(db.reports)
    .filter(x => x && x.item === id && key(x.by) !== key(item.by) && !isOwner(db.accounts[key(x.by)]))
    .map(x => key(x.by)));
  if (reporters.size >= 3 && !isOwner(viewer)) item.hidden = true;
  save(); ok(res, { reported: true });
}
route('POST', /^\/api\/oasis\/reviews\/(r-[0-9a-f]{12})\/report$/, async (req, res, m, body) => {
  const a = sessionAccount(req); if (!a) return fail(res, 401, 'signin.first');
  reportItem(res, 'reviews', m[1], a.name, body.reason, a);
});
route('POST', /^\/api\/oasis\/reviews\/(r-[0-9a-f]{12})\/hide$/, async (req, res, m) => {
  const a = sessionAccount(req); if (!a) return fail(res, 401, 'signin.first');
  const gameId = Object.keys(db.reviews).find(g => db.reviews[g].some(x => x.id === m[1]));
  if (!gameId) return fail(res, 404, 'review.gone');
  const item = db.reviews[gameId].find(x => x.id === m[1]);
  if (!isOwner(a) && key(a.name) !== key(item.by)) return fail(res, 403, 'hide.denied');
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
  if (!a) return fail(res, 401, 'post.signin');
  const gameId = m[1];
  if (!gameById(gameId)) return fail(res, 404, 'game.unknown');
  const text = String(body.text || '').trim().slice(0, 1500);
  if (text.length < 2) return fail(res, 400, 'message.empty');
  const parent = body.parent ? String(body.parent).slice(0, 30) : null;
  db.posts[gameId] ||= [];
  if (parent && !db.posts[gameId].some(p => p.id === parent)) return fail(res, 404, 'reply.gone');
  db.posts[gameId].push({ id: 'p-' + rand(6), by: a.name, text, parent, at: now(), hidden: false });
  save(); ok(res, summarisePosts(gameId, a));
});
route('POST', /^\/api\/oasis\/posts\/(p-[0-9a-f]{12})\/report$/, async (req, res, m, body) => {
  const a = sessionAccount(req); if (!a) return fail(res, 401, 'signin.first');
  reportItem(res, 'posts', m[1], a.name, body.reason, a);
});
route('POST', /^\/api\/oasis\/posts\/(p-[0-9a-f]{12})\/hide$/, async (req, res, m) => {
  const a = sessionAccount(req); if (!a) return fail(res, 401, 'signin.first');
  const gameId = Object.keys(db.posts).find(g => db.posts[g].some(x => x.id === m[1]));
  if (!gameId) return fail(res, 404, 'post.gone');
  const item = db.posts[gameId].find(x => x.id === m[1]);
  if (!isOwner(a) && key(a.name) !== key(item.by)) return fail(res, 403, 'hide.denied');
  item.hidden = true; save(); ok(res, summarisePosts(gameId, a));
});

/* ---------- store, downloads, studio uploads ---------- */
route('GET', /^\/api\/oasis\/store$/, async (req, res, m, body, url) => {
  const lang = pickLang(req, url);
  const games = (catalog().games || []).map(g => ({
    ...localizedStoreGame(g, lang),
    downloadsCount: db.downloads[g.id]?.total || 0,
    iconUrl: '/store/' + g.icon, coverUrl: g.cover ? '/store/' + g.cover : '/store/' + g.icon, bannerUrl: g.banner ? '/store/' + g.banner : '', screenshotUrls: (g.screenshots || []).map(s => '/store/' + s),
    licenseText: readLicense(g.licenseFile),
  }));
  ok(res, { updated: catalog().updated, lang, games, caravan: caravanGames(lang) });
});
function readLicense(rel) {
  try {
    const file = safeJoin(STORE_DIR, String(rel || '').replace(/^\/+/, ''));
    if (!file) return '';
    return fs.readFileSync(file, 'utf8').slice(0, 20000);
  } catch { return ''; }
}
route('POST', /^\/api\/oasis\/downloads\/event$/, async (req, res, m, body) => {
  const game = gameById(body.game);
  const platform = ['mac', 'win', 'linux', 'web'].includes(body.platform) ? body.platform : 'unknown';
  if (!game || !/^(store|jerusalem|age-of-sail|casino)/.test(String(body.game))) return fail(res, 400, 'game.unknown');
  db.downloads[body.game] ||= { total: 0, platforms: {} };
  db.downloads[body.game].total++;
  db.downloads[body.game].platforms[platform] = (db.downloads[body.game].platforms[platform] || 0) + 1;
  save(); ok(res, { count: db.downloads[body.game].total });
});
route('GET', /^\/api\/oasis\/studio\/stats$/, async (req, res) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  if (!isOwner(a)) return fail(res, 403, 'owner.stats');
  const accounts = Object.values(db.accounts).map(x => ({ name: x.name, createdAt: x.createdAt, owner: !!isOwner(x), playtime: Object.values(x.playtime || {}).reduce((s, n) => s + n, 0), friends: (x.friends || []).length }));
  const store = (catalog().games || []).map(g => ({ id: g.id, name: g.name, downloads: db.downloads[g.id]?.total || 0, platforms: db.downloads[g.id]?.platforms || {}, reviews: (db.reviews[g.id] || []).filter(r => !r.hidden).length }));
  const totals = { accounts: accounts.length, downloads: Object.values(db.downloads).reduce((s, d) => s + d.total, 0), uploads: db.uploads.length, reports: Object.keys(db.reports).length };
  ok(res, { totals, accounts, store, uploads: db.uploads, reports: Object.values(db.reports).sort((x, y) => y.at - x.at).slice(0, 50) });
});
route('GET', /^\/api\/oasis\/studio\/uploads$/, async (req, res) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  const visibleUploads = isOwner(a) ? db.uploads : db.uploads.filter(u => u.published);
  ok(res, { uploads: visibleUploads });
});
route('POST', /^\/api\/oasis\/studio\/uploads$/, async (req, res, m, body) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  if (!isOwner(a)) return fail(res, 403, 'owner.upload');
  const kind = String(body.kind || '');
  if (!['launcher-build', 'store-game', 'game-art', 'site-update'].includes(kind)) return fail(res, 400, 'upload.kind');
  const title = String(body.title || '').trim().slice(0, 100);
  if (!title) return fail(res, 400, 'upload.title');
  const url = String(body.url || '').trim().slice(0, 500);
  if (url && !/^https:\/\//.test(url)) return fail(res, 400, 'upload.link');
  const upload = { id: 'u-' + rand(6), kind, title, version: String(body.version || '').slice(0, 30), notes: String(body.notes || '').slice(0, 2000),
    url, platform: ['mac', 'win', 'linux', 'all'].includes(body.platform) ? body.platform : 'all', game: String(body.game || '').slice(0, 60),
    published: body.published !== false, by: a.name, at: now() };
  db.uploads.unshift(upload);
  db.uploads = db.uploads.slice(0, 200);
  save(); ok(res, { upload });
});
route('DELETE', /^\/api\/oasis\/studio\/uploads\/(u-[0-9a-f]{12})$/, async (req, res, mm) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.first');
  if (!isOwner(a)) return fail(res, 403, 'owner.delete');
  db.uploads = db.uploads.filter(u => u.id !== mm[1]);
  save(); ok(res);
});

/* ---------- old launcher protocol (kept so older launchers still sign in) ---------- */
route('POST', /^\/api\/studio\/signin$/, async (req, res, m, body) => {
  const name = String(body.name || '').trim();
  if (!name) return fail(res, 400, 'name.enter');
  let account = db.accounts[key(name)];
  if (!account) {
    const regLimit = rateKey(req, 'register', '');
    if (tooMany(regLimit)) return fail(res, 429, TOO_MANY);
    noteFail(regLimit);
    if (!validName(name)) return fail(res, 400, 'name.invalid');
    if (String(body.password || '').length < 8) return fail(res, 400, 'pass.short');
    if (String(body.password || '').length > MAX_PASSWORD) return fail(res, 400, 'pass.long');
    const made = await onRegister(name, body.password);
    account = made;
  } else {
    const got = signInAccount(req, body);
    if (got.code) return send(res, got.status, { ok: false, code: got.code, error: errorText(res, got.code), upgrade: false });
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
route('POST', /^\/api\/studio\/launcher$/, async (req, res, m, body, url) => {
  const a = sessionAccount(req);
  if (!a) return fail(res, 401, 'signin.again');
  const other = String(body.name || '').trim();
  if (body.do === 'search' && other) {
    return ok(res, { found: Object.values(db.accounts).filter(x => key(x.name) !== key(a.name) && key(x.name).includes(key(other))).slice(0, 20).map(x => ({ name: x.name })) });
  }
  if (body.do === 'friend' && other) { const o = db.accounts[key(other)]; if (o) { a.friends ||= []; if (!a.friends.includes(key(o.name))) a.friends.push(key(o.name)); save(); } }
  if (body.do === 'unfriend' && other) { a.friends = (a.friends || []).filter(n => n !== key(other)); save(); }
  ok(res, { owner: isOwner(a), people: (a.friends || []).map(n => db.accounts[n]).filter(Boolean).map(x => ({ name: x.name, online: true, picture: 0 })),
    games: (catalog().games || []).map(g => ({ id: g.id, kind: 'program', name: g.name, blurb: localizedStoreGame(g, pickLang(req, url)).shortDescription, url: g.projectUrl, files: {}, run: {}, by: 'Oasis Store' })),
    played: a.playtime || {}, picture: 0, upgrade: false });
});

/* ---------- static files ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
function safeJoin(base, rel) {
  const clean = String(rel || '');
  if (clean.includes('\0') || clean.includes('\\')) return null;
  const root = path.resolve(base);
  const file = path.resolve(root, '.' + path.sep + clean);
  if (!file.startsWith(root + path.sep)) return null;
  const parts = path.relative(root, file).split(path.sep);
  if (parts.some(p => p.startsWith('.'))) return null;
  return file;
}
function insideReal(base, file) {
  try {
    const root = fs.realpathSync(base), real = fs.realpathSync(file);
    return real === root || real.startsWith(root + path.sep);
  } catch { return false; }
}
function pipeFile(res, file, options, headers, status) {
  const stream = fs.createReadStream(file, options);
  stream.on('error', () => {
    if (!res.headersSent) send(res, 500, 'The file could not be read.', { 'Content-Type': 'text/plain' });
    else res.destroy();
  });
  res.on('close', () => stream.destroy());
  res.writeHead(status, headers);
  stream.pipe(res);
}
function sendNotFound(req, res, base) {
  if (base === SITE_DIR && (req.method === 'GET' || req.method === 'HEAD')) {
    const page = safeJoin(SITE_DIR, '404.html');
    let stat = null;
    try { stat = page ? fs.statSync(page) : null; } catch { stat = null; }
    if (page && stat && stat.isFile() && insideReal(SITE_DIR, page)) {
      const headers = { 'Content-Type': MIME['.html'], 'Content-Length': stat.size, 'Cache-Control': 'no-store' };
      if (req.method === 'HEAD') { res.writeHead(404, headers); return res.end(); }
      return pipeFile(res, page, {}, headers, 404);
    }
  }
  return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
}
function serveStatic(req, res, url) {
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { return send(res, 400, 'Bad path.', { 'Content-Type': 'text/plain' }); }
  if (pathname.includes('\0') || pathname.includes('\\')) return send(res, 400, 'Bad path.', { 'Content-Type': 'text/plain' });
  let base = SITE_DIR, rel = pathname.replace(/^\/+/, '');
  if (pathname.startsWith('/store/')) { base = STORE_DIR; rel = pathname.slice(7); }
  else if (pathname === '/app') { res.writeHead(302, { Location: '/app/' }); return res.end(); }
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  let file = safeJoin(base, rel);
  if (!file) return send(res, 403, 'Forbidden', { 'Content-Type': 'text/plain' });
  let stat = null;
  try { stat = fs.statSync(file); } catch { stat = null; }
  if (!stat || stat.isDirectory()) {
    if (base === SITE_DIR && !path.extname(rel)) {
      const alt = safeJoin(SITE_DIR, rel + '.html');
      let altStat = null;
      try { altStat = alt ? fs.statSync(alt) : null; } catch { altStat = null; }
      if (alt && altStat && altStat.isFile()) { file = alt; stat = altStat; }
      else return sendNotFound(req, res, base);
    } else return sendNotFound(req, res, base);
  }
  if (!stat.isFile() || !insideReal(base, file)) return sendNotFound(req, res, base);
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Cache-Control': /\.(png|jpg|jpeg|webp|svg|woff2)$/i.test(file) ? 'public, max-age=86400' : 'no-store' };
  if (path.basename(file) === 'sw.js') headers['Service-Worker-Allowed'] = '/app/';
  const range = req.headers.range && /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
  if (range) {
    const start = Number(range[1]), end = range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
    if (start > end || start >= stat.size) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); return res.end(); }
    return pipeFile(res, file, { start, end }, { ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 }, 206);
  }
  if (req.method === 'HEAD') { res.writeHead(200, { ...headers, 'Content-Length': stat.size, 'Accept-Ranges': 'bytes' }); return res.end(); }
  return pipeFile(res, file, {}, { ...headers, 'Content-Length': stat.size, 'Accept-Ranges': 'bytes' }, 200);
}

function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  res._oasisLang = pickLang(req, url);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Oasis-Lang');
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
        let body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? await readBody(req) : {};
        if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
        await r.handler(req, res, m, body, url);
      })
      .catch(e => { if (!res.headersSent) fail(res, e.status || 500, e.code || (e.status ? 'server.problem' : 'server.problem')); if (!e.status) console.error(e); });
  }
  if (url.pathname.startsWith('/api/')) return fail(res, 404, 'notfound');
  return serveStatic(req, res, url);
}

if (require.main === module) {
  http.createServer(handler).listen(PORT, '0.0.0.0', () => console.log(`Oasis server on http://localhost:${PORT}  (data: ${DATA_DIR})`));
}
module.exports = { handler, empty };
