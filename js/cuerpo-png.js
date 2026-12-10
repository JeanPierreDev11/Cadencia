// Cuerpo 3D en PNG (public/body-3d/, generado con herramientas/cuerpo-png/): sin three.js ni WebGL, sale al instante.
// Tres capas por sexo y lado: base (piel sombreada), relieve (músculos teñidos de blanco) y zonas (canal R = músculo).
// El color se pone en un <canvas> 2D con la misma cuenta que el sombreador de js/vendor/cuerpo3d.js, en espacio lineal:
//   salida = base·(1 − 0,85·m) + m·color·(relieve − 0,15·base)   → igual que el modelo vivo, sin salto al pasar a él.
const MUSC = [null, 'ne', 'sh', 'ch', 'bi', 'fo', 'ab', 'abd', 'qu', 'ad', 'ca', 'tp', 'mb', 'la', 'lb', 'tr', 'gl', 'ha']; // = CLAVES de cuerpo3d.js
export const ANCHO = 480, ALTO = 960;

const LIN = new Float32Array(256).map((_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const SRGB = new Uint8ClampedArray(4096).map((_, i) => { const v = i / 4095; return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) + 0.5; });
const enc = (v) => SRGB[v <= 0 ? 0 : v >= 1 ? 4095 : (v * 4095 + 0.5) | 0];
const hexLin = (h) => [1, 3, 5].map((i) => LIN[parseInt(h.slice(i, i + 2), 16)]);

const imagen = (u) => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error(u)); i.src = u; });
const pixeles = (im) => { const c = document.createElement('canvas'); c.width = ANCHO; c.height = ALTO; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, ANCHO, ALTO); return x.getImageData(0, 0, ANCHO, ALTO).data; };
const pedidas = {}, capas = {};
// Descarga las capas de un lado (una vez; si falla se puede reintentar).
export function cargar(sexo, lado) {
  const k = `${sexo === 'mujer' ? 'mujer' : 'hombre'}-${lado === 'back' ? 'back' : 'front'}`;
  return pedidas[k] || (pedidas[k] = Promise.all(['base', 'relieve', 'zonas'].map((n) => imagen(`/body-3d/${k}-${n}.png`)))
    .then(([b, w, z]) => (capas[k] = { b: pixeles(b), w: pixeles(w), z: pixeles(z) }))
    .catch((e) => { delete pedidas[k]; throw e; }));
}
export const listo = (sexo, lado) => !!capas[`${sexo === 'mujer' ? 'mujer' : 'hombre'}-${lado === 'back' ? 'back' : 'front'}`];

const lienzo = (d) => { const c = document.createElement('canvas'); c.width = ANCHO; c.height = ALTO; c.getContext('2d').putImageData(new ImageData(d, ANCHO, ALTO), 0, 0); return c; };
// Cuerpo pintado con { clave: [color, opacidad] } (lo que no está, piel; con opacidad ≤ 1 sale igual que el visor 3D). Devuelve un canvas con .musculos (solo lo teñido,
// para el brillo de los stickers), o null si las capas aún no han llegado (llamar antes a cargar()).
export function pintar(sexo, lado, cols) {
  const L = capas[`${sexo === 'mujer' ? 'mujer' : 'hombre'}-${lado === 'back' ? 'back' : 'front'}`];
  if (!L) return null;
  const tabla = MUSC.map((k) => { const v = k && cols[k]; return v && v[1] > 0 ? [...hexLin(v[0]), Math.min(1 / 0.85, v[1])] : null; }); // > 1 (hasta 1/0,85): color pleno, sin piel (stickers)
  const o = new Uint8ClampedArray(L.b), mu = new Uint8ClampedArray(o.length), w = L.w, z = L.z;
  for (let i = 0; i < o.length; i += 4) {
    const t = z[i + 3] ? tabla[z[i]] : null;
    if (!t) continue;
    const m = t[3], k = 1 - 0.85 * m;
    for (let j = 0; j < 3; j++) { const B = LIN[o[i + j]], R = LIN[w[i + j]] - 0.15 * B; o[i + j] = mu[i + j] = enc(B * k + m * t[j] * (R > 0 ? R : 0)); }
    mu[i + 3] = o[i + 3];
  }
  const c = lienzo(o); c.musculos = lienzo(mu);
  return c;
}
