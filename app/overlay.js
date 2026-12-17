'use strict';
/* Lightweight in-game overlay: browser, achievement tracker, notepad, FPS counter and friends chat.
   Off by default. It is a separate always-on-top window and never injects code into other games.
   Safe mode (the default when the overlay is turned on) never forces itself over fullscreen games. */
const path = require('path');
const { BrowserWindow, globalShortcut, ipcMain, clipboard, shell } = require('electron');

let overlay = null, owner = null, settings = { enabled: false, safeMode: true };
const SHORTCUT = 'CommandOrControl+Shift+O';

function create(getState, logger) {
  if (overlay && !overlay.isDestroyed()) return overlay;
  overlay = new BrowserWindow({
    width: 980, height: 640, minWidth: 640, minHeight: 400, show: false, frame: false, resizable: true, skipTaskbar: true,
    backgroundColor: '#0b1626', title: 'Oasis Overlay',
    webPreferences: { preload: path.join(__dirname, 'ui', 'overlaypreload.js'), contextIsolation: true, sandbox: false, nodeIntegration: false, webviewTag: true },
  });
  overlay.setMenu?.(null);
  overlay.loadFile(path.join(__dirname, 'ui', 'overlay.html'));
  overlay.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  overlay.on('closed', () => { overlay = null; });
  overlay.on('blur', () => { /* stays where it is until the player hides it */ });
  return overlay;
}

function applySettings(next) {
  settings = { ...settings, ...next };
  if (settings.enabled) {
    globalShortcut.register(SHORTCUT, toggle);
  } else {
    globalShortcut.unregister(SHORTCUT);
    hide();
  }
}

function show(focus = true) {
  if (!overlay || overlay.isDestroyed()) return;
  // Safe mode: stay a normal window. Do not float above fullscreen games (anti-cheat and fullscreen safety).
  overlay.setAlwaysOnTop(!settings.safeMode, 'floating');
  overlay.setFullScreenable(false);
  if (settings.safeMode) overlay.setSkipTaskbar(false);
  if (!overlay.isVisible()) overlay.showInactive();
  overlay.setPosition(Math.round((overlay.getPosition()[0] || 0)), overlay.getPosition()[1]);
  if (focus) overlay.focus();
}
function hide() { if (overlay && !overlay.isDestroyed() && overlay.isVisible()) overlay.hide(); }
function toggle() {
  if (!settings.enabled) return { error: 'The overlay is off. Turn it on in Settings.' };
  if (!overlay || overlay.isDestroyed()) create();
  if (overlay.isVisible()) { hide(); return { open: false }; }
  show(true);
  if (overlay.webContents.isLoading()) overlay.webContents.once('did-finish-load', () => overlay.webContents.send('overlay-state', { open: true }));
  return { open: true };
}
function status() { return { enabled: settings.enabled, safeMode: settings.safeMode, open: !!(overlay && !overlay.isDestroyed() && overlay.isVisible()), shortcut: SHORTCUT, available: !!overlay }; }

function wire(handlers, getState) {
  ipcMain.handle('overlay-do', async (event, what, details) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || win !== overlay) return null;
    if (what === 'state') return { ...getState(), ...status() };
    if (what === 'hide') { hide(); return status(); }
    if (what === 'openExternal') { const url = String(details?.url || ''); if (/^https:\/\//.test(url)) shell.openExternal(url); return {}; }
    if (what === 'openBrowser') { const url = String(details?.url || ''); if (/^https:\/\//.test(url)) { show(false); overlay.hide(); shell.openExternal(url); } return {}; }
    if (what === 'noteLoad' || what === 'noteSave') {
      const notes = handlers.notes?.(what, details) || {};
      return notes;
    }
    if (handlers[what]) {
      const res = await handlers[what](details || {});
      const state = { ...getState(), ...status() };
      if (overlay && !overlay.isDestroyed()) overlay.webContents.send('overlay-state', state);
      return state;
    }
    if (handlers.act) {
      const res = await handlers.act(what, details || {});
      const state = { ...getState(), ...status() };
      if (overlay && !overlay.isDestroyed()) overlay.webContents.send('overlay-state', state);
      return state;
    }
    return null;
  });
  ipcMain.on('overlay-copy', (event, text) => { if (overlay && event.sender === overlay.webContents) clipboard.writeText(String(text || '')); });
}

module.exports = { create, applySettings, toggle, show, hide, status, wire, SHORTCUT };
