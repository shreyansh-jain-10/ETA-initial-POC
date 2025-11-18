const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  sendDM: (username, message) => {
    return ipcRenderer.invoke('send-dm', { username, message });
  },
  openDMBrowser: (username, message) => {
    return ipcRenderer.invoke('open-dm-browser', { username, message });
  }
});

