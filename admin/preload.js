'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('oasisAdmin', {
  config: () => ipcRenderer.invoke('config'),
  saveConfig: value => ipcRenderer.invoke('save-config', value),
  api: request => ipcRenderer.invoke('api', request),
  openExternal: url => ipcRenderer.invoke('open-external', url),
});
