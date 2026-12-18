import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

export function ttsTestLoggerPlugin(): Plugin {
  const logDir = path.resolve(process.cwd(), 'testHtml/tts-test-log');

  const sanitizeSession = (raw?: string): string => {
    const clean = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '');
    return clean || 'session-default';
  };

  const formatTimestamp = (ts?: number): string => {
    const d = ts ? new Date(ts) : new Date();
    const pad = (n: number, len = 2) => String(n).padStart(len, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
  };

  const formatLogLine = (entry: Record<string, any>): string => {
    const time = formatTimestamp(typeof entry.ts === 'number' ? entry.ts : undefined);
    const ev = String(entry.event || 'log');
    const isStall =
      Boolean(entry.isStall) ||
      (typeof entry.gapMs === 'number' && entry.gapMs > 300) ||
      (typeof entry.waitMs === 'number' && entry.waitMs > 300);
    const flag = isStall ? '⚠️ STALL ' : '';

    const rest: string[] = [];
    for (const [k, v] of Object.entries(entry)) {
      if (k === 'ts' || k === 'event' || v === undefined || v === null || v === '') continue;
      if (typeof v === 'string') {
        const cleanVal = v.replace(/\s+/g, ' ').slice(0, 120);
        rest.push(`${k}="${cleanVal}"`);
      } else {
        rest.push(`${k}=${v}`);
      }
    }
    return `[${time}] ${flag}[${ev}] ${rest.join(' ')}`.trim();
  };

  const makeSessionName = (): string => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `session-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(
      d.getMinutes()
    )}${pad(d.getSeconds())}`;
  };

  return {
    name: 'tts-test-logger',
    configureServer(server) {
      // Rewrite /testHtml/piper-wasm/* -> /piper-wasm/* so relative model fetches work from /testHtml/tts-test.html
      server.middlewares.use((req, _res, next) => {
        if (req.url && req.url.startsWith('/testHtml/piper-wasm/')) {
          req.url = req.url.replace('/testHtml/piper-wasm/', '/piper-wasm/');
        }
        next();
      });

      server.middlewares.use('/__tts-log/reset', (req, res, next) => {
        if (req.method !== 'POST') return next();
        fs.mkdirSync(logDir, { recursive: true });
        const sessionFile = makeSessionName();
        const headerLine = `# 593Reader TTS Test Session started at ${new Date().toISOString()} (${sessionFile})\n`;
        fs.writeFileSync(path.join(logDir, 'latest.log'), headerLine, 'utf8');
        fs.writeFileSync(path.join(logDir, 'latest.jsonl'), '', 'utf8');
        fs.writeFileSync(path.join(logDir, `${sessionFile}.log`), headerLine, 'utf8');
        fs.writeFileSync(path.join(logDir, `${sessionFile}.jsonl`), '', 'utf8');
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: true, sessionFile, dir: 'testHtml/tts-test-log' }));
      });

      server.middlewares.use('/__tts-log', (req, res, next) => {
        if (req.method !== 'POST') return next();
        if (req.url && req.url !== '/' && !req.url.startsWith('/?')) return next();

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
          if (body.length > 2 * 1024 * 1024) {
            req.destroy();
          }
        });
        req.on('end', () => {
          try {
            const parsed = JSON.parse(body || '{}');
            const entries = Array.isArray(parsed.entries) ? parsed.entries : [];
            const sessionFile = sanitizeSession(parsed.file);
            if (entries.length > 0) {
              fs.mkdirSync(logDir, { recursive: true });
              const logText = entries.map(formatLogLine).join('\n') + '\n';
              const jsonlText = entries.map((e: any) => JSON.stringify(e)).join('\n') + '\n';
              fs.appendFileSync(path.join(logDir, 'latest.log'), logText, 'utf8');
              fs.appendFileSync(path.join(logDir, 'latest.jsonl'), jsonlText, 'utf8');
              fs.appendFileSync(path.join(logDir, `${sessionFile}.log`), logText, 'utf8');
              fs.appendFileSync(path.join(logDir, `${sessionFile}.jsonl`), jsonlText, 'utf8');
            }
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: true, written: entries.length }));
          } catch (err: any) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, error: err?.message || 'Invalid JSON' }));
          }
        });
      });
    },
  };
}
