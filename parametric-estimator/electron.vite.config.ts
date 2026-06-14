// =====================================================================
// electron.vite.config.ts
// Named inputs make output paths deterministic:
//   electron/main.ts    -> out/main/main.js
//   electron/preload.ts -> out/preload/preload.js
//   src/renderer/*      -> out/renderer/
// better-sqlite3 is externalized so its native .node binary loads at
// runtime (unpacked from asar) instead of being bundled.
// =====================================================================
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { main: resolve(__dirname, 'electron/main.ts') },
        external: ['better-sqlite3'],
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { preload: resolve(__dirname, 'electron/preload.ts') },
      },
    },
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    plugins: [react()],
    resolve: { alias: { '@': resolve(__dirname, 'src') } },
    server: { fs: { allow: [resolve(__dirname)] } },
    build: {
      rollupOptions: { input: resolve(__dirname, 'src/renderer/index.html') },
    },
  },
});
