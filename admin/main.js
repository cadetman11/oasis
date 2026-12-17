'use strict';
/* Oasis Admin: the studio owner's Mac app. Signs in to the Oasis server with the owner account
   and shows downloads, accounts, uploads and reports. No npm packages. */
const { app, BrowserWindow, ipcMain, net, shell, Menu } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const DEFAULT_SERVER = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(process.env.OASIS_SERVER || '')
  ? process.env.OASIS_SERVER.replace(/\/+$/, '')
  : 'https://caravan-game.onrender.com';
let win = null;

const configFile = () => path.join(app.getPath('userData'), 'admin-config.json');
function readConfig() {
  try { return JSON.parse(fs.readFileSync(configFile(), 'utf8')); } catch { return {}; }
}
function writeConfig(value) {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(configFile(), JSON.stringify(value, null, 1), { mode: 0o600 });
}
function cleanBase(value) {
  const s = String(value || '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(s) ? s : '';
}

ipcMain.handle('config', () => ({ server: readConfig().server || DEFAULT_SERVER, name: readConfig().name || '' }));
ipcMain.handle('save-config', (event, value) => {
  const old = readConfig();
  const server = cleanBase(value?.server);
  if (server) old.server = server;
  if (typeof value?.name === 'string') old.name = value.name.slice(0, 16);
  writeConfig(old);
  return { server: old.server || DEFAULT_SERVER, name: old.name || '' };
});
/** All server calls go through here with the session token; the page cannot call other addresses. */
ipcMain.handle('api', async (event, { method, route, token, body, server }) => {
  const base = cleanBase(server) || DEFAULT_SERVER;
  if (!/^\/api\/oasis\/studio\/(stats|uploads)(\/u-[0-9a-f]{12})?$|^\/api\/oasis\/signin$/.test(String(route || '')))
    return { ok: false, error: 'That address is not part of the admin app.' };
  try {
    const reply = await net.fetch(base + route, {
      method: ['GET', 'POST', 'DELETE'].includes(method) ? method : 'GET',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    });
    const data = await reply.json().catch(() => ({}));
    return { status: reply.status, ...data, ok: reply.ok && data.ok !== false, error: data.error || (reply.ok ? '' : `The server answered ${reply.status}.`) };
  } catch {
    return { ok: false, error: 'No connection to the Oasis server. Check the address and try again.' };
  }
});
ipcMain.handle('open-external', (event, url) => {
  if (/^https:\/\//.test(String(url))) shell.openExternal(url);
});

const page = pathToFileURL(path.join(__dirname, 'ui', 'index.html')).href;
function openWindow() {
  win = new BrowserWindow({
    width: 1180, height: 780, minWidth: 900, minHeight: 600, title: 'Oasis Admin by Caravan Games', backgroundColor: '#0b1626', autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.loadURL(page);
  win.on('closed', () => { win = null; });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { win.restore(); win.focus(); } else openWindow(); });
  app.whenReady().then(() => {
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    openWindow();
    app.on('activate', () => { if (!win) openWindow(); });
  });
  app.on('window-all-closed', () => app.quit());
}
