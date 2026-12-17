'use strict';
/* Oasis Admin by Caravan Games. Plain JavaScript. Reads stats from /api/oasis/studio/stats. */
const $ = id => document.getElementById(id);
const OWNER_NAME_KEY = 'oasis.admin.name';
const SERVER_KEY = 'oasis.admin.server';

const S = {
  server: '', token: '', name: '',
  stats: null, tab: 'overview', loadedAt: 0,
  filters: {
    accountsQ: '', accountsRole: 'all', accountsSort: 'joined',
    downloadsQ: '', downloadsPlat: 'all',
    uploadsKind: 'all', uploadsQ: '',
    reportsQ: '',
  },
};

const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svgIcon = id => `<span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#${id}"></use></svg></span>`;
const nfmt = n => Number(n || 0).toLocaleString('en-US');
const mins = sec => {
  sec = Math.floor(sec || 0);
  if (!sec) return '—';
  if (sec < 3600) return Math.max(1, Math.floor(sec / 60)) + ' min';
  return (sec / 3600).toFixed(1) + ' h';
};
const day = ts => ts ? new Date(ts * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const clock = ts => ts ? new Date(ts * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
const PLATS = [['mac', 'M', 'macOS'], ['win', 'W', 'Windows'], ['linux', 'L', 'Linux'], ['web', 'Web', 'Web']];
const KIND_LABEL = { 'launcher-build': 'Launcher build', 'store-game': 'Store game', 'game-art': 'Game art', 'site-update': 'Site update' };
const platformMarks = p => `<span class="plats">${PLATS.map(([k, s, label]) => `<span class="plat${p && p[k] ? ' on' : ''}" title="${label}${p && p[k] ? ': ' + nfmt(p[k]) : ': none'}">${s}</span>`).join('')}</span>`;

function toast(text, kind) {
  const n = $('note');
  n.className = kind === 'err' ? 'err' : '';
  n.innerHTML = svgIcon(kind === 'err' ? 'i-x' : 'i-check') + '<span></span>';
  n.querySelector('span').textContent = text;
  void n.offsetWidth;
  n.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => n.classList.remove('show'), 2800);
}

async function call(method, route, body) {
  const bridge = window.oasisAdmin;
  if (!bridge || typeof bridge.api !== 'function') return { ok: false, error: 'The admin bridge is not ready.' };
  return bridge.api({ method, route, token: S.token, body, server: S.server });
}

/* ---------- login ---------- */
async function boot() {
  const bridge = window.oasisAdmin;
  let cfg = {};
  try { if (bridge && bridge.config) cfg = (await bridge.config()) || {}; } catch { /* no config yet */ }
  S.server = cfg.server || localStorage.getItem(SERVER_KEY) || '';
  S.name = localStorage.getItem(OWNER_NAME_KEY) || '';
  $('server').value = S.server;
  $('name').value = S.name;
  if (S.server && S.name) $('password').focus(); else $('server').focus();
}

$('loginForm').onsubmit = async e => {
  e.preventDefault();
  const server = $('server').value.trim().replace(/\/+$/, '');
  const name = $('name').value.trim();
  const password = $('password').value;
  const btn = $('loginButton');
  $('loginNote').textContent = '';
  if (!/^https?:\/\//.test(server)) { $('loginNote').textContent = 'The server address must start with https://'; return; }
  btn.disabled = true; btn.textContent = 'Signing in…';
  S.server = server; S.name = name;
  const r = await call('POST', '/api/oasis/signin', { name, password });
  btn.disabled = false; btn.textContent = 'Sign in';
  if (!r || !r.ok) { $('loginNote').textContent = (r && r.error) || 'Could not sign in.'; return; }
  S.token = r.session || r.token || '';
  S.name = r.name || name;
  localStorage.setItem(OWNER_NAME_KEY, S.name);
  localStorage.setItem(SERVER_KEY, S.server);
  try {
    const bridge = window.oasisAdmin;
    if (bridge && bridge.saveConfig) await bridge.saveConfig({ server: S.server, name: S.name });
  } catch { /* config is optional */ }
  $('password').value = '';
  enterShell();
};

$('signOut').onclick = () => {
  S.token = ''; S.stats = null;
  $('shell').hidden = true; $('login').hidden = false;
  $('password').value = '';
  $('password').focus();
};

function enterShell() {
  $('login').hidden = true; $('shell').hidden = false;
  $('who').textContent = S.name || 'Owner';
  $('whoAvatar').textContent = (S.name || 'O').slice(0, 1).toUpperCase();
  $('who').title = S.server;
  drawTabs();
  load();
}

async function load() {
  const r = await call('GET', '/api/oasis/studio/stats');
  if (!r || !r.ok) {
    if (r && /sign in/i.test(r.error || '')) { $('signOut').onclick(); toast(r.error || 'Sign in again.', 'err'); return; }
    toast((r && r.error) || 'Could not load stats.', 'err');
    if (!S.stats) { S.stats = { totals: { accounts: 0, downloads: 0, uploads: 0, reports: 0 }, accounts: [], store: [], uploads: [], reports: [] }; draw(); }
    return;
  }
  S.stats = r;
  S.loadedAt = Date.now();
  $('refreshed').textContent = 'Updated ' + new Date(S.loadedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  draw();
}
$('refresh').onclick = () => { $('refresh').disabled = true; load().finally(() => { $('refresh').disabled = false; }); };

function go(tab) {
  S.tab = tab;
  drawTabs();
  draw();
  $('view').scrollTop = 0;
}
function drawTabs() {
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === S.tab);
}
for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => go(b.dataset.tab);

/* ---------- derived data ---------- */
function derive() {
  const st = S.stats || {};
  const accounts = st.accounts || [];
  const store = st.store || [];
  const uploads = st.uploads || [];
  const reports = st.reports || [];
  const totals = Object.assign({ accounts: accounts.length, downloads: 0, uploads: uploads.length, reports: reports.length }, st.totals || {});
  const totalReviews = store.reduce((s, g) => s + (g.reviews || 0), 0);
  return { accounts, store, uploads, reports, totals, totalReviews };
}

/* ---------- views ---------- */
function viewOverview() {
  const { accounts, store, uploads, reports, totals, totalReviews } = derive();
  const owners = accounts.filter(a => a.owner).length;
  const dlMax = Math.max(1, ...store.map(g => g.downloads || 0));
  const topStore = [...store].sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
  const bars = topStore.map(g => `<div class="bar-row"><span title="${h(g.name)}">${h(g.name)}</span><div class="track"><i class="fill" style="width:${Math.round((g.downloads || 0) / dlMax * 100)}%"></i></div><span class="num">${nfmt(g.downloads)} · ${nfmt(g.reviews)} ★</span></div>`).join('');
  const recent = uploads.slice(0, 5).map(u => `<div class="upload"><div class="info"><div class="head"><b>${h(u.title)}</b>${kindBadge(u.kind)}${u.published === false ? '<span class="badge dim">Draft</span>' : ''}</div><div class="meta">${h(u.version || '—')} · ${h(u.platform || 'all')} · ${h(u.by || '')} · ${day(u.at)}</div></div></div>`).join('');
  return `<div>
    <div class="pagehead"><div><p class="studio">Studio</p><h1>Overview</h1><p>How Oasis, the store and the studio are doing right now.</p></div></div>
    <div class="cards">
      <div class="statcard accent"><div class="top">Accounts${svgIcon('i-people')}</div><b>${nfmt(totals.accounts)}</b><small>${owners} owner${owners === 1 ? '' : 's'}, ${nfmt(Math.max(0, totals.accounts - owners))} players</small></div>
      <div class="statcard accent"><div class="top">Downloads${svgIcon('i-download')}</div><b>${nfmt(totals.downloads)}</b><small>Builds, studio games and store games</small></div>
      <div class="statcard"><div class="top">Uploads${svgIcon('i-upload')}</div><b>${nfmt(totals.uploads)}</b><small>${uploads.filter(u => u.published !== false).length} published</small></div>
      <div class="statcard"><div class="top">Reviews${svgIcon('i-star')}</div><b>${nfmt(totalReviews)}</b><small>Live, not hidden</small></div>
      <div class="statcard${reports.length ? ' accent' : ''}"><div class="top">Reports${svgIcon('i-flag')}</div><b>${nfmt(totals.reports)}</b><small>${reports.length ? 'Waiting for a look' : 'Nothing reported'}</small></div>
    </div>
    <div class="twocol">
      <div class="panel"><h2>Downloads by game</h2>${bars || '<div class="empty"><b>No downloads yet</b></div>'}</div>
      <div class="panel"><h3>Latest uploads</h3>${recent || '<div class="empty"><b>No uploads yet</b><span>Publish a build or a store update on the Uploads tab.</span></div>'}</div>
    </div>
  </div>`;
}

function filterAccounts(accounts) {
  const f = S.filters;
  const q = f.accountsQ.trim().toLowerCase();
  let list = accounts.filter(a => {
    if (q && !(a.name || '').toLowerCase().includes(q)) return false;
    if (f.accountsRole === 'owner' && !a.owner) return false;
    if (f.accountsRole === 'player' && a.owner) return false;
    return true;
  });
  const cmp = {
    joined: (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
    name: (a, b) => (a.name || '').localeCompare(b.name || ''),
    playtime: (a, b) => (b.playtime || 0) - (a.playtime || 0),
    friends: (a, b) => (b.friends || 0) - (a.friends || 0),
  }[f.accountsSort] || ((a, b) => 0);
  return list.sort(cmp);
}
function viewAccounts() {
  const { accounts } = derive();
  const f = S.filters;
  const list = filterAccounts(accounts);
  const rows = list.map(a => `<tr>
    <td><b>${h(a.name)}</b></td>
    <td>${a.owner ? '<span class="badge owner">Owner</span>' : '<span class="badge dim">Player</span>'}</td>
    <td>${day(a.createdAt)}</td>
    <td class="num">${a.playtime ? mins(a.playtime) : '—'}</td>
    <td class="num">${nfmt(a.friends || 0)}</td>
  </tr>`).join('');
  return `<div>
    <div class="pagehead"><div><p class="studio">People</p><h1>Accounts</h1><p>Everyone who made an Oasis account. Play time comes from the launcher.</p></div></div>
    <div class="filters">
      <label>Search<span class="searchbox">${svgIcon('i-search')}<input id="fAccountsQ" type="search" placeholder="Name" value="${h(f.accountsQ)}"></span></label>
      <label>Role<select id="fAccountsRole"><option value="all">All roles</option><option value="owner">Owner</option><option value="player">Players</option></select></label>
      <label>Sort by<select id="fAccountsSort"><option value="joined">Newest first</option><option value="playtime">Most play time</option><option value="friends">Most friends</option><option value="name">Name A–Z</option></select></label>
      <span class="grow"></span><span class="count">${list.length} of ${accounts.length} accounts</span>
    </div>
    ${list.length
      ? `<div class="tablewrap"><table><thead><tr><th>Name</th><th>Role</th><th>Joined</th><th class="num">Play time</th><th class="num">Friends</th></tr></thead><tbody>${rows}</tbody></table></div>`
      : `<div class="empty"><b>No accounts match these filters</b><span>Clear the search or pick another role.</span></div>`}
  </div>`;
}

function viewDownloads() {
  const { store, totals } = derive();
  const f = S.filters;
  const q = f.downloadsQ.trim().toLowerCase();
  const list = store.filter(g => {
    if (q && !(g.name || '').toLowerCase().includes(q)) return false;
    if (f.downloadsPlat !== 'all' && !((g.platforms || {})[f.downloadsPlat] > 0)) return false;
    return true;
  }).sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
  const sumPlatform = k => list.reduce((s, g) => s + (((g.platforms || {})[k]) || 0), 0);
  const shown = list.reduce((s, g) => s + (g.downloads || 0), 0);
  const rows = list.map(g => `<tr>
    <td><b>${h(g.name)}</b></td>
    <td>${platformMarks(g.platforms || {})}</td>
    <td class="num">${nfmt((g.platforms || {}).mac || 0)}</td>
    <td class="num">${nfmt((g.platforms || {}).win || 0)}</td>
    <td class="num">${nfmt((g.platforms || {}).linux || 0)}</td>
    <td class="num">${nfmt((g.platforms || {}).web || 0)}</td>
    <td class="num"><b>${nfmt(g.downloads || 0)}</b></td>
    <td class="num">${nfmt(g.reviews || 0)}</td>
  </tr>`).join('');
  return `<div>
    <div class="pagehead"><div><p class="studio">Reach</p><h1>Downloads</h1><p>Download button clicks by game and platform. Totals count every platform.</p></div></div>
    <div class="filters">
      <label>Search<span class="searchbox">${svgIcon('i-search')}<input id="fDownloadsQ" type="search" placeholder="Game" value="${h(f.downloadsQ)}"></span></label>
      <label>Platform<select id="fDownloadsPlat"><option value="all">All platforms</option><option value="mac">macOS</option><option value="win">Windows</option><option value="linux">Linux</option><option value="web">Web</option></select></label>
      <span class="grow"></span><span class="count">${list.length} of ${store.length} games · ${nfmt(shown)} of ${nfmt(totals.downloads)} downloads</span>
    </div>
    ${list.length
      ? `<div class="tablewrap"><table><thead><tr><th>Game</th><th>Platforms</th><th class="num">macOS</th><th class="num">Windows</th><th class="num">Linux</th><th class="num">Web</th><th class="num">Total</th><th class="num">Reviews</th></tr></thead><tbody>${rows}</tbody></table></div>`
      : `<div class="empty"><b>No games match these filters</b><span>Clear the search or pick another platform.</span></div>`}
  </div>`;
}

function kindBadge(kind) {
  return `<span class="badge ${kind === 'launcher-build' ? 'brass' : kind === 'store-game' ? 'good' : kind === 'site-update' ? 'warn' : ''}">${h(KIND_LABEL[kind] || kind || 'Upload')}</span>`;
}
function viewUploads() {
  const { uploads } = derive();
  const f = S.filters;
  const q = f.uploadsQ.trim().toLowerCase();
  const list = uploads.filter(u => {
    if (f.uploadsKind !== 'all' && u.kind !== f.uploadsKind) return false;
    if (q && ![u.title, u.version, u.game, u.by, u.notes, u.platform].join(' ').toLowerCase().includes(q)) return false;
    return true;
  });
  const rows = list.map(u => `<div class="upload">
    <div class="info">
      <div class="head"><b>${h(u.title)}</b>${kindBadge(u.kind)}${u.published === false ? '<span class="badge dim">Draft</span>' : '<span class="badge good">Published</span>'}</div>
      <div class="meta">${h(u.version || '—')} · ${h(u.platform || 'all')}${u.game ? ' · ' + h(u.game) : ''} · by ${h(u.by || 'owner')} · ${day(u.at)} ${clock(u.at)}</div>
      ${u.notes ? `<p>${h(u.notes)}</p>` : ''}
    </div>
    <div class="actions">${u.url ? `<button class="sm" data-open="${h(u.url)}" type="button">${svgIcon('i-external')}Open</button>` : ''}<button class="sm danger" data-del="${h(u.id)}" type="button">${svgIcon('i-trash')}Delete</button></div>
  </div>`).join('');
  return `<div>
    <div class="pagehead"><div><p class="studio">Studio</p><h1>Uploads</h1><p>Builds, store games and site updates the launcher shows to players.</p></div></div>
    <form class="panel form" id="uploadForm">
      <h2>Publish something</h2>
      <label class="field"><span>Title</span><input name="title" maxlength="100" placeholder="e.g. Oasis 3.1 for macOS" required></label>
      <label class="field"><span>Kind</span><select name="kind"><option value="launcher-build">Launcher build</option><option value="store-game">Store game</option><option value="game-art">Game art</option><option value="site-update">Site update</option></select></label>
      <label class="field"><span>Platform</span><select name="platform"><option value="all">All platforms</option><option value="mac">macOS</option><option value="win">Windows</option><option value="linux">Linux</option></select></label>
      <label class="field"><span>Version</span><input name="version" maxlength="30" placeholder="3.1.0"></label>
      <label class="field"><span>Game (optional)</span><input name="game" maxlength="60" placeholder="Oasis"></label>
      <label class="field"><span>Link (https://)</span><input name="url" type="url" placeholder="https://github.com/cadetman11/oasis/releases"></label>
      <label class="field"><span>Release notes</span><textarea name="notes" maxlength="2000" placeholder="What is new in this upload?"></textarea></label>
      <label class="field wide"><span>Visibility</span><select name="published"><option value="1">Published now</option><option value="0">Save as draft</option></select></label>
      <button class="main" type="submit" id="uploadButton">${svgIcon('i-plus')}Publish upload</button>
    </form>
    <div class="filters">
      <label>Search<span class="searchbox">${svgIcon('i-search')}<input id="fUploadsQ" type="search" placeholder="Title, game, version, notes" value="${h(f.uploadsQ)}"></span></label>
      <label>Kind<select id="fUploadsKind"><option value="all">All kinds</option><option value="launcher-build">Launcher build</option><option value="store-game">Store game</option><option value="game-art">Game art</option><option value="site-update">Site update</option></select></label>
      <span class="grow"></span><span class="count">${list.length} of ${uploads.length} uploads</span>
    </div>
    <div class="panel">${rows || `<div class="empty"><b>No uploads match these filters</b><span>Publish one above or clear the filters.</span></div>`}</div>
  </div>`;
}

function viewReports() {
  const { reports } = derive();
  const q = S.filters.reportsQ.trim().toLowerCase();
  const list = reports.filter(r => !q || [r.item, r.by, r.reason, r.gameId].join(' ').toLowerCase().includes(q));
  const rows = list.map(r => `<tr>
    <td><span class="badge dim">${h(r.gameId || 'game')}</span></td>
    <td><b>${h(r.item || '—')}</b></td>
    <td>${h(r.by || '—')}</td>
    <td>${h(r.reason || 'No reason given')}</td>
    <td>${day(r.at)}</td>
  </tr>`).join('');
  return `<div>
    <div class="pagehead"><div><p class="studio">Moderation</p><h1>Reports</h1><p>Reviews and items players reported. Hide a review in the launcher to close it.</p></div></div>
    <div class="filters">
      <label>Search<span class="searchbox">${svgIcon('i-search')}<input id="fReportsQ" type="search" placeholder="Item, player, reason" value="${h(S.filters.reportsQ)}"></span></label>
      <span class="grow"></span><span class="count">${list.length} of ${reports.length} reports</span>
    </div>
    ${list.length
      ? `<div class="tablewrap"><table><thead><tr><th>Game</th><th>Item</th><th>Reported by</th><th>Reason</th><th>When</th></tr></thead><tbody>${rows}</tbody></table></div>`
      : `<div class="empty"><b>Nothing reported</b><span>When a player reports a review, it shows here.</span></div>`}
  </div>`;
}

function draw() {
  const view = $('view');
  const html = S.tab === 'accounts' ? viewAccounts() : S.tab === 'downloads' ? viewDownloads() : S.tab === 'uploads' ? viewUploads() : S.tab === 'reports' ? viewReports() : viewOverview();
  view.innerHTML = html;
  const f = S.filters;
  const bind = (id, key, ev) => { const el = $(id); if (el) el.addEventListener(ev || 'input', e => { f[key] = e.target.value; redrawKeepFocus(id, ev); }); };
  bind('fAccountsQ', 'accountsQ'); bind('fAccountsRole', 'accountsRole', 'change'); bind('fAccountsSort', 'accountsSort', 'change');
  bind('fDownloadsQ', 'downloadsQ'); bind('fDownloadsPlat', 'downloadsPlat', 'change');
  bind('fUploadsQ', 'uploadsQ'); bind('fUploadsKind', 'uploadsKind', 'change'); bind('fReportsQ', 'reportsQ');
  const setSel = (id, key) => { const el = $(id); if (el) el.value = f[key]; };
  setSel('fAccountsRole', 'accountsRole'); setSel('fAccountsSort', 'accountsSort'); setSel('fDownloadsPlat', 'downloadsPlat'); setSel('fUploadsKind', 'uploadsKind');
  for (const b of view.querySelectorAll('[data-open]')) b.onclick = () => { const url = b.dataset.open; if (window.oasisAdmin && window.oasisAdmin.openExternal) window.oasisAdmin.openExternal(url); };
  for (const b of view.querySelectorAll('[data-del]')) b.onclick = () => removeUpload(b.dataset.del, b);
  const form = $('uploadForm');
  if (form) form.onsubmit = submitUpload;
}
function redrawKeepFocus(id, ev) {
  const el = $(id);
  const start = el && el.selectionStart, end = el && el.selectionEnd;
  draw();
  const next = $(id);
  if (next) {
    next.focus();
    if (ev !== 'change' && next.setSelectionRange && start != null) { try { next.setSelectionRange(start, end); } catch { /* select has no caret */ } }
  }
}

async function submitUpload(e) {
  e.preventDefault();
  const form = e.target;
  const data = Object.fromEntries(new FormData(form).entries());
  data.published = data.published !== '0';
  const btn = $('uploadButton');
  btn.disabled = true;
  const r = await call('POST', '/api/oasis/studio/uploads', data);
  btn.disabled = false;
  if (!r || !r.ok) return toast((r && r.error) || 'Could not publish the upload.', 'err');
  toast('Published "' + data.title + '".');
  S.tab = 'uploads';
  await load();
}
async function removeUpload(id, btn) {
  if (!id) return;
  btn.disabled = true;
  const r = await call('DELETE', '/api/oasis/studio/uploads/' + encodeURIComponent(id));
  if (!r || !r.ok) { btn.disabled = false; return toast((r && r.error) || 'Could not delete the upload.', 'err'); }
  toast('Upload removed.');
  await load();
}

boot();
