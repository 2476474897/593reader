import * as ort from 'onnxruntime-web/wasm';
import {
  analyzeSentenceProsody,
  encodePcmToWavBuffer,
  normalizePcm,
  phonemizeFanchenBopomofo,
  postProcessSentencePcm,
  splitSentences,
  VoiceDspProfile,
} from './ttsDspShared';

export interface WorkerSynthesizePayload {
  id: string;
  wasmBaseUrl: string;
  text: string;
  speakerId: number;
  rateMultiplier: number;
  pitchRatio: number;
  expressiveness: number;
  dspProfile: VoiceDspProfile;
  isDialogue: boolean;
  priority: 'high' | 'low';
}

type WorkerInMessage =
  | { type: 'prewarm'; wasmBaseUrl: string }
  | { type: 'cancelPending' }
  | ({ type: 'synthesize' } & WorkerSynthesizePayload);

let sessionPromise: Promise<ort.InferenceSession> | null = null;
let configuredWasmBase = '';

function getFanchenSession(wasmBaseUrl: string): Promise<ort.InferenceSession> {
  if (sessionPromise) return sessionPromise;
  configuredWasmBase = wasmBaseUrl;
  sessionPromise = (async () => {
    if (ort.env?.wasm) {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmPaths = configuredWasmBase;
    }
    const res = await fetch(`${configuredWasmBase}vits-zh-hf-fanchen-C.onnx`);
    if (!res.ok) throw new Error(`Worker failed to load ONNX (${res.status})`);
    const buf = await res.arrayBuffer();
    return await ort.InferenceSession.create(buf, {
      executionProviders: ['wasm'],
    });
  })();
  sessionPromise.catch(() => {
    sessionPromise = null;
  });
  return sessionPromise;
}

const jobQueue: WorkerSynthesizePayload[] = [];
const cancelledIds = new Set<string>();
let activeJobId: string | null = null;
let processing = false;

async function processQueue() {
  if (processing) return;
  processing = true;
  while (jobQueue.length > 0) {
    const job = jobQueue.shift()!;
    if (cancelledIds.has(job.id)) {
      cancelledIds.delete(job.id);
      (self as any).postMessage({ type: 'result', id: job.id, cancelled: true });
      continue;
    }

    activeJobId = job.id;
    try {
      const session = await getFanchenSession(job.wasmBaseUrl);
      const sampleRate = 16000;
      const effectiveSpeed = Math.max(0.4, Math.min(2.0, job.rateMultiplier));
      const baseLength = 1.2;
      const baseNoise = Math.min(0.76, 0.7 * (job.expressiveness ?? 1.0));
      const baseNoiseW = 0.85;

      const sentences = splitSentences(job.text);
      const pcmChunks: Float32Array[] = [];

      for (const sent of sentences) {
        if (cancelledIds.has(job.id)) break;
        const tokenIds = phonemizeFanchenBopomofo(sent);
        if (tokenIds.length === 0) continue;

        const prosody = analyzeSentenceProsody(sent, job.isDialogue);
        const sentPitch = job.pitchRatio * prosody.pitchScale;
        const lengthScale = (baseLength / (effectiveSpeed * prosody.speedScale)) * sentPitch;
        const noiseScale = Math.min(0.88, baseNoise + prosody.noiseBoost);
        const noiseScaleW = Math.min(0.95, baseNoiseW + prosody.noiseWBoost);

        const bigIds = BigInt64Array.from(tokenIds.map((n) => BigInt(n)));
        const feeds: Record<string, ort.Tensor> = {
          x: new ort.Tensor('int64', bigIds, [1, bigIds.length]),
          x_length: new ort.Tensor('int64', BigInt64Array.from([BigInt(bigIds.length)]), [1]),
          noise_scale: new ort.Tensor('float32', new Float32Array([noiseScale]), [1]),
          length_scale: new ort.Tensor('float32', new Float32Array([lengthScale]), [1]),
          noise_scale_w: new ort.Tensor('float32', new Float32Array([noiseScaleW]), [1]),
          sid: new ort.Tensor('int64', BigInt64Array.from([BigInt(job.speakerId)]), [1]),
        };

        const out = await session.run(feeds);
        const rawPcm = out.y.data as Float32Array;
        pcmChunks.push(
          postProcessSentencePcm(rawPcm, sampleRate, sentPitch, job.dspProfile || 'none', prosody)
        );
        pcmChunks.push(new Float32Array(Math.floor(sampleRate * prosody.pauseSec)));
      }

      if (cancelledIds.has(job.id)) {
        cancelledIds.delete(job.id);
        (self as any).postMessage({ type: 'result', id: job.id, cancelled: true });
        continue;
      }

      const total = pcmChunks.reduce((acc, c) => acc + c.length, 0);
      const merged = new Float32Array(total);
      let off = 0;
      for (const c of pcmChunks) {
        merged.set(c, off);
        off += c.length;
      }
      const wavBuf = encodePcmToWavBuffer(normalizePcm(merged), sampleRate);
      (self as any).postMessage({ type: 'result', id: job.id, wavBuffer: wavBuf }, [wavBuf]);
    } catch (err: any) {
      (self as any).postMessage({
        type: 'result',
        id: job.id,
        error: err?.message || 'Worker synthesis error',
      });
    } finally {
      activeJobId = null;
    }
  }
  processing = false;
}

self.onmessage = (ev: MessageEvent<WorkerInMessage>) => {
  const msg = ev.data;
  if (!msg) return;

  if (msg.type === 'prewarm') {
    void getFanchenSession(msg.wasmBaseUrl).catch(() => {});
    return;
  }

  if (msg.type === 'cancelPending') {
    // Abort any queued jobs and signal active job to stop cleanly between sentences
    if (activeJobId) cancelledIds.add(activeJobId);
    while (jobQueue.length > 0) {
      const dropped = jobQueue.shift()!;
      (self as any).postMessage({ type: 'result', id: dropped.id, cancelled: true });
    }
    return;
  }

  if (msg.type === 'synthesize') {
    if (msg.priority === 'high') {
      jobQueue.unshift(msg);
    } else {
      jobQueue.push(msg);
    }
    void processQueue();
  }
};
