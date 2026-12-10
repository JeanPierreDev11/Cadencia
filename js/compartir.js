// Compartir entreno (45; rediseño 2.20): tres piezas al estilo de los stickers de Strava para Stories.
//  · Sticker entreno: PNG transparente. Título, 3 métricas, cuerpo 3D (frente/espalda) iluminado en amarillo y marca abajo.
//  · Sticker PR: PNG transparente. Récord de la sesión (o su mejor levantamiento) y la mejora frente al anterior.
//  · Tarjeta 9:16: fondo Obsidian (o tu foto con degradado), métricas, cuerpo 3D, nota del Coach AI y top ejercicios con PR.
// Los stickers tienen tinta blanca, negra o amarilla; el amarillo de músculos y cifras clave se queda siempre.
// Todo se DIBUJA en un <canvas> 2D (html2canvas y SVG con foreignObject fallan en iOS Safari con fuentes y SVG).
// Textos: el canvas se traduce solo (src/i18n parchea fillText/measureText), pero lo que se parte en líneas o se dibuja
// letra a letra se traduce ANTES con tr() para que la frase entera esté en el diccionario.
// Nunca se recorta con «…»: los textos largos bajan de tamaño o pasan a 2 líneas.
import { esc, fmtDate, toast, I } from './util.js';
import * as E from './entreno.js';
import { tr, locale } from '../src/i18n/index.js';

/* ---------- constantes fáciles de editar ---------- */
export const TEXTO_ETIQUETA = 'Etiqueta a @cadenciafit.app';
const AMARILLO = '#F2C116', CARBON = '#0E0E11', W = 1080, H_TARJETA = 1920;
const ESCALA_EXPORT = 2;   // 1080 px de base × 2 = 2160 px de ancho (≤ 16 M px, el máximo de iOS)
const ESCALA_PREVIA = 0.6;
const FOTO_MAX = 2400;     // lado mayor al que se reduce la foto del carrete
export const PLANTILLAS = [{ id: 'sticker', n: 'Sticker entreno' }, { id: 'pr', n: 'Sticker PR' }, { id: 'tarjeta', n: 'Tarjeta 9:16' }];
const TINTAS = [['blanco', 'Blanco', '#FFFFFF'], ['negro', 'Negro', '#16161A'], ['amarillo', 'Amarillo', AMARILLO]];

const FUENTE = "'Archivo', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
// an = ancho de Archivo (fuente variable 62–125 %): 'condensed' para las cifras y títulos grandes de los stickers
const fnt = (peso, px, an = '') => `${an ? `${an} ` : ''}${peso} ${Math.round(px * 10) / 10}px ${FUENTE}`;
const T = (s) => tr(String(s == null ? '' : s));
const MAY = (s) => T(s).toLocaleUpperCase();
const rgba = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
const num = (n, d = 0) => { try { return new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }).format(n); } catch (e) { return String(n); } }; // «4.134» también en español
const kgTxt = (v) => { const r = Math.round(v * 10) / 10; return num(r, Number.isInteger(r) ? 0 : 1); };

function tema(pl, tinta, conFoto) {
  if (pl === 'tarjeta') return { ink: '#FFFFFF', mute: 'rgba(255,255,255,.6)', linea: 'rgba(255,255,255,.1)', card: conFoto ? 'rgba(14,14,17,.66)' : 'rgba(255,255,255,.045)', borde: 'rgba(255,255,255,.1)', base: 'rgba(255,255,255,.14)', sombra: conFoto ? { c: 'rgba(0,0,0,.5)', b: 14 } : null };
  const ink = (TINTAS.find(([k]) => k === tinta) || TINTAS[0])[2];
  // sombra suave y discreta: se lee sobre cualquier foto sin parecer un recorte
  return { ink, mute: rgba(ink, 0.74), linea: rgba(ink, 0.3), base: rgba(ink, 0.22), sombra: { c: tinta === 'negro' ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.42)', b: 18 } };
}

/* ---------- datos ---------- */
const durTxt = (min) => { min = Math.round(min || 0); return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`; };

// Mejor serie de un ejercicio: si superó su récord anterior, la del récord; si no, la de mayor peso (a igual peso, más reps).
function mejorSerie(e, prev) {
  const lados = (s) => (e.uni ? E.ladosSerie(s) : [{ kg: Number(s.kg) || 0, reps: Number(s.reps) || 0 }]);
  let pesada = null, tope = null;
  for (const s of E.trabajo(e.series)) for (const l of lados(s)) {
    if (!l.reps) continue;
    const score = l.kg > 0 ? l.kg * (1 + l.reps / 30) : l.reps; // mismo criterio que E.records (Epley)
    if (!pesada || l.kg > pesada.kg || (l.kg === pesada.kg && l.reps > pesada.reps)) pesada = { kg: l.kg, reps: l.reps };
    if (!tope || score > tope.score) tope = { kg: l.kg, reps: l.reps, score };
  }
  if (!pesada) return null;
  const antes = prev.get(String(e.n || '').trim().toLowerCase());
  const pr = antes > 0 && tope.score > antes + 1e-9;
  const s = pr ? tope : pesada, porLado = !e.uni && E.cargaDe(e) === 'por_lado';
  return { n: String(E.canon(e.n) || e.n || '').trim(), set: s.kg > 0 ? `${kgTxt(s.kg)} kg${porLado ? ' c/u' : ''} × ${s.reps}` : `${s.reps} reps`, pr };
}

export function datosDe(w, ws, perfil, user, ai) {
  const fuerza = (w.ejercicios || []).filter((e) => !E.exCardio(e));
  const prev = new Map(E.records((ws || []).filter((x) => x.id !== w.id && x.fecha <= w.fecha)).gym.map((r) => [r.key, r.best.score]));
  const ejercicios = fuerza.map((e) => mejorSerie(e, prev)).filter(Boolean);
  const mus = E.seriesPorMusculo(w), max = Math.max(0, ...Object.values(mus)), inten = {};
  for (const k of Object.keys(mus)) if (mus[k] > 0 && max > 0) inten[k] = 0.5 + 0.5 * (mus[k] / max); // todo músculo trabajado se ve; el más cargado brilla más
  return {
    id: w.id, nombre: String(w.nombre || E.TIPOS[w.tipo] || 'Entreno').trim(), fecha: w.fecha,
    min: w.min || 0, dur: durTxt(w.min), series: E.seriesDe(w), vol: Math.round(E.volumenDe(w)), nEj: fuerza.length,
    ejercicios, usuario: usuarioDe(perfil), inten,
    ai: ai && Number.isFinite(Number(ai.nota)) ? { nota: Number(ai.nota) } : null,
  };
}
const usuarioDe = (p) => (p && p.usuario ? `@${p.usuario}` : ''); // solo si tiene @usuario configurado
// Métricas de los stickers y la tarjeta. Sin volumen (privacidad) entra el nº de ejercicios.
const metricas = (d, vol) => [[d.dur, 'Duración'], [String(d.series), 'Series'], vol ? [`${num(d.vol)} kg`, 'Volumen'] : [String(d.nEj), 'Ejercicios']];

// Sin récord en la sesión: su mejor levantamiento (la serie más pesada; a igual peso, más reps).
function mejorLevantamiento(w) {
  let m = null;
  for (const e of (w.ejercicios || []).filter((x) => !E.exCardio(x))) for (const s of E.trabajo(e.series)) {
    for (const l of (e.uni ? E.ladosSerie(s) : [{ kg: Number(s.kg) || 0, reps: Number(s.reps) || 0 }])) {
      if (l.reps && (!m || l.kg > m.kg || (l.kg === m.kg && l.reps > m.reps))) m = { ejercicio: String(E.canon(e.n) || e.n || '').trim(), kg: l.kg, reps: l.reps, porLado: !e.uni && E.cargaDe(e) === 'por_lado', fecha: w.fecha, mejor: true };
    }
  }
  return m;
}

/* ---------- récord personal (79) ---------- */
// Una tarjeta por ejercicio: si en la sesión batió 1RM y peso máximo, manda el peso levantado de verdad.
export function tarjetasPR(prs) {
  const map = new Map();
  for (const p of prs || []) { const k = `${p.ejercicio}|${p.porLado}`; if (!map.has(k) || p.tipo === 'Peso máximo') map.set(k, p); }
  return [...map.values()];
}
// Con `tipo` viene de un entreno (récord batido); sin él, de Récords (la mejor serie de siempre); `mejor` = mejor levantamiento.
export function textosPR(p) {
  const orm = p.tipo === '1RM est.', lado = p.porLado && p.kg > 0 ? ' · por lado' : '';
  const sub = `${orm ? '1RM estimado' : p.mejor ? 'Mejor serie de la sesión' : p.tipo === 'Peso máximo' ? 'Peso máximo' : 'Mejor serie'}${lado}`;
  return {
    etiqueta: p.mejor ? 'Mejor levantamiento' : 'Récord personal',
    nombre: p.ejercicio,
    cifra: orm ? `${kgTxt(p.valorNuevo)} KG` : p.kg > 0 ? `${kgTxt(p.kg)} KG × ${p.reps}` : `${p.reps} REPS`,
    sub, mejora: p.tipo && p.mejoraAbs > 0 ? `+${kgTxt(p.mejoraAbs)} KG` : '',
    serie: orm ? `Serie: ${p.serieTexto}` : '',
    fecha: p.fecha ? fmtDate(p.fecha, { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase() : '',
  };
}

/* ---------- siluetas planas (solo mientras llega el cuerpo 3D, o si no hay WebGL). viewBox 200 × 420 ---------- */
const BASE = [
  { d: 'M64 68 Q100 56 136 68 L132 120 Q128 148 124 170 L120 198 L80 198 L76 170 Q72 148 68 120 Z', u: 1 },
  { d: 'M92 44 L108 44 L110 62 L90 62 Z', u: 1 },
  { d: 'M46 84 Q44 112 46 140 L66 140 Q68 112 68 88 Z' },
  { d: 'M45 144 L65 144 L60 198 L44 198 Q43 170 45 144 Z' },
  { d: 'M44 200 Q51 196 59 200 Q61 214 55 222 Q47 222 44 212 Z' },
  { d: 'M78 198 L99 200 L97 296 L80 296 Q70 250 78 198 Z' },
  { d: 'M80 300 L96 300 L92 392 L83 392 Q77 346 80 300 Z' },
  { d: 'M82 394 L93 394 L97 412 L76 412 Q76 398 82 394 Z' },
];
const REGIONES = {
  front: [
    { k: 'sh', d: ['M50 72 Q54 64 66 66 L72 70 L70 98 Q60 104 52 98 Q46 86 50 72 Z'] },
    { k: 'ch', d: ['M98 68 L74 70 L72 96 Q78 108 98 106 Z'] },
    { k: 'ab', d: ['M84 110 L98 110 L98 178 Q90 180 84 172 Z', 'M74 112 L82 112 L82 170 L78 164 Q74 140 74 112 Z'] },
    { k: 'bi', d: ['M50 100 L68 102 L67 138 L48 138 Q47 118 50 100 Z'] },
    { k: 'fo', d: ['M47 144 L66 144 L61 196 L45 196 Q44 170 47 144 Z'] },
    { k: 'qu', d: ['M76 206 L92 208 L91 292 L80 292 Q70 250 76 206 Z'] },
    { k: 'ad', d: ['M93 208 L99 210 L98 278 L92 290 Z'] },
    { k: 'ca', d: ['M81 304 L96 304 L92 388 L84 388 Q78 346 81 304 Z'] },
    { k: 'ne', d: ['M92 44 L108 44 L110 62 L90 62 Z'], u: 1 },
  ],
  back: [
    { k: 'tp', d: ['M100 58 L88 62 L72 70 L76 80 L90 84 L100 96 Z'] },
    { k: 'sh', d: ['M50 72 Q54 64 66 66 L72 70 L70 98 Q60 104 52 98 Q46 86 50 72 Z'] },
    { k: 'la', d: ['M72 88 L90 104 L90 150 L84 152 Q70 124 72 88 Z'] },
    { k: 'mb', d: ['M90 90 L99 100 L99 130 L90 128 Z'] },
    { k: 'lb', d: ['M90 136 L99 136 L99 176 L92 176 Z'] },
    { k: 'tr', d: ['M50 100 L68 102 L67 138 L48 138 Q47 118 50 100 Z'] },
    { k: 'fo', d: ['M47 144 L66 144 L61 196 L45 196 Q44 170 47 144 Z'] },
    { k: 'abd', d: ['M70 188 L78 184 L76 208 L69 204 Z'] },
    { k: 'gl', d: ['M79 182 L99 182 L99 214 Q84 222 76 208 Q74 194 79 182 Z'] },
    { k: 'ha', d: ['M77 222 L98 218 L96 292 L80 292 Q72 256 77 222 Z'] },
    { k: 'ca', d: ['M80 300 L97 300 L93 384 L83 384 Q76 340 80 300 Z'] },
    { k: 'ne', d: ['M92 44 L108 44 L110 62 L90 62 Z'], u: 1 },
  ],
};
const P2D = new Map();
const trazo = (d) => { let p = P2D.get(d); if (!p) { p = new Path2D(d); P2D.set(d, p); } return p; };
function silueta(ctx, lado, x, y, s, d, t, K) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const espejo = (fn) => { fn(); ctx.save(); ctx.translate(200, 0); ctx.scale(-1, 1); fn(); ctx.restore(); };
  const pintar = (items) => { for (const r of items) { const f = () => r.d.forEach((q) => ctx.fill(trazo(q))); if (r.u) f(); else espejo(f); } };
  ctx.fillStyle = t.base;
  ctx.beginPath(); ctx.ellipse(100, 26, 16, 20, 0, 0, Math.PI * 2); ctx.fill();
  pintar(BASE.map((b) => ({ d: [b.d], u: b.u })));
  ctx.shadowColor = AMARILLO; ctx.shadowBlur = 20 * K;
  for (const r of REGIONES[lado].filter((q) => d.inten[q.k])) { ctx.fillStyle = rgba(AMARILLO, (0.45 + 0.55 * d.inten[r.k]).toFixed(3)); pintar([r]); }
  ctx.restore();
}

/* ---------- cuerpo 3D (el mismo modelo de la app: js/vendor/cuerpo3d.js, renderer compartido que ya se libera allí) ---------- */
const figs = new Map(), figsOk = new Map(); // clave → Promise<Image|null> / Image|null ya resuelto
function fig3D(sexo, inten, lado) {
  const cols = {}; for (const k of Object.keys(inten)) cols[k] = [AMARILLO, +inten[k].toFixed(2)];
  const k = `${sexo}|${lado}|${JSON.stringify(cols)}`;
  if (!figs.has(k)) {
    if (figs.size > 12) { figs.clear(); figsOk.clear(); }
    figs.set(k, import('./vendor/cuerpo3d.js')
      .then((m) => m.foto(sexo, cols, lado, 720, 1440))
      .then((url) => url && new Promise((ok) => { const im = new Image(); im.onload = () => { URL.revokeObjectURL(url); ok(im); }; im.onerror = () => ok(null); im.src = url; }))
      .catch(() => null)
      .then((im) => { figsOk.set(k, im || null); return im; }));
  }
  return { listo: figsOk.has(k), im: figsOk.get(k), p: figs.get(k) };
}
const figuras3D = (d, o) => [fig3D(o.sexo, d.inten, 'front'), fig3D(o.sexo, d.inten, 'back')];

/* ---------- pincel ---------- */
function pincel(ctx, t, K) {
  const sombra = (on) => { if (on && t.sombra) { ctx.shadowColor = t.sombra.c; ctx.shadowBlur = t.sombra.b * K; ctx.shadowOffsetY = 2 * K; } else { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; } };
  // tab = cifras tabulares: el canvas 2D no admite font-variant-numeric, así que cada dígito ocupa el ancho del «0»
  const anchos = (q, px, e, tab) => { const w0 = tab ? ctx.measureText('0').width : 0; return [...q].map((ch) => (tab && /\d/.test(ch) ? w0 : ctx.measureText(ch).width) + e * px); };
  const ancho = (q, peso, px, { e = 0, tab = false, an = '' } = {}) => { ctx.font = fnt(peso, px, an); return e || tab ? anchos(q, px, e, tab).reduce((a, b) => a + b, 0) - e * px : ctx.measureText(q).width; };
  const texto = (q, x, y, { peso = 700, px = 30, color = t.ink, align = 'left', e = 0, tab = false, an = '', sin = false } = {}) => {
    const w = ancho(q, peso, px, { e, tab, an }); let x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; sombra(!sin);
    if (!e && !tab) ctx.fillText(q, x0, y);
    else { const as = anchos(q, px, e, tab); [...q].forEach((ch, i) => { ctx.fillText(ch, x0 + (tab && /\d/.test(ch) ? (as[i] - e * px - ctx.measureText(ch).width) / 2 : 0), y); x0 += as[i]; }); }
    sombra(false);
    return w;
  };
  const envolver = (q, peso, px, max, an) => {
    ctx.font = fnt(peso, px, an); const out = []; let cur = '';
    for (const p of String(q).split(/\s+/).filter(Boolean)) { const prueba = cur ? `${cur} ${p}` : p; if (!cur || ctx.measureText(prueba).width <= max) cur = prueba; else { out.push(cur); cur = p; } }
    if (cur) out.push(cur);
    return out;
  };
  // Mayor tamaño (desde px) con el que cabe en maxLin líneas de ancho max. Por debajo de pxMin deja más líneas; nunca «…».
  const ajustar = (q, peso, px, max, maxLin, pxMin = 22, an = '') => {
    for (let p = px; ; p *= 0.95) {
      const ls = envolver(q, peso, p, max, an); ctx.font = fnt(peso, p, an);
      const cabe = ls.every((l) => ctx.measureText(l).width <= max);
      if ((cabe && (ls.length <= maxLin || p <= pxMin)) || p < 6) return { px: p, ls, peso, an };
    }
  };
  // Titular: en una línea si cabe sin bajar del 70 %; si no, hasta 2 líneas al mayor tamaño posible
  const titular = (q, peso, px, max, pxMin, an) => { const r = ajustar(q, peso, px, max, 1, px * 0.7, an); return r.ls.length === 1 ? r : ajustar(q, peso, px, max, 2, pxMin, an); };
  const alto = (r, lh = 1.04) => (r.ls.length ? r.px * 0.76 + (r.ls.length - 1) * r.px * lh : 0); // de la altura de mayúsculas a la última línea
  const parrafo = (r, x, y, { color = t.ink, align = 'left', lh = 1.04, tab = false } = {}) => r.ls.forEach((l, i) => texto(l, x, y + r.px * 0.76 + i * r.px * lh, { peso: r.peso, px: r.px, an: r.an, color, align, tab }));
  const caja = (x, y, w, h, r, relleno, borde, grosor = 2) => {
    r = Math.min(r, h / 2, w / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (relleno) { ctx.fillStyle = relleno; ctx.fill(); }
    if (borde) { ctx.strokeStyle = borde; ctx.lineWidth = grosor; ctx.stroke(); }
  };
  return { sombra, ancho, texto, envolver, ajustar, titular, alto, parrafo, caja, ctx };
}

/* ---------- marca: isotipo C (cuadro amarillo, C negra, igual que el splash) + CADENCIA ---------- */
const C_PATH = 'M12 8H56V22H28V42H56V56H12Z';
function isotipo(P, x, y, h) {
  const ctx = P.ctx;
  P.sombra(true); P.caja(x, y, h, h, h * 0.2, AMARILLO); P.sombra(false);
  ctx.save();
  ctx.translate(x, y); ctx.scale(h / 512, h / 512); ctx.translate(76, 76); ctx.scale(5.5, 5.5); ctx.translate(6.8, 0); ctx.transform(1, 0, Math.tan(-12 * Math.PI / 180), 1, 0, 0);
  ctx.fillStyle = '#000000'; ctx.fill(trazo(C_PATH));
  ctx.restore();
}
const capH = (P, s, peso, px, an) => { P.ctx.font = fnt(peso, px, an); return P.ctx.measureText(s).actualBoundingBoxAscent || px * 0.72; };
// Cierre de los stickers: [C] CADENCIA grande y centrado, debajo cadenciafit.app (· @usuario). Devuelve el alto.
function sello(P, t, cx, y, h, usuario) {
  const px = h * 0.9, gap = h * 0.24, w = h + gap + P.ancho('CADENCIA', 800, px, { an: 'condensed' }), x = cx - w / 2;
  isotipo(P, x, y, h);
  P.texto('CADENCIA', x + h + gap, y + h / 2 + capH(P, 'CADENCIA', 800, px, 'condensed') / 2, { peso: 800, px, an: 'condensed', color: t.ink });
  const sub = `cadenciafit.app${usuario ? `  ·  ${usuario}` : ''}`, ps = h * 0.34;
  P.texto(sub, cx, y + h + ps * 1.45, { peso: 500, px: ps, color: t.mute, align: 'center' });
  return h + ps * 1.45 + ps * 0.3;
}

/* ---------- plantillas: dibujan y devuelven dónde acaban (los stickers se recortan a ese alto) ---------- */
const PLANT = {
  // Referencia 1: barra amarilla, título, métricas a la izquierda y cuerpo a la derecha, marca grande abajo
  sticker(P, t, d, o, K) {
    const cx = W / 2; let y = 56;
    P.sombra(true); P.caja(cx - 95, y, 190, 26, 3, AMARILLO); P.sombra(false); y += 26 + 70;
    const tit = P.titular(MAY(d.nombre), 800, 156, 960, 70, 'condensed');
    P.parrafo(tit, cx, y, { align: 'center', lh: 0.98 }); y += P.alto(tit, 0.98) + 100;
    // columna de métricas (x 90 … 520)
    const xL = 90, wL = 430, filas = metricas(d, o.vol).map(([v, l]) => ({ v, l, r: P.ajustar(v, 800, 150, wL, 1, 40, 'condensed') }));
    const hFila = (f) => 40 + 18 + f.r.px * 0.74, gapF = 58;
    const hCol = filas.reduce((a, f) => a + hFila(f), 0) + gapF * (filas.length - 1);
    // columna del cuerpo (x 536 … 1020)
    const Wf = 232, Hf = Wf * 2, gapX = 22, x0 = 1020 - Wf * 2 - gapX, hFig = Hf + 58;
    const H = Math.max(hCol, hFig);
    let yy = y + (H - hCol) / 2;
    for (const f of filas) {
      P.texto(MAY(f.l), xL, yy + 34, { peso: 600, px: 40, color: t.mute, e: 0.02 });
      P.parrafo(f.r, xL, yy + 34 + 18, { color: t.ink, tab: true });
      yy += hFila(f) + gapF;
    }
    const yf = y + (H - hFig) / 2;
    [['front', 'Frente'], ['back', 'Espalda']].forEach(([lado, n], i) => {
      const x = x0 + i * (Wf + gapX), f = fig3D(o.sexo, d.inten, lado);
      if (f.im) { P.sombra(true); P.ctx.drawImage(f.im, x, yf, Wf, Hf); P.sombra(false); } else { const s = Hf / 420; silueta(P.ctx, lado, x + (Wf - 200 * s) / 2, yf, s, d, t, K); }
      P.texto(MAY(n), x + Wf / 2, yf + Hf + 46, { peso: 600, px: 32, color: t.mute, align: 'center', e: 0.04 });
    });
    y += H + 110;
    return y + sello(P, t, cx, y, 132, o.usuario) + 56;
  },

  // Referencia 2: píldora amarilla, ejercicio, marca gigante en amarillo, comparativa y marca
  pr(P, t, p, o) {
    const cx = W / 2, x = textosPR(p); let y = 56;
    const et = MAY(x.etiqueta); let pxP = 56; while (P.ancho(et, 800, pxP, { e: 0.04 }) > 820 && pxP > 24) pxP *= 0.95;
    const wP = P.ancho(et, 800, pxP, { e: 0.04 }) + pxP * 2.1, hP = pxP * 2.1;
    P.sombra(true); P.caja(cx - wP / 2, y, wP, hP, hP / 2, AMARILLO); P.sombra(false);
    P.texto(et, cx, y + hP / 2 + capH(P, et, 800, pxP) / 2, { peso: 800, px: pxP, color: '#000000', align: 'center', e: 0.04, sin: true });
    y += hP + 84;
    const nom = P.titular(MAY(x.nombre), 800, 196, 980, 80, 'condensed');
    P.parrafo(nom, cx, y, { align: 'center', lh: 0.98 }); y += P.alto(nom, 0.98) + 48;
    const cif = P.ajustar(x.cifra, 800, 290, 1000, 1, 60, 'condensed');
    P.parrafo(cif, cx, y, { align: 'center', color: AMARILLO, tab: true }); y += P.alto(cif) + 64;
    const comp = P.ajustar(MAY(x.sub) + (x.mejora ? `  ·  ${x.mejora}` : ''), 800, 66, 980, 2, 30);
    P.parrafo(comp, cx, y, { align: 'center', lh: 1.15, tab: true }); y += P.alto(comp, 1.15);
    if (x.serie) { const s = P.ajustar(T(x.serie), 600, 44, 980, 2, 24); y += 34; P.parrafo(s, cx, y, { align: 'center', color: t.mute }); y += P.alto(s); }
    y += 100;
    return y + sello(P, t, cx, y, 124, o.usuario) + 56;
  },

  // Referencia 3: tarjeta 9:16 con cabecera de marca, métricas, cuerpo con la nota del Coach AI y top ejercicios
  tarjeta(P, t, d, o, K) {
    const ctx = P.ctx, cx = W / 2, X = 80, BW = W - 160;
    // cabecera: [C] CADENCIA con la URL debajo de la palabra
    { const h = 132, px = 96, gap = 34, wW = P.ancho('CADENCIA', 800, px), ps = 38, x = cx - (h + gap + wW) / 2, y = 120;
      isotipo(P, x, y, h);
      P.texto('CADENCIA', x + h + gap, y + 4 + capH(P, 'CADENCIA', 800, px), { peso: 800, px });
      P.texto(`cadenciafit.app${o.usuario ? `  ·  ${o.usuario}` : ''}`, x + h + gap + 2, y + h - 12, { peso: 500, px: ps, color: t.mute }); }
    const bloques = [];
    // título
    const tit = P.titular(MAY(d.nombre), 800, 108, BW, 50);
    bloques.push({ h: 34 + 44 + P.alto(tit, 1.02) + 46 + 8, draw: (y) => {
      P.texto(MAY('Entreno completado'), cx, y + 26, { peso: 600, px: 34, color: t.mute, align: 'center', e: 0.08 });
      P.parrafo(tit, cx, y + 34 + 44, { align: 'center', lh: 1.02 });
      P.caja(cx - 90, y + 34 + 44 + P.alto(tit, 1.02) + 46, 180, 8, 2, AMARILLO);
    } });
    // métricas en una tarjeta de 3 columnas
    const ms = metricas(d, o.vol), cw = BW / ms.length;
    bloques.push({ h: 200, draw: (y) => {
      P.caja(X, y, BW, 200, 28, t.card, t.borde, 2);
      ms.forEach(([v, l], i) => {
        const xc = X + cw * (i + 0.5), kg = v.endsWith(' kg'), n = kg ? v.slice(0, -3) : v;
        let px = 84; const anchoV = (q) => P.ancho(n, 800, q, { tab: true }) + (kg ? P.ancho(' kg', 600, q * 0.5) : 0); while (anchoV(px) > cw - 36 && px > 30) px *= 0.95;
        const x0 = xc - anchoV(px) / 2, w = P.texto(n, x0, y + 104, { peso: 800, px, tab: true });
        if (kg) P.texto(' kg', x0 + w, y + 104, { peso: 600, px: px * 0.5, color: t.mute });
        P.texto(MAY(l), xc, y + 156, { peso: 600, px: 30, color: t.mute, align: 'center', e: 0.04 });
        if (i) { ctx.fillStyle = t.linea; ctx.fillRect(X + cw * i, y + 40, 2, 120); }
      });
    } });
    // cuerpo + insignia del Coach AI
    const Hf = 560, Wf = Hf / 2, gapX = 60, x0 = cx - Wf - gapX / 2;
    bloques.push({ h: Hf + 60, draw: (y) => {
      [['front', 'Frente'], ['back', 'Espalda']].forEach(([lado, n], i) => {
        const x = x0 + i * (Wf + gapX), f = fig3D(o.sexo, d.inten, lado);
        const g = ctx.createRadialGradient(x + Wf / 2, y + Hf * 0.32, 0, x + Wf / 2, y + Hf * 0.32, Wf * 0.85); g.addColorStop(0, rgba(AMARILLO, 0.12)); g.addColorStop(1, rgba(AMARILLO, 0)); ctx.fillStyle = g; ctx.fillRect(x - Wf * 0.4, y, Wf * 1.8, Hf);
        if (f.im) ctx.drawImage(f.im, x, y, Wf, Hf); else { const s = Hf / 420; silueta(ctx, lado, x + (Wf - 200 * s) / 2, y, s, d, t, K); }
        P.texto(MAY(n), x + Wf / 2, y + Hf + 50, { peso: 600, px: 32, color: t.mute, align: 'center', e: 0.04 });
      });
      if (d.ai) {
        const nota = `${num(d.ai.nota, 1)}/10`, wN = P.ancho(nota, 800, 44, { tab: true }), wL = P.ancho('COACH AI', 600, 30, { e: 0.04 });
        const h = 84, w = 46 + 14 + wL + 22 + wN + 36, x = Math.min(X + BW - w, x0 + Wf + gapX + Wf * 0.3), yy = y + Hf * 0.52;
        P.caja(x, yy, w, h, h / 2, 'rgba(14,14,17,.88)', rgba(AMARILLO, 0.75), 3);
        ctx.fillStyle = AMARILLO; ctx.beginPath(); ctx.arc(x + 40, yy + h / 2, 8, 0, Math.PI * 2); ctx.fill();
        P.texto('COACH AI', x + 60, yy + h / 2 + 11, { peso: 600, px: 30, color: 'rgba(255,255,255,.7)', e: 0.04 });
        P.texto(nota, x + 60 + wL + 22, yy + h / 2 + 16, { peso: 800, px: 44, color: AMARILLO, tab: true });
      }
    } });
    // top ejercicios: primero los PR, máximo 3
    const top = [...d.ejercicios.filter((e) => e.pr), ...d.ejercicios.filter((e) => !e.pr)].slice(0, 3);
    if (top.length) {
      const pad = 44, filas = top.map((e) => {
        const wS = P.ancho(e.set, 800, 46, { tab: true }), wPR = e.pr ? P.ancho('PR', 800, 30) + 32 : 0;
        const r = P.ajustar(T(e.n), 500, 46, BW - pad * 2 - wS - 36 - (wPR ? wPR + 18 : 0), 2, 30);
        return { e, r, wS, wPR, h: P.alto(r, 1.15) + 76 };
      });
      const hL = filas.reduce((a, f) => a + f.h, 0) + 16;
      bloques.push({ h: hL, draw: (y) => {
        P.caja(X, y, BW, hL, 28, t.card, t.borde, 2);
        let yy = y + 8;
        filas.forEach((f, i) => {
          const top0 = yy + 38; P.parrafo(f.r, X + pad, top0, { lh: 1.15 });
          if (f.wPR) { ctx.font = fnt(500, f.r.px); const xl = X + pad + ctx.measureText(f.r.ls[f.r.ls.length - 1]).width + 18, yb = top0 + f.r.px * 0.76 + (f.r.ls.length - 1) * f.r.px * 1.15; P.caja(xl, yb - 44, f.wPR, 56, 12, null, AMARILLO, 3); P.texto('PR', xl + f.wPR / 2, yb - 4, { peso: 800, px: 30, color: AMARILLO, align: 'center' }); }
          P.texto(f.e.set, X + BW - pad, yy + f.h / 2 + 16, { peso: 800, px: 46, align: 'right', tab: true });
          if (i < filas.length - 1) { ctx.fillStyle = t.linea; ctx.fillRect(X + pad, yy + f.h, BW - pad * 2, 2); }
          yy += f.h;
        });
      } });
    }
    // pie de marca
    P.texto('CADENCIA', cx, H_TARJETA - 132, { peso: 800, px: 42, color: t.mute, align: 'center', e: 0.06 });
    P.texto('cadenciafit.app', cx, H_TARJETA - 86, { peso: 500, px: 34, color: t.mute, align: 'center' });
    // reparte el alto libre entre los bloques (sin zonas muertas); si no caben, se escala el conjunto
    const top0 = 120 + 132 + 70, fin = H_TARJETA - 190, suma = bloques.reduce((a, b) => a + b.h, 0), n = bloques.length, disp = fin - top0;
    let s = 1, g = 40, y = top0;
    if (suma + g * (n - 1) > disp) s = disp / (suma + g * (n - 1)); else { g = Math.min(110, (disp - suma) / Math.max(1, n - 1)); y = top0 + (disp - suma - g * (n - 1)) / 2; }
    ctx.save(); if (s < 1) { ctx.translate(cx * (1 - s), top0 * (1 - s)); ctx.scale(s, s); }
    for (const b of bloques) { b.draw(y); y += b.h + g; }
    ctx.restore();
    return H_TARJETA;
  },
};

/* ---------- fondos de la tarjeta ---------- */
let foto = null, fotoN = 0; // { c: canvas reducido, url: para la vista previa } y contador (para la caché)
function fondoTarjeta(ctx, conFoto) {
  const H = H_TARJETA, brillo = (x, y, r, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(AMARILLO, a)); g.addColorStop(1, rgba(AMARILLO, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
  if (conFoto) {
    const im = foto.c, s = Math.max(W / im.width, H / im.height), dw = im.width * s, dh = im.height * s;
    ctx.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh);
    const g = ctx.createLinearGradient(0, 0, 0, H); // degradado oscuro automático: arriba y abajo más cerrados
    [[0, 0.78], [0.25, 0.5], [0.5, 0.45], [0.75, 0.62], [1, 0.9]].forEach(([p, a]) => g.addColorStop(p, `rgba(14,14,17,${a})`));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    return;
  }
  ctx.fillStyle = CARBON; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.035)'; // rejilla técnica
  for (let x = 0; x <= W; x += 108) ctx.fillRect(x, 0, 1.5, H);
  for (let y = 0; y <= H; y += 108) ctx.fillRect(0, y, W, 1.5);
  ctx.fillStyle = 'rgba(255,255,255,.07)'; // puntos de rejilla en dos esquinas
  for (const [x0, y0] of [[54, 54], [810, 1620]]) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) ctx.fillRect(x0 + i * 54, y0 + j * 54, 5, 5);
  brillo(W, 0, W * 1.05, 0.2); brillo(0, H, W * 0.9, 0.12);
}

/* ---------- dibujo ---------- */
// pl = 'sticker' | 'pr' | 'tarjeta'; dat = datosDe() o un récord. Los stickers salen recortados al alto de su contenido.
export function dibujar(pl, dat, { tinta = 'blanco', fondo = 'oscuro', vol = true, escala = 1, sexo = '', usuario = '' } = {}) {
  const tarjeta = pl === 'tarjeta', H0 = tarjeta ? H_TARJETA : 2600, c = document.createElement('canvas');
  c.width = Math.round(W * escala); c.height = Math.round(H0 * escala);
  const ctx = c.getContext('2d', { alpha: true });
  ctx.scale(escala, escala);
  const conFoto = tarjeta && fondo === 'foto' && !!foto, t = tema(pl, tinta, conFoto);
  if (tarjeta) fondoTarjeta(ctx, conFoto);
  const fin = (PLANT[pl] || PLANT.sticker)(pincel(ctx, t, escala), t, dat, { vol, sexo, usuario: usuario || dat.usuario || '' }, escala);
  if (tarjeta) return c;
  const out = document.createElement('canvas');
  out.width = c.width; out.height = Math.ceil(fin * escala);
  out.getContext('2d').drawImage(c, 0, 0);
  return out;
}

// Fuentes: hay que esperar a Archivo (también la estrecha) antes de dibujar o el canvas usa la de repuesto (en iOS pasa a menudo).
let fuentes = null, fuentesOk = false;
export function cargarFuentes() {
  if (fuentes) return fuentes;
  const fs = typeof document !== 'undefined' && document.fonts, muestra = 'ÁÉÍÓÚÑáéíóúñ0123456789CADENCIA';
  fuentes = (fs && fs.load ? Promise.all([fnt(800, 40), fnt(600, 40), fnt(500, 40), fnt(800, 40, 'condensed')].map((f) => fs.load(f, muestra))).then(() => fs.ready) : Promise.resolve()).catch(() => {}).then(() => { fuentesOk = true; });
  return fuentes;
}

/* ---------- controlador: st.compartir = { id, modo, tinta, vista, fondo, vol, prs?, pr } ---------- */
const ICO = (d) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONOS = {
  copiar: ICO('<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>'),
  guardar: ICO('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19h14"/>'),
};
const AR_INI = { sticker: 0.86, pr: 1.05, tarjeta: W / H_TARJETA }; // proporción hasta que se dibuja la vista previa

export function crearCompartir(ctx) {
  const { st, root } = ctx;
  const render = () => ctx.render();
  const cache = new Map(), ar = {};
  let memo = null, inputFoto = null;

  const workout = () => st.compartir && st.compartir.id && (st.workouts || []).find((x) => x.id === st.compartir.id);
  const datos = () => {
    const w = workout(); if (!w) return null;
    const ai = ctx.aiDe ? ctx.aiDe(w) : null, ws = st.workouts;
    if (memo && memo.w === w && memo.ws === ws && memo.p === st.profile && memo.ai === (ai ? ai.nota : null)) return memo.d;
    const d = datosDe(w, ws, st.profile, st.user, ai);
    memo = { w, ws, p: st.profile, ai: ai ? ai.nota : null, d };
    return d;
  };
  // Récords de la pieza «Sticker PR»: los que trae la hoja; si no, los que batió este entreno; si no hubo, su mejor levantamiento.
  const prsDe = (c) => {
    if (!c.prs || !c.prs.length) {
      const w = workout();
      if (w) { const prev = (st.workouts || []).filter((x) => x.fecha <= w.fecha); const r = tarjetasPR(E.detectarNuevosPR(w, prev)); const m = r.length ? null : mejorLevantamiento(w); c.prs = r.length ? r : m ? [m] : []; }
    }
    return c.prs || [];
  };
  // Rellena lo que falte (entreno-ui.js también abre la hoja con { id, i, fondo, modo: 'pr', prs })
  const cfg = () => {
    const c = st.compartir; if (!c) return c;
    if (!PLANTILLAS.some((p) => p.id === c.modo)) c.modo = workout() ? 'sticker' : 'pr';
    if (!TINTAS.some(([k]) => k === c.tinta)) c.tinta = 'blanco';
    if (c.fondo !== 'foto') c.fondo = 'oscuro';
    if (c.vista !== 'foto') c.vista = 'cuadros';
    if (c.vol == null) c.vol = true;
    if (c.modo === 'pr' && !prsDe(c).length) c.modo = 'sticker';
    c.pr = Math.min(c.pr || 0, Math.max(0, (c.prs || []).length - 1));
    return c;
  };
  const tarjeta = () => st.compartir.prs[st.compartir.pr] || st.compartir.prs[0];
  const opciones = (escala) => { const c = st.compartir; return { tinta: c.tinta, fondo: c.fondo, vol: c.vol, escala, sexo: (st.profile && st.profile.sexo) || '', usuario: usuarioDe(st.profile) }; };
  const pieza = () => { const c = cfg(); return c.modo === 'pr' ? ['pr', tarjeta()] : [c.modo, datos()]; };

  function abrir(id, i = 0) { st.compartir = { id, modo: (PLANTILLAS[i] || PLANTILLAS[0]).id }; cfg(); render(); }
  const cerrar = () => { st.compartir = null; render(); };
  function abrirPR(prs, id = null) {
    const cards = tarjetasPR(prs);
    if (!cards.length) return;
    st.compartir = { id, modo: 'pr', prs: cards, pr: 0 }; cfg(); render();
  }

  const seg = (act, ops, actual, label, cls = 'cp-seg') => `<div class="opc-fila ${cls}" role="group" aria-label="${label}">${ops.map(([k, n]) => `<button type="button" data-act="${act}" data-v="${k}" aria-pressed="${actual === k}">${n}</button>`).join('')}</div>`;

  function sheetHTML() {
    const c = cfg(); if (!c) return '';
    const w = workout(), pr = c.modo === 'pr';
    if (!pr && !datos()) return '';
    const modos = w ? seg('cp-modo', PLANTILLAS.filter((p) => p.id !== 'pr' || prsDe(c).length).map((p) => [p.id, p.n]), c.modo, 'Qué compartir', 'cp-seg cp-modos') : '';
    const varios = pr && c.prs.length > 1 ? `<div class="cp-prs" role="group" aria-label="Ejercicios con récord">${c.prs.map((q, i) => `<button type="button" data-act="cp-pr" data-v="${i}" aria-pressed="${i === c.pr}">${esc(q.ejercicio)}</button>`).join('')}</div>` : '';
    const stk = c.modo !== 'tarjeta', sobreFoto = stk && c.vista === 'foto' && foto, a = (ar[c.modo] || AR_INI[c.modo]).toFixed(4);
    const marco = `<div class="cp-frame${stk ? ` cp-stk cp-t-${c.tinta}${sobreFoto ? ' cp-sobre' : ''}` : ''}" style="--ar:${a};aspect-ratio:${a}${sobreFoto ? `;background-image:url('${foto.url}')` : ''}"><canvas data-cp="${c.modo}"${pr ? ' data-cp-pr' : ''} role="img" aria-label="${esc(pr ? (({ etiqueta, nombre, cifra, sub, mejora }) => [etiqueta, nombre, cifra, sub + (mejora ? ` · ${mejora}` : '')].join('. '))(textosPR(tarjeta())) : (PLANTILLAS.find((p) => p.id === c.modo) || {}).n || '')}"></canvas></div>`;
    const opts = stk
      ? `<span class="cp-lab">Tinta</span>${seg('cp-tinta', TINTAS.map(([k, n]) => [k, n]), c.tinta, 'Color del texto y del logo')}
         <span class="cp-lab">Ver sobre</span>${seg('cp-vista', [['cuadros', 'Cuadros'], ['foto', 'Tu foto']], c.vista, 'Fondo de la vista previa')}`
      : `<span class="cp-lab">Fondo</span>${seg('cp-bg', [['oscuro', 'Obsidian'], ['foto', 'Tu foto']], c.fondo, 'Fondo de la tarjeta')}`;
    const tgl = pr ? '' : `<button type="button" class="cp-tgl" role="switch" aria-checked="${c.vol}" data-act="cp-tgl" data-v="vol"><span>Mostrar volumen (kg)</span><span class="switch" aria-checked="${c.vol}" aria-hidden="true"><i></i></span></button>`;
    return `<div class="sheet-back" data-act="cp-close"></div>
    <div class="sheet short cp-sheet${pr ? ' cp-pr' : ''}" role="dialog" aria-modal="true" aria-label="${w ? 'Compartir entreno' : 'Compartir récord'}">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:44px"></span><h2>${w ? 'Compartir Entreno' : 'Compartir récord'}</h2><button type="button" class="iconbtn" data-act="cp-close" aria-label="Cerrar">${I.back}</button></div>
      <div class="cp-body">
        ${modos}${varios}
        <div class="cp-prev">${marco}</div>
        <div class="cp-opts">${opts}</div>
        ${tgl}
      </div>
      <div class="cp-foot">
        <button type="button" class="btn block" data-act="cp-compartir">${I.share}<span class="cp-lbl">Compartir</span></button>
        <div class="cp-foot2">
          <button type="button" class="btn quiet" data-act="cp-copiar">${ICONOS.copiar}<span class="cp-lbl">Copiar sticker</span></button>
          <button type="button" class="btn quiet" data-act="cp-guardar">${ICONOS.guardar}<span class="cp-lbl">Guardar</span></button>
        </div>
      </div>
    </div>`;
  }

  // Vista previa: se dibuja tras cada render() (el DOM se reconstruye). Si el cuerpo 3D aún no está, silueta plana y repinta al llegar.
  function pintar() {
    const c = cfg(); if (!c) return;
    if (!fuentesOk) cargarFuentes().then(() => { cache.clear(); if (st.compartir) pintar(); });
    const cv = root.querySelector('canvas[data-cp]'); if (!cv) return;
    const [pl, dat] = pieza(); if (!dat) return;
    const o = opciones(ESCALA_PREVIA), k = JSON.stringify([pl, o, pl === 'pr' ? dat : [dat.id, dat.ai && dat.ai.nota, dat.ejercicios.length, dat.nombre]]) + fotoN + fuentesOk;
    let src = cache.get(k);
    if (!src) {
      src = dibujar(pl, dat, o);
      const f3 = pl === 'pr' ? [] : figuras3D(dat, o);
      if (f3.every((f) => f.listo)) { if (cache.size > 24) cache.clear(); cache.set(k, src); }
      else Promise.all(f3.map((f) => f.p)).then(() => { if (st.compartir) pintar(); });
    }
    cv.width = src.width; cv.height = src.height;
    cv.getContext('2d').drawImage(src, 0, 0);
    const a = src.width / src.height, fr = cv.parentElement; ar[pl] = a;
    fr.style.aspectRatio = a.toFixed(4); fr.style.setProperty('--ar', a.toFixed(4));
    const fila = root.querySelector('.cp-prs'), on = fila && fila.querySelector('[aria-pressed="true"]');
    if (on) fila.scrollLeft = on.offsetLeft - fila.offsetLeft - (fila.clientWidth - on.offsetWidth) / 2;
  }

  /* ---- imagen final (2160 px de ancho, PNG con alfa) ---- */
  async function blobActual() {
    if (!cfg()) return null;
    const [pl, dat] = pieza(); if (!dat) return null;
    const o = opciones(ESCALA_EXPORT);
    await cargarFuentes();
    if (pl !== 'pr') await Promise.all(figuras3D(dat, o).map((f) => f.p));
    const cv = dibujar(pl, dat, o);
    return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
  }
  const nombreArchivo = () => `cadencia-${st.compartir.modo}-${(st.compartir.modo === 'pr' ? tarjeta().fecha : (workout() || {}).fecha) || 'hoy'}.png`;
  const flash = (act, txt) => { // cambia un momento la etiqueta del botón (sin render())
    const l = root.querySelector(`[data-act="${act}"] .cp-lbl`); if (!l) return;
    const ant = l.textContent; l.textContent = txt;
    setTimeout(() => { if (l.isConnected && l.textContent === txt) l.textContent = ant; }, 1900);
  };
  function descargar(blob, nombre) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = nombre; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function copiar() {
    if (!(navigator.clipboard && window.ClipboardItem && navigator.clipboard.write)) { toast('Tu navegador no permite copiar imágenes. Usa Guardar.'); return; }
    try {
      // La promesa del Blob va DENTRO del ClipboardItem, creado en el mismo toque: es lo que exige Safari iOS.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobActual().then((b) => { if (!b) throw new Error('sin imagen'); return b; }) })]);
      toast('¡Sticker copiado! Abre Instagram Stories y pulsa Pegar'); flash('cp-copiar', '¡Copiado!');
    } catch (e) { toast('No se ha podido copiar la imagen. Prueba con Guardar.'); }
  }
  async function guardar() {
    const b = await blobActual(); if (!b) return toast('No se ha podido crear la imagen.');
    descargar(b, nombreArchivo()); toast('Imagen guardada'); flash('cp-guardar', '¡Guardado!');
  }
  async function compartirNativo() {
    const b = await blobActual(); if (!b) return toast('No se ha podido crear la imagen.');
    const nombre = nombreArchivo(), file = new File([b], nombre, { type: 'image/png' }), title = st.compartir.modo === 'pr' ? 'Mi récord en Cadencia' : 'Mi entreno en Cadencia';
    try {
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; /* cerró el menú: nada */ }
    descargar(b, nombre); toast('Tu navegador no puede compartir archivos: se ha descargado la imagen');
  }

  /* ---- foto del carrete: fondo de la tarjeta, o vista previa del sticker encima ---- */
  function elegirFoto() {
    if (!inputFoto) {
      inputFoto = document.createElement('input');
      inputFoto.type = 'file'; inputFoto.accept = 'image/*'; inputFoto.tabIndex = -1; inputFoto.setAttribute('aria-hidden', 'true');
      inputFoto.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0';
      inputFoto.addEventListener('change', async () => {
        const f = inputFoto.files && inputFoto.files[0]; inputFoto.value = '';
        if (!f || !st.compartir) return;
        const url = URL.createObjectURL(f), im = new Image();
        try {
          im.src = url;
          await (im.decode ? im.decode() : new Promise((ok, ko) => { im.onload = ok; im.onerror = ko; }));
          const r = Math.min(1, FOTO_MAX / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(im.naturalWidth * r)); c.height = Math.max(1, Math.round(im.naturalHeight * r));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); // el navegador ya corrige la orientación EXIF
          if (foto) URL.revokeObjectURL(foto.url);
          foto = { c, url }; fotoN++; cache.clear();
          if (st.compartir) { if (st.compartir.modo === 'tarjeta') st.compartir.fondo = 'foto'; else st.compartir.vista = 'foto'; render(); }
        } catch (e) { URL.revokeObjectURL(url); toast('No se ha podido abrir esa foto. Prueba con otra (JPG o PNG).'); }
      });
      document.body.appendChild(inputFoto);
    }
    inputFoto.click(); // dentro del gesto del toque (iOS lo exige)
  }

  // Acciones `cp-*` (las llama el listener de clics de entreno-ui.js, antes de cualquier await)
  function click(act, b) {
    const c = cfg(), v = b.dataset.v;
    if (act === 'cp-close') return cerrar();
    if (!c) return;
    if (act === 'cp-modo') { c.modo = v; return render(); }
    if (act === 'cp-pr') { c.pr = Number(v) || 0; return render(); }
    if (act === 'cp-tinta') { c.tinta = v; return render(); }
    // «Tu foto» sin foto, o tocada otra vez = elegir foto del carrete
    if (act === 'cp-vista') { if (v === 'foto' && (!foto || c.vista === 'foto')) return elegirFoto(); c.vista = v; return render(); }
    if (act === 'cp-bg') { if (v === 'foto' && (!foto || c.fondo === 'foto')) return elegirFoto(); c.fondo = v; return render(); }
    if (act === 'cp-tgl') { c.vol = !c.vol; return render(); }
    if (act === 'cp-copiar') return void copiar();
    if (act === 'cp-guardar') return void guardar();
    if (act === 'cp-compartir') return void compartirNativo();
  }

  return { abrir, abrirPR, sheetHTML, pintar, click, cerrar };
}
