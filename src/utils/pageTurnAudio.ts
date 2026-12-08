export type PageTurnSound = 'off' | 'book' | 'magazine' | 'natural' | 'quick' | 'quiet' | 'soft';

let audioCtx: AudioContext | null = null;

export function playPageTurnSound(style: PageTurnSound) {
  if (style === 'off' || typeof window === 'undefined') return;
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const params: Record<Exclude<PageTurnSound, 'off'>, { dur: number; freq: number; gain: number }> = {
      book: { dur: 0.16, freq: 1100, gain: 0.14 },
      magazine: { dur: 0.14, freq: 2100, gain: 0.12 },
      natural: { dur: 0.22, freq: 950, gain: 0.15 },
      quick: { dur: 0.08, freq: 1600, gain: 0.12 },
      quiet: { dur: 0.18, freq: 750, gain: 0.06 },
      soft: { dur: 0.2, freq: 880, gain: 0.09 },
    };

    const cfg = params[style];
    const sampleCount = Math.floor(audioCtx.sampleRate * cfg.dur);
    const buffer = audioCtx.createBuffer(1, sampleCount, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const t = i / sampleCount;
      const env = Math.sin(t * Math.PI) * (1 - t * 0.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = audioCtx.createBufferSource();
    src.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cfg.freq, audioCtx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(cfg.freq * 0.55, audioCtx.currentTime + cfg.dur);
    filter.Q.value = 1.4;

    const gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(cfg.gain, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + cfg.dur);

    src.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    src.start();
  } catch {
    // ignore audio autoplay restrictions
  }
}
