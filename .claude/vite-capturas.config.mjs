// Solo para capturas de la promo: la app en "modo prueba" (datos en localStorage, sin Firebase). No toca el repo.
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { port: 5174, strictPort: true },
  plugins: [{
    name: 'sin-firebase', enforce: 'pre',
    transform(code, id) {
      if (id.split('?')[0].split(String.fromCharCode(92)).join('/').endsWith('/js/config.js')) return code.replace('export const FIREBASE_CONFIG = {', 'export const FIREBASE_CONFIG = null && {');
    },
  }],
});
