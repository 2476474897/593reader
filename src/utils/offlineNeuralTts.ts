// @ts-ignore
import createPiperPhonemizeImport from '@diffusionstudio/piper-wasm';
import * as ort from 'onnxruntime-web/wasm';
import { pinyin } from 'pinyin-pro';
import {
  analyzeSentenceProsody,
  encodePcmToWavBuffer,
  limitPcmSoft,
  phonemizeFanchenBopomofo,
  postProcessSentencePcm,
  SentenceMood,
  splitSentences,
  VoiceDspProfile,
} from './ttsDspShared';

export type { VoiceDspProfile };

const createPiperPhonemize: any =
  typeof createPiperPhonemizeImport === 'function'
    ? createPiperPhonemizeImport
    : (createPiperPhonemizeImport as any)?.default || (createPiperPhonemizeImport as any)?.createPiperPhonemize;

export type BundledNeuralModelId =
  | 'vits-zh-hf-fanchen-C'
  | 'zh_CN-huayan-medium'
  | 'zh_CN-chaowen-medium'
  | string;

export interface NeuralModelMeta {
  id: string;
  name: string;
  desc: string;
  bundled: boolean;
}

export const BUNDLED_NEURAL_MODELS: NeuralModelMeta[] = [
  {
    id: 'vits-zh-hf-fanchen-C',
    name: '凡尘 · 187人多音色中文神经网络模型（独立后台线程零卡顿）',
    desc: '内置 116MB 187位真实中文发音人 VITS 神经网络模型（全部 12 种角色共用单模型，独立线程推理零卡顿、情感韵律增强）',
    bundled: true,
  },
  {
    id: 'zh_CN-huayan-medium',
    name: '华妍 · 普通话真人女声备份模型（22kHz）',
    desc: '内置 60MB VITS 神经网络离线女声模型（可在任意角色下拉中手动选用）',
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

// Main-thread fallback serialized queue + epoch cancellation
let inferenceQueue: Promise<void> = Promise.resolve();
let synthesisEpoch = 0;

function enqueueInference<T>(task: () => Promise<T>): Promise<T> {
  const next = inferenceQueue.then(task, task);
  inferenceQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

// Persistent + In-Memory TTS Audio Cache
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

// Background Web Worker TTS Engine (zero main-thread freeze & zero fetch/import inside Worker!)
let ttsWorkerInstance: Worker | null = null;
let workerFailed = false;
let workerJobSeq = 0;
let workerReadyPromise: Promise<Worker> | null = null;
let resolveWorkerReady: ((w: Worker) => void) | null = null;
let rejectWorkerReady: ((err: Error) => void) | null = null;
let workerInitPromise: Promise<void> | null = null;
let resolveWorkerInit: (() => void) | null = null;
let rejectWorkerInit: ((err: Error) => void) | null = null;
let workerSessionReady = false;

export function isNeuralModelReady(): boolean {
  return workerSessionReady || sessionCache.has('vits-zh-hf-fanchen-C');
}

const workerPendingJobs = new Map<
  string,
  { resolve: (blob: Blob | null) => void; reject: (err: Error) => void }
>();

function canUseTtsWorker(): boolean {
  // Electron file:// protocol cannot spawn module Workers cleanly without preload, so use main-thread fallback there
  return !workerFailed && typeof Worker !== 'undefined' && window.location.protocol !== 'file:';
}

function failAndTerminateWorker(reason: string): void {
  const err = new Error(reason);
  workerFailed = true;
  workerSessionReady = false;
  if (ttsWorkerInstance) {
    try {
      ttsWorkerInstance.terminate();
    } catch {
      // ignore terminate error
    }
    ttsWorkerInstance = null;
  }
  workerReadyPromise = null;
  workerInitPromise = null;

  if (rejectWorkerReady) {
    const rej = rejectWorkerReady;
    resolveWorkerReady = null;
    rejectWorkerReady = null;
    rej(err);
  }
  if (rejectWorkerInit) {
    const rej = rejectWorkerInit;
    resolveWorkerInit = null;
    rejectWorkerInit = null;
    rej(err);
  }
  for (const [id, pending] of workerPendingJobs.entries()) {
    workerPendingJobs.delete(id);
    pending.reject(err);
  }
}

function ensureTtsWorkerReady(): Promise<Worker> {
  if (!canUseTtsWorker()) return Promise.reject(new Error('TTS worker unavailable'));
  if (workerReadyPromise) return workerReadyPromise;

  workerReadyPromise = new Promise<Worker>((resolve, reject) => {
    let settled = false;
    const startupTimer = window.setTimeout(() => {
      failAndTerminateWorker('TTS worker startup timeout');
    }, 3000);

    resolveWorkerReady = (w: Worker) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(startupTimer);
      resolveWorkerReady = null;
      rejectWorkerReady = null;
      resolve(w);
    };
    rejectWorkerReady = (err: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(startupTimer);
      resolveWorkerReady = null;
      rejectWorkerReady = null;
      reject(err);
    };

    try {
      const w = new Worker(new URL('./ttsWorker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (ev: MessageEvent<any>) => {
        const data = ev.data;
        if (!data) return;

        if (data.type === 'ready') {
          resolveWorkerReady?.(w);
          return;
        }

        if (data.type === 'initResult') {
          if (data.ok) {
            workerSessionReady = true;
            const res = resolveWorkerInit;
            resolveWorkerInit = null;
            rejectWorkerInit = null;
            res?.();
          } else {
            failAndTerminateWorker(data.error || 'TTS worker init failed');
          }
          return;
        }

        if (data.type !== 'result') return;
        const pending = workerPendingJobs.get(data.id);
        if (!pending) return;
        workerPendingJobs.delete(data.id);

        if (data.cancelled) {
          pending.resolve(null);
        } else if (data.empty) {
          pending.resolve(new Blob([], { type: 'audio/wav' }));
        } else if (data.error) {
          pending.reject(new Error(data.error));
        } else if (data.wavBuffer) {
          pending.resolve(new Blob([data.wavBuffer], { type: 'audio/wav' }));
        } else {
          pending.resolve(null);
        }
      };
      w.onerror = (ev) => {
        failAndTerminateWorker((ev as any)?.message || 'TTS worker failed');
      };
      w.onmessageerror = () => {
        failAndTerminateWorker('TTS worker message error');
      };
      ttsWorkerInstance = w;
    } catch (err: any) {
      failAndTerminateWorker(err?.message || 'Failed to construct TTS worker');
    }
  });

  return workerReadyPromise;
}

function ensureTtsWorkerInitialized(): Promise<void> {
  if (!canUseTtsWorker()) return Promise.reject(new Error('TTS worker unavailable'));
  if (workerInitPromise) return workerInitPromise;

  workerInitPromise = (async () => {
    const worker = await ensureTtsWorkerReady();
    const [wasmBinary, modelBuffer] = await Promise.all([
      fetchLocalAssetBuffer('ort-wasm-simd-threaded.wasm'),
      fetchLocalAssetBuffer('vits-zh-hf-fanchen-C.onnx'),
    ]);
    if (!canUseTtsWorker() || ttsWorkerInstance !== worker) {
      throw new Error('TTS worker terminated during asset load');
    }

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const initTimer = window.setTimeout(() => {
        failAndTerminateWorker('TTS worker init timeout');
      }, 30000);

      resolveWorkerInit = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(initTimer);
        resolveWorkerInit = null;
        rejectWorkerInit = null;
        resolve();
      };
      rejectWorkerInit = (err: Error) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(initTimer);
        resolveWorkerInit = null;
        rejectWorkerInit = null;
        reject(err);
      };

      try {
        worker.postMessage(
          { type: 'init', wasmBinary, modelBuffer },
          [wasmBinary, modelBuffer]
        );
      } catch (err: any) {
        failAndTerminateWorker(err?.message || 'Failed to post init buffers to TTS worker');
      }
    });
  })().catch((err) => {
    workerInitPromise = null;
    throw err;
  });

  return workerInitPromise;
}

async function runInTtsWorker(params: {
  text: string;
  speakerId: number;
  rateMultiplier: number;
  pitchRatio: number;
  expressiveness: number;
  dspProfile: VoiceDspProfile;
  isDialogue: boolean;
  contextCue?: string;
  prevMood?: SentenceMood;
  priority: 'high' | 'low';
}): Promise<Blob | null> {
  await ensureTtsWorkerInitialized();
  const worker = ttsWorkerInstance;
  if (!worker || !canUseTtsWorker()) {
    throw new Error('TTS worker unavailable');
  }

  const id = `job_${++workerJobSeq}`;
  const timeoutMs = params.priority === 'low' ? 90000 : 35000;
  return new Promise((resolve, reject) => {
    let settled = false;
    const jobTimer = window.setTimeout(() => {
      if (settled) return;
      if (params.priority === 'low') {
        settled = true;
        workerPendingJobs.delete(id);
        reject(new Error('TTS worker prefetch timeout'));
      } else {
        failAndTerminateWorker('TTS worker synthesis timeout');
      }
    }, timeoutMs);

    workerPendingJobs.set(id, {
      resolve: (blob) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(jobTimer);
        resolve(blob);
      },
      reject: (err) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(jobTimer);
        reject(err);
      },
    });

    try {
      worker.postMessage({
        type: 'synthesize',
        id,
        ...params,
      });
    } catch (err: any) {
      if (!settled) {
        settled = true;
        window.clearTimeout(jobTimer);
        workerPendingJobs.delete(id);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    }
  });
}

/** Immediately drop queued background pre-synthesis jobs so "从此听" / "试听" starts instantaneously */
export function cancelPendingTtsSynthesis(): void {
  synthesisEpoch += 1;
  const worker = ttsWorkerInstance;
  if (worker) {
    worker.postMessage({ type: 'cancelPending' });
  }
}

// Cached Blob URLs for piper_phonemize assets (used only when Huayan or custom espeak model is selected)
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
      if (id === 'vits-zh-hf-fanchen-C') {
        if (canUseTtsWorker()) {
          await ensureTtsWorkerInitialized().catch(() => {});
        }
        continue;
      }
      await getOrLoadNeuralSession(id);
      if (id === 'zh_CN-huayan-medium') {
        void getCachedPiperAssetUrls();
      }
    } catch {
      // ignore prewarm failure
    }
  }
}

let mainWasmBinaryPromise: Promise<ArrayBuffer> | null = null;
function getMainWasmBinary(): Promise<ArrayBuffer> {
  if (!mainWasmBinaryPromise) {
    mainWasmBinaryPromise = fetchLocalAssetBuffer('ort-wasm-simd-threaded.wasm').catch((err) => {
      mainWasmBinaryPromise = null;
      throw err;
    });
  }
  return mainWasmBinaryPromise;
}

async function getOrLoadNeuralSession(requestedModelId: string): Promise<LoadedSession> {
  const modelId = requestedModelId === 'zh_CN-chaowen-medium' ? 'vits-zh-hf-fanchen-C' : requestedModelId;

  if (sessionCache.has(modelId)) {
    return sessionCache.get(modelId)!;
  }
  const loader = (async (): Promise<LoadedSession> => {
    const wasmBuf = await getMainWasmBinary();
    if (ort.env?.wasm) {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      ort.env.wasm.wasmPaths = undefined;
      ort.env.wasm.wasmBinary = wasmBuf;
    }

    if (modelId === 'vits-zh-hf-fanchen-C') {
      const modelBuf = await fetchLocalAssetBuffer('vits-zh-hf-fanchen-C.onnx');
      const session = await ort.InferenceSession.create(new Uint8Array(modelBuf), {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
      });
      return {
        kind: 'fanchen',
        config: {
          audio: { sample_rate: 16000 },
          inference: { noise_scale: 0.68, length_scale: 1.2, noise_w: 0.82 },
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

    const session = await ort.InferenceSession.create(new Uint8Array(modelBuf), {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all',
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
    return await runWithUrls(getBaseAssetUrl('piper_phonemize.wasm'), getBaseAssetUrl('piper_phonemize.data'));
  }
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
  contextCue?: string;
  prevMood?: SentenceMood;
  priority?: 'high' | 'low';
}): Promise<Blob> {
  const normalizedModelId =
    params.modelId === 'zh_CN-chaowen-medium' ? 'vits-zh-hf-fanchen-C' : params.modelId;
  const effectiveSpeed = Math.max(0.4, Math.min(2.0, params.rateMultiplier));
  const cleanInput = params.text.trim();
  const segProsody = analyzeSentenceProsody(
    cleanInput,
    params.isDialogue,
    params.contextCue,
    params.prevMood
  );
  const cacheKey = [
    'v3',
    normalizedModelId,
    params.speakerId ?? 0,
    params.pitchRatio.toFixed(3),
    effectiveSpeed.toFixed(2),
    params.dspProfile || 'none',
    params.isDialogue ? 'd' : 'n',
    segProsody.mood,
    Math.round(segProsody.intensity * 4),
    cleanInput,
  ].join('|');

  const memHit = getMemCachedAudio(cacheKey);
  if (memHit) return memHit;

  const idbHit = await getIdbCachedAudio(cacheKey);
  if (idbHit) {
    setMemCachedAudio(cacheKey, idbHit);
    return idbHit;
  }

  // Primary Path: Offload Fanchen-187 inference completely to background Web Worker (0ms UI block!)
  if (normalizedModelId === 'vits-zh-hf-fanchen-C' && canUseTtsWorker()) {
    try {
      const workerBlob = await runInTtsWorker({
        text: cleanInput,
        speakerId: params.speakerId ?? 60,
        rateMultiplier: effectiveSpeed,
        pitchRatio: params.pitchRatio,
        expressiveness: params.expressiveness ?? 1.0,
        dspProfile: params.dspProfile || 'none',
        isDialogue: Boolean(params.isDialogue),
        contextCue: params.contextCue,
        prevMood: params.prevMood,
        priority: params.priority || 'high',
      });
      if (workerBlob && workerBlob.size > 44) {
        setMemCachedAudio(cacheKey, workerBlob);
        void setIdbCachedAudio(cacheKey, workerBlob);
        return workerBlob;
      }
      if (workerBlob === null) {
        // Cancelled by a newer high-priority request
        return new Blob([], { type: 'audio/wav' });
      }
    } catch {
      // Fall through cleanly to main-thread inference if worker fails
    }
  }

  // Main-thread fallback (Electron file:// or Huayan/custom model) with yield between sentences
  const myEpoch = synthesisEpoch;
  const { kind, config, session } = await getOrLoadNeuralSession(normalizedModelId);
  const sampleRate: number = config.audio?.sample_rate || (kind === 'fanchen' ? 16000 : 22050);
  const sentences = splitSentences(cleanInput);
  const pcmChunks: Float32Array[] = [];
  let runningMood: SentenceMood = params.prevMood || 'neutral';

  if (kind === 'fanchen') {
    const sid = params.speakerId ?? 60;
    const baseLength = 1.2;
    const baseNoise = Math.min(0.76, 0.7 * (params.expressiveness ?? 1.0));
    const baseNoiseW = 0.85;

    for (let sIdx = 0; sIdx < sentences.length; sIdx++) {
      const sent = sentences[sIdx];
      if (params.priority === 'low' && myEpoch !== synthesisEpoch) {
        return new Blob([], { type: 'audio/wav' });
      }
      const cueForSent = params.isDialogue || sIdx === 0 ? params.contextCue : undefined;
      const prosody = analyzeSentenceProsody(sent, params.isDialogue, cueForSent, runningMood);
      if (prosody.mood !== 'neutral') runningMood = prosody.mood;

      const tokenIds = phonemizeFanchenBopomofo(sent, prosody.punctuationHint);
      if (tokenIds.length === 0) continue;

      const sentPitch = params.pitchRatio * prosody.pitchScale;
      const lengthScale = (baseLength / (effectiveSpeed * prosody.speedScale)) * sentPitch;
      const noiseScale = Math.max(0.58, Math.min(0.92, baseNoise + prosody.noiseBoost));
      const noiseScaleW = Math.max(0.72, Math.min(1.06, baseNoiseW + prosody.noiseWBoost));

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
      pcmChunks.push(
        postProcessSentencePcm(rawPcm, sampleRate, sentPitch, params.dspProfile || 'none', prosody)
      );
      const isCommaEnd = /[，、；：,;:]\s*$/.test(sent.trim());
      const tailPauseSec =
        sIdx === sentences.length - 1
          ? isCommaEnd
            ? 0.02
            : Math.min(0.06, prosody.pauseSec)
          : prosody.pauseSec;
      pcmChunks.push(new Float32Array(Math.floor(sampleRate * tailPauseSec)));
      await new Promise((r) => window.setTimeout(r, 0));
    }
  } else {
    const espeakVoice: string = config.espeak?.voice || 'cmn';
    const baseNoiseCfg: number = config.inference?.noise_scale ?? 0.667;
    const baseLengthCfg: number = (config.inference?.length_scale ?? 1.0) * 1.14;
    const baseNoiseWCfg: number = config.inference?.noise_w ?? 0.8;
    const isPinyinModel = config.phoneme_type === 'pinyin';

    const baseNoise = isPinyinModel
      ? Math.min(0.68, baseNoiseCfg * (params.expressiveness ?? 1.0))
      : Math.min(0.7, baseNoiseCfg * (params.expressiveness ?? 1.02));
    const baseNoiseW = isPinyinModel ? Math.min(0.55, baseNoiseWCfg * 0.95) : Math.min(0.8, baseNoiseWCfg * 0.96);

    for (let sIdx = 0; sIdx < sentences.length; sIdx++) {
      const sent = sentences[sIdx];
      if (params.priority === 'low' && myEpoch !== synthesisEpoch) {
        return new Blob([], { type: 'audio/wav' });
      }
      const phonemeIds =
        isPinyinModel && config.phoneme_id_map
          ? phonemizePinyin(sent, config.phoneme_id_map)
          : await phonemizeEspeak(sent, espeakVoice === 'zh' ? 'cmn' : espeakVoice);
      if (!phonemeIds || phonemeIds.length === 0) continue;

      const cueForSent = params.isDialogue || sIdx === 0 ? params.contextCue : undefined;
      const prosody = analyzeSentenceProsody(sent, params.isDialogue, cueForSent, runningMood);
      if (prosody.mood !== 'neutral') runningMood = prosody.mood;

      const sentPitch = params.pitchRatio * prosody.pitchScale;
      const lengthScale = (baseLengthCfg / (effectiveSpeed * prosody.speedScale)) * sentPitch;
      const noiseScale = Math.min(0.9, baseNoise + prosody.noiseBoost * 0.85);
      const noiseW = Math.min(1.0, baseNoiseW + prosody.noiseWBoost * 0.85);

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
      pcmChunks.push(
        postProcessSentencePcm(rawPcm, sampleRate, sentPitch, params.dspProfile || 'none', prosody)
      );
      const isCommaEnd = /[，、；：,;:]\s*$/.test(sent.trim());
      const tailPauseSec =
        sIdx === sentences.length - 1
          ? isCommaEnd
            ? 0.02
            : Math.min(0.06, prosody.pauseSec)
          : prosody.pauseSec;
      pcmChunks.push(new Float32Array(Math.floor(sampleRate * tailPauseSec)));
      await new Promise((r) => window.setTimeout(r, 0));
    }
  }

  const total = pcmChunks.reduce((acc, c) => acc + c.length, 0);
  if (total === 0) return new Blob([], { type: 'audio/wav' });
  const merged = new Float32Array(total);
  let off = 0;
  for (const c of pcmChunks) {
    merged.set(c, off);
    off += c.length;
  }
  const wavBlob = new Blob([encodePcmToWavBuffer(limitPcmSoft(merged), sampleRate)], { type: 'audio/wav' });
  setMemCachedAudio(cacheKey, wavBlob);
  void setIdbCachedAudio(cacheKey, wavBlob);
  return wavBlob;
}

// Singleton Audio element + AudioContext fallback unlocked synchronously during iOS/Android user tap gesture
let sharedAudio: HTMLAudioElement | null = null;
let sharedAudioCtx: AudioContext | null = null;
let activeAudioCancel: (() => void) | null = null;
const SILENT_WAV =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function getOrCreateAudioContext(): AudioContext | null {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function unlockAudioOnUserGesture(): void {
  try {
    if (!sharedAudio) {
      sharedAudio = new Audio();
      sharedAudio.setAttribute('playsinline', 'true');
    }
    sharedAudio.muted = false;
    sharedAudio.volume = 1;
    if (sharedAudio.paused) {
      sharedAudio.src = SILENT_WAV;
      sharedAudio.play().catch(() => {});
    }
  } catch {
    // ignore
  }
  try {
    const ctx = getOrCreateAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  } catch {
    // ignore
  }
}

export function stopSharedAudio(): void {
  if (activeAudioCancel) {
    const cancel = activeAudioCancel;
    activeAudioCancel = null;
    cancel();
  }
  if (sharedAudio) {
    try {
      sharedAudio.onended = null;
      sharedAudio.onerror = null;
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
}

export function playBlobWithSharedAudio(blob: Blob): Promise<void> {
  if (!blob || blob.size <= 44) return Promise.resolve();

  if (activeAudioCancel) {
    const prevCancel = activeAudioCancel;
    activeAudioCancel = null;
    prevCancel();
  }

  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    let settled = false;
    let cancelled = false;
    let ctxSource: AudioBufferSourceNode | null = null;

    if (!sharedAudio) {
      sharedAudio = new Audio();
      sharedAudio.setAttribute('playsinline', 'true');
    }
    const audio = sharedAudio;
    audio.muted = false;
    audio.volume = 1;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (activeAudioCancel === cancelPlayback) {
        activeAudioCancel = null;
      }
      if (audio.onended === finish) audio.onended = null;
      if (audio.onerror === finish) audio.onerror = null;
      if (ctxSource) {
        ctxSource.onended = null;
        ctxSource = null;
      }
      URL.revokeObjectURL(url);
      resolve();
    };

    const cancelPlayback = () => {
      cancelled = true;
      try {
        audio.onended = null;
        audio.onerror = null;
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // ignore
      }
      if (ctxSource) {
        try {
          ctxSource.onended = null;
          ctxSource.stop();
        } catch {
          // ignore
        }
      }
      finish();
    };

    activeAudioCancel = cancelPlayback;
    audio.onended = finish;
    audio.onerror = finish;
    audio.src = url;
    audio.play().catch(async () => {
      if (cancelled || settled) return;
      audio.onended = null;
      audio.onerror = null;
      try {
        const ctx = getOrCreateAudioContext();
        if (ctx) {
          if (ctx.state === 'suspended') {
            await ctx.resume().catch(() => {});
          }
          const arrayBuf = await blob.arrayBuffer();
          const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0));
          if (cancelled || settled) return;
          const src = ctx.createBufferSource();
          src.buffer = audioBuf;
          src.connect(ctx.destination);
          ctxSource = src;
          src.onended = finish;
          src.start(0);
          return;
        }
      } catch {
        // fallback failed
      }
      finish();
    });
  });
}
