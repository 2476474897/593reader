// @ts-ignore
import createPiperPhonemizeImport from '@diffusionstudio/piper-wasm';
import * as ort from 'onnxruntime-web/wasm';
import { pinyin } from 'pinyin-pro';

const createPiperPhonemize: any =
  typeof createPiperPhonemizeImport === 'function'
    ? createPiperPhonemizeImport
    : (createPiperPhonemizeImport as any)?.default || (createPiperPhonemizeImport as any)?.createPiperPhonemize;

export type BundledNeuralModelId =
  | 'zh_CN-chaowen-medium'
  | 'zh_CN-huayan-medium'
  | 'zh_CN-xiao_ya-medium'
  | string;

export interface NeuralModelMeta {
  id: string;
  name: string;
  desc: string;
  bundled: boolean;
}

export const BUNDLED_NEURAL_MODELS: NeuralModelMeta[] = [
  {
    id: 'zh_CN-chaowen-medium',
    name: '朝文 · 普通话真人男声模型（抗颤音稳定版）',
    desc: '内置 60MB VITS 神经网络离线男声模型（覆盖男声旁白、青年男声、大叔、少年、老爷爷）',
    bundled: true,
  },
  {
    id: 'zh_CN-huayan-medium',
    name: '华妍 · 普通话真人女声与童声模型（高清清晰版）',
    desc: '内置 60MB VITS 神经网络离线女声模型（覆盖女声旁白、温柔女主、御姐、妇女、老婆婆、甜美少女/萝莉、可爱小孩）',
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
  config: any;
  session: ort.InferenceSession;
}

const sessionCache = new Map<string, Promise<LoadedSession>>();

async function getOrLoadNeuralSession(modelId: string): Promise<LoadedSession> {
  if (sessionCache.has(modelId)) {
    return sessionCache.get(modelId)!;
  }
  const loader = (async () => {
    if (ort.env?.wasm) {
      ort.env.wasm.numThreads =
        typeof SharedArrayBuffer !== 'undefined' && window.crossOriginIsolated
          ? Math.min(4, navigator.hardwareConcurrency || 1)
          : 1;
      ort.env.wasm.wasmPaths = new URL('./piper-wasm/', window.location.href).toString();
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
    return { config, session };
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

/** Exact Pinyin Initial + Final + Tone tokenizer for Piper `phoneme_type: "pinyin"` models (chaowen & xiao_ya) */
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
      if (phonemeIdMap[item.origin]) {
        pushToken(item.origin);
      }
      continue;
    }

    const init = item.initial || '';
    let fin = (item.final || '').replace(/[0-5]$/, '').replace(/ü/g, 'v');
    if (fin === 've' && !phonemeIdMap['ve'] && phonemeIdMap['ue']) fin = 'ue';
    const tone = String(item.num === 0 ? 5 : item.num);

    if (init && phonemeIdMap[init]) {
      pushToken(init);
    } else {
      ids.push(zeroInitId, padId);
    }

    if (fin && phonemeIdMap[fin]) {
      pushToken(fin);
    }

    if (phonemeIdMap[tone]) {
      pushToken(tone);
    }
  }

  ids.push(eosId);
  return ids;
}

async function phonemizeEspeak(text: string, espeakVoice: string): Promise<number[]> {
  const input = JSON.stringify([{ text: text.trim() }]);
  const piperWasm = getBaseAssetUrl('piper_phonemize.wasm');
  const piperData = getBaseAssetUrl('piper_phonemize.data');

  return new Promise<number[]>(async (resolve, reject) => {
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
          if (url.endsWith('.wasm')) return piperWasm;
          if (url.endsWith('.data')) return piperData;
          return url;
        },
      });
      mod.callMain(['-l', espeakVoice || 'cmn', '--input', input, '--espeak_data', '/espeak-ng-data']);
    } catch (err) {
      reject(err);
    }
  });
}

/** High-quality 4-point Catmull-Rom cubic interpolation pitch resampler (eliminates linear aliasing & flutter) */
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

/** Gentle peak normalization to -1dB for clean, consistent listening volume */
function normalizePcm(pcm: Float32Array): Float32Array {
  let peak = 0;
  for (let i = 0; i < pcm.length; i++) {
    const a = Math.abs(pcm[i]);
    if (a > peak) peak = a;
  }
  if (peak > 0.01 && peak < 0.85) {
    const gain = Math.min(2.2, 0.88 / peak);
    for (let i = 0; i < pcm.length; i++) {
      pcm[i] = Math.max(-1, Math.min(1, pcm[i] * gain));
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
    if ((cur + s).length > 110 && cur) {
      chunks.push(cur);
      cur = s;
    } else {
      cur += s;
    }
  }
  if (cur.trim()) chunks.push(cur.trim());
  return chunks;
}

export async function synthesizeOfflineNeuralWav(params: {
  text: string;
  modelId: BundledNeuralModelId;
  rateMultiplier: number;
  pitchRatio: number;
  expressiveness?: number;
}): Promise<Blob> {
  const { config, session } = await getOrLoadNeuralSession(params.modelId);
  const sampleRate: number = config.audio?.sample_rate || 22050;
  const espeakVoice: string = config.espeak?.voice || 'cmn';
  const baseNoise: number = config.inference?.noise_scale ?? 0.667;
  const baseLength: number = config.inference?.length_scale ?? 1.0;
  const baseNoiseW: number = config.inference?.noise_w ?? 0.8;

  // Stabilized VITS inference parameters: low noise_scale & noise_w eliminate tremolo/vibrato completely!
  const isPinyinModel = config.phoneme_type === 'pinyin';
  const effectiveSpeed = Math.max(0.55, Math.min(2.0, params.rateMultiplier));
  const lengthScale = (baseLength / effectiveSpeed) * params.pitchRatio;
  const noiseScale = isPinyinModel
    ? Math.min(0.32, baseNoise * (params.expressiveness ?? 0.62))
    : Math.min(0.45, baseNoise * (params.expressiveness ?? 0.65));
  const noiseW = isPinyinModel ? Math.min(0.24, baseNoiseW * 0.72) : Math.min(0.42, baseNoiseW * 0.55);

  const sentences = splitSentences(params.text);
  const pcmChunks: Float32Array[] = [];

  for (const sent of sentences) {
    const phonemeIds =
      isPinyinModel && config.phoneme_id_map
        ? phonemizePinyin(sent, config.phoneme_id_map)
        : await phonemizeEspeak(sent, espeakVoice === 'zh' ? 'cmn' : espeakVoice);
    if (!phonemeIds || phonemeIds.length === 0) continue;

    const bigIds = BigInt64Array.from(phonemeIds.map((n) => BigInt(n)));
    const feeds: Record<string, ort.Tensor> = {
      input: new ort.Tensor('int64', bigIds, [1, bigIds.length]),
      input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(bigIds.length)]), [1]),
      scales: new ort.Tensor('float32', new Float32Array([noiseScale, lengthScale, noiseW]), [3]),
    };

    if (config.speaker_id_map && Object.keys(config.speaker_id_map).length > 0) {
      feeds.sid = new ort.Tensor('int64', BigInt64Array.from([0n]), [1]);
    }

    const out = await session.run(feeds);
    const rawPcm = out.output.data as Float32Array;
    const shifted = resamplePitchCubic(rawPcm, params.pitchRatio);
    pcmChunks.push(shifted);
    // Small 120ms breath pause between sentences
    pcmChunks.push(new Float32Array(Math.floor(sampleRate * 0.12)));
  }

  const total = pcmChunks.reduce((acc, c) => acc + c.length, 0);
  const merged = new Float32Array(total);
  let off = 0;
  for (const c of pcmChunks) {
    merged.set(c, off);
    off += c.length;
  }
  return pcmToWavBlob(normalizePcm(merged), sampleRate);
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
