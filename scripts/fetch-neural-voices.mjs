import fs from 'fs';
import path from 'path';

const OUT_DIR = path.resolve('public/piper-wasm');
fs.mkdirSync(OUT_DIR, { recursive: true });

// 1. Copy local onnxruntime-web WASM & worker MJS files so zero CDN is needed
const ortDist = path.resolve('node_modules/onnxruntime-web/dist');
for (const file of [
  'ort-wasm-simd-threaded.wasm',
  'ort-wasm-simd-threaded.mjs',
]) {
  const src = path.join(ortDist, file);
  const dst = path.join(OUT_DIR, file);
  if (fs.existsSync(src) && !fs.existsSync(dst)) {
    fs.copyFileSync(src, dst);
    console.log('[voices] Copied', file);
  }
}

// 2. Download piper_phonemize WASM + espeak-ng data + 3 HD Mandarin VITS ONNX models
// Tries HuggingFace / jsDelivr first (fast on GitHub Actions), falls back to hf-mirror.com (fast in mainland China)
const ASSETS = [
  {
    name: 'piper_phonemize.wasm',
    urls: [
      'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm',
      'https://unpkg.com/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm',
    ],
  },
  {
    name: 'piper_phonemize.data',
    urls: [
      'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data',
      'https://unpkg.com/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data',
    ],
  },
  {
    name: 'zh_CN-chaowen-medium.onnx.json',
    urls: [
      'https://hf-mirror.com/rhasspy/piper-voices/resolve/main/zh/zh_CN/chaowen/medium/zh_CN-chaowen-medium.onnx.json',
      'https://huggingface.co/rhasspy/piper-voices/resolve/main/zh/zh_CN/chaowen/medium/zh_CN-chaowen-medium.onnx.json',
    ],
  },
  {
    name: 'zh_CN-chaowen-medium.onnx',
    urls: [
      'https://hf-mirror.com/rhasspy/piper-voices/resolve/main/zh/zh_CN/chaowen/medium/zh_CN-chaowen-medium.onnx',
      'https://huggingface.co/rhasspy/piper-voices/resolve/main/zh/zh_CN/chaowen/medium/zh_CN-chaowen-medium.onnx',
    ],
  },
  {
    name: 'zh_CN-huayan-medium.onnx.json',
    urls: [
      'https://hf-mirror.com/rhasspy/piper-voices/resolve/main/zh/zh_CN/huayan/medium/zh_CN-huayan-medium.onnx.json',
      'https://huggingface.co/rhasspy/piper-voices/resolve/main/zh/zh_CN/huayan/medium/zh_CN-huayan-medium.onnx.json',
    ],
  },
  {
    name: 'zh_CN-huayan-medium.onnx',
    urls: [
      'https://hf-mirror.com/rhasspy/piper-voices/resolve/main/zh/zh_CN/huayan/medium/zh_CN-huayan-medium.onnx',
      'https://huggingface.co/rhasspy/piper-voices/resolve/main/zh/zh_CN/huayan/medium/zh_CN-huayan-medium.onnx',
    ],
  },
  {
    name: 'zh_CN-xiao_ya-medium.onnx.json',
    urls: [
      'https://hf-mirror.com/rhasspy/piper-voices/resolve/main/zh/zh_CN/xiao_ya/medium/zh_CN-xiao_ya-medium.onnx.json',
      'https://huggingface.co/rhasspy/piper-voices/resolve/main/zh/zh_CN/xiao_ya/medium/zh_CN-xiao_ya-medium.onnx.json',
    ],
  },
  {
    name: 'zh_CN-xiao_ya-medium.onnx',
    urls: [
      'https://hf-mirror.com/rhasspy/piper-voices/resolve/main/zh/zh_CN/xiao_ya/medium/zh_CN-xiao_ya-medium.onnx',
      'https://huggingface.co/rhasspy/piper-voices/resolve/main/zh/zh_CN/xiao_ya/medium/zh_CN-xiao_ya-medium.onnx',
    ],
  },
];

async function downloadWithFallback(asset) {
  const dest = path.join(OUT_DIR, asset.name);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 200) {
    console.log(`[voices] Cached: ${asset.name} (${(fs.statSync(dest).size / 1048576).toFixed(2)} MB)`);
    return;
  }
  let lastErr;
  for (const url of asset.urls) {
    try {
      console.log(`[voices] Downloading ${asset.name} from ${url} ...`);
      const res = await fetch(url, { redirect: 'follow' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(dest, buf);
      console.log(`[voices] Saved ${asset.name} (${(buf.length / 1048576).toFixed(2)} MB)`);
      return;
    } catch (err) {
      lastErr = err;
      console.warn(`[voices] Mirror failed for ${asset.name}:`, err.message);
    }
  }
  throw new Error(`Failed to download ${asset.name}: ${lastErr?.message}`);
}

for (const asset of ASSETS) {
  await downloadWithFallback(asset);
}
console.log('[voices] All offline Mandarin neural voice models ready!');
