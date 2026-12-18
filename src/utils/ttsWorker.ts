import * as ort from 'onnxruntime-web/wasm';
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

export interface WorkerSynthesizePayload {
  id: string;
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
}

type WorkerInMessage =
  | { type: 'init'; wasmBinary: ArrayBuffer; modelBuffer: ArrayBuffer }
  | { type: 'cancelPending' }
  | ({ type: 'synthesize' } & WorkerSynthesizePayload);

let sessionPromise: Promise<ort.InferenceSession> | null = null;

async function handleInit(wasmBinary: ArrayBuffer, modelBuffer: ArrayBuffer): Promise<void> {
  try {
    if (!sessionPromise) {
      if (ort.env?.wasm) {
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.proxy = false;
        ort.env.wasm.wasmPaths = undefined;
        ort.env.wasm.wasmBinary = wasmBinary;
      }
      sessionPromise = ort.InferenceSession.create(new Uint8Array(modelBuffer), {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
      });
    }
    await sessionPromise;
    (self as any).postMessage({ type: 'initResult', ok: true });
  } catch (err: any) {
    sessionPromise = null;
    (self as any).postMessage({
      type: 'initResult',
      ok: false,
      error: err?.message || String(err) || 'Worker init failed',
    });
  }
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

    if (!sessionPromise) {
      (self as any).postMessage({
        type: 'result',
        id: job.id,
        error: 'Worker session not initialized',
      });
      continue;
    }

    activeJobId = job.id;
    const pureStart = performance.now();
    try {
      const session = await sessionPromise;
      const sampleRate = 16000;
      const effectiveSpeed = Math.max(0.4, Math.min(2.0, job.rateMultiplier));
      const baseLength = 1.2;
      const baseNoise = Math.min(0.76, 0.7 * (job.expressiveness ?? 1.0));
      const baseNoiseW = 0.9;

      const sentences = splitSentences(job.text);
      const pcmChunks: Float32Array[] = [];
      let runningMood: SentenceMood = job.prevMood || 'neutral';

      for (let sIdx = 0; sIdx < sentences.length; sIdx++) {
        const sent = sentences[sIdx];
        if (sIdx > 0 && cancelledIds.has(job.id)) break;
        const cueForSent = job.isDialogue || sIdx === 0 ? job.contextCue : undefined;
        const prosody = analyzeSentenceProsody(sent, job.isDialogue, cueForSent, runningMood);
        if (prosody.mood !== 'neutral') runningMood = prosody.mood;

        const tokenIds = phonemizeFanchenBopomofo(sent, prosody.punctuationHint);
        if (tokenIds.length === 0) continue;

        const sentPitch = job.pitchRatio * prosody.pitchScale;
        const lengthScale = (baseLength / (effectiveSpeed * prosody.speedScale)) * sentPitch;
        const noiseScale = Math.max(0.58, Math.min(0.92, baseNoise + prosody.noiseBoost));
        const noiseScaleW = Math.max(0.72, Math.min(1.12, baseNoiseW + prosody.noiseWBoost));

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
        const cleanTrimmedSent = sent.trim();
        const isCommaEnd = /[，、；：,;:]\s*$/.test(cleanTrimmedSent);
        const isExpressiveEnd = /[！？…!?]\s*$/.test(cleanTrimmedSent);
        const tailPauseSec =
          sIdx === sentences.length - 1
            ? isCommaEnd
              ? 0.045
              : isExpressiveEnd
              ? Math.min(0.2, Math.max(0.14, prosody.pauseSec))
              : Math.min(0.14, Math.max(0.1, prosody.pauseSec * 0.75))
            : Math.min(0.2, prosody.pauseSec);
        pcmChunks.push(new Float32Array(Math.floor(sampleRate * tailPauseSec)));
      }

      const wasCancelled = cancelledIds.has(job.id);
      cancelledIds.delete(job.id);
      if (wasCancelled && pcmChunks.length === 0) {
        (self as any).postMessage({ type: 'result', id: job.id, cancelled: true });
        continue;
      }

      const total = pcmChunks.reduce((acc, c) => acc + c.length, 0);
      if (total === 0) {
        (self as any).postMessage({ type: 'result', id: job.id, empty: true });
        continue;
      }

      const merged = new Float32Array(total);
      let off = 0;
      for (const c of pcmChunks) {
        merged.set(c, off);
        off += c.length;
      }
      const wavBuf = encodePcmToWavBuffer(limitPcmSoft(merged), sampleRate);
      const pureMs = Math.round(performance.now() - pureStart);
      (self as any).postMessage({ type: 'result', id: job.id, wavBuffer: wavBuf, pureMs }, [wavBuf]);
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

  if (msg.type === 'init') {
    void handleInit(msg.wasmBinary, msg.modelBuffer);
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
      const firstLowIdx = jobQueue.findIndex((j) => j.priority !== 'high');
      if (firstLowIdx === -1) jobQueue.push(msg);
      else jobQueue.splice(firstLowIdx, 0, msg);
    } else {
      jobQueue.push(msg);
    }
    void processQueue();
  }
};

(self as any).postMessage({ type: 'ready' });
