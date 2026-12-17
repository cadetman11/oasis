'use strict';
/* Oasis phone app (PWA). Plain JavaScript. All text from other people goes in as text nodes. */
const $ = id => document.getElementById(id);
const S = {
  session: localStorage.getItem('oasis.session') || '',
  name: localStorage.getItem('oasis.name') || '',
  tab: 'library',
  games: [], account: null, tabFilter: 'All', query: '',
  library: JSON.parse(localStorage.getItem('oasis.library') || '[]'),
  friends: [], people: [], reviewGame: '',
  authMode: 'signin', detail: null,
};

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
  const t = $('toast'); t.textContent = text; t.classList.add('on');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('on'), 2400);
}
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (S.session) headers.Authorization = 'Bearer ' + S.session;
  let reply;
  try {
    reply = await fetch(path, { method: options.method || 'GET', headers, body: options.body ? JSON.stringify(options.body) : undefined });
    setNet(true);
  } catch { setNet(false); return { ok: false, error: 'You are offline. Try again when you have a connection.' }; }
  let data = {};
  try { data = await reply.json(); } catch { /* not json */ }
  if (!reply.ok && !data.error) data.error = 'The server could not do that.';
  return data;
}
function setNet(good) { const n = $('net'); n.className = 'net ' + (good ? 'on' : 'off'); n.title = good ? 'Online' : 'Offline'; }
function saveLibrary() { localStorage.setItem('oasis.library', JSON.stringify(S.library)); }
function inLibrary(id) { return S.library.some(x => x.id === id); }
function playtimeText(sec) {
  sec = Math.floor(sec || 0);
  if (sec < 60) return sec ? sec + ' sec' : '0 min';
  if (sec < 3600) return Math.floor(sec / 60) + ' min';
  return (sec / 3600).toFixed(1) + ' hours';
}
function initial(name) { return (name || '?').trim().slice(0, 1).toUpperCase(); }
function avatar(name, face, cls = 'avatar') {
  const a = el('span', { class: cls });
  if (face) a.append(el('img', { src: face, alt: '' })); else a.textContent = initial(name);
  return a;
}
function myPlaytime(gameId) { return S.account?.playtime?.[gameId] || 0; }

/* ---------- account ---------- */
async function loadMe() {
  if (!S.session) { S.account = null; return; }
  const r = await api('/api/oasis/me');
  if (r.ok) { S.account = r.account; setNet(true); }
  else if (/Sign in/.test(r.error || '')) { S.session = ''; localStorage.removeItem('oasis.session'); S.account = null; }
}
function openAuth(mode = 'signin') {
  S.authMode = mode;
  $('modeSignin').classList.toggle('on', mode === 'signin');
  $('modeRegister').classList.toggle('on', mode === 'register');
  $('authGo').textContent = mode === 'signin' ? 'Sign in' : 'Create account';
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
  $('authGo').disabled = true; $('authNote').textContent = 'Working...';
  const r = await api('/api/oasis/' + (S.authMode === 'register' ? 'register' : 'signin'), { method: 'POST', body: { name: $('authName').value.trim(), password: $('authPass').value } });
  $('authGo').disabled = false;
  if (!r.ok) return ($('authNote').textContent = r.error || 'That did not work.');
  S.session = r.session; S.name = r.name; localStorage.setItem('oasis.session', S.session); localStorage.setItem('oasis.name', S.name);
  S.account = r.account || null;
  $('auth').hidden = true; $('openAuth').textContent = r.name;
  await loadMe();
  toast(S.authMode === 'register' ? 'Welcome to Oasis!' : 'Signed in as ' + r.name);
  render();
};
async function signOut() {
  if (S.session) await api('/api/oasis/signout', { method: 'POST' });
  S.session = ''; S.name = ''; S.account = null; localStorage.removeItem('oasis.session'); localStorage.removeItem('oasis.name');
  $('openAuth').textContent = 'Sign in'; toast('Signed out'); render();
}
async function loadFriends() {
  if (!S.session) return;
  const r = await api('/api/oasis/friends');
  if (r.ok) S.friends = r.friends || [];
}

/* ---------- views ---------- */
async function loadStore() {
  if (S.games.length) return;
  const r = await api('/api/oasis/store');
  if (r.ok && Array.isArray(r.games)) { S.games = r.games.map(g => ({ ...g, dev: g.developer || 'Open source community' })); setNet(true); }
}

function viewLibrary() {
  const box = [];
  const studio = el('div', { class: 'hero-card' },
    el('img', { src: '../art/jerusalem.svg', alt: 'Road to Jerusalem' }),
    el('div', { class: 'over' }, el('h2', { text: 'Road to Jerusalem' }), el('p', { text: 'Caravan Games · play it on Mac, Windows or Linux in Oasis' })));
  box.push(studio);
  box.push(el('h2', { text: 'Your library', style: null }));
  box.push(el('p', { class: 'hint', text: 'Games you added on this phone. Install and play them with Oasis on your computer.' }));
  const items = [];
  for (const id of ['jerusalem', 'age-of-sail']) {
    const g = id === 'jerusalem' ? { id, name: 'Road to Jerusalem', dev: 'Caravan Games', art: '../art/jerusalem.svg', cover: '../art/covers/jerusalem.svg', icon: '../art/covers/jerusalem.svg', note: 'Flagship title' } : { id, name: 'Age of Sail', dev: 'Caravan Games', art: '../art/age-of-sail.svg', cover: '../art/covers/age-of-sail.svg', icon: '../art/covers/age-of-sail.svg', note: 'Flagship title' };
    if (!S.library.some(x => x.id === id)) S.library.unshift(g);
  }
  for (const g of S.library) {
    const game = S.games.find(x => x.id === g.id);
    const fallback = g.id === 'age-of-sail' ? '../art/covers/age-of-sail.svg' : g.id === 'jerusalem' ? '../art/covers/jerusalem.svg' : '';
    if (!g.cover) g.cover = (game && game.coverUrl) || g.icon || fallback;
  }
  saveLibrary();
  for (const g of S.library) {
    const game = S.games.find(x => x.id === g.id);
    const cover = (game && game.coverUrl) || g.cover || (g.id === 'age-of-sail' ? '../art/covers/age-of-sail.svg' : g.id === 'jerusalem' ? '../art/covers/jerusalem.svg' : g.icon);
    items.push(el('button', { class: 'game-row', type: 'button', onclick: () => openDetail(g.id) },
      el('img', { class: 'coverthumb', src: cover, alt: '', loading: 'lazy' }),
      el('span', { class: 'txt' }, el('b', { text: g.name }), el('small', { text: g.dev + (myPlaytime(g.id) ? ' · ' + playtimeText(myPlaytime(g.id)) + ' played' : g.note ? ' · ' + g.note : '') }))));
  }
  box.push(...(items.length ? items : [el('p', { class: 'empty', text: 'Your library is empty. Add games from the Store tab.' })]));
  if (S.account) {
    const total = Object.entries(S.account.playtime || {}).reduce((s, [, n]) => s + n, 0);
    box.push(el('div', { class: 'card' }, el('b', { text: 'Play time on your account' }), el('p', { class: 'hint', text: total ? playtimeText(total) + ' across all your games. Play time comes from the Oasis launcher.' : 'Play a game in the Oasis launcher and your hours show here.' })));
  }
  return box;
}

let filterTagsShown = false;
function viewStore() {
  const box = [];
  const search = el('input', { type: 'search', placeholder: 'Search the free store', value: S.query, 'aria-label': 'Search the store', oninput: e => { S.query = e.target.value; render(); } });
  box.push(el('div', { style: null }, search));
  const tags = ['All', ...new Set(S.games.flatMap(g => (g.tags || []).slice(0, 2)))].slice(0, 12);
  box.push(el('div', { class: 'pill-row' }, ...tags.map(t => el('button', { class: 'pill' + (S.tabFilter === t ? ' on' : ''), type: 'button', text: t, onclick: () => { S.tabFilter = t; render(); } }))));
  const q = S.query.trim().toLowerCase();
  const list = S.games.filter(g => (S.tabFilter === 'All' || (g.tags || []).includes(S.tabFilter)) && (!q || [g.name, g.developer, g.description, ...(g.tags || [])].join(' ').toLowerCase().includes(q)));
  box.push(el('div', { class: 'store-count' }, el('p', { class: 'hint', text: list.length + (list.length === 1 ? ' game shown.' : ' games shown.') }), el('span', { class: 'free-pill', text: 'Free' })));
  if (!S.games.length) box.push(el('p', { class: 'empty', text: 'Loading the store...' }));
  if (S.games.length && !list.length) box.push(el('p', { class: 'empty', text: 'No games match that search.' }));
  const feature = (S.tabFilter === 'All' && !q) ? list.find(g => g.bannerUrl && g.coverUrl) : null;
  if (feature) box.push(el('button', { class: 'feature-card', type: 'button', onclick: () => openDetail(feature.id), 'aria-label': 'Open ' + feature.name },
    el('img', { src: feature.bannerUrl, alt: '', loading: 'lazy' }),
    el('span', { class: 'over' }, el('span', { class: 'free-pill', text: 'Free' }), el('b', { text: feature.name }), el('small', { text: feature.shortDescription || '' }))));
  box.push(el('div', { class: 'cover-grid' }, ...list.map(g => el('button', { class: 'cover-card', type: 'button', onclick: () => openDetail(g.id) },
    el('span', { class: 'coverwrap' }, el('img', { src: g.coverUrl || g.iconUrl, alt: '', loading: 'lazy' }), el('span', { class: 'free-pill', text: 'Free' }), inLibrary(g.id) ? el('span', { class: 'libtag', text: 'In library' }) : null),
    el('b', { text: g.name }),
    el('small', { text: g.dev })))));
  return box;
}

function personRow(p) {
  const friend = S.friends.some(f => f.name === p.name);
  return el('div', { class: 'person' },
    avatar(p.name, p.avatar || p.face),
    el('div', { class: 'who' }, el('b', { text: p.name }), el('br'), el('small', {}, el('span', { class: 'dot' + (p.online ? ' on' : '') }), p.online ? 'Online' : p.friend ? 'Friend' : p.addedYou ? 'Added you' : 'Oasis player')),
    friend || p.friend
      ? el('button', { class: 'btn small', type: 'button', text: 'Remove', onclick: async () => { const r = await api('/api/oasis/friends/remove', { method: 'POST', body: { name: p.name } }); if (r.ok) { toast('Removed ' + p.name); await loadFriends(); render(); } else toast(r.error); } })
      : el('button', { class: 'btn small primary', type: 'button', text: p.addedYou ? 'Add back' : 'Add', onclick: async () => { const r = await api('/api/oasis/friends/add', { method: 'POST', body: { name: p.name } }); if (r.ok) { toast('Added ' + p.name); await loadFriends(); render(); } else toast(r.error); } }));
}
function viewFriends() {
  if (!S.account) return [el('div', { class: 'card' }, el('h2', { text: 'Friends' }), el('p', { class: 'hint', text: 'Sign in with your Oasis account to see friends and add new ones.' }), el('p', {}, el('button', { class: 'btn primary', type: 'button', text: 'Sign in', onclick: () => openAuth('signin') })))];
  const box = [el('h2', { text: 'Friends' }), el('p', { class: 'hint', text: S.friends.length ? S.friends.length + ' friends' : 'No friends yet. Search for people below.' })];
  for (const f of S.friends) box.push(personRow(f));
  const input = el('input', { type: 'search', placeholder: 'Search for people by name', 'aria-label': 'Search for people', maxlength: 16 });
  const results = el('div', { class: 'card', hidden: true });
  input.oninput = async () => {
    const q = input.value.trim();
    if (q.length < 2) { results.hidden = true; return; }
    const r = await api('/api/oasis/people?q=' + encodeURIComponent(q));
    if (!r.ok) return;
    results.replaceChildren(...(r.people.length ? r.people.map(personRow) : [el('p', { class: 'hint', text: 'Nobody by that name yet.' })]));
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
function reviewList(container, gameId, data) {
  container.replaceChildren();
  if (!data.reviews.length) { container.append(el('p', { class: 'hint', text: 'No reviews yet. Be the first.' })); return; }
  for (const rev of [...data.reviews].sort((a, b) => b.at - a.at)) {
    const acts = el('div', { class: 'acts' }, el('span', { class: 'hint', text: new Date(rev.at * 1000).toLocaleDateString() }));
    if (rev.canHide) acts.append(el('button', { type: 'button', text: 'Hide', onclick: async () => { const x = await api('/api/oasis/reviews/' + rev.id + '/hide', { method: 'POST' }); if (x.ok) { toast('Review hidden'); container.dispatchEvent(new CustomEvent('reload')); } else toast(x.error); } }));
    else if (S.account) acts.append(el('button', { type: 'button', text: 'Report', onclick: async () => { const reason = prompt('Why are you reporting this review?') || ''; const x = await api('/api/oasis/reviews/' + rev.id + '/report', { method: 'POST', body: { reason } }); toast(x.ok ? 'Thank you. The owner will look at it.' : x.error); } }));
    container.append(el('div', { class: 'review' },
      el('div', { class: 'top' }, el('b', { text: rev.by + (rev.mine ? ' (you)' : '') }), el('span', { class: 'stars', text: '★'.repeat(rev.stars) + '☆'.repeat(5 - rev.stars) })),
      el('p', { text: rev.text }), acts));
  }
}
function reviewBox(gameId) {
  const wrap = el('div', { class: 'form' });
  const list = el('div');
  const summary = el('p', { class: 'hint' });
  const refresh = async () => {
    const data = await loadReviews(gameId);
    summary.textContent = data.count ? `★ ${data.score} average from ${data.count} review${data.count === 1 ? '' : 's'}` : 'No reviews yet.';
    reviewList(list, gameId, data);
  };
  list.addEventListener('reload', refresh);
  const stars = el('select', {}, ...[5, 4, 3, 2, 1].map(n => el('option', { value: String(n), text: n + ' star' + (n === 1 ? '' : 's') })));
  const text = el('textarea', { rows: '3', maxlength: '600', placeholder: 'What do you like about this game?' });
  const form = el('form', { class: 'form', hidden: !S.account, onsubmit: async e => {
    e.preventDefault();
    const r = await api('/api/oasis/games/' + encodeURIComponent(gameId) + '/reviews', { method: 'POST', body: { stars: Number(stars.value), text: text.value } });
    if (!r.ok) return toast(r.error);
    text.value = ''; toast('Review posted'); refresh();
  } }, el('label', {}, 'Stars', stars), el('label', {}, 'Your review', text), el('button', { class: 'btn primary', type: 'submit', text: 'Post review' }));
  wrap.append(summary, form);
  if (!S.account) wrap.append(el('p', { class: 'hint' }, 'Sign in to write a review. ', el('button', { class: 'btn small', type: 'button', text: 'Sign in', onclick: () => openAuth('signin') })));
  wrap.append(list);
  refresh();
  return wrap;
}
function viewReviews() {
  const box = [el('h2', { text: 'Reviews' }), el('p', { class: 'hint', text: 'Pick a game to read and write reviews.' })];
  if (!S.games.length) return [...box, el('p', { class: 'empty', text: 'Loading the store...' })];
  const choices = [{ id: 'jerusalem', name: 'Road to Jerusalem' }, { id: 'age-of-sail', name: 'Age of Sail' }, ...S.games.map(g => ({ id: g.id, name: g.name }))];
  const picker = el('select', { 'aria-label': 'Choose a game', onchange: e => { S.reviewGame = e.target.value; render(); } }, ...choices.map(c => el('option', { value: c.id, text: c.name, selected: (S.reviewGame || 'jerusalem') === c.id })));
  box.push(el('label', {}, 'Game', picker));
  const id = S.reviewGame || 'jerusalem';
  box.push(el('div', { class: 'card' }, reviewBox(id)));
  return box;
}
function viewProfile() {
  if (!S.account) return [el('div', { class: 'card' }, el('h2', { text: 'Your profile' }), el('p', { class: 'hint', text: 'Sign in or create an Oasis account. It is the same account as the launcher and the website.' }), el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'button', text: 'Sign in', onclick: () => openAuth('signin') }), el('button', { class: 'btn', type: 'button', text: 'Create account', onclick: () => openAuth('register') })))];
  const a = S.account;
  const box = [];
  box.push(el('div', { class: 'card row' }, avatar(a.name, a.avatar, 'avatar big'), el('div', {}, el('h2', { text: a.name + (a.owner ? ' (owner)' : '') }), el('p', { class: 'hint', text: 'Oasis account since ' + new Date(a.createdAt * 1000).toLocaleDateString() }))));
  const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' });
  const bio = el('textarea', { rows: '3', maxlength: '300', placeholder: 'Tell other players a little about yourself' });
  bio.value = a.bio || '';
  file.onchange = () => {
    const f = file.files[0]; if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast('Use a PNG, JPEG or WebP picture.');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const side = Math.min(img.width, img.height, 192);
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 192;
        canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 192, 192);
        const r = await api('/api/oasis/profile', { method: 'POST', body: { avatar: canvas.toDataURL('image/jpeg', 0.85) } });
        if (r.ok) { S.account = r.account; toast('Picture saved'); render(); } else toast(r.error);
      };
      img.onerror = () => toast('That file could not be read as a picture.');
      img.src = reader.result;
    };
    reader.readAsDataURL(f);
  };
  box.push(el('div', { class: 'card form' },
    el('label', {}, 'Profile picture', file),
    el('label', {}, 'About you', bio),
    el('div', { class: 'row' },
      el('button', { class: 'btn primary', type: 'button', text: 'Save profile', onclick: async () => { const r = await api('/api/oasis/profile', { method: 'POST', body: { bio: bio.value } }); if (r.ok) { S.account = r.account; toast('Profile saved'); render(); } else toast(r.error); } }),
      el('button', { class: 'btn', type: 'button', text: 'Sign out', onclick: signOut }))));
  const total = Object.entries(a.playtime || {}).reduce((s, [, n]) => s + n, 0);
  box.push(el('div', { class: 'card' }, el('h3', { text: 'Play time' }), el('p', { class: 'hint', text: total ? playtimeText(total) + ' played in Oasis.' : 'No play time yet. Play a game in the Oasis launcher.' }),
    ...Object.entries(a.playtime || {}).filter(([, n]) => n >= 60).sort((x, y) => y[1] - x[1]).map(([g, n]) => { const meta = S.games.find(x => x.id === g); return el('p', { text: (meta ? meta.name : g) + ': ' + playtimeText(n) }); })));
  const unlocked = Object.entries(a.unlocked || {}).flatMap(([g, list]) => list.map(i => g + ' · ' + i));
  box.push(el('div', { class: 'card' }, el('h3', { text: 'Profile unlocks' }), el('p', { class: 'hint', text: unlocked.length ? 'Items you unlocked by playing games. Set them as your avatar or background in the Oasis launcher.' : 'Unlock profile pictures and backgrounds by playing games in Oasis. They show up here.' }), ...unlocked.map(u => el('p', { class: 'pill', text: u }))));
  box.push(el('p', { class: 'hint', text: 'Tip: add Oasis to your home screen from your browser menu. It is free and needs no app store.' }));
  return box;
}

/* ---------- game detail ---------- */
async function openDetail(id) {
  await loadStore();
  const studio = { id: 'jerusalem', name: 'Road to Jerusalem', developer: 'Caravan Games', description: 'A 3D sword-fighting adventure around Jerusalem, about 1170. Errands, a long story, houses to buy and quests with friends. Play it online or offline in the Oasis launcher.', tags: ['Adventure', 'Action', 'Caravan Games'], projectUrl: 'https://road-to-jerusalem.onrender.com/', iconUrl: '../art/covers/jerusalem.svg', coverUrl: '../art/covers/jerusalem.svg', bannerUrl: '../art/jerusalem.svg', screenshotUrls: [], downloads: {}, license: 'Caravan Games' };
  const sail = { id: 'age-of-sail', name: 'Age of Sail', developer: 'Caravan Games', description: 'Command a tall ship on golden waters. Age of Sail is a Caravan Games flagship title coming to Oasis.', tags: ['Adventure', 'Caravan Games'], projectUrl: 'https://caravan-game.onrender.com/', iconUrl: '../art/covers/age-of-sail.svg', coverUrl: '../art/covers/age-of-sail.svg', bannerUrl: '../art/age-of-sail.svg', screenshotUrls: [], downloads: {}, license: 'Caravan Games' };
  const g = id === 'jerusalem' ? studio : id === 'age-of-sail' ? sail : S.games.find(x => x.id === id);
  if (!g) return;
  S.detail = g;
  const saved = S.library.find(x => x.id === g.id);
  const body = $('detailBody');
  body.replaceChildren();
  if (g.bannerUrl) body.append(el('img', { class: 'detail-banner', src: g.bannerUrl, alt: '', loading: 'lazy' }));
  body.append(el('div', { class: 'detail-head' }, g.coverUrl ? el('img', { class: 'detail-cover', src: g.coverUrl, alt: '', loading: 'lazy' }) : null,
    el('div', {}, el('h2', { text: g.name }), el('p', { class: 'hint', text: g.developer + ' · ' + (g.license || '') }))));
  if (g.screenshotUrls?.length) body.append(el('div', { class: 'shots' }, ...g.screenshotUrls.map(s => el('img', { src: s, alt: g.name + ' screenshot', loading: 'lazy' }))));
  const addBtn = el('button', { class: 'btn primary block', type: 'button', text: saved ? 'Remove from library' : 'Add to library', onclick: () => {
    if (inLibrary(g.id)) { S.library = S.library.filter(x => x.id !== g.id); saveLibrary(); toast('Removed from your library'); }
    else { S.library.push({ id: g.id, name: g.name, dev: g.developer, icon: g.iconUrl, cover: g.coverUrl || g.iconUrl, art: g.bannerUrl || g.screenshotUrls?.[0] || '' }); saveLibrary(); toast(g.name + ' added to your library'); }
    openDetail(g.id); render();
  } });
  body.append(el('p', {}, addBtn));
  if (g.id !== 'age-of-sail') body.append(el('p', { class: 'hint', text: 'Install and play this game with the Oasis launcher on Mac, Windows or Linux.' }));
  body.append(el('p', { text: g.description || '' }));
  if (g.tags?.length) body.append(el('div', { class: 'pill-row' }, ...g.tags.map(t => el('span', { class: 'pill', text: t }))));
  if (g.downloads && Object.keys(g.downloads).length) {
    const labels = { mac: 'macOS', win: 'Windows', linux: 'Linux' };
    body.append(el('h3', { text: 'Download links' }));
    body.append(el('div', { class: 'dl-box' }, ...Object.entries(labels).map(([k, label]) => {
      const d = g.downloads[k] || { status: 'pending' };
      if (d.status === 'verified') return el('div', { class: 'dl-line' }, el('b', { text: label + ': ' }), el('a', { href: d.url, target: '_blank', rel: 'noopener', text: 'Download ' + (d.label || g.name) }));
      if (d.status === 'flatpak') return el('div', { class: 'dl-line' }, el('b', { text: label + ': ' }), 'Flatpak: ', el('code', { text: 'flatpak install flathub ' + d.ref }));
      return el('div', { class: 'dl-line' }, el('b', { text: label + ': ' }), 'Pending. See ', el('a', { href: g.projectUrl, target: '_blank', rel: 'noopener', text: 'official downloads' }));
    })));
    body.append(el('p', { class: 'hint' }, 'Official website: ', el('a', { href: g.projectUrl, target: '_blank', rel: 'noopener', text: g.projectUrl })));
    if (g.sourceUrl) body.append(el('p', { class: 'hint' }, el('a', { href: g.sourceUrl, target: '_blank', rel: 'noopener', text: 'Source code' })));
    if (g.licenseText) body.append(el('details', {}, el('summary', { text: 'Licence: ' + (g.license || '') }), el('pre', { class: 'license', text: g.licenseText })));
  }
  body.append(el('h3', { text: 'Reviews' }));
  body.append(reviewBox(g.id));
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
  if (S.prevTab === 'store' || S.tab === 'store') { /* keep search focus simple: redraw */ }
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
  view.style.direction = 'ltr';
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
$('openAuth').textContent = S.name || 'Sign in';
(async function start() {
  setNet(navigator.onLine);
  window.addEventListener('online', () => setNet(true));
  window.addEventListener('offline', () => setNet(false));
  await loadMe();
  await loadStore();
  await loadFriends();
  render();
  if (S.tab === 'store') render();
})();
