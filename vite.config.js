// Compilación de Cadencia con Vite.
//   npm run dev     → servidor local con recarga (http://localhost:5173)
//   npm run build   → carpeta dist/ minificada (esbuild), lista para Firebase Hosting
//
// - public/ (manifest.webmanifest e icons/) se copia tal cual a dist/.
// - sw.js (service worker) se genera en dist/ con la lista real de archivos y una versión nueva en cada build.
// - Sin ofuscación (2.33): inflaba el JS principal y empeoraba el gzip; la seguridad está en las reglas y las Cloud Functions, no en el cliente.
import { defineConfig, transformWithEsbuild } from 'vite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// Genera dist/sw.js: rellena SHELL con todos los archivos del build y VERSION con una huella del contenido.
// Así cada publicación actualiza los móviles sola (ya no hay que subir «cadencia-vNN» a mano).
function serviceWorker() {
  return {
    name: 'cadencia-sw',
    apply: 'build',
    async generateBundle(_opts, bundle) {
      const publicos = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
      const propios = Object.keys(bundle).filter((f) => !f.includes('zxing') && !f.includes('cuerpo3d') && !/(^|\/)fr-[\w-]+\.js$/.test(f) /* francés: solo quien lo usa (la SW lo guarda al pedirlo) */ && !f.endsWith('.map') && f !== 'index.html');
      const archivos = ['./', './index.html', ...[...propios, ...publicos].map((f) => './' + f)];
      const huella = createHash('sha256').update(archivos.join('|')).digest('hex').slice(0, 10);
      let sw = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
      sw = sw
        .replace("const VERSION = 'cadencia-dev';", `const VERSION = 'cadencia-${huella}';`)
        .replace("const SHELL = ['./', './index.html'];", `const SHELL = ${JSON.stringify(archivos)};`);
      if (!sw.includes(`cadencia-${huella}`)) this.error('sw.js: no encuentro las líneas VERSION/SHELL para rellenar');
      const min = await transformWithEsbuild(sw, 'sw.js', { minify: true, legalComments: 'none' });
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: min.code });
    },
  };
}

export default defineConfig({
  base: '/',
  publicDir: 'public',
  plugins: [serviceWorker()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020',
    sourcemap: false, // sin mapas: así nadie puede reconstruir el código original desde el navegador
    minify: 'esbuild',
    cssMinify: true,
    assetsDir: 'assets',
    chunkSizeWarningLimit: 1500,
    // Catálogo de ExerciseDB en su propio archivo: se descarga en paralelo con el principal y queda en caché
    // aunque cambie el código de la app. shortcut: no es diferido (entreno.js lo lee al arrancar); diferirlo exige hacer asíncrono el catálogo.
    rollupOptions: { output: { manualChunks: (id) => (id.includes('/js/ejercicios-db.js') ? 'ejercicios-db' : undefined) } },
  },
  esbuild: {
    legalComments: 'none',
  },
  server: { port: 5173 },
});
