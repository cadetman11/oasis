'use strict';
// Oasis Admin page. Server data goes into the page as text only.
const el = id => document.getElementById(id);
const make = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = String(text); if (cls) n.className = cls; return n; };
let session = '', server = '', owner = '', tab = 'overview', stats = null, uploads = [], timer = 0;
const fmtDate = t => (t ? new Date(t * 1000).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' }) : '');
const hours = s => (s < 60 ? '0 min' : s < 3600 ? `${Math.floor(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);

function note(text) { el('note').textContent = text || ''; }

async function signIn(event) {
  event.preventDefault();
  note('');
  server = el('server').value.trim().replace(/\/+$/, '');
  const name = el('name').value.trim(), password = el('password').value;
  el('loginButton').disabled = true;
  const reply = await window.oasisAdmin.api({ method: 'POST', route: '/api/oasis/signin', body: { name, password }, server });
  el('loginButton').disabled = false;
  if (!reply.ok) { el('loginNote').textContent = reply.error || 'Could not sign in.'; return; }
  session = reply.session; owner = reply.name;
  await window.oasisAdmin.saveConfig({ server, name: owner });
  el('password').value = '';
  el('login').hidden = true; el('shell').hidden = false;
  el('who').textContent = owner;
  await load();
  clearInterval(timer); timer = setInterval(load, 30000);
}

function signOut() {
  session = ''; stats = null; uploads = []; clearInterval(timer);
  el('shell').hidden = true; el('login').hidden = false; el('loginNote').textContent = '';
}

async function call(method, route, body) {
  const reply = await window.oasisAdmin.api({ method, route, token: session, body, server });
  if (reply.status === 401 || reply.status === 403) note(reply.error || 'Your session has ended. Sign in again.');
  return reply;
}

async function load() {
  const got = await call('GET', '/api/oasis/studio/stats');
  if (!got.ok) { if (!stats) note(got.error || 'Could not load.'); return; }
  stats = got; uploads = got.uploads || [];
  el('refreshed').textContent = 'Updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  draw();
}

function draw() {
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === tab);
  const view = el('view');
  view.replaceChildren();
  if (!stats) { view.append(make('p', 'Loading', 'empty')); return; }
  if (tab === 'overview') drawOverview(view);
  if (tab === 'accounts') drawAccounts(view);
  if (tab === 'uploads') drawUploads(view);
  if (tab === 'reports') drawReports(view);
}

function drawOverview(view) {
  const cards = make('div', '', 'cards');
  for (const [label, value] of [['Accounts', stats.totals.accounts], ['Downloads', stats.totals.downloads], ['Uploads', stats.totals.uploads], ['Reports', stats.totals.reports]]) {
    const c = make('div', '', 'card'); c.append(make('small', label), make('b', value)); cards.append(c);
  }
  view.append(cards);
  const panel = make('section', '', 'panel');
  panel.append(make('h2', 'Downloads by game'));
  const rows = [...stats.store].sort((a, b) => b.downloads - a.downloads);
  const most = Math.max(1, ...rows.map(r => r.downloads));
  if (!rows.some(r => r.downloads)) panel.append(make('p', 'No store downloads counted yet. Downloads of Road to Jerusalem and store games appear here.', 'empty'));
  for (const row of rows.filter(r => r.downloads)) {
    const line = make('div', '', 'bar-row');
    line.append(make('span', row.name));
    const track = make('div', '', 'track'); const fill = make('div', '', 'fill'); fill.style.width = Math.max(2, Math.round((row.downloads / most) * 100)) + '%'; track.append(fill);
    const p = row.platforms || {};
    const split = ['mac', 'win', 'linux', 'web'].filter(k => p[k]).map(k => `${k} ${p[k]}`).join(' · ');
    line.append(track, make('span', `${row.downloads}  ${split ? '— ' + split : ''}`, 'num'));
    panel.append(line);
  }
  view.append(panel);
  const reviews = stats.store.filter(g => g.reviews).sort((a, b) => b.reviews - a.reviews);
  if (reviews.length) {
    const rp = make('section', '', 'panel'); rp.append(make('h2', 'Reviews by game'));
    for (const g of reviews) { const line = make('div', '', 'bar-row'); line.append(make('span', g.name), make('span'), make('span', `${g.reviews} live`, 'num')); rp.append(line); }
    view.append(rp);
  }
}

function table(headers, rows) {
  const t = make('table'), thead = make('thead'), hr = make('tr');
  for (const h of headers) hr.append(make('th', h.text, h.num ? 'num' : ''));
  thead.append(hr); t.append(thead);
  const body = make('tbody');
  for (const row of rows) { const tr = make('tr'); for (const cell of row) tr.append(cell); body.append(tr); }
  t.append(body);
  return t;
}

function drawAccounts(view) {
  const panel = make('section', '', 'panel');
  panel.append(make('h2', 'Accounts'));
  const list = [...stats.accounts].sort((a, b) => b.createdAt - a.createdAt);
  if (!list.length) { panel.append(make('p', 'No accounts yet.', 'empty')); view.append(panel); return; }
  const rows = list.map(a => {
    const badge = make('span', a.owner ? 'Studio owner' : 'Player', a.owner ? 'badge owner' : 'badge');
    const c1 = make('td', a.name); const c2 = make('td', fmtDate(a.createdAt)); const c3 = make('td', hours(a.playtime), 'num'); const c4 = make('td', a.friends, 'num');
    const c5 = make('td'); c5.append(badge);
    return [c1, c2, c3, c4, c5];
  });
  panel.append(table([{ text: 'Name' }, { text: 'Joined' }, { text: 'Play time', num: true }, { text: 'Friends', num: true }, { text: 'Role' }], rows));
  view.append(panel);
}

function drawUploads(view) {
  const form = make('form', '', 'panel form');
  form.append(make('h2', 'Publish an upload'));
  const field = (label, id, type = 'text', wide = false) => {
    const l = make('label', label, wide ? 'wide' : '');
    let input;
    if (type === 'textarea') { input = make('textarea'); input.maxLength = 2000; }
    else if (type === 'select') { input = make('select'); }
    else { input = make('input'); input.type = type; input.maxLength = 500; }
    input.id = id;
    if (type === 'url') input.placeholder = 'https://';
    l.append(input); return { l, input };
  };
  const kind = field('Kind', 'upKind', 'select');
  for (const [value, text] of [['launcher-build', 'New launcher build'], ['store-game', 'Store game'], ['game-art', 'Game art or banner'], ['site-update', 'Website update']]) {
    const o = make('option', text); o.value = value; kind.input.append(o);
  }
  const title = field('Title', 'upTitle');
  const version = field('Version', 'upVersion');
  const game = field('Game (optional)', 'upGame');
  const platform = field('Platform', 'upPlatform', 'select');
  for (const [value, text] of [['all', 'All'], ['mac', 'Mac'], ['win', 'Windows'], ['linux', 'Linux']]) { const o = make('option', text); o.value = value; platform.input.append(o); }
  const url = field('Download link (https://)', 'upUrl', 'url');
  const notes = field('Notes', 'upNotes', 'textarea', true);
  const button = make('button', 'Publish'); button.type = 'submit'; button.className = 'main';
  form.append(kind.l, title.l, version.l, game.l, platform.l, url.l, notes.l, button);
  form.onsubmit = async e => {
    e.preventDefault();
    note('');
    button.disabled = true;
    const reply = await call('POST', '/api/oasis/studio/uploads', {
      kind: kind.input.value, title: title.input.value.trim(), version: version.input.value.trim(), game: game.input.value.trim(),
      platform: platform.input.value, url: url.input.value.trim(), notes: notes.input.value.trim(), published: true,
    });
    button.disabled = false;
    if (!reply.ok) { note(reply.error || 'The upload was not saved.'); return; }
    note('Published: ' + reply.upload.title);
    await load();
  };
  view.append(form);

  const panel = make('section', '', 'panel');
  panel.append(make('h2', 'Uploads'));
  if (!uploads.length) panel.append(make('p', 'Nothing published yet.', 'empty'));
  for (const u of uploads) {
    const row = make('div', '', 'upload');
    const info = make('div', '', 'info');
    const head = make('b', `${u.title}${u.version ? ' · ' + u.version : ''}`);
    info.append(head, make('p', `${u.kind} · ${u.platform}${u.game ? ' · ' + u.game : ''} · ${fmtDate(u.at)} · by ${u.by}${u.published ? '' : ' · draft'}`));
    if (u.notes) info.append(make('p', u.notes));
    const actions = make('div', '', 'actions');
    if (u.url) { const open = make('button', 'Open link'); open.type = 'button'; open.onclick = () => window.oasisAdmin.openExternal(u.url); actions.append(open); }
    const del = make('button', 'Delete'); del.type = 'button';
    del.onclick = async () => { del.disabled = true; const r = await call('DELETE', '/api/oasis/studio/uploads/' + u.id); if (!r.ok) { note(r.error || 'Could not delete.'); del.disabled = false; } else await load(); };
    actions.append(del);
    row.append(info, actions);
    panel.append(row);
  }
  view.append(panel);
}

function drawReports(view) {
  const panel = make('section', '', 'panel');
  panel.append(make('h2', 'Reports'));
  if (!stats.reports.length) panel.append(make('p', 'No reported reviews or posts.', 'empty'));
  else {
    const rows = stats.reports.map(r => [make('td', r.id), make('td', r.gameId), make('td', r.item), make('td', r.by), make('td', r.reason || '—'), make('td', fmtDate(r.at))]);
    panel.append(table([{ text: 'Report' }, { text: 'Game' }, { text: 'Item' }, { text: 'Reported by' }, { text: 'Reason' }, { text: 'When' }], rows));
  }
  view.append(panel);
}

el('loginForm').onsubmit = signIn;
el('signOut').onclick = signOut;
el('refresh').onclick = () => { note(''); load(); };
for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => { tab = b.dataset.tab; note(''); draw(); };
window.oasisAdmin.config().then(c => { el('server').value = c.server; el('name').value = c.name; });
