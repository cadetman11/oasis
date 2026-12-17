'use strict';
/* Oasis phone app (PWA). Plain JavaScript. All text from other people goes in as text nodes. */
const $ = id => document.getElementById(id);
const LANGS = ['en', 'pt', 'ar', 'he', 'es', 'ru', 'zh', 'ja', 'it', 'mc', 'de'];
const LANG_NAMES = { en: 'English', pt: 'Português', ar: 'العربية', he: 'עברית', es: 'Español', ru: 'Русский', zh: '中文', ja: '日本語', it: 'Italiano', mc: 'Monégasque (best effort)', de: 'Deutsch' };
const RTL = new Set(['ar', 'he']);
const PLAYERS = { jerusalem: 'Road to Jerusalem', 'age-of-sail': 'Age of Sail', casino: 'Play Chip Casino' };
const S = {
  session: localStorage.getItem('oasis.session') || '',
  name: localStorage.getItem('oasis.name') || '',
  tab: 'library',
  games: [], account: null, tabFilter: 'All', query: '',
  library: JSON.parse(localStorage.getItem('oasis.library') || '[]'),
  friends: [], people: [], reviewGame: '', reviewEditId: '',
  authMode: 'signin', detail: null, caravan: [],
  lang: localStorage.getItem('oasis.lang') || '', deviceLang: !!localStorage.getItem('oasis.lang'),
  server: localStorage.getItem('oasis.server') || '',
};
let TR = {}, EN = {}, LANG = 'en';

function t(key, vars) {
  let s = TR[key] ?? EN[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), String(v));
  return s;
}
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) node.append(c.nodeType ? c : document.createTextNode(String(c)));
  return node;
}
function toast(text) {
  const node = $('toast'); node.textContent = text; node.classList.add('on');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove('on'), 2400);
}
const PUBLIC_SITE = 'https://caravan-game.onrender.com';
function normalizeServer(value) {
  let s = String(value || '').trim();
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'http://' + s;
  try {
    const u = new URL(s);
    if (!['http:', 'https:'].includes(u.protocol)) return null;
    if (u.username || u.password || u.search || u.hash) return null;
    if (u.pathname && u.pathname !== '/') return null;
    return u.origin;
  } catch { return null; }
}
function apiBase() { return S.server || ''; }
function apiUrl(path) { return apiBase() + path; }
function assetUrl(u) { return (typeof u === 'string' && u.startsWith('/') && apiBase()) ? apiBase() + u : u; }
function serverAddressValue() { return S.server || location.origin; }
async function testServerAddress(value) {
  const address = normalizeServer(value);
  if (!address) return { ok: false, status: 'wrong', messageKey: 'web.serverInvalid' };
  try {
    const reply = await fetch(address + '/healthz', { cache: 'no-store', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(6000) });
    let data = {};
    try { data = await reply.json(); } catch { /* not JSON */ }
    if (reply.ok && data && data.service === 'oasis') return { ok: true, status: 'connected', address };
    if (address === PUBLIC_SITE && reply.status === 404) return { ok: false, status: 'wrong', address, notDeployed: true, messageKey: 'web.serverNotDeployed' };
    return { ok: false, status: 'wrong', address, messageKey: 'web.serverWrong' };
  } catch { return { ok: false, status: 'offline', address, messageKey: 'web.serverOffline' }; }
}
async function savePwaServer(value) {
  const raw = String(value || '').trim();
  const addr = raw ? normalizeServer(raw) : location.origin;
  if (!addr) return { error: t('web.serverInvalid') };
  const next = addr === location.origin ? '' : addr;
  const changed = next !== S.server;
  S.server = next;
  if (next) localStorage.setItem('oasis.server', next); else localStorage.removeItem('oasis.server');
  if (changed) {
    S.session = ''; S.name = ''; S.account = null; S.friends = []; S.games = []; S.caravan = [];
    S.library = S.library.filter(x => ['jerusalem', 'age-of-sail'].includes(x.id)); saveLibrary();
    localStorage.removeItem('oasis.session'); localStorage.removeItem('oasis.name');
    $('openAuth').textContent = t('sign.in');
    await loadStore(true);
    render();
  }
  return { changed };
}
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', 'X-Oasis-Lang': LANG };
  if (S.session) headers.Authorization = 'Bearer ' + S.session;
  let reply;
  try {
    reply = await fetch(apiUrl(path), { method: options.method || 'GET', headers, body: options.body ? JSON.stringify(options.body) : undefined });
    setNet(true);
  } catch { setNet(false); return { ok: false, code: 'net.offline', error: t('error.network') }; }
  let data = {};
  try { data = await reply.json(); } catch { /* not json */ }
  if (!reply.ok && !data.error) { data.code = 'server.problem'; data.error = t('error.server'); }
  return data;
}
async function loadJson(path) {
  try { const r = await fetch(path); return r.ok ? await r.json() : null; } catch { return null; }
}
function setNet(good) { const n = $('net'); n.className = 'net ' + (good ? 'on' : 'off'); n.title = good ? t('status.online') : t('status.offline'); }
function saveLibrary() { localStorage.setItem('oasis.library', JSON.stringify(S.library)); }
function inLibrary(id) { return S.library.some(x => x.id === id); }
function playtimeText(sec) {
  sec = Math.floor(sec || 0);
  if (sec < 60) return sec ? t('time.seconds', { n: sec }) : t('web.zeroTime');
  if (sec < 3600) return t('time.minutes', { n: Math.floor(sec / 60) });
  return t('time.hours', { n: (sec / 3600).toFixed(1) });
}
function initial(name) { return (name || '?').trim().slice(0, 1).toUpperCase(); }
function avatar(name, face, cls = 'avatar') {
  const a = el('span', { class: cls });
  if (face) a.append(el('img', { src: face, alt: '' })); else a.textContent = initial(name);
  return a;
}
function myPlaytime(gameId) { return S.account?.playtime?.[gameId] || 0; }
function builtin(id) {
  if (id === 'jerusalem') return { id, name: 'Road to Jerusalem', dev: 'Caravan Games', art: '../art/jerusalem.svg', cover: '../art/covers/jerusalem.svg', icon: '../art/covers/jerusalem.svg', note: t('web.flagship') };
  if (id === 'age-of-sail') return { id, name: 'Age of Sail', dev: 'Caravan Games', art: '../art/age-of-sail.svg', cover: '../art/covers/age-of-sail.svg', icon: '../art/covers/age-of-sail.svg', note: t('web.flagship') };
  return null;
}
function coverFor(id, fallback = '') {
  const game = S.games.find(x => x.id === id), b = builtin(id);
  return (game && game.coverUrl) || fallback || (b && b.cover) || (game && game.iconUrl) || '';
}
function ensureLibrary() {
  for (const id of ['jerusalem', 'age-of-sail']) if (!S.library.some(x => x.id === id)) S.library.unshift(builtin(id));
  for (const g of S.library) {
    g.dev = g.dev || (S.games.find(x => x.id === g.id)?.developer) || (builtin(g.id) ? 'Caravan Games' : t('web.openSourceCommunity'));
    if (!g.cover) g.cover = coverFor(g.id, g.icon || '');
  }
  saveLibrary();
}
function entryFor(id) {
  const old = S.library.find(x => x.id === id);
  if (old) return old;
  const b = builtin(id), g = S.games.find(x => x.id === id);
  if (g) return { id, name: g.name, dev: g.developer || t('web.openSourceCommunity'), icon: g.iconUrl, cover: g.coverUrl || g.iconUrl };
  if (b) return { ...b };
  return { id, name: PLAYERS[id] || id, dev: '', cover: '' };
}

/* ---------- language ---------- */
async function applyLang(next, saveToAccount = false, persist = true) {
  if (next && !LANGS.includes(next)) next = 'en';
  LANG = next || 'en';
  if (next && persist) { S.lang = LANG; localStorage.setItem('oasis.lang', LANG); S.deviceLang = true; }
  EN = Object.keys(EN).length ? EN : ((await loadJson('../i18n/en.json')) || {});
  TR = LANG === 'en' ? EN : ((await loadJson('../i18n/' + LANG + '.json')) || {});
  document.documentElement.lang = LANG;
  document.documentElement.dir = RTL.has(LANG) ? 'rtl' : 'ltr';
  const sel = $('langSelect');
  if (!sel.options.length) sel.replaceChildren(...LANGS.map(code => el('option', { value: code, text: LANG_NAMES[code] })));
  sel.value = LANG;
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-aria]')) node.setAttribute('aria-label', t(node.dataset.i18nAria));
  $('openAuth').textContent = S.account ? S.account.name : t('sign.in');
  setNet(navigator.onLine);
  S.tabFilter = 'All';
  if (S.games.length) await loadStore(true);
  render();
  if (saveToAccount && S.account) {
    const r = await api('/api/oasis/profile', { method: 'POST', body: { language: LANG } });
    if (r.ok) S.account = r.account;
  }
}
$('langSelect').onchange = () => applyLang($('langSelect').value, true);

/* ---------- account ---------- */
async function loadMe() {
  if (!S.session) { S.account = null; return; }
  const r = await api('/api/oasis/me');
  if (r.ok) {
    S.account = r.account; setNet(true);
    if (!S.account.language) S.account.language = 'en';
    if (!S.deviceLang && S.account.language) await applyLang(S.account.language);
    await syncLibrary();
  } else if (r.code === 'signin.first' || /Sign in/.test(r.error || '')) { S.session = ''; localStorage.removeItem('oasis.session'); S.account = null; }
}
/* The account keeps the list of games. On the first sign-in on this phone, games saved here go to the account. */
async function syncLibrary() {
  if (!S.account) return;
  const serverIds = Array.isArray(S.account.library) ? S.account.library : [];
  const localIds = S.library.map(x => x.id).filter(id => id !== 'jerusalem' && id !== 'age-of-sail');
  if (!serverIds.length && localIds.length) {
    const r = await api('/api/oasis/library', { method: 'POST', body: { set: localIds } });
    if (r.ok) S.account = r.account;
    else return;
  } else {
    for (const id of serverIds) if (!inLibrary(id)) S.library.push(entryFor(id));
    // games removed on another device leave this list too, but keep the two Caravan titles
    S.library = S.library.filter(x => ['jerusalem', 'age-of-sail'].includes(x.id) || serverIds.includes(x.id));
  }
  ensureLibrary();
  saveLibrary();
}
async function postLibrary(body) {
  if (!S.account || !S.session) return null;
  const r = await api('/api/oasis/library', { method: 'POST', body });
  if (r.ok && r.account) S.account = r.account;
  return r;
}
function openAuth(mode = 'signin') {
  S.authMode = mode;
  $('modeSignin').classList.toggle('on', mode === 'signin');
  $('modeRegister').classList.toggle('on', mode === 'register');
  $('authGo').textContent = mode === 'signin' ? t('sign.in') : t('web.createAccount');
  $('authPass').autocomplete = mode === 'signin' ? 'current-password' : 'new-password';
  $('authNote').textContent = '';
  $('authName').value = S.name || '';
  $('authPass').value = '';
  $('auth').hidden = false;
}
$('openAuth').onclick = () => (S.account ? (setTab('profile')) : openAuth('signin'));
$('closeAuth').onclick = () => { $('auth').hidden = true; };
$('auth').addEventListener('click', e => { if (e.target === $('auth')) $('auth').hidden = true; });
$('modeSignin').onclick = () => openAuth('signin');
$('modeRegister').onclick = () => openAuth('register');
$('authForm').onsubmit = async e => {
  e.preventDefault();
  $('authGo').disabled = true; $('authNote').textContent = t('web.working');
  const r = await api('/api/oasis/' + (S.authMode === 'register' ? 'register' : 'signin'), { method: 'POST', body: { name: $('authName').value.trim(), password: $('authPass').value } });
  $('authGo').disabled = false;
  if (!r.ok) return ($('authNote').textContent = r.error || t('error.generic'));
  S.session = r.session; S.name = r.name; localStorage.setItem('oasis.session', S.session); localStorage.setItem('oasis.name', S.name);
  S.account = r.account || null;
  if (S.authMode === 'register' && S.lang) {
    const saved = await api('/api/oasis/profile', { method: 'POST', body: { language: LANG } });
    if (saved.ok) S.account = saved.account;
  }
  $('auth').hidden = true; $('openAuth').textContent = r.name;
  await loadMe();
  await loadFriends();
  toast(S.authMode === 'register' ? t('web.welcome') : t('web.signedInAs', { name: r.name }));
  render();
};
async function signOut() {
  if (S.session) await api('/api/oasis/signout', { method: 'POST' });
  S.session = ''; S.name = ''; S.account = null; S.friends = []; localStorage.removeItem('oasis.session'); localStorage.removeItem('oasis.name');
  $('openAuth').textContent = t('sign.in'); toast(t('web.signedOut')); render();
}
async function loadFriends() {
  if (!S.session) { S.friends = []; return; }
  const r = await api('/api/oasis/friends');
  if (r.ok) S.friends = r.friends || [];
}

/* ---------- views ---------- */
async function loadStore(force = false) {
  if (S.games.length && !force) return;
  const r = await api('/api/oasis/store');
  if (r.ok && Array.isArray(r.games)) {
    const fix = g => ({ ...g, iconUrl: assetUrl(g.iconUrl), coverUrl: assetUrl(g.coverUrl), bannerUrl: assetUrl(g.bannerUrl), screenshotUrls: (g.screenshotUrls || []).map(assetUrl) });
    S.games = r.games.map(g => fix({ ...g, dev: g.developer || t('web.openSourceCommunity') }));
    S.caravan = (r.caravan || []).map(fix);
    setNet(true);
  }
}

function viewLibrary() {
  ensureLibrary();
  const box = [];
  const studio = el('div', { class: 'hero-card' },
    el('img', { src: '../art/jerusalem.svg', alt: 'Road to Jerusalem' }),
    el('div', { class: 'over' }, el('h2', { text: 'Road to Jerusalem' }), el('p', { text: t('web.phoneSubtitle') })));
  box.push(studio);
  box.push(el('h2', { text: t('web.acctLibrary') }));
  box.push(el('p', { class: 'hint', text: S.account ? t('web.playOnComputer') : t('web.libraryLocalHint') }));
  const items = [];
  for (const g of S.library) {
    const cover = coverFor(g.id, g.cover || g.icon || '');
    const secs = myPlaytime(g.id);
    const sub = g.dev + (secs ? ' · ' + t('game.playedTime', { time: playtimeText(secs) }) : g.note ? ' · ' + g.note : '');
    items.push(el('button', { class: 'game-row', type: 'button', onclick: () => openDetail(g.id) },
      el('img', { class: 'coverthumb', src: cover, alt: '', loading: 'lazy' }),
      el('span', { class: 'txt' }, el('b', { text: g.name }), el('small', { text: sub }))));
  }
  box.push(...(items.length ? items : [el('p', { class: 'empty', text: t('web.libraryEmpty') })]));
  if (S.account) {
    const total = Object.entries(S.account.playtime || {}).reduce((s, [, n]) => s + n, 0);
    box.push(el('div', { class: 'card' }, el('b', { text: t('web.acctPlayTitle') }), el('p', { class: 'hint', text: total ? t('web.acctPlaySome', { time: playtimeText(total) }) : t('web.acctPlayNone') })));
  }
  return box;
}

function viewStore() {
  const box = [];
  const search = el('input', { type: 'search', placeholder: t('web.searchStore'), value: S.query, 'aria-label': t('store.search'), oninput: e => { S.query = e.target.value; render(); } });
  box.push(el('div', { style: null }, search));
  const tags = ['All', ...new Set(S.games.flatMap(g => (g.tags || []).slice(0, 2)))].slice(0, 12);
  box.push(el('div', { class: 'pill-row' }, ...tags.map(tag => el('button', { class: 'pill' + (S.tabFilter === tag ? ' on' : ''), type: 'button', text: tag === 'All' ? t('web.all') : tag, onclick: () => { S.tabFilter = tag; render(); } }))));
  const q = S.query.trim().toLowerCase();
  const list = S.games.filter(g => (S.tabFilter === 'All' || (g.tags || []).includes(S.tabFilter)) && (!q || [g.name, g.developer, g.description, ...(g.tags || [])].join(' ').toLowerCase().includes(q)));
  box.push(el('div', { class: 'store-count' }, el('p', { class: 'hint', text: t(list.length === 1 ? 'web.gamesShown1' : 'web.gamesShown', { n: list.length }) }), el('span', { class: 'free-pill', text: t('status.free') })));
  if (!S.games.length) box.push(el('p', { class: 'empty', text: t('web.loadingStore') }));
  if (S.games.length && !list.length) box.push(el('p', { class: 'empty', text: t('store.none') }));
  const feature = (S.tabFilter === 'All' && !q) ? list.find(g => g.bannerUrl && g.coverUrl) : null;
  if (feature) box.push(el('button', { class: 'feature-card', type: 'button', onclick: () => openDetail(feature.id), 'aria-label': t('web.openFeature', { name: feature.name }) },
    el('img', { src: feature.bannerUrl, alt: '', loading: 'lazy' }),
    el('span', { class: 'over' }, el('span', { class: 'free-pill', text: t('status.free') }), el('b', { text: feature.name }), el('small', { text: feature.shortDescription || '' }))));
  box.push(el('div', { class: 'cover-grid' }, ...list.map(g => el('button', { class: 'cover-card', type: 'button', onclick: () => openDetail(g.id) },
    el('span', { class: 'coverwrap' }, el('img', { src: g.coverUrl || g.iconUrl, alt: '', loading: 'lazy' }), el('span', { class: 'free-pill', text: t('status.free') }), inLibrary(g.id) ? el('span', { class: 'libtag', text: t('store.inLibrary') }) : null),
    el('b', { text: g.name }),
    el('small', { text: g.dev })))));
  if (S.caravan.length && S.tabFilter === 'All' && !q) {
    box.push(el('h2', { text: 'Caravan Games' }));
    box.push(el('div', { class: 'cover-grid' }, ...S.caravan.map(g => el('button', { class: 'cover-card', type: 'button', onclick: () => openDetail(g.id) },
      el('span', { class: 'coverwrap' }, el('img', { src: '../art/covers/' + g.id + '.svg', alt: '', loading: 'lazy' }), el('span', { class: 'free-pill', text: t('status.free') })),
      el('b', { text: g.name }),
      el('small', { text: g.shortDescription || g.developer || 'Caravan Games', dir: 'auto' })))));
  }
  return box;
}

function personRow(p) {
  const friend = S.friends.some(f => f.name === p.name);
  return el('div', { class: 'person' },
    avatar(p.name, p.avatar || p.face),
    el('div', { class: 'who' }, el('b', { text: p.name }), el('br'), el('small', {}, el('span', { class: 'dot' + (p.online ? ' on' : '') }), p.online ? t('friends.online') : p.friend ? t('friends.friend') : p.addedYou ? t('friends.addedYou') : t('web.oasisPlayer'))),
    friend || p.friend
      ? el('button', { class: 'btn small', type: 'button', text: t('friends.remove'), onclick: async () => { const r = await api('/api/oasis/friends/remove', { method: 'POST', body: { name: p.name } }); if (r.ok) { toast(t('web.removed', { name: p.name })); await loadFriends(); render(); } else toast(r.error); } })
      : el('button', { class: 'btn small primary', type: 'button', text: p.addedYou ? t('web.addBack') : t('friends.add'), onclick: async () => { const r = await api('/api/oasis/friends/add', { method: 'POST', body: { name: p.name } }); if (r.ok) { toast(t('web.added', { name: p.name })); await loadFriends(); render(); } else toast(r.error); } }));
}
function viewFriends() {
  if (!S.account) return [el('div', { class: 'card' }, el('h2', { text: t('friends.title') }), el('p', { class: 'hint', text: t('web.friendsSignIn') }), el('p', {}, el('button', { class: 'btn primary', type: 'button', text: t('sign.in'), onclick: () => openAuth('signin') })))];
  const box = [el('h2', { text: t('friends.title') }), el('p', { class: 'hint', text: S.friends.length ? t('web.friendsCount', { n: S.friends.length }) : t('friends.none') })];
  for (const f of S.friends) box.push(personRow(f));
  const input = el('input', { type: 'search', placeholder: t('friends.search'), 'aria-label': t('web.friendsSearchAria'), maxlength: 16 });
  const results = el('div', { class: 'card', hidden: true });
  input.oninput = async () => {
    const q = input.value.trim();
    if (q.length < 2) { results.hidden = true; return; }
    const r = await api('/api/oasis/people?q=' + encodeURIComponent(q));
    if (!r.ok) return;
    results.replaceChildren(...(r.people.length ? r.people.map(personRow) : [el('p', { class: 'hint', text: t('friends.nobody') })]));
    results.hidden = false;
  };
  box.push(el('div', { class: 'form' }, input, results));
  return box;
}

async function loadReviews(gameId) {
  const r = await api('/api/oasis/games/' + encodeURIComponent(gameId) + '/reviews');
  if (!r.ok) return { reviews: [], count: 0, score: 0 };
  return r;
}
function reviewList(container, gameId, data, onEdit) {
  container.replaceChildren();
  if (!data.reviews.length) { container.append(el('p', { class: 'hint', text: t('web.noReviewsYet') })); return; }
  for (const rev of [...data.reviews].sort((a, b) => b.at - a.at)) {
    const acts = el('div', { class: 'acts' }, el('span', { class: 'hint', text: new Date(rev.at * 1000).toLocaleDateString(LANG === 'en' ? undefined : LANG) }));
    if (S.account) acts.append(el('button', { type: 'button', class: rev.helped ? 'on' : '', text: rev.helpfulCount ? t('web.helpfulCount', { n: rev.helpfulCount }) : t('web.helpful'), onclick: async () => { const x = await api('/api/oasis/reviews/' + rev.id + '/helpful', { method: 'POST' }); if (x.ok) container.dispatchEvent(new CustomEvent('reload')); else toast(x.error || t('error.generic')); } }));
    if (rev.mine && onEdit) acts.append(el('button', { type: 'button', text: t('web.edit'), onclick: () => onEdit(rev) }));
    if (rev.canHide) acts.append(el('button', { type: 'button', text: t('web.hide'), onclick: async () => { const x = await api('/api/oasis/reviews/' + rev.id + '/hide', { method: 'POST' }); if (x.ok) { toast(t('web.reviewHidden')); container.dispatchEvent(new CustomEvent('reload')); } else toast(x.error); } }));
    if (rev.mine || (S.account && S.account.owner)) acts.append(el('button', { type: 'button', text: t('web.delete'), onclick: async () => { if (!confirm(t('web.deleteReviewConfirm'))) return; const x = await api('/api/oasis/reviews/' + rev.id, { method: 'DELETE' }); if (x.ok) { toast(t('web.reviewDeleted')); container.dispatchEvent(new CustomEvent('reload')); } else toast(x.error || t('error.generic')); } }));
    if (S.account && !rev.mine) acts.append(el('button', { type: 'button', text: t('web.report'), onclick: async () => { const reason = prompt(t('web.reportWhy')) || ''; const x = await api('/api/oasis/reviews/' + rev.id + '/report', { method: 'POST', body: { reason } }); toast(x.ok ? t('web.thanksReport') : x.error); } }));
    container.append(el('div', { class: 'review' },
      el('div', { class: 'top' }, el('b', { text: rev.by + (rev.mine ? ' ' + t('web.you') : '') + (rev.edited ? ' ' + t('web.reviewEditedTag') : '') }), el('span', { class: 'stars', text: '★'.repeat(rev.stars) + '☆'.repeat(5 - rev.stars) })),
      el('p', { text: rev.text }), acts));
  }
}
function reviewBox(gameId) {
  const wrap = el('div', { class: 'form' });
  const list = el('div');
  const summary = el('p', { class: 'hint' });
  const stars = el('select', {}, ...[5, 4, 3, 2, 1].map(n => el('option', { value: String(n), text: t('reviews.nStars', { n }) })));
  const text = el('textarea', { rows: '3', maxlength: '600', placeholder: t('reviews.placeholder') });
  const refresh = async () => {
    const data = await loadReviews(gameId);
    summary.textContent = data.count ? t(data.count === 1 ? 'web.averageOne' : 'web.average', { score: data.score, count: data.count }) : t('web.noReviewsYet');
    reviewList(list, gameId, data, rev => { S.reviewEditId = rev.id; stars.value = String(rev.stars); text.value = rev.text; toast(t('web.editReviewHint')); text.focus(); });
  };
  list.addEventListener('reload', refresh);
  const form = el('form', { class: 'form', hidden: !S.account, onsubmit: async e => {
    e.preventDefault();
    const r = await api('/api/oasis/games/' + encodeURIComponent(gameId) + '/reviews', { method: 'POST', body: { stars: Number(stars.value), text: text.value } });
    if (!r.ok) return toast(r.error);
    text.value = ''; toast(t(S.reviewEditId ? 'web.reviewUpdated' : 'web.reviewPosted')); S.reviewEditId = ''; refresh();
  } }, el('label', {}, t('web.stars'), stars), el('label', {}, t('web.yourReview'), text), el('button', { class: 'btn primary', type: 'submit', text: t('reviews.post') }));
  wrap.append(summary, form);
  if (!S.account) wrap.append(el('p', { class: 'hint' }, t('web.signInReview') + ' ', el('button', { class: 'btn small', type: 'button', text: t('sign.in'), onclick: () => openAuth('signin') })));
  wrap.append(list);
  refresh();
  return wrap;
}
function discussionBox(gameId) {
  const wrap = el('div', { class: 'form' });
  const list = el('div');
  let parent = null;
  const replying = el('p', { class: 'hint' });
  const text = el('textarea', { rows: '2', maxlength: '600', placeholder: t('community.placeholder'), dir: 'auto' });
  const refresh = async () => {
    const r = await api('/api/oasis/games/' + encodeURIComponent(gameId) + '/posts');
    list.replaceChildren();
    if (!r.ok) { list.append(el('p', { class: 'hint', text: r.error || t('error.generic') })); return; }
    if (!r.posts || !r.posts.length) { list.append(el('p', { class: 'hint', text: t('community.none') })); return; }
    for (const p of [...r.posts].sort((a, b) => b.at - a.at)) {
      const acts = el('div', { class: 'acts' }, el('span', { class: 'hint', text: new Date(p.at * 1000).toLocaleDateString(LANG === 'en' ? undefined : LANG) }));
      if (S.account) {
        acts.append(el('button', { type: 'button', text: t('community.reply'), onclick: () => { parent = p.id; replying.textContent = t('community.replying') + ': ' + p.by; text.focus(); } }));
        if (p.canHide) acts.append(el('button', { type: 'button', text: t('web.hide'), onclick: async () => { const x = await api('/api/oasis/posts/' + p.id + '/hide', { method: 'POST' }); if (x.ok) { toast(t('web.reviewHidden')); refresh(); } else toast(x.error); } }));
        if (!p.mine) acts.append(el('button', { type: 'button', text: t('web.report'), onclick: async () => { const reason = prompt(t('community.reportWhy')) || ''; const x = await api('/api/oasis/posts/' + p.id + '/report', { method: 'POST', body: { reason } }); toast(x.ok ? t('web.thanksReport') : x.error); } }));
      }
      list.append(el('div', { class: 'review' },
        el('div', { class: 'top' }, el('b', { text: p.by + (p.mine ? ' ' + t('web.you') : '') }), el('span', { class: 'hint', text: new Date(p.at * 1000).toLocaleDateString(LANG === 'en' ? undefined : LANG) })),
        el('p', { text: p.text, dir: 'auto' }), acts));
    }
  };
  const form = el('form', { class: 'form', hidden: !S.account, onsubmit: async e => {
    e.preventDefault();
    const body = { text: text.value };
    if (parent) body.parent = parent;
    const r = await api('/api/oasis/games/' + encodeURIComponent(gameId) + '/posts', { method: 'POST', body });
    if (!r.ok) return toast(r.error || t('error.generic'));
    text.value = ''; parent = null; replying.textContent = ''; refresh();
  } }, el('label', {}, t('tabs.discussion'), text), replying, el('button', { class: 'btn primary', type: 'submit', text: t('community.post') }));
  if (!S.account) wrap.append(el('p', { class: 'hint' }, t('web.signInReview') + ' ', el('button', { class: 'btn small', type: 'button', text: t('sign.in'), onclick: () => openAuth('signin') })));
  wrap.append(form, list);
  refresh();
  return wrap;
}
function viewReviews() {
  const box = [el('h2', { text: t('tabs.reviews') }), el('p', { class: 'hint', text: t('web.reviewsHint') })];
  if (!S.games.length) return [...box, el('p', { class: 'empty', text: t('web.loadingStore') })];
  const choices = [{ id: 'jerusalem', name: 'Road to Jerusalem' }, { id: 'age-of-sail', name: 'Age of Sail' }, ...S.games.map(g => ({ id: g.id, name: g.name }))];
  const picker = el('select', { 'aria-label': t('web.chooseGame'), onchange: e => { S.reviewGame = e.target.value; render(); } }, ...choices.map(c => el('option', { value: c.id, text: c.name, selected: (S.reviewGame || 'jerusalem') === c.id })));
  box.push(el('label', {}, t('web.gameLabel'), picker));
  const id = S.reviewGame || 'jerusalem';
  box.push(el('div', { class: 'card' }, reviewBox(id)));
  return box;
}
function serverCard() {
  const now = serverAddressValue();
  const input = el('input', { type: 'url', id: 'pwaServerAddress', value: now, dir: 'ltr', autocomplete: 'off', spellcheck: 'false' });
  const status = el('p', { id: 'pwaServerNote', class: 'note', role: 'status' });
  const setNote = (text, bad) => { status.textContent = text || ''; status.style.color = bad ? 'var(--bad)' : ''; };
  const testBtn = el('button', { class: 'btn', type: 'button', id: 'pwaServerTest', text: t('web.serverTest'), onclick: async () => {
    testBtn.disabled = true; setNote(t('web.serverTesting'), false);
    const r = await testServerAddress(input.value);
    testBtn.disabled = false;
    if (r.status === 'connected') setNote(t('web.serverConnected'), false);
    else if (r.status === 'offline') setNote(t('web.serverOffline'), true);
    else setNote(t(r.messageKey || 'web.serverWrong'), true);
  } });
  const saveBtn = el('button', { class: 'btn primary', type: 'button', id: 'pwaServerSave', text: t('web.serverSave'), onclick: async () => {
    const r = await savePwaServer(input.value);
    if (r.error) return setNote(r.error, true);
    toast(t(r.changed ? 'web.serverSavedSignIn' : 'web.serverSaved'));
    if (!r.changed) render();
  } });
  const resetBtn = el('button', { class: 'btn', type: 'button', id: 'pwaServerReset', text: t('web.serverReset'), onclick: async () => {
    input.value = location.origin;
    const r = await savePwaServer(location.origin);
    if (r.error) return setNote(r.error, true);
    toast(t(r.changed ? 'web.serverSavedSignIn' : 'web.serverSaved'));
    if (!r.changed) render();
  } });
  return el('div', { class: 'card server-card' },
    el('h3', { text: t('web.secConnection') }),
    el('p', { class: 'hint' }, t('web.serverNow') + ' ', el('code', { dir: 'ltr', text: now }), ' ', el('span', { class: 'server-badge', text: S.server ? t('web.serverCustom') : t('web.serverDefault') })),
    el('label', {}, t('web.serverAddress'), input),
    el('div', { class: 'row' }, testBtn, saveBtn, resetBtn),
    status,
    el('p', { class: 'hint', text: t('web.serverDefaultHint') }));
}
function viewProfile() {
  if (!S.account) return [el('div', { class: 'card' }, el('h2', { text: t('profile.title') }), el('p', { class: 'hint', text: t('web.profilePrompt') }), el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'button', text: t('sign.in'), onclick: () => openAuth('signin') }), el('button', { class: 'btn', type: 'button', text: t('web.createAccount'), onclick: () => openAuth('register') }))), serverCard()];
  const a = S.account;
  const box = [];
  box.push(el('div', { class: 'card row' }, avatar(a.name, a.avatar, 'avatar big'), el('div', {}, el('h2', { text: a.name + (a.owner ? ' · ' + t('profile.owner') : '') }), el('p', { class: 'hint', text: t('web.profileSince', { date: new Date(a.createdAt * 1000).toLocaleDateString(LANG === 'en' ? undefined : LANG) }) }))));
  const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' });
  const bio = el('textarea', { rows: '3', maxlength: '300', placeholder: t('profile.bioPlaceholder') });
  bio.value = a.bio || '';
  file.onchange = () => {
    const f = file.files[0]; if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast(t('web.badPicture'));
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const side = Math.min(img.width, img.height, 192);
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 192;
        canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 192, 192);
        const r = await api('/api/oasis/profile', { method: 'POST', body: { avatar: canvas.toDataURL('image/jpeg', 0.85) } });
        if (r.ok) { S.account = r.account; toast(t('web.pictureSaved')); render(); } else toast(r.error);
      };
      img.onerror = () => toast(t('web.badPictureRead'));
      img.src = reader.result;
    };
    reader.readAsDataURL(f);
  };
  box.push(el('div', { class: 'card form' },
    el('label', {}, t('web.profilePicture'), file),
    el('label', {}, t('web.aboutYou'), bio),
    el('div', { class: 'row' },
      el('button', { class: 'btn primary', type: 'button', text: t('common.save'), onclick: async () => { const r = await api('/api/oasis/profile', { method: 'POST', body: { bio: bio.value, language: LANG } }); if (r.ok) { S.account = r.account; toast(t('web.profileSaved')); render(); } else toast(r.error); } }),
      el('button', { class: 'btn', type: 'button', text: t('settings.signOut'), onclick: signOut }))));
  const total = Object.entries(a.playtime || {}).reduce((s, [, n]) => s + n, 0);
  box.push(el('div', { class: 'card' }, el('h3', { text: t('web.playTimeTitle') }), el('p', { class: 'hint', text: total ? t('web.playTimePlayed', { time: playtimeText(total) }) : t('web.playTimeNone') }),
    ...Object.entries(a.playtime || {}).filter(([, n]) => n >= 60).sort((x, y) => y[1] - x[1]).map(([g, n]) => { const meta = S.games.find(x => x.id === g); return el('p', { text: (meta ? meta.name : (PLAYERS[g] || g)) + ': ' + playtimeText(n) }); })));
  const unlocked = Object.entries(a.unlocked || {}).flatMap(([g, list]) => list.map(i => g + ' · ' + i));
  box.push(el('div', { class: 'card' }, el('h3', { text: t('web.unlocksTitle') }), el('p', { class: 'hint', text: unlocked.length ? t('web.unlocksSome') : t('web.unlocksNone') }), ...unlocked.map(u => el('p', { class: 'pill', text: u }))));
  box.push(serverCard());
  box.push(el('p', { class: 'hint', text: t('web.profileTip') }));
  return box;
}

/* ---------- game detail ---------- */
async function openDetail(id) {
  await loadStore();
  const fallback = {
    jerusalem: { id: 'jerusalem', name: 'Road to Jerusalem', developer: 'Caravan Games', description: 'A 3D sword-fighting adventure around Jerusalem, about 1170. Errands, a long story, houses to buy and quests with friends. Play it online or offline in the Oasis launcher.', tags: ['Adventure', 'Action', 'Caravan Games'], projectUrl: 'https://road-to-jerusalem.onrender.com/', iconUrl: '../art/covers/jerusalem.svg', coverUrl: '../art/covers/jerusalem.svg', bannerUrl: '../art/jerusalem.svg', screenshotUrls: [], downloads: {}, license: 'Caravan Games' },
    'age-of-sail': { id: 'age-of-sail', name: 'Age of Sail', developer: 'Caravan Games', description: 'Command a tall ship on golden waters. Age of Sail is a Caravan Games flagship title coming to Oasis.', tags: ['Adventure', 'Caravan Games'], projectUrl: 'https://caravan-game.onrender.com/', iconUrl: '../art/covers/age-of-sail.svg', coverUrl: '../art/covers/age-of-sail.svg', bannerUrl: '../art/age-of-sail.svg', screenshotUrls: [], downloads: {}, license: 'Caravan Games' },
  };
  const art = {
    jerusalem: { iconUrl: '../art/covers/jerusalem.svg', coverUrl: '../art/covers/jerusalem.svg', bannerUrl: '../art/jerusalem.svg', projectUrl: 'https://road-to-jerusalem.onrender.com/', license: 'Caravan Games' },
    'age-of-sail': { iconUrl: '../art/covers/age-of-sail.svg', coverUrl: '../art/covers/age-of-sail.svg', bannerUrl: '../art/age-of-sail.svg', projectUrl: 'https://caravan-game.onrender.com/', license: 'Caravan Games' },
  };
  const local = S.caravan.find(x => x.id === id);
  const g = local ? { ...(fallback[id] || {}), ...art[id], ...local, developer: local.developer || 'Caravan Games', downloads: {}, screenshotUrls: [] } : (fallback[id] ? { ...fallback[id], ...art[id] } : S.games.find(x => x.id === id));
  if (!g) return;
  S.detail = g;
  const saved = inLibrary(g.id);
  const body = $('detailBody');
  body.replaceChildren();
  if (g.bannerUrl) body.append(el('img', { class: 'detail-banner', src: g.bannerUrl, alt: '', loading: 'lazy' }));
  body.append(el('div', { class: 'detail-head' }, g.coverUrl ? el('img', { class: 'detail-cover', src: g.coverUrl, alt: '', loading: 'lazy' }) : null,
    el('div', {}, el('h2', { text: g.name }), el('p', { class: 'hint', text: (g.developer || g.dev || '') + ' · ' + (g.license || '') }))));
  if (g.screenshotUrls?.length) body.append(el('div', { class: 'shots' }, ...g.screenshotUrls.map(s => el('img', { src: s, alt: t('web.screenshotAlt', { name: g.name }), loading: 'lazy' }))));
  const addBtn = el('button', { class: 'btn primary block', type: 'button', text: saved ? t('game.removeFromLibrary') : t('store.add'), onclick: async () => {
    if (inLibrary(g.id)) {
      S.library = S.library.filter(x => x.id !== g.id); saveLibrary();
      if (S.account) { const r = await postLibrary({ remove: g.id }); if (!r || !r.ok) toast((r && r.error) || t('error.generic')); }
      toast(t('web.removedFromList'));
    } else {
      S.library.push({ id: g.id, name: g.name, dev: g.developer || g.dev, icon: g.iconUrl, cover: g.coverUrl || g.iconUrl, art: g.bannerUrl || g.screenshotUrls?.[0] || '' }); saveLibrary();
      if (S.account) { const r = await postLibrary({ add: g.id }); if (!r || !r.ok) toast((r && r.error) || t('error.generic')); }
      toast(t('web.addedToList', { name: g.name }));
    }
    openDetail(g.id); render();
  } });
  body.append(el('p', {}, addBtn));
  if (!S.account) body.append(el('p', { class: 'hint', text: t('web.libraryLocalHint') }));
  if (g.id !== 'age-of-sail') body.append(el('p', { class: 'hint', text: t('web.detailPlayHint') }));
  if (g.shortDescription) body.append(el('p', { class: 'hint', text: g.shortDescription, dir: 'auto' }));
  body.append(el('p', { text: g.description || '', dir: 'auto' }));
  if (g.tags?.length) body.append(el('div', { class: 'pill-row' }, ...g.tags.map(tag => el('span', { class: 'pill', text: tag }))));
  if (g.downloads && Object.keys(g.downloads).length) {
    const labels = { mac: 'macOS', win: 'Windows', linux: 'Linux' };
    body.append(el('h3', { text: t('web.downloadLinks') }));
    body.append(el('div', { class: 'dl-box' }, ...Object.entries(labels).map(([k, label]) => {
      const d = g.downloads[k] || { status: 'pending' };
      if (d.status === 'verified') return el('div', { class: 'dl-line' }, el('b', { text: label + ': ' }), el('a', { href: d.url, target: '_blank', rel: 'noopener', text: t('web.downloadNamed', { name: d.label || g.name }) }));
      if (d.status === 'flatpak') return el('div', { class: 'dl-line' }, el('b', { text: label + ': ' }), t('web.flatpak') + ': ', el('code', { text: 'flatpak install flathub ' + d.ref }));
      return el('div', { class: 'dl-line' }, el('b', { text: label + ': ' }), t('web.pending') + '. ' + t('web.see') + ' ', el('a', { href: g.projectUrl, target: '_blank', rel: 'noopener', text: t('web.officialDownloads') }));
    })));
    body.append(el('p', { class: 'hint' }, t('web.officialSite') + ': ', el('a', { href: g.projectUrl, target: '_blank', rel: 'noopener', text: g.projectUrl })));
    if (g.sourceUrl) body.append(el('p', { class: 'hint' }, el('a', { href: g.sourceUrl, target: '_blank', rel: 'noopener', text: t('store.source') })));
    if (g.licenseText) body.append(el('details', {}, el('summary', { text: t('web.licence', { x: g.license || '' }) }), el('pre', { class: 'license', text: g.licenseText })));
  }
  body.append(el('h3', { text: t('tabs.reviews') }));
  body.append(reviewBox(g.id));
  body.append(el('h3', { text: t('tabs.discussion') }));
  body.append(discussionBox(g.id));
  $('detail').hidden = false;
}
$('closeDetail').onclick = () => { $('detail').hidden = true; S.detail = null; };
$('detail').addEventListener('click', e => { if (e.target === $('detail')) { $('detail').hidden = true; S.detail = null; } });

/* ---------- shell ---------- */
function setTab(tab) {
  S.tab = tab;
  for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.tab === tab);
  render();
  $('view').scrollTop = 0;
}
for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => setTab(b.dataset.tab);

function render() {
  let nodes;
  if (S.tab === 'library') nodes = viewLibrary();
  else if (S.tab === 'store') nodes = viewStore();
  else if (S.tab === 'friends') nodes = viewFriends();
  else if (S.tab === 'reviews') nodes = viewReviews();
  else nodes = viewProfile();
  const view = $('view');
  // keep the store search input focused and keep its caret while typing
  const active = document.activeElement;
  const wasSearch = active && active.type === 'search' && active.closest('#view');
  const caret = wasSearch ? active.selectionStart : null;
  const value = wasSearch ? active.value : null;
  view.replaceChildren(...nodes);
  if (wasSearch) {
    const next = view.querySelector('input[type="search"]');
    if (next) { next.value = value; next.focus(); try { next.setSelectionRange(caret, caret); } catch { /* noop */ } }
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
(async function start() {
  setNet(navigator.onLine);
  window.addEventListener('online', () => setNet(true));
  window.addEventListener('offline', () => setNet(false));
  await applyLang(S.lang || 'en', false, !!S.lang);
  await loadStore();
  await loadMe();
  await loadFriends();
  $('openAuth').textContent = S.account ? S.account.name : t('sign.in');
  render();
})();
