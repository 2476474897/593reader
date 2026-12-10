import { pinyin } from 'pinyin-pro';

export type VoiceDspProfile =
  | 'none'
  | 'deep_male'
  | 'cool_mature'
  | 'warm_lively'
  | 'elder_male'
  | 'elder_female';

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
export function phonemizeFanchenBopomofo(text: string): number[] {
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
  const last = raw[raw.length - 1];
  if (last !== 2 && last !== 3 && last !== 4) {
    raw.push(2);
  }

  const out: number[] = [0];
  for (const id of raw) {
    out.push(id, 0);
  }
  return out;
}

/** High-quality 4-point Catmull-Rom cubic interpolation pitch resampler */
export function resamplePitchCubic(pcm: Float32Array, pitchRatio: number): Float32Array {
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

/** Studio-grade Vocal Mastering & Clean Presbyphonia Aging DSP */
export function applyVoiceDspProfile(pcm: Float32Array, sr: number, profile: VoiceDspProfile): Float32Array {
  if (!profile || profile === 'none') {
    // Studio warmth mastering for crisp commercial audiobook presence
    let y = applyBiquad(pcm, sr, 'highpass', 80, 0.7);
    y = applyBiquad(y, sr, 'peaking', 220, 1.0, 1.4);
    y = applyBiquad(y, sr, 'peaking', 3000, 1.1, 1.5);
    return y;
  }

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

    const aged = new Float32Array(n);
    const shimmerDepth = isMale ? 0.045 : 0.05;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const shimmer =
        1.0 -
        shimmerDepth * (0.5 + 0.3 * Math.sin(2 * Math.PI * 7.8 * t) + 0.2 * Math.sin(2 * Math.PI * 12.1 * t));
      aged[i] = jittered[i] * shimmer;
    }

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

export function normalizePcm(pcm: Float32Array): Float32Array {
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

export function encodePcmToWavBuffer(pcm: Float32Array, sampleRate: number): ArrayBuffer {
  const len = pcm.length;
  const buf = new ArrayBuffer(44 + len * 2);
  const view = new DataView(buf);
  view.setUint32(0, 0x52494646, false);
  view.setUint32(4, 36 + len * 2, true);
  view.setUint32(8, 0x57415645, false);
  view.setUint32(12, 0x666d7420, false);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(36, 0x64617461, false);
  view.setUint32(40, len * 2, true);
  let p = 44;
  for (let i = 0; i < len; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(p, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    p += 2;
  }
  return buf;
}

export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const parts = clean.match(/[^。！？；.!?\n]+[。！？；.!?]*/g) || [clean];
  const chunks: string[] = [];
  let cur = '';
  const pushWithBreathSplit = (chunk: string) => {
    const trimmed = chunk.trim();
    if (!trimmed) return;
    if (trimmed.length <= 42) {
      chunks.push(trimmed);
      return;
    }
    // Split long sentences at natural comma/semicolon/colon breath points
    const subParts = trimmed.match(/[^，；：,;]+[，；：,;]*/g) || [trimmed];
    let subCur = '';
    for (const sp of subParts) {
      if ((subCur + sp).length > 42 && subCur) {
        chunks.push(subCur.trim());
        subCur = sp;
      } else {
        subCur += sp;
      }
    }
    if (subCur.trim()) chunks.push(subCur.trim());
  };

  for (const s of parts) {
    if ((cur + s).length > 72 && cur) {
      pushWithBreathSplit(cur);
      cur = s;
    } else {
      cur += s;
    }
  }
  if (cur.trim()) pushWithBreathSplit(cur);
  return chunks;
}

/** 12ms smooth breath fade-in + 24ms smooth tail fade-out */
export function applySmoothBreathFade(pcm: Float32Array, sr: number): Float32Array {
  const fadeIn = Math.min(Math.floor(sr * 0.012), Math.floor(pcm.length * 0.1));
  for (let i = 0; i < fadeIn; i++) {
    pcm[i] *= i / fadeIn;
  }
  const fadeOut = Math.min(Math.floor(sr * 0.024), Math.floor(pcm.length * 0.15));
  if (fadeOut > 1) {
    const start = pcm.length - fadeOut;
    for (let i = 0; i < fadeOut; i++) {
      pcm[start + i] *= 1 - i / fadeOut;
    }
  }
  return pcm;
}

/** Smooth Catmull-Rom intonation contour over the final 28% of a clause (e.g. rising question, falling sigh) */
export function applyIntonationContour(pcm: Float32Array, endPitchBend: number): Float32Array {
  if (Math.abs(endPitchBend - 1.0) < 0.006 || pcm.length < 64) return pcm;
  const n = pcm.length;
  const bendStart = Math.floor(n * 0.72);
  const bendSpan = Math.max(1, n - bendStart);
  const maxOut = Math.ceil(n / Math.min(1.0, endPitchBend)) + 16;
  const out = new Float32Array(maxOut);

  let outIdx = 0;
  for (let i = 0; i < bendStart && i < maxOut; i++) {
    out[outIdx++] = pcm[i];
  }

  let pos = bendStart;
  while (pos < n - 1 && outIdx < maxOut) {
    const u = Math.min(1, Math.max(0, (pos - bendStart) / bendSpan));
    const curve = 0.5 * (1 - Math.cos(Math.PI * u));
    const localRatio = 1.0 + (endPitchBend - 1.0) * curve;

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
    out[outIdx++] = ((a0 * t + a1) * t + a2) * t + a3;
    pos += localRatio;
  }

  return out.subarray(0, outIdx);
}

/** Studio broadcast soft-knee compressor + emotional dynamic gain */
export function applyBroadcastCompressor(pcm: Float32Array, gainDb: number): Float32Array {
  const n = pcm.length;
  if (n === 0) return pcm;
  const out = new Float32Array(n);
  const threshold = 0.28;
  const slope = 1 - 1 / 2.6;
  const makeup = 1.18 * Math.pow(10, gainDb / 20);
  let env = 0;

  for (let i = 0; i < n; i++) {
    const x = pcm[i];
    const ax = Math.abs(x);
    env = ax > env ? env * 0.99 + ax * 0.01 : env * 0.9988 + ax * 0.0012;

    let compGain = 1.0;
    if (env > threshold) {
      const over = env / threshold;
      compGain = Math.pow(over, -slope);
    }

    let y = x * compGain * makeup;
    if (Math.abs(y) > 0.92) {
      y = Math.tanh(y);
    }
    out[i] = y;
  }
  return out;
}

export type SentenceMood = 'angry' | 'excited' | 'question' | 'sad' | 'whisper' | 'warm' | 'neutral';

export interface SentenceProsody {
  mood: SentenceMood;
  noiseBoost: number;
  noiseWBoost: number;
  speedScale: number;
  pitchScale: number;
  endPitchBend: number;
  gainDb: number;
  pauseSec: number;
}

/** 7-Mood Chinese semantic & punctuation prosody engine for vivid audiobook acting */
export function analyzeSentenceProsody(sent: string, isDialogue?: boolean): SentenceProsody {
  const s = sent.trim();
  const isCommaClause = /[，,;；：:]$/.test(s);

  let mood: SentenceMood = 'neutral';
  let noiseBoost = isDialogue ? 0.09 : 0.02;
  let noiseWBoost = isDialogue ? 0.08 : 0.02;
  let speedScale = 1.0;
  let pitchScale = 1.0;
  let endPitchBend = 0.985;
  let gainDb = isDialogue ? 0.6 : 0.0;
  let pauseSec = isCommaClause ? 0.095 : 0.16;

  if (/[！!][？?]|[？?][！!]|!!|怒|吼|喝|滚|闭嘴|混蛋|住手|放肆|找死|该死|别动|快跑|救命/.test(s)) {
    mood = 'angry';
    noiseBoost += 0.16;
    noiseWBoost += 0.12;
    speedScale = 1.06;
    pitchScale = 1.03;
    endPitchBend = 1.02;
    gainDb += 1.6;
    pauseSec = isCommaClause ? 0.11 : 0.2;
  } else if (/[！!]|竟然|居然|太好了|天呐|好家伙|真的吗/.test(s)) {
    mood = 'excited';
    noiseBoost += 0.13;
    noiseWBoost += 0.1;
    speedScale = 1.04;
    pitchScale = 1.025;
    endPitchBend = 1.025;
    gainDb += 1.1;
    pauseSec = isCommaClause ? 0.11 : 0.19;
  } else if (/[？?]|难道|是不是|怎么会|为什么|干嘛|凭什么/.test(s)) {
    mood = 'question';
    noiseBoost += 0.11;
    noiseWBoost += 0.1;
    endPitchBend = 1.055;
    pauseSec = isCommaClause ? 0.11 : 0.2;
  } else if (/……|…|——|唉|叹|可惜|难过|伤心|对不起|后悔|罢了|算了|无奈|眼泪|哭/.test(s)) {
    mood = 'sad';
    noiseBoost += 0.06;
    speedScale = 0.88;
    pitchScale = 0.978;
    endPitchBend = 0.96;
    gainDb -= 0.8;
    pauseSec = isCommaClause ? 0.13 : 0.26;
  } else if (/嘘|小声|轻声|低声|悄悄|诡异|阴冷|毛骨悚然|不对劲|别出声/.test(s)) {
    mood = 'whisper';
    speedScale = 0.92;
    pitchScale = 0.985;
    endPitchBend = 0.975;
    gainDb -= 1.2;
    pauseSec = isCommaClause ? 0.12 : 0.22;
  } else if (/笑道|微笑|哈哈|嘿嘿|呵呵|开心|高兴|喜欢|不错|挺好|欢迎/.test(s)) {
    mood = 'warm';
    noiseBoost += 0.1;
    noiseWBoost += 0.09;
    speedScale = 1.02;
    pitchScale = 1.02;
    endPitchBend = 1.015;
    pauseSec = isCommaClause ? 0.1 : 0.16;
  }

  return { mood, noiseBoost, noiseWBoost, speedScale, pitchScale, endPitchBend, gainDb, pauseSec };
}

/** Shared expressive post-processing pipeline for both Fanchen-187 and Huayan-22kHz neural models */
export function postProcessSentencePcm(
  rawPcm: Float32Array,
  sampleRate: number,
  sentPitch: number,
  dspProfile: VoiceDspProfile,
  prosody: SentenceProsody
): Float32Array {
  const shifted = resamplePitchCubic(rawPcm, sentPitch);
  const contoured = applyIntonationContour(shifted, prosody.endPitchBend);
  const shaped = applyVoiceDspProfile(contoured, sampleRate, dspProfile);
  const compressed = applyBroadcastCompressor(shaped, prosody.gainDb);
  return applySmoothBreathFade(compressed, sampleRate);
}
