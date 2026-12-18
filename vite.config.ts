import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { ttsTestLoggerPlugin } from './testHtml/ttsTestLoggerPlugin';

export default defineConfig({
  plugins: [react(), tailwindcss(), ttsTestLoggerPlugin()],
  base: './',
  worker: {
    format: 'es',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
