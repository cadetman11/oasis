'use strict';
/* Oasis by Caravan Games website. Plain JavaScript. All text from other people goes in as text. */
const $ = id => document.getElementById(id);
const store = {
  session: localStorage.getItem('oasis.session') || '',
  name: localStorage.getItem('oasis.name') || '',
  games: [], filter: 'All', query: '', current: null, mode: 'signin', account: null,
};
const PLATFORMS = { mac: 'macOS', win: 'Windows', linux: 'Linux' };
const UNLOCK_INFO = [
  ['jerusalem', 'First Steps', 'Play Road to Jerusalem once'],
  ['age-of-sail', 'Deckhand', 'Play Age of Sail once'],
];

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

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (store.session) headers.Authorization = 'Bearer ' + store.session;
  let reply;
  try {
    reply = await fetch(path, { method: options.method || 'GET', headers, body: options.body ? JSON.stringify(options.body) : undefined });
  } catch { return { ok: false, error: 'No connection. Check your internet and try again.' }; }
  let data = {};
  try { data = await reply.json(); } catch { /* not JSON */ }
  if (!reply.ok && !data.error) data.error = 'The server could not do that.';
  return data;
}

function initial(name) { return (name || '?').trim().slice(0, 1).toUpperCase(); }
function avatarNode(name, face, cls = 'avatar') {
  const node = el('span', { class: cls });
  if (face) { const img = el('img', { src: face, alt: '' }); node.append(img); } else node.textContent = initial(name);
  return node;
}
function playtimeText(seconds) {
  seconds = Math.floor(seconds || 0);
  if (seconds < 60) return seconds ? seconds + ' sec' : '0 min';
  if (seconds < 3600) return Math.floor(seconds / 60) + ' min';
  return (seconds / 3600).toFixed(1) + ' hours';
}
function note(node, text, bad) { node.textContent = text || ''; node.style.color = bad ? 'var(--bad)' : ''; }

/* ---------- account ---------- */
function setSession(session, name) {
  store.session = session || ''; store.name = name || '';
  if (session) { localStorage.setItem('oasis.session', session); localStorage.setItem('oasis.name', name); }
  else { localStorage.removeItem('oasis.session'); localStorage.removeItem('oasis.name'); }
}

function drawAccount() {
  const signedIn = !!store.session && !!store.account;
  $('authPanel').hidden = signedIn;
  $('profilePanel').hidden = !signedIn || store.mode === 'hidden';
  $('profilePanel').hidden = !signedIn;
  $('authPanel').hidden = signedIn;
  $('navAccount').textContent = signedIn ? store.account.name : 'Sign in';
  if (!signedIn) return;
  const a = store.account;
  $('profileName').textContent = a.name + (a.owner ? ' (owner)' : '');
  const joined = a.createdAt ? new Date(a.createdAt * 1000).toLocaleDateString() : '';
  $('profileMeta').textContent = 'Oasis account' + (joined ? ' since ' + joined : '');
  $('profileAvatar').replaceChildren(avatarNode(a.name, a.avatar, 'avatar big').firstChild || document.createTextNode(initial(a.name)));
  if (a.avatar) { const img = el('img', { src: a.avatar, alt: '' }); $('profileAvatar').replaceChildren(img); } else $('profileAvatar').textContent = initial(a.name);
  $('profileBio').value = a.bio || '';
  const total = Object.values(a.playtime || {}).reduce((s, n) => s + n, 0);
  const stats = $('profileStats');
  stats.replaceChildren(
    el('div', { class: 'stat' }, el('b', { text: playtimeText(total) }), el('span', { text: 'Played in Oasis' })),
    el('div', { class: 'stat' }, el('b', { text: String((a.friends || []).length) }), el('span', { text: 'Friends' })),
    el('div', { class: 'stat' }, el('b', { text: String(Object.values(a.unlocked || {}).flat().length) }), el('span', { text: 'Unlocked items' })),
  );
  const unlocks = $('profileUnlocks');
  const have = Object.entries(a.unlocked || {}).flatMap(([g, list]) => list.map(i => g + ':' + i));
  unlocks.replaceChildren(...UNLOCK_INFO.map(([g, name, how]) => el('span', { class: 'unlock' + (have.includes(g + ':' + name.toLowerCase().replace(/\s+/g, '-')) ? ' on' : ''), text: name, title: how })),
    ...have.filter(h => !UNLOCK_INFO.some(([g, n]) => h === g + ':' + n.toLowerCase().replace(/\s+/g, '-'))).map(h => el('span', { class: 'unlock on', text: h.replace(':', ' · ') })));
}

async function loadMe() {
  if (!store.session) return;
  const r = await api('/api/oasis/me');
  if (r.ok) { store.account = r.account; drawAccount(); }
  else if (r.error && /Sign in/.test(r.error)) { setSession(''); store.account = null; drawAccount(); }
}

$('tabSignin').onclick = () => { store.mode = 'signin'; $('tabSignin').classList.add('on'); $('tabRegister').classList.remove('on'); $('authSubmit').textContent = 'Sign in'; $('authHint').textContent = 'Use the same name and password as the launcher.'; $('authPassword').autocomplete = 'current-password'; note($('authNote'), ''); };
$('tabRegister').onclick = () => { store.mode = 'register'; $('tabRegister').classList.add('on'); $('tabSignin').classList.remove('on'); $('authSubmit').textContent = 'Create account'; $('authHint').textContent = 'Pick a name and a password of 8 characters or more that you do not use anywhere else.'; $('authPassword').autocomplete = 'new-password'; note($('authNote'), ''); };
$('authForm').onsubmit = async e => {
  e.preventDefault();
  const name = $('authName').value.trim(), password = $('authPassword').value;
  $('authSubmit').disabled = true; note($('authNote'), 'Working...');
  const r = await api('/api/oasis/' + (store.mode === 'register' ? 'register' : 'signin'), { method: 'POST', body: { name, password } });
  $('authSubmit').disabled = false;
  if (!r.ok) return note($('authNote'), r.error || 'That did not work.', true);
  setSession(r.session, r.name);
  store.account = r.account || null;
  $('authPassword').value = '';
  note($('authNote'), '');
  await loadMe(); drawAccount();
  if ($('profilePanel').scrollIntoView) $('profilePanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
};
$('signOut').onclick = async () => { const s = store.session; setSession(''); store.account = null; drawAccount(); if (s) await api('/api/oasis/signout', { method: 'POST' }); };
$('saveProfile').onclick = async () => {
  const r = await api('/api/oasis/profile', { method: 'POST', body: { bio: $('profileBio').value } });
  if (r.ok) { store.account = r.account; drawAccount(); note($('profileNote'), 'Profile saved.'); } else note($('profileNote'), r.error, true);
};
$('avatarFile').onchange = () => {
  const file = $('avatarFile').files[0];
  if (!file) return;
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return note($('profileNote'), 'Use a PNG, JPEG or WebP picture.', true);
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
      if (r.ok) { store.account = r.account; drawAccount(); note($('profileNote'), 'Picture saved.'); } else note($('profileNote'), r.error, true);
    };
    img.onerror = () => note($('profileNote'), 'That file could not be read as a picture.', true);
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
};

/* ---------- store ---------- */
function renderFilters() {
  const tags = new Set(['All']);
  for (const g of store.games) for (const t of g.tags || []) tags.add(t);
  const box = $('storeFilters');
  box.replaceChildren(...[...tags].slice(0, 14).map(t => el('button', { class: 'chip' + (store.filter === t ? ' on' : ''), type: 'button', text: t, onclick: () => { store.filter = t; renderFilters(); renderStore(); } })));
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
  box.replaceChildren(el('button', { class: 'feature', type: 'button', onclick: () => openGame(g.id), 'aria-label': 'Open ' + g.name },
    el('img', { class: 'feature-banner', src: g.bannerUrl, alt: '', loading: 'lazy' }),
    el('span', { class: 'feature-shade' }),
    el('span', { class: 'feature-txt' },
      el('img', { class: 'feature-cover', src: g.coverUrl, alt: '', loading: 'lazy' }),
      el('span', { class: 'feature-copy' },
        el('span', { class: 'tag', text: 'Featured free game' }),
        el('b', { text: g.name }),
        el('small', { text: g.shortDescription || '' })),
      el('span', { class: 'feature-cta', text: 'Open details' }))));
}
function renderStore() {
  const grid = $('storeGrid');
  renderFeature();
  const list = store.games.filter(matches);
  if (!store.games.length) { grid.replaceChildren(el('p', { class: 'empty', text: $('storeNote').textContent || 'The store list is not ready yet.' })); return; }
  $('storeNote').textContent = list.length ? `${list.length} game${list.length === 1 ? '' : 's'} shown. Games are free. Each keeps its own licence and credits.` : 'No games match that search.';
  grid.replaceChildren(...list.map(g => {
    const cover = g.coverUrl || g.iconUrl;
    const shot = cover ? el('img', { src: cover, alt: '', loading: 'lazy' }) : null;
    const ready = ['mac', 'win', 'linux', 'web'].filter(k => g.downloads && g.downloads[k] && g.downloads[k].status && g.downloads[k].status !== 'pending');
    const marks = [['mac', 'M', 'macOS'], ['win', 'W', 'Windows'], ['linux', 'L', 'Linux'], ['web', 'Web', 'Web']];
    return el('button', { class: 'game-card', type: 'button', 'aria-label': 'Open ' + g.name, onclick: () => openGame(g.id) },
      el('div', { class: 'shot cover' }, shot, el('span', { class: 'free-tag', text: 'Free' })),
      el('div', { class: 'card-body' },
        el('span', { class: 'card-txt' }, el('b', { text: g.name }), el('small', { text: g.dev }))
      ),
      el('p', { class: 'card-desc', text: g.shortDescription || '' }),
      el('div', { class: 'card-foot' },
        el('span', { class: 'plats', 'aria-label': 'Platforms' }, ...marks.map(([k, s, label]) => el('span', { class: 'plat' + (ready.includes(k) ? ' on' : ''), title: label + (ready.includes(k) ? ': ready' : ': pending'), text: s }))),
        el('span', { class: 'card-cta', text: 'Open details' }))
    );
  }));
}
$('storeSearch').oninput = () => { store.query = $('storeSearch').value; renderStore(); };

async function loadStore() {
  const r = await api('/api/oasis/store');
  if (!r.ok || !Array.isArray(r.games)) { $('storeGrid').replaceChildren(el('p', { class: 'empty', text: 'The store could not load. Try again later.' })); return; }
  // short descriptions come from the project; some entries use shortDescription; make sure developer is present
  store.games = r.games.map(g => ({ ...g, dev: g.developer || 'Open source community' }));
  renderFilters();
  renderStore();
}

let dlgGame = null;
function openGame(id) {
  const g = store.games.find(x => x.id === id);
  if (!g) return;
  dlgGame = g; store.current = id;
  $('dlgIcon').src = g.coverUrl || g.iconUrl; $('dlgName').textContent = g.name; $('dlgDev').textContent = g.dev + ' · ' + (g.license || 'Open source');
  $('dlgBanner').src = g.bannerUrl || ''; $('dlgBanner').hidden = !g.bannerUrl;
  $('dlgShots').replaceChildren(...(g.screenshotUrls || []).map(s => el('img', { src: s, alt: g.name + ' screenshot', loading: 'lazy' })));
  $('dlgDesc').textContent = g.description || g.shortDescription || '';
  $('dlgTags').replaceChildren(...(g.tags || []).map(t => el('span', { class: 'chip', text: t })));
  const dl = $('dlgDownloads');
  dl.replaceChildren(...Object.entries(PLATFORMS).map(([key, label]) => {
    const d = (g.downloads || {})[key] || { status: 'pending' };
    if (d.status === 'verified') {
      return el('div', { class: 'dl' }, el('span', {}, el('b', { text: label + ': ' }), d.label || 'Download'), el('a', { href: d.url, target: '_blank', rel: 'noopener', class: 'btn small primary', text: 'Download' }));
    }
    if (d.status === 'flatpak') {
      return el('div', { class: 'dl pending' }, el('b', { text: label + ': ' }), 'Official Flatpak. Run ', el('code', { text: 'flatpak install flathub ' + d.ref }), el('br'), el('a', { href: d.url, target: '_blank', rel: 'noopener', text: 'Open on Flathub' }));
    }
    return el('div', { class: 'dl pending' }, el('b', { text: label + ': ' }), 'Pending. ', d.note || 'No verified build yet.', ' ', el('a', { href: g.projectUrl, target: '_blank', rel: 'noopener', text: 'Official downloads' }));
  }));
  $('dlgLicense').textContent = `Licence: ${g.license || 'See project'}` + (g.authors ? ` · Authors: ${g.authors}` : '') + ` · ${g.downloadsCount || 0} downloads through Oasis`;
  $('dlgLicenseText').textContent = g.licenseText || 'The licence text is in the launcher copy of the store. See the project link below.';
  $('dlgProject').href = g.projectUrl || '#';
  $('dlgSource').href = g.sourceUrl || g.projectUrl || '#';
  $('reviewNote').textContent = '';
  $('reviewText').value = '';
  $('reviewStars').value = '5';
  $('gameDialog').showModal();
  loadReviews(g.id);
}
function loadReviews(gameId) {
  api('/api/oasis/games/' + encodeURIComponent(gameId) + '/reviews').then(r => {
    if (!r.ok) return;
    $('dlgScore').textContent = r.count ? `★ ${r.score} (${r.count})` : 'No reviews yet';
    const list = $('dlgReviews');
    if (!r.reviews || !r.reviews.length) { list.replaceChildren(el('li', { class: 'hint', text: 'Be the first to review this game.' })); return; }
    list.replaceChildren(...r.reviews.sort((a, b) => b.at - a.at).map(rev => {
      const item = el('li', {},
        el('div', { class: 'who' }, el('span', { text: rev.by }), el('span', { text: '★'.repeat(rev.stars) + '☆'.repeat(5 - rev.stars) })),
        el('p', { text: rev.text }),
        el('div', { class: 'actions' }));
      const actions = item.querySelector('.actions');
      actions.append(el('span', { class: 'hint', text: new Date(rev.at * 1000).toLocaleDateString() }));
      if (rev.canHide) actions.append(el('button', { type: 'button', text: 'Hide', onclick: async () => { const x = await api('/api/oasis/reviews/' + rev.id + '/hide', { method: 'POST' }); if (x.ok) loadReviews(gameId); } }));
      else if (store.account) actions.append(el('button', { type: 'button', text: 'Report', onclick: async () => { const reason = prompt('Why are you reporting this review?') || ''; const x = await api('/api/oasis/reviews/' + rev.id + '/report', { method: 'POST', body: { reason } }); if (x.ok) { note($('reviewNote'), 'Thank you. The owner will look at it.'); loadReviews(gameId); } } }));
      return item;
    }));
  });
}
$('reviewForm').onsubmit = async e => {
  e.preventDefault();
  if (!store.session) return note($('reviewNote'), 'Sign in to write a review.', true);
  if (!dlgGame) return;
  const r = await api('/api/oasis/games/' + encodeURIComponent(dlgGame.id) + '/reviews', { method: 'POST', body: { stars: Number($('reviewStars').value), text: $('reviewText').value } });
  if (!r.ok) return note($('reviewNote'), r.error || 'The review was not saved.', true);
  note($('reviewNote'), 'Review posted. Thank you!');
  $('reviewText').value = '';
  $('dlgScore').textContent = r.count ? `★ ${r.score} (${r.count})` : '';
  loadReviews(dlgGame.id);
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

loadMe();
loadStore();
