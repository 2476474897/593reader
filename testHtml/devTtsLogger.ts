import { setTtsTelemetryListener, TtsTelemetryEvent } from '../src/utils/ttsEngine';

export interface DevTtsLogger {
  push: (event: string, data?: Record<string, any>) => void;
  flush: (useBeacon?: boolean) => void;
  dispose: () => void;
}

let lastResetAt = 0;
let activeSessionFile = 'latest';

export function createDevTtsLogger(source: string, meta?: Record<string, any>): DevTtsLogger {
  let pending: Array<Record<string, any>> = [];
  let flushTimer: number | null = null;
  let disposed = false;

  const flush = (useBeacon = false) => {
    if (flushTimer !== null) {
      window.clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (pending.length === 0) return;
    const batch = pending.splice(0, pending.length);
    const payload = JSON.stringify({ file: activeSessionFile, entries: batch });
    if (useBeacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
      navigator.sendBeacon('/__tts-log', new Blob([payload], { type: 'text/plain' }));
      return;
    }
    void fetch('/__tts-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    }).catch(() => {});
  };

  const push = (event: string, data?: Record<string, any>) => {
    if (disposed) return;
    pending.push({ ts: Date.now(), source, event, ...data });
    if (flushTimer === null) {
      flushTimer = window.setTimeout(() => flush(false), 300);
    }
  };

  setTtsTelemetryListener((ev: TtsTelemetryEvent) => {
    push(ev.event, ev);
  });

  const onPageHide = () => flush(true);
  window.addEventListener('pagehide', onPageHide);

  const now = Date.now();
  if (now - lastResetAt > 500) {
    lastResetAt = now;
    void fetch('/__tts-log/reset', { method: 'POST' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (disposed) return;
        if (json?.sessionFile) activeSessionFile = json.sessionFile;
        push('log_session_ready', { sessionFile: activeSessionFile, ...meta });
      })
      .catch(() => {
        if (!disposed) {
          push('log_session_ready', { sessionFile: activeSessionFile, ...meta });
        }
      });
  } else {
    push('log_session_ready', { sessionFile: activeSessionFile, ...meta });
  }

  return {
    push,
    flush,
    dispose: () => {
      if (disposed) return;
      flush(true);
      disposed = true;
      window.removeEventListener('pagehide', onPageHide);
      setTtsTelemetryListener(null);
    },
  };
}
