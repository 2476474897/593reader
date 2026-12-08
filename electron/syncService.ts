import fs from 'fs';
import path from 'path';

export interface SyncConfig {
  provider: 'webdav' | 'icloud' | 'local' | 's3';
  url?: string;
  username?: string;
  password?: string;
  remotePath?: string;
  localFolder?: string;
}

export async function testSyncConnection(config: SyncConfig): Promise<{ ok: boolean; message: string }> {
  try {
    if (config.provider === 'local' || config.provider === 'icloud') {
      const folder = config.localFolder || '';
      if (!folder) return { ok: false, message: 'Please choose a sync folder path.' };
      if (!fs.existsSync(folder)) {
        fs.mkdirSync(folder, { recursive: true });
      }
      fs.accessSync(folder, fs.constants.R_OK | fs.constants.W_OK);
      return { ok: true, message: `Folder accessible: ${folder}` };
    }

    if (config.provider === 'webdav') {
      if (!config.url) return { ok: false, message: 'WebDAV URL is required.' };
      const auth = Buffer.from(`${config.username || ''}:${config.password || ''}`).toString('base64');
      const res = await fetch(config.url, {
        method: 'PROPFIND',
        headers: {
          Authorization: `Basic ${auth}`,
          Depth: '0',
        },
      });
      if (res.ok || res.status === 207) {
        return { ok: true, message: `WebDAV connected (${res.status})` };
      }
      return { ok: false, message: `WebDAV responded with HTTP ${res.status}` };
    }

    return { ok: false, message: 'Provider requires endpoint configuration.' };
  } catch (err: any) {
    return { ok: false, message: err.message || 'Connection failed' };
  }
}

export async function pushLibrarySync(
  config: SyncConfig,
  payload: Record<string, any>
): Promise<{ ok: boolean; message: string; timestamp: string }> {
  const timestamp = new Date().toISOString();
  const dataStr = JSON.stringify({ ...payload, syncedAt: timestamp }, null, 2);

  try {
    if (config.provider === 'local' || config.provider === 'icloud') {
      const folder = config.localFolder;
      if (!folder) throw new Error('Sync folder not configured');
      if (!fs.existsSync(folder)) fs.mkdirSync(folder, { recursive: true });
      const target = path.join(folder, 'reeden-sync.json');
      fs.writeFileSync(target, dataStr, 'utf-8');
      return { ok: true, message: `Synced to ${target}`, timestamp };
    }

    if (config.provider === 'webdav') {
      if (!config.url) throw new Error('WebDAV URL not configured');
      const baseUrl = config.url.replace(/\/+$/, '');
      const remotePath = (config.remotePath || '/reeden-sync.json').replace(/^\/+/, '');
      const targetUrl = `${baseUrl}/${remotePath}`;
      const auth = Buffer.from(`${config.username || ''}:${config.password || ''}`).toString('base64');
      const res = await fetch(targetUrl, {
        method: 'PUT',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: dataStr,
      });
      if (!res.ok && res.status !== 201 && res.status !== 204) {
        throw new Error(`WebDAV PUT failed: HTTP ${res.status}`);
      }
      return { ok: true, message: `Synced to WebDAV (${res.status})`, timestamp };
    }

    throw new Error('Unsupported sync provider');
  } catch (err: any) {
    return { ok: false, message: err.message || 'Sync push failed', timestamp };
  }
}

export async function pullLibrarySync(
  config: SyncConfig
): Promise<{ ok: boolean; data?: Record<string, any>; message: string }> {
  try {
    if (config.provider === 'local' || config.provider === 'icloud') {
      const folder = config.localFolder;
      if (!folder) throw new Error('Sync folder not configured');
      const target = path.join(folder, 'reeden-sync.json');
      if (!fs.existsSync(target)) {
        return { ok: false, message: 'No remote sync file found yet.' };
      }
      const raw = fs.readFileSync(target, 'utf-8');
      return { ok: true, data: JSON.parse(raw), message: 'Pulled from local/iCloud folder.' };
    }

    if (config.provider === 'webdav') {
      if (!config.url) throw new Error('WebDAV URL not configured');
      const baseUrl = config.url.replace(/\/+$/, '');
      const remotePath = (config.remotePath || '/reeden-sync.json').replace(/^\/+/, '');
      const targetUrl = `${baseUrl}/${remotePath}`;
      const auth = Buffer.from(`${config.username || ''}:${config.password || ''}`).toString('base64');
      const res = await fetch(targetUrl, {
        method: 'GET',
        headers: { Authorization: `Basic ${auth}` },
      });
      if (!res.ok) throw new Error(`WebDAV GET failed: HTTP ${res.status}`);
      const data = await res.json();
      return { ok: true, data, message: 'Pulled from WebDAV.' };
    }

    throw new Error('Unsupported sync provider');
  } catch (err: any) {
    return { ok: false, message: err.message || 'Sync pull failed' };
  }
}
