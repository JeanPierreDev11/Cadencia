// Librerías de terceros desde un CDN, solo cuando se usan (con huella SRI para que nadie pueda cambiar el archivo):
// Leaflet al abrir el mapa de rutas y Cropper.js al recortar la foto de perfil. Así no frenan la primera carga.
const LIBS = {
  leaflet: {
    global: 'L',
    css: ['https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='],
    js: ['https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='],
  },
  cropper: {
    global: 'Cropper',
    css: ['https://cdn.jsdelivr.net/npm/cropperjs@1.6.2/dist/cropper.min.css', 'sha384-6LFfkTKLRlzFtgx8xsWyBdKGpcMMQTkv+dB7rAbugeJAu1Ym2q1Aji1cjHBG12Xh'],
    js: ['https://cdn.jsdelivr.net/npm/cropperjs@1.6.2/dist/cropper.min.js', 'sha384-jrOgQzBlDeUNdmQn3rUt/PZD+pdcRBdWd/HWRqRo+n2OR2QtGyjSaJC0GiCeH+ir'],
  },
};
const cargas = new Map();

const etiqueta = (tag, attrs) => new Promise((ok, mal) => {
  const e = document.createElement(tag);
  Object.assign(e, attrs, { crossOrigin: 'anonymous' });
  e.onload = ok; e.onerror = () => { e.remove(); mal(new Error('No se ha podido cargar ' + (attrs.src || attrs.href))); };
  document.head.appendChild(e);
});

// Devuelve una promesa con la librería (window.L / window.Cropper). Si falla, la siguiente llamada lo reintenta.
export function cargarLib(nombre) {
  const l = LIBS[nombre];
  if (window[l.global]) return Promise.resolve(window[l.global]);
  if (!cargas.has(nombre)) {
    const p = Promise.all([
      etiqueta('link', { rel: 'stylesheet', href: l.css[0], integrity: l.css[1] }),
      etiqueta('script', { src: l.js[0], integrity: l.js[1] }),
    ]).then(() => window[l.global]);
    p.catch(() => cargas.delete(nombre));
    cargas.set(nombre, p);
  }
  return cargas.get(nombre);
}
