const { contextBridge, ipcRenderer } = require('electron');

// Arayüze yalnızca menü eylemleri ve sınırlı güncelleme işlemleri açılır; Node erişimi yoktur.
contextBridge.exposeInMainWorld('hanamiDesktop', {
  platform: process.platform,
  onMenu(handler) {
    const listener = (_event, action) => handler(action);
    ipcRenderer.on('hanami:menu', listener);
    return () => ipcRenderer.removeListener('hanami:menu', listener);
  },
  checkForUpdates() {
    return ipcRenderer.invoke('hanami:update:check');
  },
  downloadUpdate() {
    return ipcRenderer.invoke('hanami:update:download');
  },
  installUpdate() {
    ipcRenderer.send('hanami:update:install');
  },
  onUpdateEvent(handler) {
    const listener = (_event, update) => handler(update);
    ipcRenderer.on('hanami:update:event', listener);
    return () => ipcRenderer.removeListener('hanami:update:event', listener);
  }
});
