'use strict';
/* Lightweight Oasis overlay page: browser, achievements, notepad, FPS and friends chat. */
const $ = id => document.getElementById(id);
const api = window.oasisOverlay;
const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
let st = { people: [], account: null, overlay: {} }, chatting = '', messages = [], saved = 0;

for (const b of $('tabs').querySelectorAll('button')) b.onclick = () => {
  for (const x of $('tabs').querySelectorAll('button')) x.classList.toggle('on', x === b);
  for (const s of document.querySelectorAll('.tab')) s.classList.toggle('on', s.id === 'tab-' + b.dataset.tab);
  if (b.dataset.tab === 'browser' && $('web').getAttribute('src') === 'about:blank' && !window.__webOpened) { window.__webOpened = true; $('web').src = $('urlInput').value; }
};
$('hide').onclick = () => api.do('hide');
$('urlForm').onsubmit = e => { e.preventDefault(); const u = $('urlInput').value.trim(); if (!/^https?:\/\//i.test(u)) return; $('web').src = u; window.__webOpened = true; };
$('urlOpen').onclick = () => { const u = $('urlInput').value.trim(); if (/^https?:\/\//i.test(u)) api.do('openExternal', { url: u }); };

/* notepad */
let noteTimer = 0;
$('note').addEventListener('input', () => {
  clearTimeout(noteTimer);
  $('noteState').textContent = 'Saving…';
  noteTimer = setTimeout(async () => { await api.do('noteSave', { text: $('note').value }); $('noteState').textContent = 'Saved'; }, 400);
});

/* FPS counter */
let frames = 0, last = performance.now();
function fpsLoop(now) {
  frames++;
  if (now - last >= 500) {
    const fps = Math.round(frames * 1000 / (now - last));
    frames = 0; last = now;
    $('fpsBig').textContent = fps;
    $('fpsBar').style.width = Math.min(100, fps / 120 * 100) + '%';
  }
  requestAnimationFrame(fpsLoop);
}
requestAnimationFrame(fpsLoop);

/* friends */
function drawFriends() {
  const list = $('friendList');
  list.replaceChildren(...(st.people.length ? st.people.map(p => {
    const li = el('li'); const b = el('button', p.name); b.onclick = () => { chatting = p.name; $('chatHead').textContent = 'Chat with ' + p.name; loadChat(); };
    li.append(b); return li;
  }) : [el('li', st.account ? 'No friends yet.' : 'Sign in in Oasis to see friends.', 'small')]));
}
async function loadFriends() { const r = await api.do('friends'); if (r) { st.people = r.people || []; drawFriends(); } }
async function loadChat() {
  if (!chatting) return;
  const r = await api.do('chat', { name: chatting });
  messages = (r && r.messages) || [];
  $('chatMsgs').replaceChildren(...(messages.length ? messages.map(m => { const li = el('li', '', m.mine ? 'mine' : ''); li.append(el('p', m.text)); return li; }) : [el('li', 'No messages yet. Say hello.', 'small')]));
  $('chatMsgs').scrollTop = $('chatMsgs').scrollHeight;
}
$('chatForm').onsubmit = async e => {
  e.preventDefault();
  const text = $('chatInput').value.trim();
  if (!text || !chatting) return;
  $('chatInput').value = '';
  await api.do('sendMessage', { name: chatting, text });
  loadChat();
};

/* achievements */
const GAME_NAMES = { jerusalem: 'Road to Jerusalem', 'age-of-sail': 'Age of Sail' };
const DEFS = {
  jerusalem: [['pilgrim', 'Pilgrim picture', 10], ['knight', 'Knight of the Holy Sepulchre picture', 60], ['dome', 'Dome at Dusk background', 300]],
  'age-of-sail': [['deckhand', 'Deckhand picture', 5], ['captain', 'Captain picture', 60], ['tallship', 'Tall Ship at Sunset background', 180]],
  _default: [['explorer', 'Explorer picture', 30], ['veteran', 'Veteran picture', 180], ['horizon', 'Golden Horizon background', 600]],
};
async function drawAchievements() {
  const r = await api.do('achievements');
  if (!r) return;
  const box = $('achievements');
  box.replaceChildren();
  const ids = Object.keys(r.playtime || {}).filter(id => (r.playtime[id] || 0) > 0 || id === 'jerusalem');
  if (!ids.length) { box.append(el('p', 'Start a game to begin earning achievements.', 'small')); return; }
  for (const id of ids) {
    const mins = Math.floor((r.playtime[id] || 0) / 60);
    box.append(el('h3', (GAME_NAMES[id] || id) + ' — ' + mins + ' min'));
    for (const [item, label, need] of (DEFS[id] || DEFS._default)) {
      const done = mins >= need || (r.unlocked?.[id] || []).includes(item);
      const row = el('div', '', 'row');
      row.append(el('span', done ? '★' : '☆', 'done'), el('b', label), el('span', done ? 'Unlocked' : need + ' min needed', done ? 'done' : 'todo'));
      box.append(row);
    }
  }
}

console.log('overlay ready');
drawAchievements();
api.watch(next => { if (next) { st = { ...st, ...next }; drawFriends(); } });
api.do('state').then(next => { if (next) { st = { ...st, ...next }; $('safeBadge').textContent = next.overlay?.safeMode ? 'Safe mode' : 'Overlay'; drawFriends(); loadFriends(); drawAchievements(); } });
setInterval(loadChat, 3000);
