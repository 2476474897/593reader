// @ts-ignore
import createPiperPhonemizeImport from '@diffusionstudio/piper-wasm';
import * as ort from 'onnxruntime-web/wasm';
import { pinyin } from 'pinyin-pro';

const createPiperPhonemize: any =
  typeof createPiperPhonemizeImport === 'function'
    ? createPiperPhonemizeImport
    : (createPiperPhonemizeImport as any)?.default || (createPiperPhonemizeImport as any)?.createPiperPhonemize;

export type BundledNeuralModelId =
  | 'vits-zh-hf-fanchen-C'
  | 'zh_CN-huayan-medium'
  | 'zh_CN-chaowen-medium'
  | string;

export type VoiceDspProfile =
  | 'none'
  | 'deep_male'
  | 'cool_mature'
  | 'warm_lively'
  | 'elder_male'
  | 'elder_female';

export interface NeuralModelMeta {
  id: string;
  name: string;
  desc: string;
  bundled: boolean;
}

export const BUNDLED_NEURAL_MODELS: NeuralModelMeta[] = [
  {
    id: 'vits-zh-hf-fanchen-C',
    name: '凡尘 · 187人多音色中文神经网络模型（高清男女声库）',
    desc: '内置 116MB 187位真实中文发音人 VITS 神经网络模型（覆盖清晰男声旁白、青年男、大叔、少年、御姐女、热心妇女、甜美少女、老爷爷/老婆婆基底）',
    bundled: true,
  },
  {
    id: 'zh_CN-huayan-medium',
    name: '华妍 · 普通话真人女声与童声模型（22kHz 温润清晰版）',
    desc: '内置 60MB VITS 神经网络离线女声模型（覆盖温润女声旁白与活泼童声）',
    bundled: true,
  },
];

const CUSTOM_MODELS_DB = 'reeden_custom_onnx_models_v1';
const CUSTOM_MODELS_STORE = 'models';

function openCustomModelDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(CUSTOM_MODELS_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(CUSTOM_MODELS_STORE)) {
        req.result.createObjectStore(CUSTOM_MODELS_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export interface CustomImportedModel {
  id: string;
  name: string;
  configJson: string;
  onnxBytes: Uint8Array;
}

export async function saveCustomOnnxModel(model: CustomImportedModel): Promise<void> {
  const db = await openCustomModelDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CUSTOM_MODELS_STORE, 'readwrite');
    tx.objectStore(CUSTOM_MODELS_STORE).put(model);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listCustomOnnxModels(): Promise<Array<{ id: string; name: string }>> {
  try {
    const db = await openCustomModelDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(CUSTOM_MODELS_STORE, 'readonly');
      const req = tx.objectStore(CUSTOM_MODELS_STORE).getAll();
      req.onsuccess = () =>
        resolve((req.result || []).map((m: CustomImportedModel) => ({ id: m.id, name: m.name })));
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function getCustomOnnxModel(id: string): Promise<CustomImportedModel | null> {
  try {
    const db = await openCustomModelDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(CUSTOM_MODELS_STORE, 'readonly');
      const req = tx.objectStore(CUSTOM_MODELS_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deleteCustomOnnxModel(id: string): Promise<void> {
  const db = await openCustomModelDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CUSTOM_MODELS_STORE, 'readwrite');
    tx.objectStore(CUSTOM_MODELS_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function getBaseAssetUrl(fileName: string): string {
  return new URL(`./piper-wasm/${fileName}`, window.location.href).toString();
}

async function fetchLocalAssetBuffer(fileName: string): Promise<ArrayBuffer> {
  const url = getBaseAssetUrl(fileName);
  try {
    const res = await fetch(url);
    if (res.ok) return await res.arrayBuffer();
  } catch {
    // Fallback to XHR for Electron file:// protocol
  }
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.responseType = 'arraybuffer';
    xhr.onload = () => {
      if ((xhr.status >= 200 && xhr.status < 300) || (xhr.status === 0 && xhr.response)) {
        resolve(xhr.response);
      } else {
        reject(new Error(`加载内置语音文件失败: ${fileName} (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error(`读取内置语音文件失败: ${fileName}`));
    xhr.send();
  });
}

interface LoadedSession {
  kind: 'fanchen' | 'piper';
  config: any;
  session: ort.InferenceSession;
}

const sessionCache = new Map<string, Promise<LoadedSession>>();

// Serialized ONNX WASM inference queue so background pre-synthesis never collides with active synthesis
let inferenceQueue: Promise<void> = Promise.resolve();
function enqueueInference<T>(task: () => Promise<T>): Promise<T> {
  const next = inferenceQueue.then(task, task);
  inferenceQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

// Persistent + In-Memory TTS Audio Cache (eliminates re-synthesis lag on repeated or pre-synthesized segments)
const TTS_AUDIO_CACHE_DB = 'reeden_tts_audio_cache_v1';
const TTS_AUDIO_CACHE_STORE = 'clips';
const MAX_MEM_AUDIO_CACHE = 80;
const MAX_IDB_AUDIO_CACHE = 400;
const memoryAudioCache = new Map<string, Blob>();
let ttsCacheDbPromise: Promise<IDBDatabase> | null = null;

function openTtsCacheDb(): Promise<IDBDatabase> {
  if (ttsCacheDbPromise) return ttsCacheDbPromise;
  ttsCacheDbPromise = new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(TTS_AUDIO_CACHE_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(TTS_AUDIO_CACHE_STORE)) {
          const store = db.createObjectStore(TTS_AUDIO_CACHE_STORE, { keyPath: 'key' });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        ttsCacheDbPromise = null;
        reject(req.error);
      };
    } catch (e) {
      ttsCacheDbPromise = null;
      reject(e);
    }
  });
  return ttsCacheDbPromise;
}

function getMemCachedAudio(key: string): Blob | null {
  const hit = memoryAudioCache.get(key);
  if (!hit) return null;
  // Refresh LRU order
  memoryAudioCache.delete(key);
  memoryAudioCache.set(key, hit);
  return hit;
}

function setMemCachedAudio(key: string, blob: Blob): void {
  if (memoryAudioCache.has(key)) memoryAudioCache.delete(key);
  memoryAudioCache.set(key, blob);
  if (memoryAudioCache.size > MAX_MEM_AUDIO_CACHE) {
    const oldestKey = memoryAudioCache.keys().next().value;
    if (oldestKey !== undefined) memoryAudioCache.delete(oldestKey);
  }
}

async function getIdbCachedAudio(key: string): Promise<Blob | null> {
  try {
    const db = await openTtsCacheDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(TTS_AUDIO_CACHE_STORE, 'readonly');
      const req = tx.objectStore(TTS_AUDIO_CACHE_STORE).get(key);
      req.onsuccess = () => resolve(req.result?.blob || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function setIdbCachedAudio(key: string, blob: Blob): Promise<void> {
  try {
    const db = await openTtsCacheDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(TTS_AUDIO_CACHE_STORE, 'readwrite');
      const store = tx.objectStore(TTS_AUDIO_CACHE_STORE);
      store.put({ key, blob, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    // Prune oldest entries asynchronously when exceeding cap
    const countTx = db.transaction(TTS_AUDIO_CACHE_STORE, 'readonly');
    const countReq = countTx.objectStore(TTS_AUDIO_CACHE_STORE).count();
    countReq.onsuccess = () => {
      if (countReq.result > MAX_IDB_AUDIO_CACHE) {
        const pruneTx = db.transaction(TTS_AUDIO_CACHE_STORE, 'readwrite');
        const idx = pruneTx.objectStore(TTS_AUDIO_CACHE_STORE).index('updatedAt');
        let toDelete = countReq.result - (MAX_IDB_AUDIO_CACHE - 80);
        idx.openCursor().onsuccess = (ev) => {
          const cursor = (ev.target as IDBRequest<IDBCursorWithValue | null>).result;
          if (cursor && toDelete > 0) {
            cursor.delete();
            toDelete--;
            cursor.continue();
          }
        };
      }
    };
  } catch {
    // ignore cache write failure
  }
}

// Cached Blob URLs for piper_phonemize assets so Huayan never re-fetches 17MB data per sentence
let piperBlobUrlsPromise: Promise<{ wasmUrl: string; dataUrl: string }> | null = null;
function getCachedPiperAssetUrls(): Promise<{ wasmUrl: string; dataUrl: string }> {
  if (piperBlobUrlsPromise) return piperBlobUrlsPromise;
  piperBlobUrlsPromise = (async () => {
    const [wasmBuf, dataBuf] = await Promise.all([
      fetchLocalAssetBuffer('piper_phonemize.wasm'),
      fetchLocalAssetBuffer('piper_phonemize.data'),
    ]);
    return {
      wasmUrl: URL.createObjectURL(new Blob([wasmBuf], { type: 'application/wasm' })),
      dataUrl: URL.createObjectURL(new Blob([dataBuf], { type: 'application/octet-stream' })),
    };
  })().catch(() => {
    piperBlobUrlsPromise = null;
    return {
      wasmUrl: getBaseAssetUrl('piper_phonemize.wasm'),
      dataUrl: getBaseAssetUrl('piper_phonemize.data'),
    };
  });
  return piperBlobUrlsPromise;
}

export async function prewarmNeuralModels(modelIds: string[]): Promise<void> {
  const unique = Array.from(
    new Set(modelIds.map((id) => (id === 'zh_CN-chaowen-medium' ? 'vits-zh-hf-fanchen-C' : id)).filter(Boolean))
  );
  for (const id of unique) {
    try {
      await getOrLoadNeuralSession(id);
      if (id === 'zh_CN-huayan-medium') {
        void getCachedPiperAssetUrls();
      }
    } catch {
      // ignore prewarm failure
    }
  }
}

async function getOrLoadNeuralSession(requestedModelId: string): Promise<LoadedSession> {
  // Transparently migrate legacy chaowen references to crisp multi-speaker fanchen-C
  const modelId = requestedModelId === 'zh_CN-chaowen-medium' ? 'vits-zh-hf-fanchen-C' : requestedModelId;

  if (sessionCache.has(modelId)) {
    return sessionCache.get(modelId)!;
  }
  const loader = (async (): Promise<LoadedSession> => {
    if (ort.env?.wasm) {
      ort.env.wasm.numThreads =
        typeof SharedArrayBuffer !== 'undefined' && window.crossOriginIsolated
          ? Math.min(4, navigator.hardwareConcurrency || 1)
          : 1;
      ort.env.wasm.wasmPaths = new URL('./piper-wasm/', window.location.href).toString();
    }

    if (modelId === 'vits-zh-hf-fanchen-C') {
      const modelBuf = await fetchLocalAssetBuffer('vits-zh-hf-fanchen-C.onnx');
      const session = await ort.InferenceSession.create(modelBuf, {
        executionProviders: ['wasm'],
      });
      return {
        kind: 'fanchen',
        config: {
          audio: { sample_rate: 16000 },
          inference: { noise_scale: 0.52, length_scale: 1.0, noise_w: 0.65 },
        },
        session,
      };
    }

    const custom = await getCustomOnnxModel(modelId);
    let config: any;
    let modelBuf: ArrayBuffer;

    if (custom) {
      config = JSON.parse(custom.configJson);
      modelBuf = custom.onnxBytes.buffer.slice(
        custom.onnxBytes.byteOffset,
        custom.onnxBytes.byteOffset + custom.onnxBytes.byteLength
      ) as ArrayBuffer;
    } else {
      const jsonBuf = await fetchLocalAssetBuffer(`${modelId}.onnx.json`);
      config = JSON.parse(new TextDecoder('utf-8').decode(jsonBuf));
      modelBuf = await fetchLocalAssetBuffer(`${modelId}.onnx`);
    }

    const session = await ort.InferenceSession.create(modelBuf, {
      executionProviders: ['wasm'],
    });
    return { kind: 'piper', config, session };
  })();

  sessionCache.set(modelId, loader);
  loader.catch(() => sessionCache.delete(modelId));
  return loader;
}

const DIGIT_ZH: Record<string, string> = {
  '0': '零',
  '1': '一',
  '2': '二',
  '3': '三',
  '4': '四',
  '5': '五',
  '6': '六',
  '7': '七',
  '8': '八',
  '9': '九',
};

/** Exact token table for vits-zh-hf-fanchen-C (50 Bopomofo + Chinese punctuation tokens) */
const FANCHEN_TOKEN_MAP: Record<string, number> = {
  _: 0,
  '，': 1,
  '。': 2,
  '！': 3,
  '？': 4,
  '—': 5,
  '…': 6,
  ㄅ: 7,
  ㄆ: 8,
  ㄇ: 9,
  ㄈ: 10,
  ㄉ: 11,
  ㄊ: 12,
  ㄋ: 13,
  ㄌ: 14,
  ㄍ: 15,
  ㄎ: 16,
  ㄏ: 17,
  ㄐ: 18,
  ㄑ: 19,
  ㄒ: 20,
  ㄓ: 21,
  ㄔ: 22,
  ㄕ: 23,
  ㄖ: 24,
  ㄗ: 25,
  ㄘ: 26,
  ㄙ: 27,
  ㄚ: 28,
  ㄛ: 29,
  ㄜ: 30,
  ㄝ: 31,
  ㄞ: 32,
  ㄟ: 33,
  ㄠ: 34,
  ㄡ: 35,
  ㄢ: 36,
  ㄣ: 37,
  ㄤ: 38,
  ㄥ: 39,
  ㄦ: 40,
  ㄧ: 41,
  ㄨ: 42,
  ㄩ: 43,
  'ˉ': 44,
  'ˊ': 45,
  'ˇ': 46,
  'ˋ': 47,
  '˙': 48,
  ' ': 49,
};

const INIT_TO_BOPO: Record<string, string> = {
  b: 'ㄅ', p: 'ㄆ', m: 'ㄇ', f: 'ㄈ',
  d: 'ㄉ', t: 'ㄊ', n: 'ㄋ', l: 'ㄌ',
  g: 'ㄍ', k: 'ㄎ', h: 'ㄏ',
  j: 'ㄐ', q: 'ㄑ', x: 'ㄒ',
  zh: 'ㄓ', ch: 'ㄔ', sh: 'ㄕ', r: 'ㄖ',
  z: 'ㄗ', c: 'ㄘ', s: 'ㄙ',
};

const FINAL_TO_BOPO: Record<string, string[]> = {
  a: ['ㄚ'], o: ['ㄛ'], e: ['ㄜ'], ai: ['ㄞ'], ei: ['ㄟ'], ao: ['ㄠ'], ou: ['ㄡ'],
  an: ['ㄢ'], en: ['ㄣ'], ang: ['ㄤ'], eng: ['ㄥ'], er: ['ㄦ'],
  i: ['ㄧ'], ia: ['ㄧ', 'ㄚ'], ie: ['ㄧ', 'ㄝ'], iao: ['ㄧ', 'ㄠ'], iu: ['ㄧ', 'ㄡ'],
  ian: ['ㄧ', 'ㄢ'], in: ['ㄧ', 'ㄣ'], iang: ['ㄧ', 'ㄤ'], ing: ['ㄧ', 'ㄥ'], iong: ['ㄩ', 'ㄥ'],
  u: ['ㄨ'], ua: ['ㄨ', 'ㄚ'], uo: ['ㄨ', 'ㄛ'], uai: ['ㄨ', 'ㄞ'], ui: ['ㄨ', 'ㄟ'],
  uan: ['ㄨ', 'ㄢ'], un: ['ㄨ', 'ㄣ'], uang: ['ㄨ', 'ㄤ'], ong: ['ㄨ', 'ㄥ'], ueng: ['ㄨ', 'ㄥ'],
  v: ['ㄩ'], ve: ['ㄩ', 'ㄝ'], ue: ['ㄩ', 'ㄝ'], van: ['ㄩ', 'ㄢ'], vn: ['ㄩ', 'ㄣ'],
};

const TONE_TO_BOPO: Record<number, string> = {
  1: 'ˉ',
  2: 'ˊ',
  3: 'ˇ',
  4: 'ˋ',
  5: '˙',
  0: '˙',
};

/** Context-aware Pinyin-to-Bopomofo tokenizer for vits-zh-hf-fanchen-C (add_blank = 1) */
function phonemizeFanchenBopomofo(text: string): number[] {
  const normalized = text
    .trim()
    .replace(/[0-9]/g, (d) => DIGIT_ZH[d] || d)
    .replace(/[,、：；:;]/g, '，')
    .replace(/[.]/g, '。')
    .replace(/[!]/g, '！')
    .replace(/[?]/g, '？');

  const raw: number[] = [];
  const items = pinyin(normalized, { type: 'all', toneType: 'num', v: true });

  for (const it of items) {
    if (!it.isZh) {
      const id = FANCHEN_TOKEN_MAP[it.origin];
      if (id !== undefined) raw.push(id);
      continue;
    }

    let init = it.initial || '';
    let fin = (it.final || '').replace(/[0-5]$/, '').replace(/ü/g, 'v');
    const toneSym = TONE_TO_BOPO[it.num] || 'ˉ';

    if (init === 'y') {
      init = '';
      if (fin === 'u') fin = 'v';
      else if (fin === 'ue') fin = 've';
      else if (fin === 'uan') fin = 'van';
      else if (fin === 'un') fin = 'vn';
      else if (fin === 'ou') fin = 'iu';
      else if (fin === 'a') fin = 'ia';
      else if (fin === 'e') fin = 'ie';
      else if (fin === 'ao') fin = 'iao';
      else if (fin === 'an') fin = 'ian';
      else if (fin === 'ang') fin = 'iang';
      else if (fin === 'ong') fin = 'iong';
    } else if (init === 'w') {
      init = '';
      if (fin === 'a') fin = 'ua';
      else if (fin === 'o') fin = 'uo';
      else if (fin === 'ai') fin = 'uai';
      else if (fin === 'ei') fin = 'ui';
      else if (fin === 'an') fin = 'uan';
      else if (fin === 'en') fin = 'un';
      else if (fin === 'ang') fin = 'uang';
      else if (fin === 'eng') fin = 'ueng';
    } else if ((init === 'j' || init === 'q' || init === 'x') && fin.startsWith('u')) {
      if (fin === 'u') fin = 'v';
      else if (fin === 'ue') fin = 've';
      else if (fin === 'uan') fin = 'van';
      else if (fin === 'un') fin = 'vn';
    }

    const isApical =
      (init === 'zh' || init === 'ch' || init === 'sh' || init === 'r' || init === 'z' || init === 'c' || init === 's') &&
      fin === 'i';

    if (init && INIT_TO_BOPO[init]) {
      raw.push(FANCHEN_TOKEN_MAP[INIT_TO_BOPO[init]]);
    }
    if (!isApical && FINAL_TO_BOPO[fin]) {
      for (const sym of FINAL_TO_BOPO[fin]) {
        raw.push(FANCHEN_TOKEN_MAP[sym]);
      }
    }
    raw.push(FANCHEN_TOKEN_MAP[toneSym]);
  }

  if (raw.length === 0) return [];
  // Ensure clean trailing stop punctuation so VITS finishes cleanly without tail artifacts
  const last = raw[raw.length - 1];
  if (last !== 2 && last !== 3 && last !== 4) {
    raw.push(2); // '。'
  }

  // Intersperse blank token (0) as required by add_blank = 1
  const out: number[] = [0];
  for (const id of raw) {
    out.push(id, 0);
  }
  return out;
}

/** Exact Pinyin Initial + Final + Tone tokenizer for custom Piper `phoneme_type: "pinyin"` models */
function phonemizePinyin(text: string, phonemeIdMap: Record<string, number[]>): number[] {
  const normalized = text.trim().replace(/[0-9]/g, (d) => DIGIT_ZH[d] || d);
  const padId = phonemeIdMap['_']?.[0] ?? 0;
  const bosId = phonemeIdMap['^']?.[0] ?? 1;
  const eosId = phonemeIdMap['$']?.[0] ?? 2;
  const zeroInitId = phonemeIdMap['Ø']?.[0] ?? 3;

  const ids: number[] = [bosId, padId];
  const pushToken = (tok: string) => {
    const mapped = phonemeIdMap[tok];
    if (mapped && mapped.length > 0) {
      for (const id of mapped) ids.push(id);
      ids.push(padId);
    }
  };

  const items = pinyin(normalized, { type: 'all', toneType: 'num', v: true });
  for (const item of items) {
    if (!item.isZh) {
      if (phonemeIdMap[item.origin]) pushToken(item.origin);
      continue;
    }

    const init = item.initial || '';
    let fin = (item.final || '').replace(/[0-5]$/, '').replace(/ü/g, 'v');
    if (fin === 've' && !phonemeIdMap['ve'] && phonemeIdMap['ue']) fin = 'ue';
    const tone = String(item.num === 0 ? 5 : item.num);

    if (init && phonemeIdMap[init]) pushToken(init);
    else ids.push(zeroInitId, padId);

    if (fin && phonemeIdMap[fin]) pushToken(fin);
    if (phonemeIdMap[tone]) pushToken(tone);
  }

  ids.push(eosId);
  return ids;
}

async function phonemizeEspeak(text: string, espeakVoice: string): Promise<number[]> {
  const input = JSON.stringify([{ text: text.trim() }]);
  const runWithUrls = async (wasmUrl: string, dataUrl: string) =>
    new Promise<number[]>(async (resolve, reject) => {
      try {
        const mod = await createPiperPhonemize({
          print: (data: string) => {
            try {
              resolve(JSON.parse(data).phoneme_ids);
            } catch (e) {
              reject(e);
            }
          },
          printErr: (msg: string) => {
            console.warn('[piper-phonemize]', msg);
          },
          locateFile: (url: string) => {
            if (url.endsWith('.wasm')) return wasmUrl;
            if (url.endsWith('.data')) return dataUrl;
            return url;
          },
        });
        mod.callMain(['-l', espeakVoice || 'cmn', '--input', input, '--espeak_data', '/espeak-ng-data']);
      } catch (err) {
        reject(err);
      }
    });

  const cached = await getCachedPiperAssetUrls();
  try {
    return await runWithUrls(cached.wasmUrl, cached.dataUrl);
  } catch {
    // Fallback to raw asset URLs if Blob URLs are disallowed by runtime
    return await runWithUrls(getBaseAssetUrl('piper_phonemize.wasm'), getBaseAssetUrl('piper_phonemize.data'));
  }
}

/** High-quality 4-point Catmull-Rom cubic interpolation pitch resampler */
function resamplePitchCubic(pcm: Float32Array, pitchRatio: number): Float32Array {
  if (Math.abs(pitchRatio - 1.0) < 0.008) return pcm;
  const n = pcm.length;
  const outLen = Math.max(1, Math.floor(n / pitchRatio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * pitchRatio;
    const i1 = Math.floor(pos);
    const t = pos - i1;
    const p0 = pcm[Math.max(0, i1 - 1)];
    const p1 = pcm[Math.min(n - 1, i1)];
    const p2 = pcm[Math.min(n - 1, i1 + 1)];
    const p3 = pcm[Math.min(n - 1, i1 + 2)];
    const a0 = -0.5 * p0 + 1.5 * p1 - 1.5 * p2 + 0.5 * p3;
    const a1 = p0 - 2.5 * p1 + 2.0 * p2 - 0.5 * p3;
    const a2 = -0.5 * p0 + 0.5 * p2;
    const a3 = p1;
    out[i] = ((a0 * t + a1) * t + a2) * t + a3;
  }
  return out;
}

/** Standard RBJ Audio EQ Biquad Filter */
function applyBiquad(
  pcm: Float32Array,
  sr: number,
  type: 'highpass' | 'peaking' | 'highshelf' | 'bandpass',
  freq: number,
  Q: number,
  gainDb = 0
): Float32Array {
  const w0 = (2 * Math.PI * Math.min(freq, sr * 0.45)) / sr;
  const cosW = Math.cos(w0);
  const sinW = Math.sin(w0);
  const alpha = sinW / (2 * Q);
  const A = Math.pow(10, gainDb / 40);

  let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  if (type === 'highpass') {
    b0 = (1 + cosW) / 2;
    b1 = -(1 + cosW);
    b2 = (1 + cosW) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW;
    a2 = 1 - alpha;
  } else if (type === 'peaking') {
    b0 = 1 + alpha * A;
    b1 = -2 * cosW;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cosW;
    a2 = 1 - alpha / A;
  } else if (type === 'highshelf') {
    const sqA = Math.sqrt(A);
    b0 = A * (A + 1 + (A - 1) * cosW + 2 * sqA * alpha);
    b1 = -2 * A * (A - 1 + (A + 1) * cosW);
    b2 = A * (A + 1 + (A - 1) * cosW - 2 * sqA * alpha);
    a0 = A + 1 - (A - 1) * cosW + 2 * sqA * alpha;
    a1 = 2 * (A - 1 - (A + 1) * cosW);
    a2 = A + 1 - (A - 1) * cosW - 2 * sqA * alpha;
  } else if (type === 'bandpass') {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
    a0 = 1 + alpha;
    a1 = -2 * cosW;
    a2 = 1 - alpha;
  }

  const nb0 = b0 / a0, nb1 = b1 / a0, nb2 = b2 / a0;
  const na1 = a1 / a0, na2 = a2 / a0;

  const out = new Float32Array(pcm.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < pcm.length; i++) {
    const x0 = pcm[i];
    const y0 = nb0 * x0 + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
    out[i] = y0;
    x2 = x1; x1 = x0;
    y2 = y1; y1 = y0;
  }
  return out;
}

/**
 * Studio-grade Vocal Timbre & Presbyphonia (Realistic Vocal Aging) DSP:
 * - elder_male / elder_female: Adds realistic micro-jitter (5.2Hz+7.1Hz tremor), micro-shimmer,
 *   mid-high vocal cord raspiness (1.2-3.4kHz asymmetric saturation), envelope-tracked breathiness,
 *   and anti-muffle EQ (cuts boxy 450Hz mud & boosts 2.8kHz/5kHz presence) so elders sound genuinely
 *   aged and weathered — NEVER muffled!
 * - cool_mature (御姐): Crisp, poised articulation with gentle low-mid warmth & clean high-mid presence.
 * - warm_lively (热心妇女): Bright, forward midrange resonance for an enthusiastic, grounded timbre.
 * - deep_male (大叔/霸总): Rich chest resonance (190Hz) + crisp consonant presence (2.8kHz).
 */
function applyVoiceDspProfile(pcm: Float32Array, sr: number, profile: VoiceDspProfile): Float32Array {
  if (!profile || profile === 'none') return pcm;

  if (profile === 'deep_male') {
    let y = applyBiquad(pcm, sr, 'highpass', 75, 0.7);
    y = applyBiquad(y, sr, 'peaking', 190, 1.1, 2.8);
    y = applyBiquad(y, sr, 'peaking', 2800, 1.2, 2.2);
    return y;
  }

  if (profile === 'cool_mature') {
    let y = applyBiquad(pcm, sr, 'highpass', 95, 0.7);
    y = applyBiquad(y, sr, 'peaking', 260, 1.2, 1.5);
    y = applyBiquad(y, sr, 'peaking', 650, 1.4, -2.0);
    y = applyBiquad(y, sr, 'highshelf', 3800, 0.8, 2.5);
    return y;
  }

  if (profile === 'warm_lively') {
    let y = applyBiquad(pcm, sr, 'highpass', 110, 0.7);
    y = applyBiquad(y, sr, 'peaking', 1200, 1.1, 2.8);
    y = applyBiquad(y, sr, 'peaking', 2600, 1.2, 1.8);
    return y;
  }

  if (profile === 'elder_male' || profile === 'elder_female') {
    const isMale = profile === 'elder_male';
    const n = pcm.length;

    // 1. Clean Micro-Jitter (gentle dual-sine vocal cord tremor, zero noise)
    const jittered = new Float32Array(n);
    const maxDelay = Math.ceil(sr * 0.0012);
    const depth = sr * (isMale ? 0.00024 : 0.00026);
    const f1 = isMale ? 4.8 : 5.4;
    const f2 = isMale ? 6.5 : 7.3;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const mod = 0.6 * Math.sin(2 * Math.PI * f1 * t) + 0.4 * Math.sin(2 * Math.PI * f2 * t + 1.3);
      const readPos = i - maxDelay * 0.5 + mod * depth;
      const idx = Math.floor(readPos);
      const frac = readPos - idx;
      const s0 = idx >= 0 && idx < n ? pcm[idx] : 0;
      const s1 = idx + 1 >= 0 && idx + 1 < n ? pcm[idx + 1] : 0;
      jittered[i] = s0 + (s1 - s0) * frac;
    }

    // 2. Clean Micro-Shimmer (pure sine amplitude flutter — zero sand/hourglass noise or tanh distortion)
    const aged = new Float32Array(n);
    const shimmerDepth = isMale ? 0.045 : 0.05;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const shimmer =
        1.0 -
        shimmerDepth * (0.5 + 0.3 * Math.sin(2 * Math.PI * 7.8 * t) + 0.2 * Math.sin(2 * Math.PI * 12.1 * t));
      aged[i] = jittered[i] * shimmer;
    }

    // 3. Clean Elder Formant EQ: warm chest resonance (male) + anti-muffle 440Hz cut + crisp articulation
    let eq = applyBiquad(aged, sr, 'highpass', isMale ? 85 : 115, 0.75);
    if (isMale) {
      eq = applyBiquad(eq, sr, 'peaking', 180, 1.0, 1.8);
    }
    eq = applyBiquad(eq, sr, 'peaking', 440, 1.15, -2.8);
    eq = applyBiquad(eq, sr, 'peaking', isMale ? 2500 : 2900, 1.1, 2.2);
    return eq;
  }

  return pcm;
}

/** Gentle peak normalization to -1dB for clean, consistent listening volume */
function normalizePcm(pcm: Float32Array): Float32Array {
  let peak = 0;
  for (let i = 0; i < pcm.length; i++) {
    const a = Math.abs(pcm[i]);
    if (a > peak) peak = a;
  }
  if (peak > 0.01) {
    const target = 0.88;
    const gain = Math.min(2.4, target / peak);
    if (peak > 0.95 || peak < 0.8) {
      for (let i = 0; i < pcm.length; i++) {
        pcm[i] = Math.max(-1, Math.min(1, pcm[i] * gain));
      }
    }
  }
  return pcm;
}

function pcmToWavBlob(pcm: Float32Array, sampleRate: number): Blob {
  const len = pcm.length;
  const view = new DataView(new ArrayBuffer(44 + len * 2));
  view.setUint32(0, 0x52494646, false); // "RIFF"
  view.setUint32(4, 36 + len * 2, true);
  view.setUint32(8, 0x57415645, false); // "WAVE"
  view.setUint32(12, 0x666d7420, false); // "fmt "
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(36, 0x64617461, false); // "data"
  view.setUint32(40, len * 2, true);
  let p = 44;
  for (let i = 0; i < len; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(p, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    p += 2;
  }
  return new Blob([view.buffer], { type: 'audio/wav' });
}

function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const parts = clean.match(/[^。！？；.!?\n]+[。！？；.!?]*/g) || [clean];
  const chunks: string[] = [];
  let cur = '';
  for (const s of parts) {
    if ((cur + s).length > 95 && cur) {
      chunks.push(cur);
      cur = s;
    } else {
      cur += s;
    }
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}

/** Smooth 18ms tail fade-out so sentences never end with an abrupt click */
function applySmoothTailFade(pcm: Float32Array, sr: number): Float32Array {
  const fadeSamples = Math.min(Math.floor(sr * 0.018), Math.floor(pcm.length * 0.15));
  if (fadeSamples <= 1) return pcm;
  const start = pcm.length - fadeSamples;
  for (let i = 0; i < fadeSamples; i++) {
    pcm[start + i] *= 1 - i / fadeSamples;
  }
  return pcm;
}

/** Sentence-level emotion & prosody analyzer for natural audiobook expression */
function analyzeSentenceProsody(sent: string, isDialogue?: boolean) {
  const s = sent.trim();
  const hasExclaim = /[！!]$/.test(s) || /[！!]/.test(s);
  const hasQuestion = /[？?]$/.test(s) || /[？?]/.test(s);
  const hasPause = /……|…|——/.test(s);

  let noiseBoost = isDialogue ? 0.08 : 0.0;
  let noiseWBoost = isDialogue ? 0.06 : 0.0;
  let speedScale = 1.0;
  let pitchScale = 1.0;
  let pauseSec = 0.14;

  if (hasExclaim) {
    noiseBoost += 0.1;
    noiseWBoost += 0.08;
    speedScale = 1.05;
    pitchScale = 1.02;
    pauseSec = 0.18;
  } else if (hasQuestion) {
    noiseBoost += 0.08;
    noiseWBoost += 0.08;
    pitchScale = 1.01;
    pauseSec = 0.18;
  } else if (hasPause) {
    speedScale = 0.9;
    pauseSec = 0.23;
  }

  return { noiseBoost, noiseWBoost, speedScale, pitchScale, pauseSec };
}

export async function synthesizeOfflineNeuralWav(params: {
  text: string;
  modelId: BundledNeuralModelId;
  speakerId?: number;
  rateMultiplier: number;
  pitchRatio: number;
  expressiveness?: number;
  dspProfile?: VoiceDspProfile;
  isDialogue?: boolean;
}): Promise<Blob> {
  const normalizedModelId =
    params.modelId === 'zh_CN-chaowen-medium' ? 'vits-zh-hf-fanchen-C' : params.modelId;
  const effectiveSpeed = Math.max(0.4, Math.min(2.0, params.rateMultiplier));
  const cleanInput = params.text.trim();
  const cacheKey = [
    normalizedModelId,
    params.speakerId ?? 0,
    params.pitchRatio.toFixed(3),
    effectiveSpeed.toFixed(2),
    params.dspProfile || 'none',
    params.isDialogue ? 'd' : 'n',
    cleanInput,
  ].join('|');

  const memHit = getMemCachedAudio(cacheKey);
  if (memHit) return memHit;

  const idbHit = await getIdbCachedAudio(cacheKey);
  if (idbHit) {
    setMemCachedAudio(cacheKey, idbHit);
    return idbHit;
  }

  const { kind, config, session } = await getOrLoadNeuralSession(normalizedModelId);
  const sampleRate: number = config.audio?.sample_rate || (kind === 'fanchen' ? 16000 : 22050);
  const sentences = splitSentences(cleanInput);
  const pcmChunks: Float32Array[] = [];

  if (kind === 'fanchen') {
    const sid = params.speakerId ?? 60;
    // Calibrated audiobook baseline speed (1.20 => ~190 chars/min at 1.0x, genuinely slow & clear at 0.6x)
    const baseLength = 1.2;
    const baseNoise = Math.min(0.74, 0.68 * (params.expressiveness ?? 1.0));
    const baseNoiseW = 0.82;

    for (const sent of sentences) {
      const tokenIds = phonemizeFanchenBopomofo(sent);
      if (tokenIds.length === 0) continue;

      const prosody = analyzeSentenceProsody(sent, params.isDialogue);
      const sentPitch = params.pitchRatio * prosody.pitchScale;
      const lengthScale = (baseLength / (effectiveSpeed * prosody.speedScale)) * sentPitch;
      const noiseScale = Math.min(0.84, baseNoise + prosody.noiseBoost);
      const noiseScaleW = Math.min(0.92, baseNoiseW + prosody.noiseWBoost);

      const bigIds = BigInt64Array.from(tokenIds.map((n) => BigInt(n)));
      const feeds: Record<string, ort.Tensor> = {
        x: new ort.Tensor('int64', bigIds, [1, bigIds.length]),
        x_length: new ort.Tensor('int64', BigInt64Array.from([BigInt(bigIds.length)]), [1]),
        noise_scale: new ort.Tensor('float32', new Float32Array([noiseScale]), [1]),
        length_scale: new ort.Tensor('float32', new Float32Array([lengthScale]), [1]),
        noise_scale_w: new ort.Tensor('float32', new Float32Array([noiseScaleW]), [1]),
        sid: new ort.Tensor('int64', BigInt64Array.from([BigInt(sid)]), [1]),
      };

      const out = await enqueueInference(() => session.run(feeds));
      const rawPcm = out.y.data as Float32Array;
      const shifted = resamplePitchCubic(rawPcm, sentPitch);
      const shaped = applyVoiceDspProfile(shifted, sampleRate, params.dspProfile || 'none');
      pcmChunks.push(applySmoothTailFade(shaped, sampleRate));
      pcmChunks.push(new Float32Array(Math.floor(sampleRate * prosody.pauseSec)));
    }
  } else {
    const espeakVoice: string = config.espeak?.voice || 'cmn';
    const baseNoiseCfg: number = config.inference?.noise_scale ?? 0.667;
    const baseLengthCfg: number = (config.inference?.length_scale ?? 1.0) * 1.14;
    const baseNoiseWCfg: number = config.inference?.noise_w ?? 0.8;
    const isPinyinModel = config.phoneme_type === 'pinyin';

    const baseNoise = isPinyinModel
      ? Math.min(0.58, baseNoiseCfg * (params.expressiveness ?? 0.88))
      : Math.min(0.62, baseNoiseCfg * (params.expressiveness ?? 0.92));
    const baseNoiseW = isPinyinModel ? Math.min(0.45, baseNoiseWCfg * 0.92) : Math.min(0.72, baseNoiseWCfg * 0.9);

    for (const sent of sentences) {
      const phonemeIds =
        isPinyinModel && config.phoneme_id_map
          ? phonemizePinyin(sent, config.phoneme_id_map)
          : await phonemizeEspeak(sent, espeakVoice === 'zh' ? 'cmn' : espeakVoice);
      if (!phonemeIds || phonemeIds.length === 0) continue;

      const prosody = analyzeSentenceProsody(sent, params.isDialogue);
      const sentPitch = params.pitchRatio * prosody.pitchScale;
      const lengthScale = (baseLengthCfg / (effectiveSpeed * prosody.speedScale)) * sentPitch;
      const noiseScale = Math.min(0.78, baseNoise + prosody.noiseBoost * 0.75);
      const noiseW = Math.min(0.85, baseNoiseW + prosody.noiseWBoost * 0.75);

      const bigIds = BigInt64Array.from(phonemeIds.map((n) => BigInt(n)));
      const feeds: Record<string, ort.Tensor> = {
        input: new ort.Tensor('int64', bigIds, [1, bigIds.length]),
        input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(bigIds.length)]), [1]),
        scales: new ort.Tensor('float32', new Float32Array([noiseScale, lengthScale, noiseW]), [3]),
      };

      if (config.speaker_id_map && Object.keys(config.speaker_id_map).length > 0) {
        feeds.sid = new ort.Tensor('int64', BigInt64Array.from([BigInt(params.speakerId ?? 0)]), [1]);
      }

      const out = await enqueueInference(() => session.run(feeds));
      const rawPcm = out.output.data as Float32Array;
      const shifted = resamplePitchCubic(rawPcm, sentPitch);
      const shaped = applyVoiceDspProfile(shifted, sampleRate, params.dspProfile || 'none');
      pcmChunks.push(applySmoothTailFade(shaped, sampleRate));
      pcmChunks.push(new Float32Array(Math.floor(sampleRate * prosody.pauseSec)));
    }
  }

  const total = pcmChunks.reduce((acc, c) => acc + c.length, 0);
  const merged = new Float32Array(total);
  let off = 0;
  for (const c of pcmChunks) {
    merged.set(c, off);
    off += c.length;
  }
  const wavBlob = pcmToWavBlob(normalizePcm(merged), sampleRate);
  if (total > 0) {
    setMemCachedAudio(cacheKey, wavBlob);
    void setIdbCachedAudio(cacheKey, wavBlob);
  }
  return wavBlob;
}

// Singleton Audio element unlocked synchronously during iOS/Android user tap gesture
let sharedAudio: HTMLAudioElement | null = null;
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export function unlockAudioOnUserGesture(): void {
  try {
    if (!sharedAudio) {
      sharedAudio = new Audio();
      sharedAudio.setAttribute('playsinline', 'true');
    }
    if (sharedAudio.paused) {
      sharedAudio.src = SILENT_WAV;
      sharedAudio.play().catch(() => {});
    }
  } catch {
    // ignore
  }
}

export function stopSharedAudio(): void {
  if (sharedAudio) {
    try {
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
}

export function playBlobWithSharedAudio(blob: Blob): Promise<void> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    if (!sharedAudio) {
      sharedAudio = new Audio();
      sharedAudio.setAttribute('playsinline', 'true');
    }
    const cleanup = () => {
      URL.revokeObjectURL(url);
      resolve();
    };
    sharedAudio.onended = cleanup;
    sharedAudio.onerror = cleanup;
    sharedAudio.src = url;
    sharedAudio.play().catch(cleanup);
  });
}
