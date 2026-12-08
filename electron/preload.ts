import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('reedenAPI', {
  platform: process.platform,
  loadState: () => ipcRenderer.invoke('state:load'),
  saveState: (state: any) => ipcRenderer.invoke('state:save', state),
  openBooksDialog: () => ipcRenderer.invoke('dialog:openBooks'),
  openFontDialog: () => ipcRenderer.invoke('dialog:openFont'),
  openFolderDialog: () => ipcRenderer.invoke('dialog:openFolder'),
  scanFolderForBooks: (folderPath: string) => ipcRenderer.invoke('books:scanFolder', folderPath),
  readBookFile: (bookId: string, ext: string) => ipcRenderer.invoke('book:readFile', bookId, ext),
  saveBookFile: (bookId: string, ext: string, data: Uint8Array) =>
    ipcRenderer.invoke('book:saveFile', bookId, ext, data),
  deleteBookFile: (bookId: string, ext: string) => ipcRenderer.invoke('book:deleteFile', bookId, ext),
  saveExportFile: (defaultName: string, content: string | Uint8Array, isBinary?: boolean) =>
    ipcRenderer.invoke('export:saveFile', defaultName, content, isBinary),
  listCustomFonts: () => ipcRenderer.invoke('fonts:list'),
  syncTest: (config: any) => ipcRenderer.invoke('sync:test', config),
  syncPush: (config: any, payload: any) => ipcRenderer.invoke('sync:push', config, payload),
  syncPull: (config: any) => ipcRenderer.invoke('sync:pull', config),
  mcpStatus: () => ipcRenderer.invoke('mcp:status'),
  mcpStart: (port?: number, allowLan?: boolean) => ipcRenderer.invoke('mcp:start', port, allowLan),
  mcpStop: () => ipcRenderer.invoke('mcp:stop'),
  aiChat: (params: any) => ipcRenderer.invoke('ai:chat', params),
  opdsFetch: (url: string) => ipcRenderer.invoke('opds:fetch', url),
  opdsDownloadBook: (url: string, title: string, ext: string) =>
    ipcRenderer.invoke('opds:download', url, title, ext),
  getICloudPath: () => ipcRenderer.invoke('system:icloudPath'),
});
