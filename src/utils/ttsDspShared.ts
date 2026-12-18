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

const REDUPLICATED_LIGHT_TONE_RE =
  /^[看看想想说说听听笑笑摸摸拍拍走走坐坐聊聊等等问问管管歇歇喘喘试试瞧瞧瞅瞅摆摆摇摇点点转转爸妈爷奶婆哥姐弟妹叔婶姨太姑舅]$/;

/** Context-aware Pinyin-to-Bopomofo tokenizer for vits-zh-hf-fanchen-C (add_blank = 1) */
export function phonemizeFanchenBopomofo(
  text: string,
  punctuationHint?: '！' | '？' | '…'
): number[] {
  const normalized = text
    .trim()
    .replace(/[0-9]/g, (d) => DIGIT_ZH[d] || d)
    .replace(/[,、：；:;]/g, '，')
    .replace(/[.]/g, '。')
    .replace(/[!]/g, '！')
    .replace(/[?]/g, '？');

  const raw: number[] = [];
  const items = pinyin(normalized, { type: 'all', toneType: 'num', v: true });
  const tones = items.map((it) => it.num);

  // 1. Reduplicated verb/kinship light tone (e.g. 看看 -> kàn kan, 爷爷 -> yé ye, 奶奶 -> nǎi nai)
  for (let idx = 1; idx < items.length; idx++) {
    if (
      items[idx].isZh &&
      items[idx - 1].isZh &&
      items[idx].origin === items[idx - 1].origin &&
      REDUPLICATED_LIGHT_TONE_RE.test(items[idx].origin)
    ) {
      tones[idx] = 5;
    }
  }

  // 2. Mandarin Tone-3 sandhi within contiguous Chinese runs (e.g. 小远 -> xiáo yuǎn, 很好 -> hén hǎo)
  for (let idx = 0; idx + 1 < items.length; idx++) {
    if (items[idx].isZh && items[idx + 1].isZh && tones[idx] === 3 && tones[idx + 1] === 3) {
      tones[idx] = 2;
    }
  }

  for (let idx = 0; idx < items.length; idx++) {
    const it = items[idx];
    if (!it.isZh) {
      const id = FANCHEN_TOKEN_MAP[it.origin];
      if (id !== undefined) raw.push(id);
      continue;
    }

    let init = it.initial || '';
    let fin = (it.final || '').replace(/[0-5]$/, '').replace(/ü/g, 'v');
    const toneSym = TONE_TO_BOPO[tones[idx]] || 'ˉ';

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
  const hintMap: Record<'！' | '？' | '…', number> = { '！': 3, '？': 4, '…': 6 };
  const isPunct = last >= 1 && last <= 6;
  // Preserve natural comma/dash/ellipsis prosody; only inject expressive terminal punctuation over flat period/missing ending
  if (punctuationHint && (last === 2 || !isPunct)) {
    const hintId = hintMap[punctuationHint];
    if (last === 2) raw[raw.length - 1] = hintId;
    else raw.push(hintId);
  } else if (!isPunct) {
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

/** Normalize raw VITS waveform to consistent baseline peak before applying mood loudness */
export function normalizeBaselinePcm(pcm: Float32Array, targetPeak = 0.55): Float32Array {
  let peak = 0;
  for (let i = 0; i < pcm.length; i++) {
    const a = Math.abs(pcm[i]);
    if (a > peak) peak = a;
  }
  if (peak < 0.008) return pcm;
  const gain = Math.min(2.6, targetPeak / peak);
  if (Math.abs(gain - 1.0) < 0.03) return pcm;
  const out = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) {
    out[i] = Math.max(-1, Math.min(1, pcm[i] * gain));
  }
  return out;
}

/** Transparent soft peak limiter — prevents clipping without boosting quiet whispers */
export function limitPcmSoft(pcm: Float32Array, ceiling = 0.94): Float32Array {
  const knee = 0.84;
  const range = Math.max(0.02, ceiling - knee);
  for (let i = 0; i < pcm.length; i++) {
    const x = pcm[i];
    const ax = Math.abs(x);
    if (ax > knee) {
      const sign = x < 0 ? -1 : 1;
      const excess = (ax - knee) / range;
      pcm[i] = sign * (knee + range * Math.tanh(excess));
    }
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
  const rawChunks: string[] = [];
  let cur = '';
  const pushWithBreathSplit = (chunk: string) => {
    const trimmed = chunk.trim();
    if (!trimmed) return;
    if (trimmed.length <= 54) {
      rawChunks.push(trimmed);
      return;
    }
    // Split very long sentences at natural comma/semicolon/colon breath points
    const subParts = trimmed.match(/[^，；：,;]+[，；：,;]*/g) || [trimmed];
    let subCur = '';
    for (const sp of subParts) {
      if ((subCur + sp).length > 54 && subCur) {
        rawChunks.push(subCur.trim());
        subCur = sp;
      } else {
        subCur += sp;
      }
    }
    if (subCur.trim()) rawChunks.push(subCur.trim());
  };

  for (const s of parts) {
    if ((cur + s).length > 84 && cur) {
      pushWithBreathSplit(cur);
      cur = s;
    } else {
      cur += s;
    }
  }
  if (cur.trim()) pushWithBreathSplit(cur);

  // Merge tiny fragment clauses (< 10 chars, unless expressive exclamation/question/ellipsis) for natural phrasing
  const merged: string[] = [];
  for (let i = 0; i < rawChunks.length; i++) {
    const seg = rawChunks[i];
    const isStrongPunct = /[！？…!?]$/.test(seg);
    if (seg.length < 10 && !isStrongPunct) {
      if (i + 1 < rawChunks.length && (seg + rawChunks[i + 1]).length <= 58) {
        rawChunks[i + 1] = seg + rawChunks[i + 1];
        continue;
      }
      if (merged.length > 0 && !/[！？…!?]$/.test(merged[merged.length - 1]) && (merged[merged.length - 1] + seg).length <= 64) {
        merged[merged.length - 1] = merged[merged.length - 1] + seg;
        continue;
      }
    }
    merged.push(seg);
  }
  return merged;
}

/** Trim VITS leading/trailing dead air using 5ms windowed RMS/peak energy detection */
export function trimPcmSilence(
  pcm: Float32Array,
  sr: number,
  keepLeadMs = 14,
  keepTailMs = 22
): Float32Array {
  const win = Math.max(1, Math.floor(sr * 0.005));
  if (pcm.length <= win * 2) return pcm;

  let globalPeak = 0;
  for (let i = 0; i < pcm.length; i++) {
    const a = Math.abs(pcm[i]);
    if (a > globalPeak) globalPeak = a;
  }
  if (globalPeak < 0.008) return pcm;

  const thresh = Math.max(0.012, globalPeak * 0.025);
  let firstActiveWin = -1;
  let lastActiveWin = -1;
  const totalWins = Math.ceil(pcm.length / win);

  for (let w = 0; w < totalWins; w++) {
    const start = w * win;
    const end = Math.min(pcm.length, start + win);
    let winMax = 0;
    for (let i = start; i < end; i++) {
      const a = Math.abs(pcm[i]);
      if (a > winMax) winMax = a;
    }
    if (winMax > thresh) {
      if (firstActiveWin === -1) firstActiveWin = w;
      lastActiveWin = w;
    }
  }

  if (firstActiveWin === -1 || lastActiveWin === -1) return pcm;

  const firstSample = firstActiveWin * win;
  const lastSample = Math.min(pcm.length, (lastActiveWin + 1) * win);
  const startIdx = Math.max(0, firstSample - Math.floor((sr * keepLeadMs) / 1000));
  const endIdx = Math.min(pcm.length, lastSample + Math.floor((sr * keepTailMs) / 1000));

  if (endIdx <= startIdx + win) return pcm;
  return pcm.slice(startIdx, endIdx);
}

/** 10ms smooth breath fade-in + 18ms smooth tail fade-out */
export function applySmoothBreathFade(pcm: Float32Array, sr: number): Float32Array {
  const fadeIn = Math.min(Math.floor(sr * 0.01), Math.floor(pcm.length * 0.1));
  for (let i = 0; i < fadeIn; i++) {
    pcm[i] *= i / fadeIn;
  }
  const fadeOut = Math.min(Math.floor(sr * 0.018), Math.floor(pcm.length * 0.15));
  if (fadeOut > 1) {
    const start = pcm.length - fadeOut;
    for (let i = 0; i < fadeOut; i++) {
      pcm[start + i] *= 1 - i / fadeOut;
    }
  }
  return pcm;
}

/** Full-sentence Catmull-Rom prosody contour (mid-clause stress arch + natural tail intonation bend) */
export function applyIntonationContour(
  pcm: Float32Array,
  endPitchBend: number,
  midPitchArch = 1.0
): Float32Array {
  if (
    Math.abs(endPitchBend - 1.0) < 0.006 &&
    Math.abs(midPitchArch - 1.0) < 0.006
  ) {
    return pcm;
  }
  if (pcm.length < 64) return pcm;

  const n = pcm.length;
  const maxOut = Math.ceil(n / 0.72) + 32;
  const out = new Float32Array(maxOut);
  const archDelta = midPitchArch - 1.0;
  const tailDelta = endPitchBend - 1.0;

  let outIdx = 0;
  let pos = 0;
  while (pos < n - 1 && outIdx < maxOut) {
    const u = pos / n;
    const archPhase = u > 0.08 && u < 0.66 ? (u - 0.08) / 0.58 : 0;
    const archCurve = archPhase > 0 ? Math.sin(Math.PI * archPhase) : 0;
    const tailCurve = u > 0.68 ? 0.5 * (1 - Math.cos(Math.PI * ((u - 0.68) / 0.32))) : 0;

    const localRatio = Math.max(0.75, Math.min(1.35, 1.0 + archDelta * archCurve + tailDelta * tailCurve));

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

/** Natural audiobook mastering soft-knee compressor preserving syllable dynamic contrast */
export function applyBroadcastCompressor(pcm: Float32Array, gainDb: number): Float32Array {
  const n = pcm.length;
  if (n === 0) return pcm;
  const out = new Float32Array(n);
  const threshold = 0.44;
  const slope = 1 - 1 / 1.65;
  const makeup = 1.08 * Math.pow(10, gainDb / 20);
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

export type SentenceMood =
  | 'angry'
  | 'urgent'
  | 'excited'
  | 'happy'
  | 'question'
  | 'sad'
  | 'tender'
  | 'whisper'
  | 'tense'
  | 'cold'
  | 'neutral';

export const MOOD_LABELS: Record<SentenceMood, string> = {
  angry: '愤怒',
  urgent: '焦急',
  excited: '激动',
  happy: '欢快',
  question: '疑问',
  sad: '悲伤',
  tender: '温柔',
  whisper: '低语',
  tense: '悬疑',
  cold: '冷冽',
  neutral: '自然',
};

export interface SentenceProsody {
  mood: SentenceMood;
  intensity: number;
  noiseBoost: number;
  noiseWBoost: number;
  speedScale: number;
  pitchScale: number;
  midPitchArch: number;
  endPitchBend: number;
  gainDb: number;
  pauseSec: number;
  punctuationHint?: '！' | '？' | '…';
}

const MOOD_LEXICONS: Array<{ mood: Exclude<SentenceMood, 'neutral'>; re: RegExp; weight: number }> = [
  {
    mood: 'angry',
    re: /怒|吼|喝道|低喝|咆哮|拍案|咬牙|切齿|瞪|滚|闭嘴|混蛋|王八蛋|畜生|放肆|找死|该死|住手|去死|欺人太甚|岂有此理|暴跳|发火|恼怒|愤恨|怒火|气急|天杀的|要命|气死了|见鬼|混账|胡闹|荒唐|伤心个屁/g,
    weight: 1.5,
  },
  {
    mood: 'urgent',
    re: /一边跑|急忙|连忙|赶紧|快跑|快走|小心|危险|救命|别动|来不及|冲|猛冲|狂奔|大喊|高喊|疾呼|急切|慌忙|仓皇|火速|快点|动手|躲开|别碰|边跑边喊|焦急|喘着粗气|大声喊|高声喊|心急|催促|快些/g,
    weight: 1.45,
  },
  {
    mood: 'excited',
    re: /太好了|天呐|好家伙|真的吗|不可思议|震惊|惊喜|狂喜|激动|兴奋|震撼|难怪|不得了|卧槽|厉害|绝了|万岁|欢呼|瞳孔一缩|倒吸一口凉气/g,
    weight: 1.35,
  },
  {
    mood: 'happy',
    re: /笑道|微笑|哈哈|嘿嘿|呵呵|嘻嘻|开心|高兴|愉悦|爽朗|打趣|调侃|逗|笑吟吟|嘴角上扬|眉眼弯弯|喜滋滋|欣喜|不错|挺好|欢迎|幽默|乐呵呵|噗嗤|笑了起来|笑了笑|忍俊不禁|眉开眼笑|开怀|乐了|有趣|玩笑|妙手回春|虚怀若谷|挺甜|真好|哟|赞扬|夸赞|称赞|夸奖|满意|欣慰|乐呵|爽快/g,
    weight: 1.3,
  },
  {
    mood: 'question',
    re: /疑惑|纳闷|不解|难道|是不是|怎么会|为什么|干嘛|凭什么|究竟|到底|真的假的|莫非|岂不是|何必|谁知/g,
    weight: 1.25,
  },
  {
    mood: 'sad',
    re: /红着眼|眼眶|哽咽|抽泣|落泪|眼泪|哭|泪水|泪光|叹道|叹息|哀|悲|伤心(?!个屁)|难过|痛苦|惨然|凄然|心酸|委屈|失望|绝望|后悔|对不起|愧疚|抱歉|罢了|算了|无奈|可惜|苦笑|垂眸|低头沉默|叹了口气|长叹|深深叹|困死了|累死了|没精神|叹气|无可奈何|懒得挣扎|疲惫|黯然|落寞|情感不顺|憔悴|没办法|人老了|休息不好|累了/g,
    weight: 1.5,
  },
  {
    mood: 'tender',
    re: /温柔|轻抚|抚摸|柔声|宠溺|深情|爱|喜欢|放心|别怕|有我在|安慰|哄|温柔地|心疼|眷恋|暖意|微笑着说|温声|体贴|乖/g,
    weight: 1.35,
  },
  {
    mood: 'whisper',
    re: /压低声音|低声|轻声|小声|悄悄|耳语|贴着耳|附耳|喃喃|嘀咕|嘟囔|嘘|别出声|噤声|悄声|呢喃|自言自语|气若游丝/g,
    weight: 1.55,
  },
  {
    mood: 'tense',
    re: /诡异|阴冷|毛骨悚然|不对劲|心头一紧|后背发凉|阴影|屏住呼吸|僵住|惨白|死寂|颤抖|心跳|别回头|跟上|恐怖|阴森|窒息|杀气|刺骨|悚然|寒意|汗毛倒竖|惊恐|发抖|惶恐|忐忑|不安|局促|语无伦次|一愣|心虚|紧张|警觉|警惕|沉重|压抑|异常/g,
    weight: 1.45,
  },
  {
    mood: 'cold',
    re: /冷笑|冷哼|冷冷|漠然|面无表情|淡淡道|嗤笑|不屑|讥讽|嘲讽|威严|沉声|冰冷|眼神一冷|居高临下|毫无波澜|寒声|漠视|可笑|幼稚|狂妄|你以为/g,
    weight: 1.45,
  },
];

const QUESTION_CUE_ONLY_RE = /问道|反问|追问|奇道|疑道/g;
const LAUGHTER_TEXT_RE = /呵呵|哈哈|嘿嘿|嘻嘻/;
const MIRACLE_SURPRISE_RE = /居然|竟然/g;
const CALM_CONTEXT_RE = /平静|冷静|淡定|面不改色|波澜不惊|心如止水/;

const INTENSIFIER_RE = /(太|好|真|极|猛地|突然|疯狂|拼命|死死|彻底|简直|忍不住|浑身|剧烈|狠狠|骤然|瞬间)/g;

function hashTextUnit(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

/** Semantic + Context-Aware 11-Mood Prosody Engine for Expressive Audiobook Acting */
export function analyzeSentenceProsody(
  sent: string,
  isDialogue?: boolean,
  contextCue?: string,
  prevMood?: SentenceMood
): SentenceProsody {
  const s = sent.trim();
  const cue = (contextCue || '').trim();
  const isCommaClause = /[，,;；：:]$/.test(s);

  const scores: Record<Exclude<SentenceMood, 'neutral'>, number> = {
    angry: 0,
    urgent: 0,
    excited: 0,
    happy: 0,
    question: 0,
    sad: 0,
    tender: 0,
    whisper: 0,
    tense: 0,
    cold: 0,
  };

  const countMatches = (re: RegExp, target: string) => {
    if (!target) return 0;
    const matches = target.match(re);
    return matches ? matches.length : 0;
  };

  for (const entry of MOOD_LEXICONS) {
    const cueHits = countMatches(entry.re, cue);
    const bodyHits = countMatches(entry.re, s);
    if (cueHits > 0) {
      scores[entry.mood] += cueHits * entry.weight * 2.2;
    }
    if (bodyHits > 0) {
      scores[entry.mood] += bodyHits * entry.weight * 1.0;
    }
  }

  // Speech attribution verbs like "问道" cue dialogue lines as questions without turning narration itself interrogative
  const qCueHits = countMatches(QUESTION_CUE_ONLY_RE, cue);
  if (qCueHits > 0) {
    scores.question += qCueHits * 1.25 * 2.2;
  }
  if (isDialogue) {
    const qBodyHits = countMatches(QUESTION_CUE_ONLY_RE, s);
    if (qBodyHits > 0) {
      scores.question += qBodyHits * 1.25 * 1.0;
    }
  }

  // Handle "居然/竟然" conservatively so plain narration doesn't jump to excited
  const surpriseCueHits = countMatches(MIRACLE_SURPRISE_RE, cue);
  const surpriseBodyHits = countMatches(MIRACLE_SURPRISE_RE, s);
  const hasExpressiveEnd = /[！？!?]/.test(s) || Boolean(isDialogue);
  const surpriseWeight = hasExpressiveEnd ? 1.0 : 0.65;
  if (surpriseCueHits > 0) {
    scores.excited += surpriseCueHits * surpriseWeight * 1.4;
  }
  if (surpriseBodyHits > 0) {
    scores.excited += surpriseBodyHits * surpriseWeight;
  }

  // Punctuation structure cues
  if (/[！？]{2,}|[!?]{2,}/.test(s)) {
    scores.angry += 1.6;
    scores.excited += 1.3;
  } else if (/[！!]$/.test(s) || /[！!]/.test(s)) {
    scores.excited += 0.55;
    scores.angry += 0.4;
    scores.urgent += 0.4;
  }

  if (/[？?]$/.test(s) || /[？?]/.test(s)) {
    scores.question += 1.5;
    if (scores.cold > 0) scores.cold += 0.45;
    if (scores.urgent > 0) scores.urgent += 0.35;
  }

  if (/……|…|——/.test(s) || /……|…|——/.test(cue)) {
    scores.sad += 1.1;
    scores.whisper += 0.6;
    scores.tense += 0.6;
  }

  // Calm-context dampener (e.g. "他居然发现自己还挺平静。")
  if (CALM_CONTEXT_RE.test(s) && scores.angry < 1.0 && scores.urgent < 1.0) {
    scores.excited *= 0.25;
    scores.angry *= 0.25;
    scores.urgent *= 0.25;
  }

  // Intensifier multiplier across active emotions
  const boostCount = countMatches(INTENSIFIER_RE, `${cue} ${s}`);
  if (boostCount > 0) {
    const mul = Math.min(1.45, 1 + boostCount * 0.14);
    for (const k of Object.keys(scores) as Array<Exclude<SentenceMood, 'neutral'>>) {
      if (scores[k] > 0) scores[k] *= mul;
    }
  }

  // Previous-clause emotional inertia (smooth continuity, avoids jarring jumps)
  if (prevMood && prevMood !== 'neutral') {
    scores[prevMood] += 0.4;
  }

  // Laughter lines without question marks should stay cheerful rather than inheriting question prosody
  if (LAUGHTER_TEXT_RE.test(s) && !/[？?]/.test(s)) {
    scores.question *= 0.2;
  }

  let bestMood: SentenceMood = 'neutral';
  let bestScore = 0;
  for (const k of Object.keys(scores) as Array<Exclude<SentenceMood, 'neutral'>>) {
    if (scores[k] > bestScore) {
      bestScore = scores[k];
      bestMood = k;
    }
  }

  if (bestScore < 0.72) {
    bestMood = 'neutral';
  }

  const intensity = bestMood === 'neutral' ? 0.35 : Math.min(1.0, Math.max(0.45, 0.45 + (bestScore - 0.72) * 0.24));

  // Subtle deterministic micro-variation so neutral narration avoids robotic cadence
  const h1 = hashTextUnit(s);
  const h2 = hashTextUnit(`${s}_v2`);
  const naturalSpeedJitter = (h1 - 0.5) * 0.05; // +-2.5%
  const naturalPitchJitter = (h2 - 0.5) * 0.02; // +-1.0%
  const naturalPauseJitter = (h1 - 0.5) * 0.04;

  let noiseBoost = isDialogue ? 0.12 : 0.04;
  let noiseWBoost = isDialogue ? 0.13 : 0.05;
  let speedScale = (isDialogue ? 1.025 : 1.0) + naturalSpeedJitter;
  let pitchScale = 1.0 + naturalPitchJitter;
  let midPitchArch = isDialogue
    ? 1.018 + 0.01 * (h2 - 0.3)
    : 1.006 + 0.008 * (h2 - 0.3);
  let endPitchBend = isCommaClause ? 1.012 : isDialogue ? 0.992 : 0.98;
  let gainDb = isDialogue ? 0.5 : 0.0;
  let pauseSec = (isCommaClause ? 0.095 : 0.165) + naturalPauseJitter;
  let punctuationHint: '！' | '？' | '…' | undefined;

  switch (bestMood) {
    case 'angry':
      noiseBoost += 0.19 * intensity;
      noiseWBoost += 0.15 * intensity;
      speedScale = 1.08 + 0.07 * intensity;
      pitchScale = 1.04 + 0.03 * intensity;
      midPitchArch = 1.045;
      endPitchBend = 1.035;
      gainDb += 2.8 * intensity;
      pauseSec = isCommaClause ? 0.08 : 0.18;
      if (isDialogue && intensity >= 0.65) punctuationHint = '！';
      break;
    case 'urgent':
      noiseBoost += 0.17 * intensity;
      noiseWBoost += 0.15 * intensity;
      speedScale = 1.1 + 0.07 * intensity;
      pitchScale = 1.03 + 0.025 * intensity;
      midPitchArch = 1.04;
      endPitchBend = 1.025;
      gainDb += 2.1 * intensity;
      pauseSec = isCommaClause ? 0.07 : 0.14;
      if (isDialogue && intensity >= 0.68) punctuationHint = '！';
      break;
    case 'excited':
      noiseBoost += 0.16 * intensity;
      noiseWBoost += 0.14 * intensity;
      speedScale = 1.05 + 0.05 * intensity;
      pitchScale = 1.038 + 0.025 * intensity;
      midPitchArch = 1.045;
      endPitchBend = 1.045;
      gainDb += 1.8 * intensity;
      pauseSec = isCommaClause ? 0.09 : 0.17;
      if (isDialogue && intensity >= 0.65) punctuationHint = '！';
      break;
    case 'happy':
      noiseBoost += 0.14 * intensity;
      noiseWBoost += 0.13 * intensity;
      speedScale = 1.03 + 0.03 * intensity;
      pitchScale = 1.028 + 0.02 * intensity;
      midPitchArch = 1.035;
      endPitchBend = 1.03;
      gainDb += 1.0 * intensity;
      pauseSec = isCommaClause ? 0.09 : 0.16;
      break;
    case 'question':
      noiseBoost += 0.13 * intensity;
      noiseWBoost += 0.12 * intensity;
      speedScale = 1.0;
      pitchScale = 1.015;
      midPitchArch = 1.02;
      endPitchBend = 1.075 + 0.025 * intensity;
      pauseSec = isCommaClause ? 0.09 : 0.2;
      if (isDialogue && intensity >= 0.58) punctuationHint = '？';
      break;
    case 'sad':
      noiseBoost += 0.08 * intensity;
      noiseWBoost += 0.07 * intensity;
      speedScale = 0.85 - 0.06 * intensity;
      pitchScale = 0.968 - 0.015 * intensity;
      midPitchArch = 0.982;
      endPitchBend = 0.935;
      gainDb -= 2.8 * intensity;
      pauseSec = isCommaClause ? 0.12 : 0.24;
      if (isDialogue && intensity >= 0.72) punctuationHint = '…';
      break;
    case 'tender':
      noiseBoost += 0.09 * intensity;
      noiseWBoost += 0.08 * intensity;
      speedScale = 0.89 - 0.03 * intensity;
      pitchScale = 1.015;
      midPitchArch = 1.02;
      endPitchBend = 0.975;
      gainDb -= 1.2 * intensity;
      pauseSec = isCommaClause ? 0.1 : 0.2;
      break;
    case 'whisper':
      noiseBoost += 0.05;
      noiseWBoost += 0.06;
      speedScale = 0.88 - 0.04 * intensity;
      pitchScale = 0.978;
      midPitchArch = 0.99;
      endPitchBend = 0.958;
      gainDb -= 4.5 * intensity;
      pauseSec = isCommaClause ? 0.11 : 0.22;
      if (isDialogue && intensity >= 0.72) punctuationHint = '…';
      break;
    case 'tense':
      noiseBoost += 0.12 * intensity;
      noiseWBoost += 0.1 * intensity;
      speedScale = 0.91 - 0.04 * intensity;
      pitchScale = 0.972;
      midPitchArch = 0.985;
      endPitchBend = 0.955;
      gainDb -= 1.8 * intensity;
      pauseSec = isCommaClause ? 0.11 : 0.22;
      if (isDialogue && intensity >= 0.75) punctuationHint = '…';
      break;
    case 'cold':
      noiseBoost += 0.04;
      noiseWBoost += 0.05;
      speedScale = 0.93;
      pitchScale = 0.958 - 0.012 * intensity;
      midPitchArch = 0.99;
      endPitchBend = 0.955;
      gainDb += 0.4;
      pauseSec = isCommaClause ? 0.1 : 0.2;
      break;
    default:
      break;
  }

  return {
    mood: bestMood,
    intensity,
    noiseBoost,
    noiseWBoost,
    speedScale,
    pitchScale,
    midPitchArch,
    endPitchBend,
    gainDb,
    pauseSec: Math.max(0.06, pauseSec),
    punctuationHint,
  };
}

/** Semantic mood vocal EQ shaping (intimacy for whisper/sad, bite for angry/urgent, sparkle for happy) */
export function applyMoodTimbreEq(
  pcm: Float32Array,
  sr: number,
  mood: SentenceMood,
  intensity: number
): Float32Array {
  if (mood === 'neutral' || mood === 'question') return pcm;
  const k = Math.max(0.35, Math.min(1.0, intensity));

  if (mood === 'whisper' || mood === 'tense') {
    let y = applyBiquad(pcm, sr, 'peaking', 220, 1.0, 1.8 * k);
    y = applyBiquad(y, sr, 'highshelf', 4200, 0.75, -3.0 * k);
    return y;
  }
  if (mood === 'sad' || mood === 'tender') {
    let y = applyBiquad(pcm, sr, 'peaking', 240, 1.0, 1.8 * k);
    y = applyBiquad(y, sr, 'highshelf', 4500, 0.8, -1.8 * k);
    return y;
  }
  if (mood === 'angry' || mood === 'urgent') {
    let y = applyBiquad(pcm, sr, 'peaking', 280, 1.1, -1.2 * k);
    y = applyBiquad(y, sr, 'peaking', 2600, 1.1, 2.6 * k);
    return y;
  }
  if (mood === 'excited' || mood === 'happy') {
    let y = applyBiquad(pcm, sr, 'peaking', 1400, 1.1, 1.2 * k);
    y = applyBiquad(y, sr, 'highshelf', 3200, 0.8, 2.2 * k);
    return y;
  }
  if (mood === 'cold') {
    let y = applyBiquad(pcm, sr, 'highpass', 140, 0.75);
    y = applyBiquad(y, sr, 'peaking', 320, 1.2, -1.8 * k);
    y = applyBiquad(y, sr, 'peaking', 3500, 1.1, 1.6 * k);
    return y;
  }
  return pcm;
}

/** Shared expressive post-processing pipeline for both Fanchen-187 and Huayan-22kHz neural models */
export function postProcessSentencePcm(
  rawPcm: Float32Array,
  sampleRate: number,
  sentPitch: number,
  dspProfile: VoiceDspProfile,
  prosody: SentenceProsody
): Float32Array {
  const baseline = normalizeBaselinePcm(rawPcm, 0.55);
  const shifted = resamplePitchCubic(baseline, sentPitch);
  const contoured = applyIntonationContour(shifted, prosody.endPitchBend, prosody.midPitchArch);
  const shaped = applyVoiceDspProfile(contoured, sampleRate, dspProfile);
  const moodShaped = applyMoodTimbreEq(shaped, sampleRate, prosody.mood, prosody.intensity);
  const compressed = applyBroadcastCompressor(moodShaped, prosody.gainDb);
  const trimmed = trimPcmSilence(compressed, sampleRate);
  return applySmoothBreathFade(trimmed, sampleRate);
}
