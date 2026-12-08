import { LibraryState } from '../types';

const STATE_KEY = 'reeden_library_state_v2';
const DB_NAME = 'reeden_books_idb';
const STORE_NAME = 'files';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function loadLocalState(): Partial<LibraryState> | null {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveLocalState(state: LibraryState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export async function saveBookBinaryIdb(bookId: string, data: Uint8Array): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(data, bookId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function readBookBinaryIdb(bookId: string): Promise<Uint8Array | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(bookId);
    req.onsuccess = () => resolve(req.result ? new Uint8Array(req.result) : null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteBookBinaryIdb(bookId: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(bookId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function mobileAiChat(params: {
  provider: 'openai' | 'claude';
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
}): Promise<{ ok: boolean; content?: string; error?: string }> {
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
      return { ok: true, content: data?.content?.[0]?.text || '' };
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
      return { ok: true, content: data?.choices?.[0]?.message?.content || '' };
    }
  } catch (err: any) {
    return { ok: false, error: err.message || 'AI request failed' };
  }
}
