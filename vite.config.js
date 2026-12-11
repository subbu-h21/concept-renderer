import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// The Node server (server/index.mjs) runs Vite in middleware mode, so this
// config is loaded by that server — there is no separate `vite` process.
export default defineConfig({
  plugins: [react()],
  resolve: {
    // three.js addons import from 'three'. Point the bare specifier at the
    // WebGPU build so the app never loads two copies of three.js.
    alias: [{ find: /^three$/, replacement: 'three/webgpu' }],
  },
  server: {
    // Generated scenes and lesson files are served by our own server under
    // /data and are reloaded explicitly; Vite must not watch or HMR them.
    watch: { ignored: ['**/scenes/**', '**/lessons/**', '**/.git/**'] },
  },
  build: {
    rollupOptions: {
      input: {
        app: resolve(import.meta.dirname, 'index.html'),
        player: resolve(import.meta.dirname, 'player.html'),
      },
    },
  },
});
