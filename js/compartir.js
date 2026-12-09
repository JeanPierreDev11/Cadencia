// Compartir entreno (45; rediseño 2.17): piezas editoriales para Stories, feed y WhatsApp.
// Plantillas: resumen, mapa muscular (el cuerpo 3D de la app, iluminado según el trabajo), lista de ejercicios y Coach AI;
// y aparte la tarjeta de récord personal (modo 'pr'). Formatos Story 9:16, Post 4:5 y Cuadrado 1:1. Fondos: Obsidian,
// tu foto o sticker transparente (tinta blanca, negra o amarilla). Toggles: volumen y nota del Coach AI.
// Todo se DIBUJA en un <canvas> 2D (html2canvas y SVG con foreignObject fallan en iOS Safari con fuentes y SVG).
// Textos: el canvas se traduce solo (src/i18n parchea fillText/measureText), pero lo que se parte en líneas o se dibuja
// letra a letra se traduce ANTES con tr() para que la frase entera esté en el diccionario.
// Nunca se recorta con «…»: los textos largos bajan de tamaño o pasan a 2 líneas, y si todo el bloque no cabe se escala entero.
import { esc, nf, fmtDate, toast, I } from './util.js';
import * as E from './entreno.js';
import { tr } from '../src/i18n/index.js';

/* ---------- constantes fáciles de editar ---------- */
export const TEXTO_ETIQUETA = 'Etiqueta a @cadenciafit.app';
const AMARILLO = '#F2C116', OBSIDIAN = '#09090B', ZINC = '#18181B';
const ESCALA_EXPORT = 2;   // 1080 px de base × 2 = 2160 px de ancho; se limita solo para no pasar el máximo de iOS (~16 M px)
const ESCALA_PREVIA = 0.6; // vistas previas
const FOTO_MAX = 2400;     // lado mayor al que se reduce la foto de la galería
const W = 1080;

// m = márgenes [arriba, lados, abajo]; en Story quedan fuera de la barra superior y de la caja de respuesta de Instagram/TikTok.
// k = factor de tamaño de letra; g = hueco base entre bloques.
export const FORMATOS = [
  { id: 'story', n: 'Story', r: '9:16', h: 1920, m: [210, 80, 250], k: 1, g: 64 },
  { id: 'post', n: 'Post', r: '4:5', h: 1350, m: [84, 76, 76], k: 0.86, g: 40 },
  { id: 'cuadrado', n: 'Cuadrado', r: '1:1', h: 1080, m: [68, 68, 62], k: 0.76, g: 30 },
];
const fmtDe = (id) => FORMATOS.find((f) => f.id === id) || FORMATOS[0];
export const PLANTILLAS = [{ id: 'resumen', n: 'Resumen' }, { id: 'mapa', n: 'Mapa muscular' }, { id: 'lista', n: 'Ejercicios' }, { id: 'coach', n: 'Coach AI' }];
export const plantillasDe = (d) => PLANTILLAS.filter((p) => p.id !== 'coach' || (d && d.ai)); // Coach AI solo con análisis
const FONDOS = [['oscuro', 'Obsidian'], ['foto', 'Tu foto'], ['transparente', 'Sticker']];
const TINTAS = [['blanco', 'Blanco'], ['negro', 'Negro'], ['amarillo', 'Amarillo']];

const FUENTE = "'Archivo', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const fnt = (peso, px) => `${peso} ${Math.round(px * 10) / 10}px ${FUENTE}`;
const T = (s) => tr(String(s == null ? '' : s));
const MAY = (s) => T(s).toLocaleUpperCase();
const rgba = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;

// Colores según el fondo. sticker: todo en la tinta elegida, con sombra suave para leerse sobre cualquier foto o vídeo.
function tema(fondo, tinta) {
  if (fondo === 'transparente') {
    const ink = tinta === 'negro' ? '#000000' : tinta === 'amarillo' ? AMARILLO : '#FFFFFF';
    return { modo: 'sticker', ink, mute: rgba(ink, 0.82), acento: tinta === 'blanco' ? AMARILLO : ink, sobreAcento: tinta === 'negro' ? '#FFFFFF' : '#000000',
      linea: rgba(ink, 0.45), card: null, borde: rgba(ink, 0.55), base: rgba(ink, 0.3), sombra: { c: tinta === 'negro' ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.55)', b: 16 } };
  }
  const foto = fondo === 'foto';
  return { modo: foto ? 'foto' : 'obsidian', ink: '#FFFFFF', mute: foto ? 'rgba(255,255,255,.82)' : 'rgba(255,255,255,.6)', acento: AMARILLO, sobreAcento: '#000000',
    linea: foto ? 'rgba(255,255,255,.24)' : 'rgba(255,255,255,.08)', card: foto ? 'rgba(9,9,11,.52)' : 'rgba(255,255,255,.035)', borde: foto ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.08)',
    base: 'rgba(255,255,255,.14)', sombra: foto ? { c: 'rgba(0,0,0,.5)', b: 12 } : null };
}

/* ---------- datos de la tarjeta ---------- */
const durPartes = (min) => { min = Math.round(min || 0); if (min < 60) return [[String(min), 'MIN']]; const h = Math.floor(min / 60), r = min % 60; return r ? [[String(h), 'H'], [String(r), 'MIN']] : [[String(h), 'H']]; };
const durTxt = (min) => durPartes(min).map(([n, u]) => `${n} ${u.toLowerCase()}`).join(' ');

// Mejor serie de un ejercicio: si superó su récord anterior, la serie del récord; si no, la de mayor peso (a igual peso, más repeticiones).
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
  const s = pr ? tope : pesada;
  const porLado = !e.uni && E.cargaDe(e) === 'por_lado';
  const set = s.kg > 0 ? `${nf(Math.round(s.kg * 10) / 10, s.kg % 1 ? 1 : 0)} kg${porLado ? ' c/u' : ''} × ${s.reps}` : `${s.reps} reps`;
  return { n: String(E.canon(e.n) || e.n || '').trim(), set, pr };
}

// Todo lo que pintan las plantillas, a partir de un entreno guardado. `ai` = análisis del Coach AI (o null).
export function datosDe(w, ws, perfil, user, ai) {
  const fuerza = (w.ejercicios || []).filter((e) => !E.exCardio(e));
  const prev = new Map(E.records((ws || []).filter((x) => x.id !== w.id && x.fecha <= w.fecha)).gym.map((r) => [r.key, r.best.score]));
  const ejercicios = fuerza.map((e) => mejorSerie(e, prev)).filter(Boolean);
  const mus = E.seriesPorMusculo(w), max = Math.max(0, ...Object.values(mus));
  const inten = {};
  for (const k of Object.keys(mus)) if (mus[k] > 0 && max > 0) inten[k] = 0.5 + 0.5 * (mus[k] / max); // todo músculo trabajado se ve; el más cargado brilla más
  const musculos = Object.keys(inten).filter((k) => E.MUSC_DET[k]).sort((a, b) => inten[b] - inten[a]).map((k) => ({ k, n: E.MUSC_DET[k], v: inten[k] }));
  return {
    id: w.id, nombre: String(w.nombre || E.TIPOS[w.tipo] || 'Entreno').trim(), fecha: w.fecha,
    fechaTxt: fmtDate(w.fecha, { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase(),
    min: w.min || 0, durPartes: durPartes(w.min), durTxt: durTxt(w.min),
    series: E.seriesDe(w), vol: Math.round(E.volumenDe(w)), nEj: fuerza.length,
    ejercicios, usuario: usuarioDe(perfil), inten, musculos,
    ai: ai && Number.isFinite(Number(ai.nota)) ? { nota: Number(ai.nota), titulo: ai.titulo || '', resumen: ai.resumen || '' } : null,
  };
}
const usuarioDe = (p) => (p && p.usuario ? `@${p.usuario}` : ''); // solo si tiene @usuario configurado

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
  ctx.shadowColor = t.acento; ctx.shadowBlur = 20 * K;
  for (const r of REGIONES[lado].filter((q) => d.inten[q.k])) { ctx.fillStyle = rgba(t.acento, (0.45 + 0.55 * d.inten[r.k]).toFixed(3)); pintar([r]); }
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

/* ---------- pincel: texto, cajas y cápsulas (coordenadas en el espacio de 1080 px) ---------- */
function pincel(ctx, t, K) {
  const sombra = (on) => { if (on && t.sombra) { ctx.shadowColor = t.sombra.c; ctx.shadowBlur = t.sombra.b * K; ctx.shadowOffsetY = 2 * K; } else { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; } };
  const ancho = (q, peso, px, e = 0) => { ctx.font = fnt(peso, px); return ctx.measureText(q).width + e * px * Math.max(0, [...q].length - 1); };
  // e = espaciado entre letras en em
  const texto = (q, x, y, { peso = 700, px = 30, color = t.ink, align = 'left', e = 0 } = {}) => {
    const w = ancho(q, peso, px, e); let x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; sombra(true);
    if (!e) ctx.fillText(q, x0, y); else for (const ch of q) { ctx.fillText(ch, x0, y); x0 += ctx.measureText(ch).width + e * px; }
    sombra(false);
    return w;
  };
  // Líneas por palabras; nunca recorta (una palabra más ancha que max va sola y ajustar() la encoge).
  const envolver = (q, peso, px, max) => {
    ctx.font = fnt(peso, px); const out = []; let cur = '';
    for (const p of String(q).split(/\s+/).filter(Boolean)) { const prueba = cur ? `${cur} ${p}` : p; if (!cur || ctx.measureText(prueba).width <= max) cur = prueba; else { out.push(cur); cur = p; } }
    if (cur) out.push(cur);
    return out;
  };
  // Mayor tamaño (desde px) con el que cabe en maxLin líneas. Por debajo de pxMin deja más líneas antes que encoger; nunca «…».
  const ajustar = (q, peso, px, max, maxLin, pxMin = 22) => {
    for (let p = px; ; p *= 0.94) {
      const ls = envolver(q, peso, p, max); ctx.font = fnt(peso, p);
      const cabe = ls.every((l) => ctx.measureText(l).width <= max);
      if ((cabe && (ls.length <= maxLin || p <= pxMin)) || p < 6) return { px: p, ls, peso };
    }
  };
  const alto = (r, lh = 1.06) => (r.ls.length ? r.px + (r.ls.length - 1) * r.px * lh : 0);
  const parrafo = (r, x, y, { color = t.ink, align = 'left', lh = 1.06 } = {}) => r.ls.forEach((l, i) => texto(l, x, y + r.px * 0.78 + i * r.px * lh, { peso: r.peso, px: r.px, color, align }));
  const camino = (x, y, w, h, r) => { r = Math.min(r, h / 2, w / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  const caja = (x, y, w, h, r, relleno, borde, grosor = 2) => {
    camino(x, y, w, h, r);
    if (relleno) { ctx.fillStyle = relleno; ctx.fill(); }
    if (borde) { sombra(!relleno); ctx.strokeStyle = borde; ctx.lineWidth = grosor; ctx.stroke(); sombra(false); }
  };
  const tarjeta = (x, y, w, h) => caja(x, y, w, h, 14, t.card, t.borde, 2);
  // Cápsulas que saltan de línea (como flex-wrap). items = [{ s, on }]. Devuelve el alto; con dibujar = false solo mide.
  const capsulas = (items, x, y, max, px, dibujar) => {
    const h = px * 2.2, pad = px * 0.95, gap = px * 0.5; let cx = x, cy = y;
    for (const it of items) {
      const w = ancho(it.s, 700, px) + pad * 2;
      if (cx > x && cx + w > x + max) { cx = x; cy += h + gap; }
      if (dibujar) {
        caja(cx, cy, w, h, 10, it.on ? t.acento : t.card, it.on ? null : t.borde, 2);
        texto(it.s, cx + w / 2, cy + h / 2 + px * 0.36, { peso: 700, px, color: it.on ? t.sobreAcento : t.ink, align: 'center' });
      }
      cx += w + gap;
    }
    return items.length ? cy - y + h : 0;
  };
  // Cifra grande con unidad pequeña: partes = [['1','H'],['12','MIN']]. Se encoge solo hasta caber en max.
  const valor = (partes, x, y, px, { align = 'left', max = 9999, color = t.ink } = {}) => {
    const medir = (p) => partes.reduce((w, [n, u], i) => w + ancho(n, 800, p) + (u ? p * 0.1 + ancho(u, 700, p * 0.38) : 0) + (i < partes.length - 1 ? p * 0.26 : 0), 0);
    let p = px; while (medir(p) > max && p > 20) p *= 0.94;
    let cx = align === 'center' ? x - medir(p) / 2 : align === 'right' ? x - medir(p) : x;
    partes.forEach(([n, u], i) => {
      cx += texto(n, cx, y, { peso: 800, px: p, color });
      if (u) { cx += p * 0.1; cx += texto(u, cx, y, { peso: 700, px: p * 0.38, color: t.mute }); }
      if (i < partes.length - 1) cx += p * 0.26;
    });
    return p;
  };
  return { sombra, ancho, texto, envolver, ajustar, alto, parrafo, caja, tarjeta, capsulas, valor, camino };
}

/* ---------- marca: isotipo [C] + ADENCIA, igual que el splash (index.html .boot-word) ---------- */
const C_PATH = 'M12 8H56V22H28V42H56V56H12Z';
function logo(ctx, P, t, x, y, h) {
  const sticker = t.modo === 'sticker';
  P.sombra(true); P.caja(x, y, h, h, h * 0.2, sticker ? t.ink : AMARILLO); P.sombra(false);
  ctx.save();
  ctx.translate(x, y); ctx.scale(h / 512, h / 512); ctx.translate(76, 76); ctx.scale(5.5, 5.5); ctx.translate(6.8, 0); ctx.transform(1, 0, Math.tan(-12 * Math.PI / 180), 1, 0, 0);
  if (sticker) ctx.globalCompositeOperation = 'destination-out'; // en el sticker la C queda calada (transparente)
  ctx.fillStyle = '#000000'; ctx.fill(trazo(C_PATH));
  ctx.restore();
  ctx.font = fnt(800, h); const asc = ctx.measureText('ADENCIA').actualBoundingBoxAscent || h * 0.72;
  return h * 1.2 + P.texto('ADENCIA', x + h * 1.2, y + h / 2 + asc / 2, { peso: 800, px: h, color: t.ink, e: -0.035 });
}

// Cabecera (logo grande + dato a la derecha) y sello inferior (cadenciafit.app + @usuario). Devuelve la caja libre del contenido.
function marco(ctx, P, t, F, { derecha, usuario }) {
  const [mt, mx, mb] = F.m, k = F.k, L = Math.round(80 * k);
  const wLogo = logo(ctx, P, t, mx, mt, L);
  if (derecha) { let px = 24 * k; while (P.ancho(derecha, 700, px, 0.14) > W - 2 * mx - wLogo - 30 && px > 14) px *= 0.94; P.texto(derecha, W - mx, mt + L / 2 + px * 0.36, { peso: 700, px, color: t.mute, align: 'right', e: 0.14 }); }
  const yb = F.h - mb, hs = 64 * k;
  P.sombra(true); ctx.fillStyle = t.linea; ctx.fillRect(mx, yb - hs, W - 2 * mx, 2); P.sombra(false);
  const by = yb - 6 * k, q = 14 * k;
  ctx.fillStyle = t.acento; ctx.fillRect(mx, by - q - 4 * k, q, q);
  const wUrl = P.texto('cadenciafit.app', mx + q * 1.9, by, { peso: 800, px: 30 * k, color: t.ink, e: 0.02 });
  if (usuario) { let px = 28 * k; const max = W - 2 * mx - q * 1.9 - wUrl - 30; while (P.ancho(usuario, 700, px) > max && px > 12) px *= 0.94; P.texto(usuario, W - mx, by, { peso: 700, px, color: t.mute, align: 'right' }); }
  return { x: mx, w: W - 2 * mx, top: mt + L + F.g, bottom: yb - hs - F.g };
}

// Apila los bloques en la caja: reparte el aire sobrante (sin zonas muertas) y, si no cabe, escala el conjunto entero.
function colocar(ctx, bloques, box, G) {
  bloques = bloques.filter((b) => b && b.h > 0);
  const n = bloques.length, suma = bloques.reduce((a, b) => a + b.h, 0), disp = box.bottom - box.top;
  let g = G, y = box.top, s = 1;
  if (suma + G * (n - 1) > disp) s = disp / (suma + G * (n - 1));
  else { g = Math.min(G * 2, n > 1 ? (disp - suma) / (n - 1) : G); y = box.top + (disp - suma - g * (n - 1)) / 2; }
  ctx.save();
  if (s < 1) { ctx.translate(W / 2 * (1 - s), box.top * (1 - s)); ctx.scale(s, s); }
  for (const b of bloques) { b.draw(y); y += b.h + g; }
  ctx.restore();
}

/* ---------- fondos ---------- */
let foto = null, fotoN = 0; // { c: canvas reducido } y contador (para la caché)
function cubrir(ctx, im, H) { const s = Math.max(W / im.width, H / im.height), dw = im.width * s, dh = im.height * s; ctx.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh); }
function pintarFondo(ctx, t, H) {
  const brillo = (x, y, r, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(AMARILLO, a)); g.addColorStop(1, rgba(AMARILLO, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
  if (t.modo === 'obsidian') {
    ctx.fillStyle = OBSIDIAN; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.026)'; // malla técnica
    for (let x = 0; x <= W; x += 60) ctx.fillRect(x, 0, 1, H);
    for (let y = 0; y <= H; y += 60) ctx.fillRect(0, y, W, 1);
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; // grano con semilla fija: la misma imagen cada vez
    for (const c of ['rgba(255,255,255,.035)', 'rgba(0,0,0,.35)']) { ctx.fillStyle = c; for (let i = 0; i < 4500; i++) ctx.fillRect(rnd() * W, rnd() * H, 2, 2); }
    brillo(W * 0.95, H * 0.02, W * 1.0, 0.17); brillo(0, H, W * 0.85, 0.07);
  } else if (t.modo === 'foto' && foto) {
    cubrir(ctx, foto.c, H);
    const g = ctx.createLinearGradient(0, 0, 0, H); // degradado cinematográfico: arriba y abajo oscuros, el centro respira
    [[0, 0.72], [0.22, 0.38], [0.5, 0.3], [0.72, 0.6], [1, 0.92]].forEach(([p, a]) => g.addColorStop(p, `rgba(9,9,11,${a})`));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    brillo(W, 0, W * 0.9, 0.1);
  }
}

/* ---------- plantillas: cada una devuelve bloques { h, draw(y) } ---------- */
const kicker = (P, t, box, s, k, { align = 'left', color } = {}) => { const px = 26 * k, x = align === 'center' ? box.x + box.w / 2 : box.x, q = MAY(s); let p = px; while (P.ancho(q, 800, p, 0.18) > box.w && p > 12) p *= 0.94; return { h: p, draw: (y) => P.texto(q, x, y + p * 0.8, { peso: 800, px: p, color: color || t.acento, align, e: 0.18 }) }; };
const tituloB = (P, t, box, s, px, maxLin, { align = 'left', mayus = true, color, peso = 800, lh = 1.02 } = {}) => {
  const r = P.ajustar(mayus ? MAY(s) : T(s), peso, px, box.w, maxLin, px * 0.45);
  return { h: P.alto(r, lh), draw: (y) => P.parrafo(r, align === 'center' ? box.x + box.w / 2 : box.x, y, { color: color || t.ink, align, lh }) };
};
const celdasDe = (d, o) => {
  const a = [['Duración', d.durPartes], ['Series', [[String(d.series)]]], ['Ejercicios', [[String(d.nEj)]]]];
  if (o.vol) a.push(['Volumen', [[nf(d.vol), 'KG']]]);
  if (o.coach && d.ai) a.push(['Coach AI', [[nf(d.ai.nota, 1), '/10']], true]);
  return a;
};
// Rejilla de tarjetas 2 columnas (la última ocupa todo el ancho si son impares)
function rejilla(P, t, box, celdas, k, alto = 200) {
  const gap = 20 * k, h = alto * k, filas = Math.ceil(celdas.length / 2);
  return { h: filas * h + (filas - 1) * gap, draw: (y) => celdas.forEach(([l, partes, ai], i) => {
    const ancha = i === celdas.length - 1 && celdas.length % 2, cw = ancha ? box.w : (box.w - gap) / 2;
    const x = box.x + (ancha ? 0 : (i % 2) * (cw + gap)), yy = y + Math.floor(i / 2) * (h + gap), pad = 30 * k;
    P.tarjeta(x, yy, cw, h);
    P.texto(MAY(l), x + pad, yy + pad + 20 * k, { peso: 700, px: 22 * k, color: ai ? t.acento : t.mute, e: 0.14 });
    P.valor(partes, x + pad, yy + h - pad, 96 * k, { max: cw - pad * 2, color: ai ? t.acento : t.ink });
  }) };
}
const chipsB = (P, t, box, d, k, max = 8) => {
  const items = d.musculos.slice(0, max).map((m, i) => ({ s: T(m.n), on: i < 3 }));
  const px = 26 * k, h = P.capsulas(items, box.x, 0, box.w, px, false);
  return items.length ? { h, draw: (y) => P.capsulas(items, box.x, y, box.w, px, true) } : null;
};
const lineaStats = (d, o) => [d.durTxt, `${d.series} ${d.series === 1 ? T('serie') : T('series')}`, ...(o.vol ? [`${nf(d.vol)} kg`] : [`${d.nEj} ${d.nEj === 1 ? T('ejercicio') : T('ejercicios')}`])].join('  ·  ');

const PLANT = {
  resumen(P, d, t, F, box, o) {
    const k = F.k;
    const lab = { h: 28 * k, draw: (y) => P.texto(MAY('Músculos trabajados'), box.x, y + 22 * k, { peso: 700, px: 22 * k, color: t.mute, e: 0.14 }) };
    const chips = chipsB(P, t, box, d, k);
    return [
      kicker(P, t, box, 'Entreno completado', k),
      tituloB(P, t, box, d.nombre, 116 * k, F.id === 'story' ? 3 : 2),
      rejilla(P, t, box, celdasDe(d, o), k),
      chips && { h: lab.h + 18 * k + chips.h, draw: (y) => { lab.draw(y); chips.draw(y + lab.h + 18 * k); } },
    ];
  },

  mapa(P, d, t, F, box, o, ctx, K) {
    const k = F.k, Hf = Math.round(780 * k * k), Wf = Hf / 2, gap = 40 * k, x0 = box.x + (box.w - Wf * 2 - gap) / 2;
    const figura = (lado, x, y) => {
      if (t.modo !== 'sticker') { const g = ctx.createRadialGradient(x + Wf / 2, y + Hf * 0.4, 0, x + Wf / 2, y + Hf * 0.4, Wf * 0.9); g.addColorStop(0, rgba(AMARILLO, 0.13)); g.addColorStop(1, rgba(AMARILLO, 0)); ctx.fillStyle = g; ctx.fillRect(x - Wf * 0.4, y, Wf * 1.8, Hf); }
      const f = fig3D(o.sexo, d.inten, lado);
      if (f.im) { P.sombra(true); ctx.drawImage(f.im, x, y, Wf, Hf); P.sombra(false); }
      else { const s = Hf / 420; silueta(ctx, lado, x + (Wf - 200 * s) / 2, y, s, d, t, K); }
    };
    const cuerpo = { h: Hf + 48 * k, draw: (y) => {
      figura('front', x0, y); figura('back', x0 + Wf + gap, y);
      P.texto(MAY('Frente'), x0 + Wf / 2, y + Hf + 40 * k, { peso: 700, px: 22 * k, color: t.mute, align: 'center', e: 0.16 });
      P.texto(MAY('Espalda'), x0 + Wf * 1.5 + gap, y + Hf + 40 * k, { peso: 700, px: 22 * k, color: t.mute, align: 'center', e: 0.16 });
    } };
    const leyenda = { h: 26 * k, draw: (y) => {
      const wl = P.texto(MAY('Intensidad'), box.x, y + 20 * k, { peso: 700, px: 20 * k, color: t.mute, e: 0.14 }), bx = box.x + wl + 20 * k, bw = Math.min(320 * k, box.w - wl - 20 * k);
      const g = ctx.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, rgba(t.acento, 0.25)); g.addColorStop(1, t.acento);
      P.caja(bx, y + 6 * k, bw, 12 * k, 6 * k, g);
    } };
    return [
      kicker(P, t, box, 'Mapa muscular', k),
      tituloB(P, t, box, d.nombre, 84 * k, 2),
      cuerpo,
      d.musculos.length ? leyenda : { h: 34 * k, draw: (y) => P.texto(T('Sin datos de músculos'), box.x, y + 30 * k, { px: 30 * k, color: t.mute }) },
      chipsB(P, t, box, d, k, 10),
      tituloB(P, t, box, lineaStats(d, o), 30 * k, 2, { mayus: false, color: t.mute, peso: 700 }),
    ];
  },

  lista(P, d, t, F, box, o) {
    const k = F.k, MAX = { story: 9, post: 7, cuadrado: 5 }[F.id], lista = d.ejercicios.slice(0, MAX), resto = d.ejercicios.length - lista.length;
    const filas = lista.map((e, i) => {
      const pxN = 30 * k, pxS = 38 * k, num = String(i + 1).padStart(2, '0'), wN = P.ancho('00', 800, pxN) + 26 * k, wS = P.ancho(e.set, 800, pxS);
      const wPR = e.pr ? P.ancho('PR', 800, 22 * k) + 28 * k : 0;
      const r = P.ajustar(T(e.n), 700, 38 * k, box.w - wN - wS - 28 * k - (wPR ? wPR + 16 * k : 0), 2, 24 * k);
      const h = Math.max(P.alto(r, 1.1), pxS) + 34 * k;
      return { h, draw: (y) => {
        const mid = y + h / 2;
        P.texto(num, box.x, y + 17 * k + r.px * 0.78, { peso: 800, px: pxN, color: t.acento });
        P.parrafo(r, box.x + wN, y + 17 * k, { lh: 1.1 });
        P.texto(e.set, box.x + box.w, mid + pxS * 0.36, { peso: 800, px: pxS, align: 'right' });
        if (wPR) { const px = box.x + box.w - wS - 16 * k - wPR; P.caja(px, mid - 19 * k, wPR, 38 * k, 6, t.acento); P.texto('PR', px + wPR / 2, mid + 8 * k, { peso: 800, px: 22 * k, color: t.sobreAcento, align: 'center' }); }
        P.caja(box.x, y + h - 1.5, box.w, 1.5, 0, t.linea);
      } };
    });
    const bloque = { h: filas.reduce((a, f) => a + f.h, 0) + (resto > 0 ? 54 * k : 0) || 60 * k, draw: (y) => {
      if (!filas.length) return P.texto(T('Sin ejercicios de fuerza en esta sesión'), box.x, y + 40 * k, { px: 32 * k, color: t.mute });
      for (const f of filas) { f.draw(y); y += f.h; }
      if (resto > 0) P.texto(`+${resto} ${resto === 1 ? T('ejercicio más') : T('ejercicios más')}`, box.x, y + 42 * k, { px: 28 * k, color: t.mute });
    } };
    return [
      kicker(P, t, box, 'Entreno completado', k),
      tituloB(P, t, box, d.nombre, 92 * k, F.id === 'story' ? 3 : 2),
      tituloB(P, t, box, lineaStats(d, o), 30 * k, 2, { mayus: false, color: t.mute, peso: 700 }),
      bloque,
    ];
  },

  coach(P, d, t, F, box, o, ctx) {
    const k = F.k, a = d.ai || { nota: 0, titulo: '', resumen: '' }, R = 150 * k, cx = box.x + box.w / 2;
    const anillo = o.coach ? { h: R * 2, draw: (y) => {
      const cy = y + R, lw = 20 * k;
      ctx.lineCap = 'round'; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.arc(cx, cy, R - lw / 2, 0, Math.PI * 2); ctx.strokeStyle = t.modo === 'sticker' ? rgba(t.ink, 0.25) : 'rgba(255,255,255,.08)'; ctx.stroke();
      P.sombra(t.modo === 'sticker'); ctx.beginPath(); ctx.arc(cx, cy, R - lw / 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, Math.min(1, a.nota / 10))); ctx.strokeStyle = t.acento; ctx.stroke(); P.sombra(false);
      ctx.lineCap = 'butt';
      P.texto(nf(a.nota, 1), cx, cy + 34 * k, { peso: 800, px: 104 * k, align: 'center' });
      P.texto('/10', cx, cy + 82 * k, { peso: 700, px: 28 * k, color: t.mute, align: 'center' });
    } } : null;
    // Resumen: frases enteras hasta ~230 caracteres (sin cortar a mitad de frase)
    let res = ''; for (const f of String(a.resumen || '').match(/[^.!?]+[.!?]*/g) || []) { if (res && (res + f).length > 230) break; res += f; }
    return [
      kicker(P, t, box, 'Análisis del Coach AI', k, { align: 'center' }),
      tituloB(P, t, box, d.nombre, 30 * k, 2, { align: 'center', color: t.mute, peso: 700 }),
      anillo,
      a.titulo && tituloB(P, t, box, a.titulo, 64 * k, 3, { align: 'center', mayus: false, lh: 1.08 }),
      res.trim() && tituloB(P, t, box, res.trim(), 32 * k, 6, { align: 'center', mayus: false, color: t.mute, peso: 500, lh: 1.3 }),
      tituloB(P, t, box, lineaStats(d, o), 28 * k, 2, { align: 'center', mayus: false, color: t.ink, peso: 700 }),
    ];
  },

  pr(P, p, t, F, box) {
    const k = F.k, x = textosPR(p);
    const cifra = { r: P.ajustar(x.cifra, 800, 210 * k, box.w, 1, 40) };
    return [
      kicker(P, t, box, x.etiqueta, k * 1.15, { align: 'center' }),
      tituloB(P, t, box, x.nombre, 96 * k, 3, { align: 'center' }),
      { h: P.alto(cifra.r), draw: (y) => P.parrafo(cifra.r, box.x + box.w / 2, y, { color: t.acento, align: 'center' }) },
      kicker(P, t, box, x.sub, k * 1.4, { align: 'center', color: t.ink }),
      x.serie && tituloB(P, t, box, x.serie, 32 * k, 2, { align: 'center', mayus: false, color: t.mute, peso: 700 }),
      insigniaOro(P, box, T(x.insignia), 34 * k),
    ];
  },
};

// Insignia metálica: dorado #F2C116 sobre #18181B, borde y texto con degradado de metal.
function insigniaOro(P, box, s, px) {
  const ico = px * 0.9, h = px * 2.4, w = Math.min(box.w, P.ancho(s, 800, px) + ico + px * 2.6), cx = box.x + box.w / 2;
  return { h, draw: (y) => {
    const x = cx - w / 2, ctx = P.ctx;
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    [[0, '#A67C00'], [0.3, AMARILLO], [0.5, '#FFE98A'], [0.7, AMARILLO], [1, '#A67C00']].forEach(([p, c]) => g.addColorStop(p, c));
    P.caja(x, y, w, h, 10, ZINC, g, 3);
    const ix = x + px * 1.2, iy = y + h / 2; // triángulo de «sube»
    ctx.beginPath(); ctx.moveTo(ix, iy + ico * 0.4); ctx.lineTo(ix + ico / 2, iy - ico * 0.45); ctx.lineTo(ix + ico, iy + ico * 0.4); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    let q = px; while (P.ancho(s, 800, q) > w - ico - px * 2.6 && q > 12) q *= 0.94;
    P.texto(s, ix + ico + px * 0.5, iy + q * 0.36, { peso: 800, px: q, color: g });
  } };
}

/* ---------- dibujo ---------- */
// pl = id de plantilla ('resumen' | 'mapa' | 'lista' | 'coach' | 'pr'); dat = datosDe() o un récord (tarjetasPR).
export function dibujar(pl, dat, { fmt = 'story', fondo = 'oscuro', tinta = 'blanco', vol = true, coach = true, escala = 1, sexo = '', usuario = '' } = {}) {
  const F = fmtDe(fmt), c = document.createElement('canvas');
  c.width = Math.round(W * escala); c.height = Math.round(F.h * escala);
  const ctx = c.getContext('2d', { alpha: true });
  ctx.scale(escala, escala);
  const t = tema(fondo === 'foto' && !foto ? 'oscuro' : fondo, tinta);
  pintarFondo(ctx, t, F.h);
  const P = { ...pincel(ctx, t, escala), ctx };
  const box = marco(ctx, P, t, F, { derecha: pl === 'pr' ? textosPR(dat).fecha : dat.fechaTxt, usuario: usuario || dat.usuario });
  colocar(ctx, (PLANT[pl] || PLANT.resumen)(P, dat, t, F, box, { vol, coach, sexo }, ctx, escala), box, F.g);
  return c;
}
const escalaExport = (F) => Math.min(ESCALA_EXPORT, Math.sqrt(16e6 / (W * F.h))); // iOS Safari no dibuja canvas de más de ~16,7 M px

// Fuentes: hay que esperar a Archivo antes de dibujar o el canvas usa la de repuesto (en iOS pasa a menudo).
let fuentes = null, fuentesOk = false;
export function cargarFuentes() {
  if (fuentes) return fuentes;
  const fs = typeof document !== 'undefined' && document.fonts, muestra = 'ÁÉÍÓÚÑáéíóúñ0123456789ADENCIA';
  fuentes = (fs && fs.load ? Promise.all([800, 700, 500].map((p) => fs.load(fnt(p, 40), muestra))) : Promise.resolve()).catch(() => {}).then(() => { fuentesOk = true; });
  return fuentes;
}

/* ---------- récord personal (79) ---------- */
const kgTxt = (v) => { const r = Math.round(v * 10) / 10; return nf(r, Number.isInteger(r) ? 0 : 1); };
// Una tarjeta por ejercicio: si en la sesión batió 1RM y peso máximo, manda el peso levantado de verdad.
export function tarjetasPR(prs) {
  const map = new Map();
  for (const p of prs || []) { const k = `${p.ejercicio}|${p.porLado}`; if (!map.has(k) || p.tipo === 'Peso máximo') map.set(k, p); }
  return [...map.values()];
}
// Textos de la tarjeta. Con `tipo` viene de un entreno recién terminado; sin él, de Récords (la mejor serie de siempre).
export function textosPR(p) {
  const lado = p.porLado && p.kg > 0 ? ' · por lado' : '', orm = p.tipo === '1RM est.';
  return {
    etiqueta: p.tipo ? 'Nuevo récord personal' : 'Récord personal',
    nombre: p.ejercicio,
    cifra: orm ? `${kgTxt(p.valorNuevo)} KG` : p.kg > 0 ? `${kgTxt(p.kg)} KG × ${p.reps}` : `${p.reps} REPS`,
    sub: `${orm ? '1RM estimado' : p.tipo ? 'Peso máximo' : 'Mejor serie'}${lado}`,
    serie: orm ? `Serie: ${p.serieTexto}` : '',
    insignia: !p.tipo ? 'Récord histórico' : p.mejoraAbs > 0 ? `+${kgTxt(p.mejoraAbs)} kg vs. récord anterior` : 'Nuevo récord histórico',
    fecha: p.fecha ? fmtDate(p.fecha, { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase() : '',
  };
}

/* ---------- controlador: st.compartir = { id, i, fmt, fondo, tinta, vol, coach, modo?, prs?, pr? } ---------- */
const ICO = (d) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONOS = {
  copiar: ICO('<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>'),
  guardar: ICO('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19h14"/>'),
};

export function crearCompartir(ctx) {
  const { st, root } = ctx;
  const render = () => ctx.render();
  const cache = new Map();
  let memo = null, inputFoto = null;

  // Rellena lo que falte (la hoja también se abre desde entreno-ui.js con solo { id, i, fondo })
  const cfg = () => { const c = st.compartir; if (!c) return c; c.fmt = fmtDe(c.fmt).id; if (!FONDOS.some(([k]) => k === c.fondo)) c.fondo = 'oscuro'; if (!TINTAS.some(([k]) => k === c.tinta)) c.tinta = 'blanco'; if (c.vol == null) c.vol = true; if (c.coach == null) c.coach = true; return c; };
  const workout = () => st.compartir && (st.workouts || []).find((x) => x.id === st.compartir.id);
  const datos = () => {
    const w = workout(); if (!w) return null;
    const ai = ctx.aiDe ? ctx.aiDe(w) : null, ws = st.workouts;
    if (memo && memo.w === w && memo.ws === ws && memo.p === st.profile && memo.ai === (ai ? ai.nota : null)) return memo.d;
    const d = datosDe(w, ws, st.profile, st.user, ai);
    memo = { w, ws, p: st.profile, ai: ai ? ai.nota : null, d };
    return d;
  };
  const lista = () => plantillasDe(datos());
  const opciones = (escala) => { const c = cfg(); return { fmt: c.fmt, fondo: c.fondo, tinta: c.tinta, vol: c.vol, coach: c.coach, escala, sexo: (st.profile && st.profile.sexo) || '', usuario: usuarioDe(st.profile) }; };

  function abrir(id, i = 0) { st.compartir = { id, i: Math.max(0, i), fondo: 'oscuro' }; cfg(); render(); }
  const cerrar = () => { st.compartir = null; render(); };
  function abrirPR(prs, id = null) {
    const cards = tarjetasPR(prs);
    if (!cards.length) return;
    st.compartir = { id, i: 0, fondo: 'oscuro', modo: 'pr', prs: cards, pr: 0 }; cfg(); render();
  }
  const enPR = () => !!(st.compartir && st.compartir.modo === 'pr');
  const tarjeta = () => st.compartir.prs[st.compartir.pr] || st.compartir.prs[0];

  const seg = (act, ops, actual, label) => `<div class="opc-fila cp-seg" role="group" aria-label="${label}">${ops.map(([k, n, sub]) => `<button type="button" data-act="${act}" data-v="${k}" aria-pressed="${actual === k}">${n}${sub ? ` <small>${sub}</small>` : ''}</button>`).join('')}</div>`;
  const tgl = (k, n, on) => `<button type="button" class="cp-tgl" role="switch" aria-checked="${on}" data-act="cp-tgl" data-v="${k}"><span>${n}</span><span class="switch" aria-checked="${on}" aria-hidden="true"><i></i></span></button>`;
  const tabsHTML = (c) => (c.prs && c.prs.length && workout() ? seg('cp-modo', [['entreno', 'Entreno'], ['pr', 'Récord (PR)']], c.modo === 'pr' ? 'pr' : 'entreno', 'Qué compartir').replace('cp-seg', 'cp-modos') : '');
  const frame = (attrs, F, c) => `<div class="cp-frame${c.fondo === 'transparente' ? ` cp-trans cp-t-${c.tinta}` : ''}" style="aspect-ratio:${W} / ${F.h};--ar:${(W / F.h).toFixed(4)}"><canvas ${attrs}></canvas></div>`;

  function sheetHTML() {
    const c = cfg(); if (!c) return '';
    const pr = c.modo === 'pr', d = pr ? null : datos();
    if (!pr && !d) return '';
    const F = fmtDe(c.fmt);
    let vista;
    if (pr) {
      const p = tarjeta(), x = textosPR(p);
      const varios = c.prs.length > 1 ? `<div class="cp-prs" role="group" aria-label="Ejercicios con récord">${c.prs.map((q, i) => `<button type="button" data-act="cp-pr" data-v="${i}" aria-pressed="${i === c.pr}">${esc(q.ejercicio)}</button>`).join('')}</div>` : '';
      vista = `${varios}<div class="cp-car"><div class="cp-slide">${frame(`data-cp-pr role="img" aria-label="${esc([x.etiqueta, x.nombre, x.cifra, x.sub, x.insignia].join('. '))}"`, F, c)}</div></div>`;
    } else {
      const pls = lista(); c.i = Math.min(c.i, pls.length - 1);
      vista = `<div class="cp-car" data-cpcar>${pls.map((P, i) => `<div class="cp-slide">${frame(`data-cp="${P.id}" role="img" aria-label="Plantilla ${i + 1} de ${pls.length}: ${esc(P.n)}"`, F, c)}</div>`).join('')}</div>
        <div class="cp-dots" role="group" aria-label="Plantillas">${pls.map((P, i) => `<button type="button" class="cp-dot${i === c.i ? ' on' : ''}" data-act="cp-dot" data-v="${i}" aria-label="${esc(P.n)} (${i + 1} de ${pls.length})"></button>`).join('')}</div>`;
    }
    const toggles = pr ? '' : `<div class="cp-tgls">${tgl('vol', 'Volumen', c.vol)}${d.ai ? tgl('coach', 'Nota Coach AI', c.coach) : ''}</div>`;
    return `<div class="sheet-back" data-act="cp-close"></div>
    <div class="sheet short cp-sheet${pr ? ' cp-pr' : ''} cp-f-${F.id}" role="dialog" aria-modal="true" aria-label="${pr && !c.id ? 'Compartir récord' : 'Compartir entreno'}">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:44px"></span><h2>${pr && !c.id ? 'Compartir récord' : 'Compartir Entreno'}</h2><button type="button" class="iconbtn" data-act="cp-close" aria-label="Cerrar">${I.back}</button></div>
      <div class="cp-body">
        ${tabsHTML(c)}
        ${vista}
        <div class="cp-opts">
          <span class="cp-lab">Formato</span>${seg('cp-fmt', FORMATOS.map((f) => [f.id, f.n, f.r]), c.fmt, 'Formato de la imagen')}
          <span class="cp-lab">Fondo</span>${seg('cp-bg', FONDOS, c.fondo, 'Fondo de la tarjeta')}
          ${c.fondo === 'transparente' ? `<span class="cp-lab">Color</span>${seg('cp-tinta', TINTAS, c.tinta, 'Color del texto y del logo')}` : ''}
        </div>
        ${toggles}
        <p class="cp-tag">${esc(TEXTO_ETIQUETA)}</p>
      </div>
      <div class="cp-foot">
        <button type="button" class="btn block" data-act="cp-compartir">${I.share}<span class="cp-lbl">Compartir ahora</span></button>
        <div class="cp-foot2">
          <button type="button" class="btn quiet" data-act="cp-copiar">${ICONOS.copiar}<span class="cp-lbl">Copiar sticker</span></button>
          <button type="button" class="btn quiet" data-act="cp-guardar">${ICONOS.guardar}<span class="cp-lbl">Guardar imagen</span></button>
        </div>
      </div>
    </div>`;
  }

  const clave = (pl, o, dat) => JSON.stringify([pl, o, pl === 'pr' ? dat : [dat.id, dat.ai && dat.ai.nota, dat.ejercicios.length, dat.nombre]]) + fotoN + fuentesOk;
  // Si el mapa muscular aún no tiene el cuerpo 3D, se pinta con la silueta plana y se repinta al llegar.
  const esperar3D = (dat, o) => [fig3D(o.sexo, dat.inten, 'front'), fig3D(o.sexo, dat.inten, 'back')];
  function previa(cv, pl, dat) {
    const o = opciones(ESCALA_PREVIA), k = clave(pl, o, dat);
    let src = cache.get(k);
    if (!src) {
      src = dibujar(pl, dat, o);
      const f3 = pl === 'mapa' ? esperar3D(dat, o) : [];
      if (f3.every((f) => f.listo)) { if (cache.size > 24) cache.clear(); cache.set(k, src); }
      else Promise.all(f3.map((f) => f.p)).then(() => { if (st.compartir) pintar(); });
    }
    cv.width = src.width; cv.height = src.height;
    cv.getContext('2d').drawImage(src, 0, 0);
  }

  // Vistas previas: se dibujan tras cada render() (el DOM se reconstruye).
  function pintar() {
    const c = cfg(); if (!c) return;
    if (!fuentesOk) cargarFuentes().then(() => { cache.clear(); if (st.compartir) pintar(); });
    if (c.modo === 'pr') {
      const cv = root.querySelector('canvas[data-cp-pr]'); if (cv) previa(cv, 'pr', tarjeta());
      const fila = root.querySelector('.cp-prs'), on = fila && fila.querySelector('[aria-pressed="true"]');
      if (on) fila.scrollLeft = on.offsetLeft - fila.offsetLeft - (fila.clientWidth - on.offsetWidth) / 2;
      return;
    }
    const d = datos(); if (!d) return;
    root.querySelectorAll('canvas[data-cp]').forEach((cv) => previa(cv, cv.dataset.cp, d));
    const car = root.querySelector('[data-cpcar]');
    if (car && c.i) { car.style.scrollBehavior = 'auto'; car.scrollLeft = c.i * car.clientWidth; car.style.scrollBehavior = ''; }
  }

  // Punto del carrusel según el desplazamiento (sin render(): solo se tocan las clases)
  root.addEventListener('scroll', (e) => {
    const car = e.target; if (!st.compartir || !car.matches || !car.matches('[data-cpcar]') || !car.clientWidth) return;
    const i = Math.max(0, Math.min(lista().length - 1, Math.round(car.scrollLeft / car.clientWidth)));
    if (i === st.compartir.i) return;
    st.compartir.i = i;
    root.querySelectorAll('.cp-dot').forEach((b, k) => b.classList.toggle('on', k === i));
  }, true);

  /* ---- imagen final (Retina: 2160 px de ancho) ---- */
  async function blobActual() {
    const c = cfg(); if (!c) return null;
    const pr = c.modo === 'pr', dat = pr ? tarjeta() : datos();
    if (!dat) return null;
    const pl = pr ? 'pr' : (lista()[c.i] || PLANTILLAS[0]).id, o = opciones(escalaExport(fmtDe(c.fmt)));
    await cargarFuentes();
    if (pl === 'mapa') await Promise.all(esperar3D(dat, o).map((f) => f.p));
    const cv = dibujar(pl, dat, o);
    return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
  }
  const nombreArchivo = () => (enPR() ? `cadencia-record-${tarjeta().fecha || 'hoy'}.png` : `cadencia-entreno-${(workout() || {}).fecha || 'hoy'}-${(lista()[st.compartir.i] || PLANTILLAS[0]).id}.png`);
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
    if (!(navigator.clipboard && window.ClipboardItem && navigator.clipboard.write)) { toast('Tu navegador no permite copiar imágenes. Usa Guardar imagen.'); return; }
    try {
      // La promesa va DENTRO del ClipboardItem: Safari exige crearlo dentro del gesto del toque y rellenarlo después.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobActual().then((b) => { if (!b) throw new Error('sin imagen'); return b; }) })]);
      toast('¡Copiado! Pégalo en tu Story'); flash('cp-copiar', '¡Copiado!');
    } catch (e) { toast('No se ha podido copiar la imagen. Prueba con Guardar imagen.'); }
  }
  async function guardar() {
    const b = await blobActual(); if (!b) return toast('No se ha podido crear la imagen.');
    descargar(b, nombreArchivo()); toast('Imagen guardada'); flash('cp-guardar', '¡Guardado!');
  }
  async function compartirNativo() {
    const b = await blobActual(); if (!b) return toast('No se ha podido crear la imagen.');
    const nombre = nombreArchivo(), file = new File([b], nombre, { type: 'image/png' }), title = enPR() ? 'Mi récord en Cadencia' : 'Mi entreno en Cadencia';
    try {
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; /* cerró el menú: nada */ }
    descargar(b, nombre); toast('Tu navegador no puede compartir archivos: se ha descargado la imagen');
  }

  /* ---- foto de la galería ---- */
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
          foto = { c }; fotoN++; cache.clear();
          if (st.compartir) { st.compartir.fondo = 'foto'; render(); }
        } catch (e) { toast('No se ha podido abrir esa foto. Prueba con otra (JPG o PNG).'); } finally { URL.revokeObjectURL(url); }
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
    if (act === 'cp-dot') { const i = Number(v), car = root.querySelector('[data-cpcar]'); c.i = i; if (car) car.scrollTo({ left: i * car.clientWidth, behavior: 'smooth' }); root.querySelectorAll('.cp-dot').forEach((x, k) => x.classList.toggle('on', k === i)); return; }
    if (act === 'cp-bg') { if (v === 'foto' && (!foto || c.fondo === 'foto')) return elegirFoto(); c.fondo = v; return render(); } // «Tu foto» otra vez = cambiar de foto
    if (act === 'cp-foto') return elegirFoto();
    if (act === 'cp-fmt') { c.fmt = v; return render(); }
    if (act === 'cp-tinta') { c.tinta = v; return render(); }
    if (act === 'cp-tgl') { c[v] = !c[v]; return render(); }
    if (act === 'cp-modo') { c.modo = v === 'pr' ? 'pr' : 'entreno'; return render(); }
    if (act === 'cp-pr') { c.pr = Number(v) || 0; return render(); }
    if (act === 'cp-copiar') return void copiar();
    if (act === 'cp-guardar') return void guardar();
    if (act === 'cp-compartir') return void compartirNativo();
  }

  return { abrir, abrirPR, sheetHTML, pintar, click, cerrar };
}
