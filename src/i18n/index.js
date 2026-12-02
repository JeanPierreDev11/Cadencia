// Idiomas de Cadencia: español (base) y francés.
// - t(clave, params) para los textos con clave (es.js / fr.js).
// - El resto de la interfaz (plantillas de js/*.js, escritas en español) se traduce SOBRE EL DOM ya pintado: un MutationObserver
//   pasa cada texto, placeholder, aria-label y title por tr(), que busca la frase en el diccionario (frases_fr.js) o en el mapa de
//   ejercicios (exercises_fr.js). «*» en una frase es un trozo variable (número, nombre…), que también se traduce si se puede.
// - Al volver a español se recarga la página (los textos ya traducidos del DOM no se guardan; el entreno en curso vive en localStorage).
import es from './es.js';

const CLAVE = 'cadencia_lang';
const IDIOMAS = ['es', 'fr'];
let lang = 'es';
let FR = null; // { claves, frases: Map, ejercicios, pats: [[RegExp, fr]] }
const oyentes = new Set();
const cache = new Map();

const lsGet = () => { try { return localStorage.getItem(CLAVE); } catch (e) { return null; } };
const lsSet = (v) => { try { localStorage.setItem(CLAVE, v); } catch (e) { /* modo privado */ } };

export const idioma = () => lang;
export const locale = () => (lang === 'fr' ? 'fr-FR' : 'es-ES');
export const onLanguage = (f) => { oyentes.add(f); return () => oyentes.delete(f); };

// ?lang=fr|es (y se recuerda) > elección guardada en este dispositivo > idioma del navegador.
export function detectarIdioma() {
  let url = null;
  try { url = new URLSearchParams(location.search).get('lang'); } catch (e) { /* sin location */ }
  if (IDIOMAS.includes(url)) { lsSet(url); return url; }
  const ls = lsGet();
  if (IDIOMAS.includes(ls)) return ls;
  try { return String(navigator.language || '').toLowerCase().startsWith('fr') ? 'fr' : 'es'; } catch (e) { return 'es'; }
}
// true si el idioma lo eligió la persona (URL o guardado), no el navegador: sirve para no pisarlo con el del perfil.
export const idiomaElegido = () => IDIOMAS.includes(lsGet());

export function t(clave, params) {
  const s = (lang === 'fr' && FR && FR.claves[clave]) || es[clave] || clave;
  return params ? s.replace(/\{(\w+)\}/g, (m, k) => (params[k] != null ? params[k] : m)) : s;
}

// Selector compacto ES | FR (cabecera de la portada y Configuración). Lo atiende app.js (data-act="lang"). translate="no": las siglas no se traducen.
export const selectorHTML = (cls = '') => `<div class="seg lang-seg ${cls}" role="group" aria-label="${t('lang.selector')}" translate="no">${IDIOMAS.map((k) => `<button type="button" data-act="lang" data-v="${k}" lang="${k}" aria-pressed="${lang === k}" title="${t('lang.' + k)}">${k.toUpperCase()}</button>`).join('')}</div>`;

/* ---------- diccionario ---------- */
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
async function cargarFr() {
  if (FR) return FR;
  const m = await import('./fr.js');
  const frases = new Map(Object.entries(m.frases));
  // Variantes sin «*» al principio o al final: cuando el trozo variable era otra etiqueta HTML, el nodo de texto llega sin él.
  for (const [k, v] of [...frases]) {
    const k2 = k.replace(/^\*\s*/, '').replace(/\s*\*$/, ''), v2 = v.replace(/^\*\s*/, '').replace(/\s*\*$/, '');
    if (k2 !== k && (k2.match(/\*/g) || []).length === (v2.match(/\*/g) || []).length && /\p{L}{2}.*\s.*\p{L}/u.test(k2) && !frases.has(k2)) frases.set(k2, v2);
  }
  const pats = [...frases].filter(([k]) => k.includes('*') && k.replace(/\*/g, '').replace(/[^\p{L}]/gu, '').length >= 3)
    .sort((a, b) => b[0].replace(/\*/g, '').length - a[0].replace(/\*/g, '').length)
    .map(([k, v]) => [new RegExp('^' + k.split('*').map(escRe).reduce((acc, x, i, arr) => acc + (i ? (i === 1 && arr[0] === '') || (i === arr.length - 1 && x === '') ? '(.+?)' : '(.*?)' : '') + x, '') + '$', 's'), v]);
  FR = { claves: m.claves, frases, ejercicios: m.ejercicios, pats };
  return FR;
}

const SEP_FR = (p) => (/^\s*[:;!?]/.test(p) ? ' ' + p.trimStart() : p); // tipografía francesa: espacio antes de « : ; ! ? »
// Búsqueda exacta (frase o ejercicio); si empieza en minúscula, prueba con mayúscula y devuelve el resultado en minúscula.
function exacto(c) {
  const d = FR.frases.get(c) || FR.ejercicios[c];
  if (d) return d;
  const p = c.charAt(0);
  if (p !== p.toUpperCase()) { const x = FR.frases.get(p.toUpperCase() + c.slice(1)); if (x && x.charAt(1) === x.charAt(1).toLowerCase()) return x.charAt(0).toLowerCase() + x.slice(1); }
  return null;
}
function traducir(c, prof = 0) {
  const d = exacto(c);
  if (d) return d;
  if (prof > 3 || !/\p{L}/u.test(c)) return null;
  const sep = c.match(/^([·•|–—-]\s*)(\S.*)$/s); // «· Pesajes…»: el separador inicial no forma parte de la frase
  if (sep) { const x = traducir(sep[2], prof + 1); if (x) return sep[1] + x; }
  for (const [re, fr] of FR.pats) {
    const m = c.match(re);
    if (m) { let i = 0; return fr.replace(/\*/g, () => { const v = m[++i] || ''; const k = v.trim(); return k ? v.replace(k, traducir(k, prof + 1) || k) : v; }); }
  }
  // Separadores o puntuación en los bordes («· Pesajes…», «Guardar:», «Cargando…»)
  const b = c.match(/^([\s·•|,;:–—-]*)(.*?\S)([\s:;.,…!?]*)$/su);
  if (b && (b[1] || b[3])) { const x = traducir(b[2], prof + 1); if (x) return b[1] + x + SEP_FR(b[3]); }
  // «X (Y)», «A · B», «A: B», «A, B, C»: se traduce cada trozo si alguno tiene traducción.
  const pa = c.match(/^(.*?\S)\s*\(([^()]*)\)$/s);
  if (pa) { const conP = exacto(`(${pa[2]})`), x = traducir(pa[1], prof + 1) || pa[1], y = (conP && conP.replace(/^\(|\)$/g, '')) || traducir(pa[2], prof + 1) || pa[2]; if (x !== pa[1] || y !== pa[2]) return `${x} (${y})`; }
  for (const sep of [' · ', ': ', ', ', ' / ']) {
    if (!c.includes(sep)) continue;
    const p = c.split(sep), q = p.map((x) => traducir(x.trim(), prof + 1) || x);
    if (q.some((x, i) => x !== p[i])) return q.join(sep === ': ' ? ' : ' : sep);
  }
  return null;
}
// Traduce un texto en español al idioma activo (si no hay traducción, lo devuelve igual). Conserva los espacios de los bordes.
export function tr(s) {
  if (lang !== 'fr' || !FR || typeof s !== 'string') return s;
  const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), c = m[2];
  if (!c || !/\p{L}/u.test(c)) return s;
  let out = cache.get(c);
  if (out === undefined) { out = traducir(c); if (cache.size > 5000) cache.clear(); cache.set(c, out); }
  return out == null ? s : m[1] + out + m[3];
}

/* ---------- ejercicios ---------- */
const nombreDe = (x) => (typeof x === 'string' ? x : (x && x.n) || '');
// Nombre visible del ejercicio en el idioma activo (lo guardado en entrenos y rutinas sigue siendo el nombre en español).
export const getExerciseName = (x) => { const n = nombreDe(x); return (lang === 'fr' && FR && FR.ejercicios[n]) || n; };
// Nombre en francés (si el diccionario está cargado) para el buscador, sea cual sea el idioma activo.
export const nombreFr = (x) => (FR && FR.ejercicios[nombreDe(x)]) || '';
// Pasos de «Cómo realizarlo» en el idioma activo; `pautas` es la función de js/tecnica.js.
export const getExerciseInstructions = (x, pautas) => { const p = pautas(x); return { pasos: p.pasos.map(tr), equipo: tr(p.equipo) }; };

/* ---------- traducción del DOM ---------- */
const ATRS = ['placeholder', 'aria-label', 'title', 'alt'];
const SALTAR = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'NOSCRIPT']);
let obs = null;

const saltar = (el) => !el || SALTAR.has(el.nodeName) || !!el.closest('[translate="no"], .notranslate');
function trTexto(n) {
  const v = n.nodeValue;
  if (!v || !/\p{L}/u.test(v) || saltar(n.parentElement)) return;
  const fr = tr(v);
  if (fr !== v) n.nodeValue = fr;
}
function trAtrs(el) {
  if (saltar(el)) return;
  for (const a of ATRS) {
    const v = el.getAttribute(a);
    if (!v || !/\p{L}/u.test(v)) continue;
    const fr = tr(v);
    if (fr !== v) el.setAttribute(a, fr);
  }
  if (el.nodeName === 'INPUT' && /^(button|submit)$/i.test(el.type) && el.value) { const fr = tr(el.value); if (fr !== el.value) el.value = fr; }
}
// Elemento con texto partido por etiquetas en línea («Te avisamos a las <b>10:00</b>…»): se busca la plantilla entera con «*» por cada
// etiqueta y se reparten los trozos en francés entre los nodos de texto, sin tocar las etiquetas (su texto se traduce aparte).
const EN_LINEA = new Set(['B', 'STRONG', 'EM', 'I', 'SPAN', 'SMALL', 'A', 'U', 'MARK', 'TIME', 'BR', 'SUP', 'SUB', 'CODE']);
function trElemento(el) {
  const hijos = [...el.childNodes];
  if (hijos.length < 2 || !hijos.some((n) => n.nodeType === 1) || !hijos.some((n) => n.nodeType === 3 && /\p{L}/u.test(n.nodeValue))) return;
  if (hijos.some((n) => n.nodeType === 1 && !EN_LINEA.has(n.nodeName)) || hijos.some((n) => n.nodeType !== 1 && n.nodeType !== 3)) return;
  const huecos = [[]]; // nodos de texto entre etiquetas
  for (const n of hijos) { if (n.nodeType === 3) huecos[huecos.length - 1].push(n); else huecos.push([]); }
  const clave = huecos.map((h) => h.map((n) => n.nodeValue).join('')).join('*').replace(/\s+/g, ' ').trim();
  const fr = FR.frases.get(clave);
  if (!fr) return;
  const partes = fr.split('*');
  if (partes.length !== huecos.length) return;
  huecos.forEach((h, i) => {
    const orig = h.map((n) => n.nodeValue).join(''), p = partes[i].trim();
    const txt = p ? orig.match(/^\s*/)[0] + p + orig.match(/\s*$/)[0] : orig.replace(/\S+/g, '').replace(/\s+/g, ' '); // conserva los espacios de los bordes
    if (h.length) { h[0].nodeValue = txt; for (const n of h.slice(1)) n.nodeValue = ''; }
    else if (p) el.insertBefore(document.createTextNode((i ? ' ' : '') + p + ' '), hijos.filter((n) => n.nodeType === 1)[i] || null);
  });
}
function recorrer(raiz) {
  if (!raiz) return;
  if (raiz.nodeType === 3) { trTexto(raiz); return; }
  if (raiz.nodeType !== 1 && raiz.nodeType !== 11) return;
  if (raiz.nodeType === 1) { if (saltar(raiz)) return; trAtrs(raiz); trElemento(raiz); }
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeType === 1 && SALTAR.has(n.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) trTexto(n); else { trAtrs(n); trElemento(n); } }
}
function alCambiar(muts) {
  obs.disconnect();
  for (const m of muts) {
    if (m.type === 'childList') { m.addedNodes.forEach(recorrer); if (m.target.nodeType === 1 && !saltar(m.target)) trElemento(m.target); }
    else if (m.type === 'characterData') trTexto(m.target);
    else if (m.type === 'attributes') trAtrs(m.target);
  }
  if (lang === 'fr') observar();
}
function observar() {
  if (!obs) obs = new MutationObserver(alCambiar);
  obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRS });
}
/* ---------- textos que no pasan por el DOM: diálogos nativos y dibujos en canvas (imágenes para compartir) ---------- */
let parcheado = false;
function parches() {
  if (parcheado) return;
  parcheado = true;
  for (const f of ['alert', 'confirm', 'prompt']) { const orig = window[f]; if (typeof orig === 'function') window[f] = function (msg, ...r) { return orig.call(this, tr(msg), ...r); }; }
  const P = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  if (P) for (const f of ['fillText', 'strokeText', 'measureText']) { const orig = P[f]; P[f] = function (txt, ...r) { return orig.call(this, tr(txt), ...r); }; }
}

// Cambia el idioma: carga el francés si hace falta, traduce/restaura lo pintado y avisa a la app para que vuelva a pintar.
export async function setLanguage(l, { guardar = true } = {}) {
  l = IDIOMAS.includes(l) ? l : 'es';
  if (l === 'fr') {
    try { await cargarFr(); } catch (e) { console.warn('No se pudo cargar el francés', e); l = 'es'; }
  }
  const cambia = l !== lang;
  if (guardar) lsSet(l);
  if (cambia && l === 'es') { // de francés a español: recarga limpia (sin ?lang=fr, que volvería a mandar)
    try { const u = new URL(location.href); u.searchParams.delete('lang'); history.replaceState(history.state, '', u); } catch (e) { /* sin history */ }
    location.reload();
    return l;
  }
  lang = l;
  try { document.documentElement.lang = l; } catch (e) { /* sin DOM */ }
  if (l === 'fr') { parches(); recorrer(document.body); observar(); }
  if (cambia) oyentes.forEach((f) => { try { f(l); } catch (e) { console.error(e); } });
  return l;
}

// Arranque: decide el idioma y, si es francés, oculta la página hasta tener el diccionario (máx. 2,5 s) para no enseñar el español un instante.
export function iniciarIdioma() {
  const l = detectarIdioma();
  try { document.documentElement.lang = l; } catch (e) { /* sin DOM */ }
  if (l !== 'fr') return Promise.resolve('es');
  const html = document.documentElement;
  html.classList.add('i18n-cargando');
  const fuera = () => html.classList.remove('i18n-cargando');
  const tope = setTimeout(fuera, 2500);
  return setLanguage('fr', { guardar: false }).finally(() => { clearTimeout(tope); fuera(); });
}
