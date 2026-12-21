const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('carribean', {
  portraits: pixels => ipcRenderer.invoke('carribean:portraits', pixels),
  call: (action, payload) => ipcRenderer.invoke('carribean:library', action, payload)
});
