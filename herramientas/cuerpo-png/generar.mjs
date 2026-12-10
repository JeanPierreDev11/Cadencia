// Genera las capas PNG del cuerpo 3D (public/body-3d/) con el modelo de la app (js/vendor/cuerpo3d.js).
// Uso: node herramientas/cuerpo-png/generar.mjs  → abre la URL que imprime en un navegador con WebGL; al terminar guarda y se cierra.
// Por sexo y lado (front/back), 480 × 960 (@2x de la figura de 240 × 480), mismo encuadre que foto():
//   <sexo>-<lado>-base.png   piel sombreada, sin color (fondo transparente)
//   <sexo>-<lado>-relieve.png todos los músculos teñidos de blanco: da la luz que recibe el tinte (ver js/cuerpo-png.js)
//   <sexo>-<lado>-zonas.png  máscara de músculos: canal R = índice en CLAVES (0 = sin músculo), alfa = cuerpo
// Después, base y relieve a gris + alfa (son casi grises; pesan ~3 veces menos):
//   python -c "from PIL import Image;import glob;[Image.open(f).convert('LA').save(f,optimize=True) for f in glob.glob('public/body-3d/*-base.png')+glob.glob('public/body-3d/*-relieve.png')]"
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url)), RAIZ = path.resolve(AQUI, '../..'), SALIDA = path.join(RAIZ, 'public/body-3d');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.glb': 'model/gltf-binary' };
fs.mkdirSync(SALIDA, { recursive: true });
let faltan = 12;
const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'POST') { // /guardar?f=hombre-front-base.png  (cuerpo = PNG)
    const f = path.basename(u.searchParams.get('f') || '');
    if (!/^(hombre|mujer)-(front|back)-(base|relieve|zonas)\.png$/.test(f)) { res.writeHead(400); return res.end(); }
    const trozos = []; req.on('data', (c) => trozos.push(c)); req.on('end', () => {
      fs.writeFileSync(path.join(SALIDA, f), Buffer.concat(trozos)); res.end('ok');
      console.log('ok', 'public/body-3d/' + f, Math.round(fs.statSync(path.join(SALIDA, f)).size / 1024) + ' KB');
      if (--faltan === 0) { console.log('Listo.'); setTimeout(() => process.exit(0), 300); }
    });
    return;
  }
  const rel = u.pathname.startsWith('/models/') ? 'public' + u.pathname : u.pathname === '/' ? 'herramientas/cuerpo-png/generar.html' : u.pathname.slice(1);
  const f = path.join(RAIZ, decodeURIComponent(rel));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(Number(process.env.PUERTO) || 5199, '127.0.0.1', () => console.log(`Abre http://127.0.0.1:${srv.address().port}/ en un navegador con WebGL.`));
