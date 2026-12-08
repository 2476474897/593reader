import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { ReedenMcpServer } from './mcpServer';
import { pullLibrarySync, pushLibrarySync, testSyncConnection } from './syncService';

const isDev = !app.isPackaged;
let mainWindow: BrowserWindow | null = null;

function getDataDir() {
  const dir = path.join(app.getPath('userData'), 'reeden-data');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getBooksDir() {
  const dir = path.join(getDataDir(), 'books');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getFontsDir() {
  const dir = path.join(getDataDir(), 'fonts');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getStatePath() {
  return path.join(getDataDir(), 'library.json');
}

function readPersistedState(): Record<string, any> {
  const p = getStatePath();
  if (!fs.existsSync(p)) return {};
  try {
    return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {
    return {};
  }
}

const mcpServer = new ReedenMcpServer({
  getLibraryState: () => readPersistedState(),
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 16, y: 16 } }
      : {}),
    backgroundColor: '#F3EDE0',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupMenu() {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'Reeden',
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [{ role: 'minimize' }, { role: 'zoom' }, { role: 'close' }],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

const BOOK_EXTENSIONS = ['epub', 'pdf', 'txt', 'mobi', 'azw', 'azw3', 'md', 'docx', 'html', 'htm', 'rtf', 'cbz', 'cbr'];

function setupIpc() {
  ipcMain.handle('state:load', () => {
    return readPersistedState();
  });

  ipcMain.handle('state:save', (_e, state: any) => {
    const p = getStatePath();
    fs.writeFileSync(p, JSON.stringify(state, null, 2), 'utf-8');
    return true;
  });

  ipcMain.handle('dialog:openBooks', async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'E-Books & Comics',
          extensions: BOOK_EXTENSIONS,
        },
      ],
    });
    if (res.canceled || res.filePaths.length === 0) return [];
    const results = [];
    for (const filePath of res.filePaths) {
      const ext = path.extname(filePath).replace('.', '').toLowerCase();
      const baseName = path.basename(filePath, path.extname(filePath));
      const bookId = `book_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const destPath = path.join(getBooksDir(), `${bookId}.${ext}`);
      fs.copyFileSync(filePath, destPath);
      const stat = fs.statSync(destPath);
      const buffer = fs.readFileSync(destPath);
      results.push({
        id: bookId,
        fileName: baseName,
        ext,
        fileSize: stat.size,
        data: new Uint8Array(buffer),
      });
    }
    return results;
  });

  ipcMain.handle('books:scanFolder', async (_e, folderPath: string) => {
    if (!fs.existsSync(folderPath)) return [];
    const entries = fs.readdirSync(folderPath);
    const results = [];
    for (const entry of entries) {
      const fullPath = path.join(folderPath, entry);
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;
      const ext = path.extname(entry).replace('.', '').toLowerCase();
      if (!BOOK_EXTENSIONS.includes(ext)) continue;
      const baseName = path.basename(entry, path.extname(entry));
      const bookId = `book_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const destPath = path.join(getBooksDir(), `${bookId}.${ext}`);
      fs.copyFileSync(fullPath, destPath);
      const buffer = fs.readFileSync(destPath);
      results.push({
        id: bookId,
        fileName: baseName,
        ext,
        fileSize: stat.size,
        data: new Uint8Array(buffer),
      });
    }
    return results;
  });

  ipcMain.handle('dialog:openFont', async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Fonts', extensions: ['ttf', 'otf', 'woff', 'woff2'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return [];
    const fonts = [];
    for (const filePath of res.filePaths) {
      const fileName = path.basename(filePath);
      const fontName = path.basename(filePath, path.extname(filePath));
      const dest = path.join(getFontsDir(), fileName);
      fs.copyFileSync(filePath, dest);
      const dataUrl = `data:font/opentype;base64,${fs.readFileSync(dest).toString('base64')}`;
      fonts.push({ name: fontName, fileName, dataUrl });
    }
    return fonts;
  });

  ipcMain.handle('fonts:list', () => {
    const dir = getFontsDir();
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir)
      .filter((f) => /\.(ttf|otf|woff|woff2)$/i.test(f))
      .map((fileName) => {
        const full = path.join(dir, fileName);
        return {
          name: path.basename(fileName, path.extname(fileName)),
          fileName,
          dataUrl: `data:font/opentype;base64,${fs.readFileSync(full).toString('base64')}`,
        };
      });
  });

  ipcMain.handle('dialog:openFolder', async () => {
    const res = await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  ipcMain.handle('book:readFile', (_e, bookId: string, ext: string) => {
    const p = path.join(getBooksDir(), `${bookId}.${ext}`);
    if (!fs.existsSync(p)) return null;
    return new Uint8Array(fs.readFileSync(p));
  });

  ipcMain.handle('book:saveFile', (_e, bookId: string, ext: string, data: Uint8Array) => {
    const p = path.join(getBooksDir(), `${bookId}.${ext}`);
    fs.writeFileSync(p, Buffer.from(data));
    return true;
  });

  ipcMain.handle('book:deleteFile', (_e, bookId: string, ext: string) => {
    const p = path.join(getBooksDir(), `${bookId}.${ext}`);
    if (fs.existsSync(p)) fs.unlinkSync(p);
    return true;
  });

  ipcMain.handle('export:saveFile', async (_e, defaultName: string, content: string | Uint8Array, isBinary = false) => {
    const res = await dialog.showSaveDialog({ defaultPath: defaultName });
    if (res.canceled || !res.filePath) return false;
    if (isBinary) {
      fs.writeFileSync(res.filePath, Buffer.from(content as Uint8Array));
    } else {
      fs.writeFileSync(res.filePath, content as string, 'utf-8');
    }
    return res.filePath;
  });

  ipcMain.handle('sync:test', (_e, config) => testSyncConnection(config));
  ipcMain.handle('sync:push', (_e, config, payload) => pushLibrarySync(config, payload));
  ipcMain.handle('sync:pull', (_e, config) => pullLibrarySync(config));

  ipcMain.handle('mcp:status', () => ({
    running: mcpServer.isRunning(),
    endpoint: mcpServer.getEndpoint(),
  }));
  ipcMain.handle('mcp:start', (_e, port = 28890, allowLan = false) => mcpServer.start(port, allowLan));
  ipcMain.handle('mcp:stop', () => mcpServer.stop());

  ipcMain.handle('system:icloudPath', () => {
    const icloud = path.join(os.homedir(), 'Library', 'Mobile Documents', 'com~apple~CloudDocs', 'Reeden');
    return icloud;
  });

  ipcMain.handle('ai:chat', async (_e, params: {
    provider: 'openai' | 'claude';
    baseUrl: string;
    apiKey: string;
    model: string;
    messages: Array<{ role: string; content: string }>;
    temperature?: number;
  }) => {
    try {
      if (!params.apiKey) {
        return { ok: false, error: 'Please configure your AI API Key in Settings → AI Assistant.' };
      }

      if (params.provider === 'claude') {
        const endpoint = `${params.baseUrl.replace(/\/+$/, '')}/v1/messages`;
        const systemMsg = params.messages.find((m) => m.role === 'system')?.content;
        const userMessages = params.messages.filter((m) => m.role !== 'system');
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': params.apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: params.model || 'claude-3-5-sonnet-latest',
            max_tokens: 2048,
            ...(systemMsg ? { system: systemMsg } : {}),
            messages: userMessages,
          }),
        });
        const data: any = await res.json();
        if (!res.ok) return { ok: false, error: data?.error?.message || `HTTP ${res.status}` };
        const text = data?.content?.[0]?.text || '';
        return { ok: true, content: text };
      } else {
        const endpoint = `${params.baseUrl.replace(/\/+$/, '')}/chat/completions`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${params.apiKey}`,
          },
          body: JSON.stringify({
            model: params.model || 'gpt-4o-mini',
            messages: params.messages,
            temperature: params.temperature ?? 0.5,
          }),
        });
        const data: any = await res.json();
        if (!res.ok) return { ok: false, error: data?.error?.message || `HTTP ${res.status}` };
        const text = data?.choices?.[0]?.message?.content || '';
        return { ok: true, content: text };
      }
    } catch (err: any) {
      return { ok: false, error: err.message || 'AI request failed' };
    }
  });

  ipcMain.handle('opds:fetch', async (_e, url: string) => {
    try {
      const res = await fetch(url, { headers: { Accept: 'application/atom+xml, application/xml, text/xml' } });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      const xml = await res.text();
      return { ok: true, xml };
    } catch (err: any) {
      return { ok: false, error: err.message || 'OPDS fetch failed' };
    }
  });

  ipcMain.handle('opds:download', async (_e, url: string, title: string, ext = 'epub') => {
    try {
      const res = await fetch(url);
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      const arrayBuf = await res.arrayBuffer();
      const buf = Buffer.from(arrayBuf);
      const bookId = `book_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const destPath = path.join(getBooksDir(), `${bookId}.${ext}`);
      fs.writeFileSync(destPath, buf);
      return {
        ok: true,
        book: {
          id: bookId,
          fileName: title || 'OPDS Book',
          ext,
          fileSize: buf.length,
          data: new Uint8Array(buf),
        },
      };
    } catch (err: any) {
      return { ok: false, error: err.message || 'OPDS download failed' };
    }
  });
}

app.whenReady().then(() => {
  setupMenu();
  setupIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  mcpServer.stop();
  if (process.platform !== 'darwin') app.quit();
});
