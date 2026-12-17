'use strict';
/* Oasis by Caravan Games website. Plain JavaScript. All text from other people goes in as text. */
const $ = id => document.getElementById(id);
const LANGS = ['en', 'pt', 'ar', 'he', 'es', 'ru', 'zh', 'ja', 'it', 'mc', 'de'];
const LANG_NAMES = { en: 'English', pt: 'Português', ar: 'العربية', he: 'עברית', es: 'Español', ru: 'Русский', zh: '中文', ja: '日本語', it: 'Italiano', mc: 'Monégasque (best effort)', de: 'Deutsch' };
const RTL = new Set(['ar', 'he']);
const PLAYERS = { jerusalem: 'Road to Jerusalem', 'age-of-sail': 'Age of Sail', casino: 'Play Chip Casino' };
const store = {
  session: localStorage.getItem('oasis.session') || '',
  name: localStorage.getItem('oasis.name') || '',
  games: [], filter: 'All', query: '', current: null, mode: 'signin', account: null,
  lang: localStorage.getItem('oasis.lang') || '', deviceLang: !!localStorage.getItem('oasis.lang'),
  server: localStorage.getItem('oasis.server') || '',
  friends: [], myReviews: [], caravan: [],
};
let TR = {}, EN = {}, LANG = 'en';
let reviewEditing = false;
const PLATFORMS = { mac: 'macOS', win: 'Windows', linux: 'Linux' };
const UNLOCK_INFO = [
  ['jerusalem', 'First Steps', 'Play Road to Jerusalem once'],
  ['age-of-sail', 'Deckhand', 'Play Age of Sail once'],
];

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
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, v === true ? '' : v);
  }
  for (const child of children.flat()) if (child !== null && child !== undefined) node.append(child.nodeType ? child : document.createTextNode(String(child)));
  return node;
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
function apiBase() { return store.server || ''; }
function apiUrl(path) { return apiBase() + path; }
function assetUrl(u) { return (typeof u === 'string' && u.startsWith('/') && apiBase()) ? apiBase() + u : u; }
function serverAddressValue() { return store.server || location.origin; }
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
function drawServer() {
  const now = serverAddressValue();
  if ($('serverNow')) $('serverNow').textContent = now;
  if ($('serverBadge')) $('serverBadge').textContent = store.server ? t('web.serverCustom') : t('web.serverDefault');
  if ($('serverAddress') && document.activeElement !== $('serverAddress')) $('serverAddress').value = now;
}
function setServerNote(text, bad) { if ($('serverNote')) note($('serverNote'), text, bad); }
async function saveServer(value) {
  const raw = String(value || '').trim();
  const addr = raw ? normalizeServer(raw) : location.origin;
  if (!addr) { setServerNote(t('web.serverInvalid'), true); return; }
  const next = addr === location.origin ? '' : addr;
  const changed = next !== store.server;
  store.server = next;
  if (next) localStorage.setItem('oasis.server', next); else localStorage.removeItem('oasis.server');
  if (changed) {
    setSession(''); store.account = null; store.friends = []; store.myReviews = []; store.games = []; store.caravan = [];
    drawAccount(); drawServer(); setServerNote(t('web.serverSavedSignIn'), false);
    await loadStore();
  } else { drawServer(); setServerNote(t('web.serverSaved'), false); }
}
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', 'X-Oasis-Lang': LANG };
  if (store.session) headers.Authorization = 'Bearer ' + store.session;
  let reply;
  try {
    reply = await fetch(apiUrl(path), { method: options.method || 'GET', headers, body: options.body ? JSON.stringify(options.body) : undefined });
  } catch { return { ok: false, code: 'net.offline', error: t('error.network') }; }
  let data = {};
  try { data = await reply.json(); } catch { /* not JSON */ }
  if (!reply.ok && !data.error) { data.code = 'server.problem'; data.error = t('error.server'); }
  return data;
}

/* ---------- language ---------- */
async function loadJson(path) {
  try { const r = await fetch(path); return r.ok ? await r.json() : null; } catch { return null; }
}
async function applyLang(next, saveToAccount = false, persist = true) {
  if (next && !LANGS.includes(next)) next = 'en';
  LANG = next || 'en';
  if (next && persist) { store.lang = LANG; localStorage.setItem('oasis.lang', LANG); store.deviceLang = true; }
  EN = EN && Object.keys(EN).length ? EN : ((await loadJson('i18n/en.json')) || {});
  TR = LANG === 'en' ? EN : ((await loadJson('i18n/' + LANG + '.json')) || {});
  document.documentElement.lang = LANG;
  document.documentElement.dir = RTL.has(LANG) ? 'rtl' : 'ltr';
  const sel = $('langSelect');
  if (sel && !sel.options.length) sel.replaceChildren(...LANGS.map(code => el('option', { value: code, text: LANG_NAMES[code] })));
  if (sel) sel.value = LANG;
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = node.dataset.i18n === 'web.releaseBefore' ? t('web.releaseBefore', { v: '3.0.0' }) : t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-ph]')) node.setAttribute('placeholder', t(node.dataset.i18nPh));
  for (const node of document.querySelectorAll('[data-i18n-alt]')) node.setAttribute('alt', t(node.dataset.i18nAlt));
  for (const node of document.querySelectorAll('[data-i18n-aria]')) node.setAttribute('aria-label', t(node.dataset.i18nAria));
  const nav = document.querySelector('header nav');
  if (nav) nav.setAttribute('aria-label', t('web.navLabel'));
  drawAuth();
  if ($('serverNow')) drawServer();
  if ($('serverNote')) $('serverNote').textContent = '';
  $('signOut').textContent = t('settings.signOut');
  store.filter = 'All';
  if (store.games.length) await loadStore();
  drawAccount();
  if (dlgGame && $('gameDialog').open) openGame(dlgGame.id);
  if (store.session && store.account) { loadFriends(); loadMyReviews(); }
  if (saveToAccount && store.account) {
    const r = await api('/api/oasis/profile', { method: 'POST', body: { language: LANG } });
    if (r.ok) store.account = r.account;
  }
}
$('langSelect').onchange = () => { applyLang($('langSelect').value, true); };

function initial(name) { return (name || '?').trim().slice(0, 1).toUpperCase(); }
function avatarNode(name, face, cls = 'avatar') {
  const node = el('span', { class: cls });
  if (face) { const img = el('img', { src: face, alt: '' }); node.append(img); } else node.textContent = initial(name);
  return node;
}
function playtimeText(seconds) {
  seconds = Math.floor(seconds || 0);
  if (seconds < 60) return seconds ? t('time.seconds', { n: seconds }) : t('web.zeroTime');
  if (seconds < 3600) return t('time.minutes', { n: Math.floor(seconds / 60) });
  return t('time.hours', { n: (seconds / 3600).toFixed(1) });
}
function note(node, text, bad) { node.textContent = text || ''; node.classList.toggle('bad', !!bad); }

/* ---------- account ---------- */
function setSession(session, name) {
  store.session = session || ''; store.name = name || '';
  if (session) { localStorage.setItem('oasis.session', session); localStorage.setItem('oasis.name', name); }
  else { localStorage.removeItem('oasis.session'); localStorage.removeItem('oasis.name'); }
}
function drawAuth() {
  const signin = store.mode !== 'register';
  $('authSubmit').textContent = signin ? t('sign.in') : t('web.createAccount');
  $('authHint').textContent = signin ? t('web.signinHint') : t('web.registerHint');
  $('authPassword').autocomplete = signin ? 'current-password' : 'new-password';
}
function gameName(id) {
  const g = store.games.find(x => x.id === id);
  return g ? g.name : PLAYERS[id] || id;
}
function drawAccount() {
  const signedIn = !!store.session && !!store.account;
  $('authPanel').hidden = signedIn;
  $('profilePanel').hidden = !signedIn;
  $('navAccount').textContent = signedIn ? store.account.name : t('sign.in');
  if (!signedIn) return;
  const a = store.account;
  $('profileName').textContent = a.name + (a.owner ? ' · ' + t('profile.owner') : '');
  const joined = a.createdAt ? new Date(a.createdAt * 1000).toLocaleDateString(LANG === 'en' ? undefined : LANG) : '';
  $('profileMeta').textContent = t('web.accountMeta') + (joined ? ' · ' + t('web.accountSince', { date: joined }) : '');
  $('profileAvatar').replaceChildren(avatarNode(a.name, a.avatar, 'avatar big').firstChild || document.createTextNode(initial(a.name)));
  if (a.avatar) { const img = el('img', { src: a.avatar, alt: '' }); $('profileAvatar').replaceChildren(img); } else $('profileAvatar').textContent = initial(a.name);
  $('profileBio').value = a.bio || '';
  const total = Object.values(a.playtime || {}).reduce((s, n) => s + n, 0);
  const stats = $('profileStats');
  stats.replaceChildren(
    el('div', { class: 'stat' }, el('b', { text: playtimeText(total) }), el('span', { text: t('web.statPlayed') })),
    el('div', { class: 'stat' }, el('b', { text: String((a.friends || []).length) }), el('span', { text: t('web.statFriends') })),
    el('div', { class: 'stat' }, el('b', { text: String(Object.values(a.unlocked || {}).flat().length) }), el('span', { text: t('web.statUnlocked') })),
  );
  const unlocks = $('profileUnlocks');
  const have = Object.entries(a.unlocked || {}).flatMap(([g, list]) => list.map(i => g + ':' + i));
  unlocks.replaceChildren(...UNLOCK_INFO.map(([g, name, how]) => el('span', { class: 'unlock' + (have.includes(g + ':' + name.toLowerCase().replace(/\s+/g, '-')) ? ' on' : ''), text: name, title: how })),
    ...have.filter(h => !UNLOCK_INFO.some(([g, n]) => h === g + ':' + n.toLowerCase().replace(/\s+/g, '-'))).map(h => el('span', { class: 'unlock on', text: h.replace(':', ' · ') })));
  const lib = $('profileLibrary');
  const ids = Array.isArray(a.library) ? a.library : [];
  if (!ids.length) lib.replaceChildren(el('p', { class: 'hint', text: t('web.acctLibraryEmpty') }));
  else lib.replaceChildren(...ids.map(id => el('div', { class: 'libitem' },
    el('span', { text: gameName(id) }),
    el('button', { class: 'btn small ghost', type: 'button', text: t('friends.remove'), onclick: () => changeLibrary({ remove: id }) }))));
  $('profileLangToggle').replaceChildren(el('p', { class: 'hint prefs-hint' }, t('web.accountPrefs')));
  renderFriends();
  renderMyReviews();
}
function renderFriends() {
  const box = $('profileFriends');
  if (!box) return;
  if (!store.friends.length) { box.replaceChildren(el('p', { class: 'hint', text: t('friends.none') })); return; }
  box.replaceChildren(...store.friends.map(f => el('div', { class: 'friend-row' },
    avatarNode(f.name, f.avatar, 'avatar'),
    el('span', { class: 'who' }, el('b', { text: f.name }), el('small', { class: 'hint', text: f.online ? t('friends.online') : t('friends.friend') })),
    el('button', { class: 'btn small ghost', type: 'button', text: t('friends.remove'), onclick: () => friendAction('remove', f.name) }))));
}
async function loadFriends() {
  if (!store.session) { store.friends = []; renderFriends(); return; }
  const r = await api('/api/oasis/friends');
  if (r.ok) { store.friends = r.friends || []; renderFriends(); }
}
async function friendAction(kind, name) {
  const r = await api('/api/oasis/friends/' + kind, { method: 'POST', body: { name } });
  if (!r.ok) return note($('friendNote'), r.error || t('error.generic'), true);
  note($('friendNote'), t(kind === 'add' ? 'web.friendAdded' : 'web.friendRemoved', { name }));
  await loadFriends();
  $('friendResults').replaceChildren();
}
async function loadMyReviews() {
  if (!store.session) { store.myReviews = []; renderMyReviews(); return; }
  const r = await api('/api/oasis/me/reviews');
  if (r.ok) { store.myReviews = r.reviews || []; renderMyReviews(); }
}
function renderMyReviews() {
  const box = $('profileReviews');
  if (!box) return;
  if (!store.myReviews.length) { box.replaceChildren(el('p', { class: 'hint', text: t('web.noMyReviews') })); return; }
  box.replaceChildren(...store.myReviews.map(rev => {
    const item = el('div', { class: 'myreview' },
      el('div', { class: 'rhead' },
        el('b', { text: rev.game || gameName(rev.gameId) }),
        el('span', { class: 'stars', text: '★'.repeat(rev.stars) + '☆'.repeat(5 - rev.stars) }),
        rev.edited ? el('span', { class: 'hint', text: t('web.reviewEditedTag') }) : null,
        el('span', { class: 'grow' }),
        el('span', { class: 'hint', text: t('web.helpfulCount', { n: rev.helpfulCount || 0 }) })),
      el('p', { text: rev.text }),
      el('div', { class: 'acts' },
        el('button', { type: 'button', text: t('web.edit'), onclick: () => editReview(rev) }),
        el('button', { type: 'button', text: t('web.delete'), onclick: async () => {
          if (!confirm(t('web.deleteReviewConfirm'))) return;
          const r = await api('/api/oasis/reviews/' + rev.id, { method: 'DELETE' });
          if (!r.ok) return note($('profileNote'), r.error || t('error.generic'), true);
          note($('profileNote'), t('web.reviewDeleted'));
          await loadMyReviews();
          if (dlgGame && $('gameDialog').open) loadReviews(dlgGame.id);
        } })));
    return item;
  }));
}
function editReview(rev) {
  if (!store.games.some(g => g.id === rev.gameId)) return;
  openGame(rev.gameId);
  reviewEditing = true;
  $('reviewStars').value = String(rev.stars);
  $('reviewText').value = rev.text;
  note($('reviewNote'), t('web.editReviewHint'));
  $('reviewText').focus();
}
async function changeLibrary(body) {
  if (!store.session) return null;
  const r = await api('/api/oasis/library', { method: 'POST', body });
  if (r.ok) { store.account = r.account || store.account; drawAccount(); }
  return r;
}
async function loadMe() {
  if (!store.session) return;
  const r = await api('/api/oasis/me');
  if (r.ok) {
    store.account = r.account;
    if (!store.account.language) store.account.language = 'en';
    if (!store.deviceLang && store.account.language) await applyLang(store.account.language);
    drawAccount();
  } else if (r.code === 'signin.first' || (r.error && /Sign in/.test(r.error))) { setSession(''); store.account = null; drawAccount(); }
  if (store.account) { await loadFriends(); await loadMyReviews(); }
}

$('tabSignin').onclick = () => { store.mode = 'signin'; $('tabSignin').classList.add('on'); $('tabRegister').classList.remove('on'); drawAuth(); note($('authNote'), ''); };
$('tabRegister').onclick = () => { store.mode = 'register'; $('tabRegister').classList.add('on'); $('tabSignin').classList.remove('on'); drawAuth(); note($('authNote'), ''); };
$('authForm').onsubmit = async e => {
  e.preventDefault();
  const name = $('authName').value.trim(), password = $('authPassword').value;
  $('authSubmit').disabled = true; note($('authNote'), t('web.working'));
  const r = await api('/api/oasis/' + (store.mode === 'register' ? 'register' : 'signin'), { method: 'POST', body: { name, password } });
  $('authSubmit').disabled = false;
  if (!r.ok) return note($('authNote'), r.error || t('error.generic'), true);
  setSession(r.session, r.name);
  store.account = r.account || null;
  if (store.mode === 'register' && store.lang && store.account) {
    const saved = await api('/api/oasis/profile', { method: 'POST', body: { language: LANG } });
    if (saved.ok) store.account = saved.account;
  }
  $('authPassword').value = '';
  note($('authNote'), '');
  await loadMe(); drawAccount();
  if (store.mode === 'register' && store.lang) applyLang(LANG);
  if ($('profilePanel').scrollIntoView) $('profilePanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
};
$('signOut').onclick = async () => { const s = store.session; setSession(''); store.account = null; store.friends = []; store.myReviews = []; drawAccount(); if (s) await api('/api/oasis/signout', { method: 'POST' }); };
$('saveProfile').onclick = async () => {
  const r = await api('/api/oasis/profile', { method: 'POST', body: { bio: $('profileBio').value, language: LANG } });
  if (r.ok) { store.account = r.account; drawAccount(); note($('profileNote'), t('web.profileSaved')); } else note($('profileNote'), r.error, true);
};
$('avatarFile').onchange = () => {
  const file = $('avatarFile').files[0];
  if (!file) return;
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return note($('profileNote'), t('web.badPicture'), true);
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = async () => {
      const side = Math.min(img.width, img.height, 192);
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 192;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 192, 192);
      const data = canvas.toDataURL('image/jpeg', 0.85);
      const r = await api('/api/oasis/profile', { method: 'POST', body: { avatar: data } });
      if (r.ok) { store.account = r.account; drawAccount(); note($('profileNote'), t('web.pictureSaved')); } else note($('profileNote'), r.error, true);
    };
    img.onerror = () => note($('profileNote'), t('web.badPictureRead'), true);
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
};

/* ---------- store ---------- */
function renderFilters() {
  const tags = new Set(['All']);
  for (const g of store.games) for (const tag of g.tags || []) tags.add(tag);
  const box = $('storeFilters');
  box.replaceChildren(...[...tags].slice(0, 14).map(tag => el('button', { class: 'chip' + (store.filter === tag ? ' on' : ''), type: 'button', text: tag === 'All' ? t('web.all') : tag, onclick: () => { store.filter = tag; renderFilters(); renderStore(); } })));
}
function matches(g) {
  if (store.filter !== 'All' && !(g.tags || []).includes(store.filter) && g.developer !== store.filter) return false;
  const q = store.query.trim().toLowerCase();
  if (!q) return true;
  return [g.name, g.developer, g.shortDescription, g.description, ...(g.tags || [])].join(' ').toLowerCase().includes(q);
}
function renderFeature() {
  const box = $('storeFeature');
  if (!box) return;
  const active = store.filter === 'All' && !store.query.trim();
  const g = active ? store.games.find(x => x.bannerUrl && x.coverUrl) : null;
  if (!g) { box.hidden = true; box.replaceChildren(); return; }
  box.hidden = false;
  box.replaceChildren(el('button', { class: 'feature', type: 'button', onclick: () => openGame(g.id), 'aria-label': t('web.openFeature', { name: g.name }) },
    el('img', { class: 'feature-banner', src: g.bannerUrl, alt: '', loading: 'lazy' }),
    el('span', { class: 'feature-shade' }),
    el('span', { class: 'feature-txt' },
      el('img', { class: 'feature-cover', src: g.coverUrl, alt: '', loading: 'lazy' }),
      el('span', { class: 'feature-copy' },
        el('span', { class: 'tag', text: t('web.featuredFree') }),
        el('b', { text: g.name }),
        el('small', { text: g.shortDescription || '' })),
      el('span', { class: 'feature-cta', text: t('web.openDetails') }))));
}
function renderStore() {
  const grid = $('storeGrid');
  renderFeature();
  const list = store.games.filter(matches);
  if (!store.games.length) { grid.replaceChildren(el('p', { class: 'empty', text: $('storeNote').textContent || t('web.storeNotReady') })); return; }
  $('storeNote').textContent = list.length ? t(list.length === 1 ? 'web.storeNoteGame' : 'web.storeNoteGames', { n: list.length }) : t('store.none');
  grid.replaceChildren(...list.map(g => {
    const cover = g.coverUrl || g.iconUrl;
    const shot = cover ? el('img', { src: cover, alt: '', loading: 'lazy' }) : null;
    const ready = ['mac', 'win', 'linux', 'web'].filter(k => g.downloads && g.downloads[k] && g.downloads[k].status && g.downloads[k].status !== 'pending');
    const marks = [['mac', 'M', 'macOS'], ['win', 'W', 'Windows'], ['linux', 'L', 'Linux'], ['web', 'Web', 'Web']];
    return el('button', { class: 'game-card', type: 'button', 'aria-label': t('web.openFeature', { name: g.name }), onclick: () => openGame(g.id) },
      el('div', { class: 'shot cover' }, shot, el('span', { class: 'free-tag', text: t('status.free') })),
      el('div', { class: 'card-body' },
        el('span', { class: 'card-txt' }, el('b', { text: g.name }), el('small', { text: g.dev }))
      ),
      el('p', { class: 'card-desc', text: g.shortDescription || '' }),
      el('div', { class: 'card-foot' },
        el('span', { class: 'plats', 'aria-label': t('web.platforms') }, ...marks.map(([k, s, label]) => el('span', { class: 'plat' + (ready.includes(k) ? ' on' : ''), title: t(ready.includes(k) ? 'web.platReady' : 'web.platPending', { label }), text: s }))),
        el('span', { class: 'card-cta', text: t('web.openDetails') }))
    );
  }));
}
$('storeSearch').oninput = () => { store.query = $('storeSearch').value; renderStore(); };

async function loadStore() {
  const r = await api('/api/oasis/store');
  if (!r.ok || !Array.isArray(r.games)) { $('storeGrid').replaceChildren(el('p', { class: 'empty', text: t('web.storeCouldNotLoad') })); return; }
  // short descriptions come from the project; some entries use shortDescription; make sure developer is present
  const fix = g => ({ ...g, iconUrl: assetUrl(g.iconUrl), coverUrl: assetUrl(g.coverUrl), bannerUrl: assetUrl(g.bannerUrl), screenshotUrls: (g.screenshotUrls || []).map(assetUrl) });
  store.games = r.games.map(g => fix({ ...g, dev: g.developer || t('web.openSourceCommunity') }));
  store.caravan = (r.caravan || []).map(fix);
  renderFilters();
  renderStore();
  if (store.account) drawAccount();
}

let dlgGame = null;
function openGame(id) {
  const g = store.games.find(x => x.id === id);
  if (!g) return;
  dlgGame = g; store.current = id;
  $('dlgIcon').src = g.coverUrl || g.iconUrl; $('dlgName').textContent = g.name; $('dlgDev').textContent = g.dev + ' · ' + (g.license || t('web.openSource'));
  $('dlgBanner').src = g.bannerUrl || ''; $('dlgBanner').hidden = !g.bannerUrl;
  $('dlgShots').replaceChildren(...(g.screenshotUrls || []).map(s => el('img', { src: s, alt: t('web.screenshotAlt', { name: g.name }), loading: 'lazy' })));
  $('dlgShort').textContent = g.shortDescription || '';
  $('dlgDesc').textContent = g.description || g.shortDescription || '';
  $('dlgTags').replaceChildren(...(g.tags || []).map(tag => el('span', { class: 'chip', text: tag })));
  const dl = $('dlgDownloads');
  dl.replaceChildren(...Object.entries(PLATFORMS).map(([key, label]) => {
    const d = (g.downloads || {})[key] || { status: 'pending' };
    if (d.status === 'verified') {
      return el('div', { class: 'dl' }, el('span', {}, el('b', { text: label + ': ' }), d.label || t('store.download')), el('a', { href: d.url, target: '_blank', rel: 'noopener', class: 'btn small primary', text: t('store.download') }));
    }
    if (d.status === 'flatpak') {
      return el('div', { class: 'dl pending' }, el('b', { text: label + ': ' }), t('web.officialFlatpak') + ' ', el('code', { text: 'flatpak install flathub ' + d.ref }), el('br'), el('a', { href: d.url, target: '_blank', rel: 'noopener', text: t('web.openOnFlathub') }));
    }
    return el('div', { class: 'dl pending' }, el('b', { text: label + ': ' }), t('web.pending') + '. ', d.note || t('web.noVerifiedBuild'), ' ', el('a', { href: g.projectUrl, target: '_blank', rel: 'noopener', text: t('web.officialDownloads') }));
  }));
  const licence = [t('web.licence', { x: g.license || t('web.seeProject') })];
  if (g.authors) licence.push(t('web.authors', { x: g.authors }));
  licence.push(t('web.downloadsThrough', { n: g.downloadsCount || 0 }));
  $('dlgLicense').textContent = licence.join(' · ');
  $('dlgLicenseText').textContent = g.licenseText || t('web.licenceMissing');
  $('dlgProject').href = g.projectUrl || '#';
  $('dlgSource').href = g.sourceUrl || g.projectUrl || '#';
  const addBox = $('dlgAddNote');
  if (!store.account) {
    addBox.replaceChildren(el('span', { class: 'hint', text: t('web.signInToAdd') + ' ' }), el('button', { class: 'btn small', type: 'button', text: t('sign.in'), onclick: () => { $('gameDialog').close(); location.hash = '#account'; } }));
  } else {
    const have = (store.account.library || []).includes(g.id);
    addBox.replaceChildren(el('button', { class: 'btn small ' + (have ? 'ghost' : 'primary'), type: 'button', text: have ? t('game.removeFromLibrary') : t('store.add'), onclick: async () => {
      const r = await changeLibrary(have ? { remove: g.id } : { add: g.id });
      if (!r || !r.ok) { note($('dlgAddNote'), (r && r.error) || t('error.generic'), true); return; }
      openGame(g.id);
    } }));
  }
  reviewEditing = false;
  $('reviewNote').textContent = '';
  $('reviewText').value = '';
  $('reviewStars').value = '5';
  postParent = null;
  $('postNote').textContent = '';
  $('postText').value = '';
  $('gameDialog').showModal();
  loadReviews(g.id);
  loadPosts(g.id);
}
function loadReviews(gameId) {
  const mine = store.account ? store.account.name : '';
  api('/api/oasis/games/' + encodeURIComponent(gameId) + '/reviews').then(r => {
    if (!r.ok) return;
    $('dlgScore').textContent = r.count ? `★ ${r.score} (${r.count})` : t('game.noReviews');
    const list = $('dlgReviews');
    if (!r.reviews || !r.reviews.length) { list.replaceChildren(el('li', { class: 'hint', text: t('web.reviewsFirst') })); return; }
    list.replaceChildren(...r.reviews.sort((a, b) => b.at - a.at).map(rev => {
      const item = el('li', {},
        el('div', { class: 'who' }, el('span', { text: rev.by + (rev.mine || (mine && rev.by.toLowerCase() === mine.toLowerCase()) ? ' ' + t('web.you') : '') + (rev.edited ? ' ' + t('web.reviewEditedTag') : '') }), el('span', { text: '★'.repeat(rev.stars) + '☆'.repeat(5 - rev.stars) })),
        el('p', { text: rev.text }),
        el('div', { class: 'actions' }));
      const actions = item.querySelector('.actions');
      actions.append(el('span', { class: 'hint', text: new Date(rev.at * 1000).toLocaleDateString(LANG === 'en' ? undefined : LANG) }));
      if (store.account) actions.append(el('button', { type: 'button', class: rev.helped ? 'on' : '', text: rev.helpfulCount ? t('web.helpfulCount', { n: rev.helpfulCount }) : t('web.helpful'), onclick: async () => { const x = await api('/api/oasis/reviews/' + rev.id + '/helpful', { method: 'POST' }); if (x.ok) loadReviews(gameId); else note($('reviewNote'), x.error || t('error.generic'), true); } }));
      if (rev.mine) actions.append(el('button', { type: 'button', text: t('web.edit'), onclick: () => editReview({ ...rev, gameId }) }));
      if (rev.canHide) actions.append(el('button', { type: 'button', text: t('web.hide'), onclick: async () => { const x = await api('/api/oasis/reviews/' + rev.id + '/hide', { method: 'POST' }); if (x.ok) loadReviews(gameId); } }));
      if (rev.mine || (store.account && store.account.owner)) actions.append(el('button', { type: 'button', text: t('web.delete'), onclick: async () => {
        if (!confirm(t('web.deleteReviewConfirm'))) return;
        const x = await api('/api/oasis/reviews/' + rev.id, { method: 'DELETE' });
        if (x.ok) { note($('reviewNote'), t('web.reviewDeleted')); loadReviews(gameId); loadMyReviews(); } else note($('reviewNote'), x.error || t('error.generic'), true);
      } }));
      if (store.account && !rev.mine) actions.append(el('button', { type: 'button', text: t('web.report'), onclick: async () => { const reason = prompt(t('web.reportWhy')) || ''; const x = await api('/api/oasis/reviews/' + rev.id + '/report', { method: 'POST', body: { reason } }); if (x.ok) { note($('reviewNote'), t('web.thanksReport')); loadReviews(gameId); } } }));
      return item;
    }));
  });
}
$('reviewForm').onsubmit = async e => {
  e.preventDefault();
  if (!store.session) return note($('reviewNote'), t('web.signInReview'), true);
  if (!dlgGame) return;
  const r = await api('/api/oasis/games/' + encodeURIComponent(dlgGame.id) + '/reviews', { method: 'POST', body: { stars: Number($('reviewStars').value), text: $('reviewText').value } });
  if (!r.ok) return note($('reviewNote'), r.error || t('web.reviewNotSaved'), true);
  note($('reviewNote'), t(reviewEditing ? 'web.reviewUpdated' : 'web.reviewPosted'));
  reviewEditing = false;
  $('reviewText').value = '';
  $('dlgScore').textContent = r.count ? `★ ${r.score} (${r.count})` : '';
  loadReviews(dlgGame.id);
  loadMyReviews();
};
let postParent = null;
function loadPosts(gameId) {
  api('/api/oasis/games/' + encodeURIComponent(gameId) + '/posts').then(r => {
    const list = $('dlgPosts');
    if (!r.ok) { list.replaceChildren(el('li', { class: 'hint', text: r.error || t('error.generic') })); return; }
    if (!r.posts || !r.posts.length) { list.replaceChildren(el('li', { class: 'hint', text: t('community.none') })); return; }
    list.replaceChildren(...r.posts.sort((a, b) => b.at - a.at).map(p => {
      const item = el('li', {},
        el('div', { class: 'who' }, el('span', { text: p.by + (p.mine ? ' ' + t('web.you') : '') }), el('span', { text: new Date(p.at * 1000).toLocaleDateString(LANG === 'en' ? undefined : LANG) })),
        el('p', { text: p.text }),
        el('div', { class: 'actions' }));
      const acts = item.querySelector('.actions');
      if (store.account) acts.append(el('button', { type: 'button', text: t('community.reply'), onclick: () => { postParent = p.id; note($('postNote'), t('community.replying') + ': ' + p.by); $('postText').focus(); } }));
      if (p.canHide) acts.append(el('button', { type: 'button', text: t('web.hide'), onclick: async () => { const x = await api('/api/oasis/posts/' + p.id + '/hide', { method: 'POST' }); if (x.ok) loadPosts(gameId); else note($('postNote'), x.error || t('error.generic'), true); } }));
      if (store.account && !p.mine) acts.append(el('button', { type: 'button', text: t('web.report'), onclick: async () => { const reason = prompt(t('community.reportWhy')) || ''; const x = await api('/api/oasis/posts/' + p.id + '/report', { method: 'POST', body: { reason } }); if (x.ok) { note($('postNote'), t('web.thanksReport')); loadPosts(gameId); } else note($('postNote'), x.error || t('error.generic'), true); } }));
      return item;
    }));
  });
}
$('postForm').onsubmit = async e => {
  e.preventDefault();
  if (!store.session) return note($('postNote'), t('web.signInReview'), true);
  if (!dlgGame) return;
  const text = $('postText').value.trim();
  if (!text) return;
  const body = { text };
  if (postParent) body.parent = postParent;
  const r = await api('/api/oasis/games/' + encodeURIComponent(dlgGame.id) + '/posts', { method: 'POST', body });
  if (!r.ok) return note($('postNote'), r.error || t('error.generic'), true);
  $('postText').value = '';
  postParent = null;
  note($('postNote'), '');
  loadPosts(dlgGame.id);
};
$('dlgClose').onclick = () => $('gameDialog').close();
$('gameDialog').addEventListener('click', e => { if (e.target === $('gameDialog')) $('gameDialog').close(); });

/* platform hint for the download buttons */
(function () {
  const ua = navigator.userAgent;
  const os = /Mac/i.test(ua) ? 'mac' : /Win/i.test(ua) ? 'windows' : /Linux|Android/i.test(ua) ? 'linux' : '';
  const card = os && document.querySelector(`.systems article[data-os="${os === 'mac' ? 'mac' : os}"]`);
  if (card) card.classList.add('yours');
})();

$('friendSearch').oninput = async () => {
  const q = $('friendSearch').value.trim();
  const box = $('friendResults');
  if (q.length < 2) { box.replaceChildren(); return; }
  const r = await api('/api/oasis/people?q=' + encodeURIComponent(q));
  if (!r.ok) { box.replaceChildren(el('p', { class: 'hint', text: r.error || t('error.generic') })); return; }
  if (!r.people.length) { box.replaceChildren(el('p', { class: 'hint', text: t('web.noPeople') })); return; }
  box.replaceChildren(...r.people.map(p => el('div', { class: 'friend-row' },
    avatarNode(p.name, p.avatar, 'avatar'),
    el('span', { class: 'who' }, el('b', { text: p.name })),
    el('button', { class: 'btn small ' + (p.friends ? 'ghost' : 'primary'), type: 'button', text: p.friends ? t('friends.remove') : t('friends.add'), onclick: () => friendAction(p.friends ? 'remove' : 'add', p.name) }))));
};
$('serverTest').onclick = async () => {
  const btn = $('serverTest'); btn.disabled = true; setServerNote(t('web.serverTesting'), false);
  const r = await testServerAddress($('serverAddress').value);
  btn.disabled = false;
  if (r.status === 'connected') setServerNote(t('web.serverConnected'), false);
  else if (r.status === 'offline') setServerNote(t('web.serverOffline'), true);
  else setServerNote(t(r.messageKey || 'web.serverWrong'), true);
};
$('serverSave').onclick = () => saveServer($('serverAddress').value);
$('serverReset').onclick = () => { $('serverAddress').value = location.origin; return saveServer(location.origin); };
(async function start() {
  await applyLang(store.lang || 'en', false, !!store.lang);
  await loadMe();
  drawAccount();
  await loadStore();
  if (store.session && store.account) { loadFriends(); loadMyReviews(); }
})();
