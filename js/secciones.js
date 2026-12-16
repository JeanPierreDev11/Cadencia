// Secciones Nutrición, Rutas, Taller y Progreso.
// Los cálculos (calorías, carga de entreno, nutrición en ruta, ropa, presión de ruedas, % graso)
// vienen de la librería de la app «Bilbao Ride» (js/br.js); aquí está la parte visual y los datos de cada persona.
import { FOODS, FOODS_BY_ID, prepOf, prepVals, prepKcal100, normTxt as normFood } from './alimentos.js';
import { I } from './util.js';
import { reportarIA } from './data.js';
import { locale, idioma, tr, t as tt } from '../src/i18n/index.js';
import { PRO_LINK, PORTAL_LINK, proUrl, PAGOS_ACTIVOS, listaProHTML, ventajasBetaHTML, canUseProFeatures, betaProAvisoHTML } from './pro.js';
import * as CAL from './calorias.js';
import { leerGPX, MAX_BYTES } from './gpx.js';
import { trazado, IDA_Y_VUELTA } from './trazados.js';
import { crearMapa } from './mapa.js';
import { CICLISMO } from './config.js';
import { datosRango, logrosPorGuardar, rangoHTML, guiaRangoHTML } from './rango.js';
import { crearAmigos } from './amigos.js';
import { unidadDe, unidades, conCantidad, escalar, paso } from '../src/utils/unidades.js';

const BR = globalThis.BR || {};
const T = BR.training, RF = BR.routeFuel, RT = BR.routes, BD = BR.body, GS = BR.groupsets;

const BILBAO = { lat: 43.263, lon: -2.935 };

const svg = (d, w = 24) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
// Iconos line-art de calorías y macros (Nutrición). Trazo principal = tinta de la tarjeta (currentColor); el detalle (.mi-d) toma el color del macro (--mi, ver css).
const miSvg = (cls, d) => `<span class="mi-w ${cls}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg></span>`;
const MAC = {
  cal: miSvg('mi-cal', '<path d="M12 2.5c.6 3.6 5.5 6 5.5 12a5.5 5.5 0 0 1-11 0c0-2.2 1-3.7 2.2-5 .2 1.4 1 2.3 2 2.6C10.2 9.3 10.4 5.6 12 2.5z"/><path class="mi-d" d="M12 19.2a2.7 2.7 0 0 0 2.7-2.7c0-1.5-1.3-2.5-2.7-4-1.4 1.5-2.7 2.5-2.7 4a2.7 2.7 0 0 0 2.7 2.7z"/>'),
  pro: miSvg('mi-pro', '<path d="M4.5 11c0-4 3-7 7.5-7s7.5 2.8 7.5 6.5c0 4.2-3.2 8-7.8 9.5C7.2 21 4.5 15.5 4.5 11z"/><circle class="mi-d" cx="14.5" cy="9.5" r="2"/><path class="mi-d" d="M8 13c1.2 1.6 2.6 2.6 4.4 3"/>'),
  carb: miSvg('mi-carb', '<path d="M12 22V9"/><path class="mi-d" d="M12 2c1.3 1.4 1.6 3 0 5.2C10.4 5 10.7 3.4 12 2z"/><path d="M12 10c0-2.2 1.7-3.9 4-3.9 0 2.2-1.7 3.9-4 3.9zM12 10c0-2.2-1.7-3.9-4-3.9 0 2.2 1.7 3.9 4 3.9z"/><path d="M12 14.5c0-2.2 1.7-3.9 4-3.9 0 2.2-1.7 3.9-4 3.9zM12 14.5c0-2.2-1.7-3.9-4-3.9 0 2.2 1.7 3.9 4 3.9z"/><path d="M12 19c0-2.2 1.7-3.9 4-3.9 0 2.2-1.7 3.9-4 3.9zM12 19c0-2.2-1.7-3.9-4-3.9 0 2.2 1.7 3.9 4 3.9z"/>'),
  fat: miSvg('mi-fat', '<path d="M12 3c-2 0-3.2 1.8-3.8 4C7.4 9.6 5.5 11 5.5 14.5A6.5 6.5 0 0 0 12 21a6.5 6.5 0 0 0 6.5-6.5c0-3.5-1.9-4.9-2.7-7.5C15.2 4.8 14 3 12 3z"/><circle class="mi-d" cx="12" cy="14.5" r="2.8"/>'),
};
const ICO = {
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  food: svg('<path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2.2 1.6-2.2 6.4 0 8v10"/>'),
  ruta: svg('<path d="M3 20l6-11 4 7 3-4 5 8z"/>'),
  llave: svg('<path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.5-.5-.5-2.5z"/>'),
  prog: svg('<path d="M4 21h16M7 21v-8M12 21V5M17 21v-5"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>', 22),
  imagen: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 9"/>', 22),
  pin: svg('<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>', 18),
  warn: svg('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>', 16),
  spark: svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>', 18),
  bici: svg('<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5l4-8h6l3 8M9.5 8.5h-2M12 16.5l3.5-8"/>'),
  camara: svg('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>', 15),
  bell: svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>', 22),
  bookmark: svg('<path d="M6 3h12v18l-6-4-6 4z"/>', 20),
  lapiz: svg('<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>', 14),
  sparkles: svg('<path d="M10 4l1.9 5.1L17 11l-5.1 1.9L10 18l-1.9-5.1L3 11l5.1-1.9z"/><path d="M18.5 3v4M16.5 5h4M18.5 16v4M16.5 18h4"/>', 22),
};


/* Objetivos de entreno: [id, grupo, texto, unidad, periodo (sem | mes | reto), ejemplo] */
const META_T = [
  ['bici_km_sem', 'Bici', '{v} km de bici a la semana', 'km', 'sem', 100],
  ['bici_desn_sem', 'Bici', '{v} m de desnivel a la semana', 'm', 'sem', 1500],
  ['bici_km_mes', 'Bici', '{v} km de bici al mes', 'km', 'mes', 400],
  ['bici_salida', 'Bici', 'Una salida de {v} km', 'km', 'reto', 100],
  ['cardio_min_sem', 'Cardio', '{v} min de cardio a la semana', 'min', 'sem', 120],
  ['cardio_km_sem', 'Cardio', '{v} km de cardio a la semana', 'km', 'sem', 20],
  ['cardio_km_mes', 'Cardio', '{v} km de cardio al mes', 'km', 'mes', 80],
  ['cardio_dist', 'Cardio', 'Una sesión de cardio de {v} km', 'km', 'reto', 10],
  ['fuerza_kg', 'Pesos', '{v} kg en {ej}', 'kg', 'reto', 100],
  ['fuerza_ses_sem', 'Pesos', '{v} sesiones de fuerza a la semana', 'sesiones', 'sem', 3],
  ['sesiones_sem', 'General', '{v} entrenos a la semana', 'entrenos', 'sem', 4],
  ['min_sem', 'General', '{v} min de entreno a la semana', 'min', 'sem', 240],
];
const metaDef = (id) => META_T.find((x) => x[0] === id) || META_T[0];
const META_G = CICLISMO ? ['Bici', 'Cardio', 'Pesos', 'General'] : ['Cardio', 'Pesos', 'General'];

/* Tiempo de muestra si no hay conexión con el servicio meteorológico (de la app original). */
const PRESETS = [
  ['sirimiri', 'Sirimiri', { t: 11, hum: 94, rain: 0.15, wind: 8 }],
  ['lluvia', 'Lluvia', { t: 9, hum: 96, rain: 1.2, wind: 14 }],
  ['nublado', 'Nublado', { t: 15, hum: 80, rain: 0, wind: 10 }],
  ['soleado', 'Soleado', { t: 22, hum: 55, rain: 0, wind: 8 }],
  ['calor', 'Calor', { t: 30, hum: 50, rain: 0, wind: 6 }],
  ['frio', 'Frío', { t: 4, hum: 75, rain: 0, wind: 10 }],
  ['sur', 'Viento sur', { t: 20, hum: 45, rain: 0, wind: 35 }],
];

/* Taller */
const BIKE_TIPOS = [['carretera', 'Carretera'], ['gravel', 'Gravel'], ['mtb', 'Montaña'], ['urbana', 'Urbana'], ['rodillo', 'Rodillo']];
const COMP = [
  // [id, nombre, grupo, cambiar cada (km) por defecto]
  ['cadena', 'Cadena', 'Transmisión', 3000], ['cassette', 'Cassette', 'Transmisión', 9000], ['platos', 'Platos y bielas', 'Transmisión', 20000],
  ['cambio', 'Cambio trasero', 'Transmisión', 0], ['desviador', 'Desviador', 'Transmisión', 0], ['mandos', 'Mandos', 'Transmisión', 0],
  ['ruedas', 'Ruedas', 'Ruedas', 0], ['cubiertas', 'Cubiertas', 'Ruedas', 4000], ['camaras', 'Cámaras o tubeless', 'Ruedas', 0],
  ['pastillas', 'Pastillas o zapatas', 'Frenos', 2500], ['discos', 'Discos de freno', 'Frenos', 15000], ['frenos', 'Pinzas de freno', 'Frenos', 0],
  ['sillin', 'Sillín', 'Contacto', 0], ['manillar', 'Manillar y potencia', 'Contacto', 0], ['cinta', 'Cinta o puños', 'Contacto', 5000], ['pedales', 'Pedales y calas', 'Contacto', 8000],
  ['potenciometro', 'Potenciómetro', 'Electrónica', 0], ['gps', 'Ciclocomputador', 'Electrónica', 0], ['luces', 'Luces', 'Electrónica', 0],
  ['otro', 'Otro', 'Otros', 0],
];
const compDef = (id) => COMP.find((c) => c[0] === id) || COMP[COMP.length - 1];
const METAS = [['subir', 'Subir mejor'], ['ligera', 'Más ligera'], ['rapida', 'Más rápida'], ['comoda', 'Más cómoda'], ['frenada', 'Frenar mejor'], ['datos', 'Datos y potencia']];
// Ideas de mejora por objetivo, con rangos de precio orientativos (€) del mercado.
const IDEAS = {
  subir: [['Cassette con piñón más grande (p. ej. 11-34)', 40, 90], ['Bielas compactas 50/34 si llevas 53/39 o 52/36', 90, 220], ['Ruedas más ligeras', 450, 1200]],
  ligera: [['Cubiertas y cámaras ligeras (TPU)', 60, 140], ['Ruedas de gama media-alta (300–500 g menos)', 450, 1200], ['Sillín y tija de carbono', 120, 350]],
  rapida: [['Cubiertas de gama alta (menos resistencia a la rodadura)', 70, 130], ['Pasar a tubeless', 40, 110], ['Ruedas de perfil medio (35–50 mm)', 600, 1500]],
  comoda: [['Cubiertas más anchas a menos presión (si caben en tu cuadro)', 60, 120], ['Sillín a tu medida (anchura de isquiones)', 60, 160], ['Estudio biomecánico', 90, 200], ['Cinta de manillar gruesa', 20, 40]],
  frenada: [['Pastillas de mejor compuesto', 15, 40], ['Discos de 160 mm', 40, 100], ['Frenos de disco hidráulicos', 250, 600]],
  datos: [['Banda de pulso', 30, 80], ['Ciclocomputador GPS', 150, 400], ['Potenciómetro (biela o pedal)', 300, 750]],
};

export function crearSecciones(ctx) {
  const api = new Proxy({}, { get: (_, k) => ctx.api[k] }); // el acceso a datos se crea al arrancar
  const { st, render, toast, esc, num, nf, todayISO, fmtDate, lsGet, lsSet, I, E, errorText, currentKg, rutinaOf, viewPeso, gearHTML, avatarHTML } = ctx;
  const r1 = (x) => Math.round(x * 10) / 10;
  const eur = (n) => nf(n, 0) + ' €';
  const sgn = (n, d = 0) => (n > 0 ? '+' : n < 0 ? '−' : '±') + nf(Math.abs(n), d);
  const uid = () => st.user.uid;
  const P = () => st.profile || {};
  const nid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const dayName = (d) => fmtDate(d, { weekday: 'short' }).replace('.', '');
  const pbar = (frac, cls = '') => `<div class="pbar ${cls}"><i style="width:${Math.max(0, Math.min(100, frac * 100)).toFixed(1)}%"></i></div>`;
  const stat = (label, val, unit, hint, cls = '') => `<section class="stat ${cls}"><span class="label">${label}</span><span class="val num">${val}${unit ? `<em>${unit}</em>` : ''}</span>${hint ? `<span class="hint">${hint}</span>` : ''}</section>`;
  const seg = (act, opts, cur, label) => `<div class="seg" role="group" aria-label="${esc(label)}">${opts.map(([v, l]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;
  const bul = (arr, cls = '') => (arr && arr.length ? `<ul class="bul ${cls}">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  const head = (t, sub, avatar = false, extra = '', cls = '') => {
    return `<header class="hello ${cls}">${avatarHTML()}<div><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${extra ? `<div class="hello-r">${extra}</div>` : ''}</header>`;
  };

  /* ================================================================ */
  /* Pestañas                                                          */
  /* ================================================================ */
  function tieneBici() {
    // Interruptor manual (Configuración / Tus datos) y, si no lo has tocado, lo que elegiste al registrarte o en tu rutina.
    if (!CICLISMO) return false;
    const pf = P();
    if (typeof pf.ciclismo === 'boolean') return pf.ciclismo;
    const r = rutinaOf();
    return !!(r && (r.tipos || []).includes('bici'));
  }
  function tabs() {
    const t = [{ id: 'inicio', t: 'Inicio', ico: I.home }, { id: 'entreno', t: 'Entreno', ico: I.pulse }, { id: 'nutricion', t: 'Nutrición', ico: ICO.food }];
    if (tieneBici()) t.push({ id: 'bici', t: 'Bici', ico: ICO.bici });
    t.push({ id: 'progreso', t: tt('tab.progreso'), ico: ICO.prog }); // Perfil va en el avatar de la cabecera
    return t;
  }
  function tabActual() {
    let t = st.tab;
    if (t === 'peso') t = 'progreso';
    // Rutas y Taller viven dentro de la pestaña Bici.
    if (t === 'rutas' || t === 'taller') { st.biciSub = t; st.tab = t = 'bici'; lsSet('cadencia-tab', 'bici'); }
    if (t === 'bici' && !tieneBici()) t = 'inicio';
    if (!['inicio', 'entreno', 'nutricion', 'bici', 'progreso', 'perfil'].includes(t)) t = 'inicio';
    return t;
  }

  /* ================================================================ */
  /* Datos                                                             */
  /* ================================================================ */
  async function cargar(u) {
    st.dias = {};
    escucharPro(); if (revisarBienvenida()) render();
    if (P().streakForgivenessMonth !== mesHoy()) saveProfile({ streakForgivenessRemaining: E.PERDON_MES, streakForgivenessMonth: mesHoy() }); // (96) mes nuevo: 4 días perdonados
    try {
      const list = await api.listDias(u, E.addDays(todayISO(), -90));
      list.forEach((d) => { st.dias[d.fecha] = d; });
    } catch (e) { /* sin comidas: no impide entrar */ }
    AM.cargar(); // amigos, solicitudes e invitación por enlace (sin esperar)
    if (CICLISMO) try { st.rutas = await api.listRutas(u); } catch (e) { st.rutas = st.rutas || []; }
    try { const g = JSON.parse(lsGet('cadencia-geo') || 'null'); if (g && g.lat) st.geo = { ...g, status: 'ok' }; } catch (e) { /* nada */ }
  }
  async function saveProfile(data) {
    Object.assign(st.profile, data);
    try { await api.saveProfile(uid(), data); } catch (e) { toast(errorText(e)); }
  }
  const AM = crearAmigos({ st, render, get api() { return ctx.api; }, saveProfile, errorText,
    rango: () => datosRango(st.workouts, P(), currentKg(), rutinaOf()),
    racha: () => E.calcularRachaSemanal(st.workouts, E.metaSemanal(P(), rutinaOf()), todayISO(), { rescatadas: P().rescuedWeeks }).rachaActual });

  /* ================================================================ */
  /* Nutrición                                                         */
  /* ================================================================ */
  const dia = (d) => (st.dias && st.dias[d]) || { fecha: d, items: [] };
  const totales = (d) => dia(d).items.reduce((a, x) => ({ k: a.k + (x.k || 0), p: a.p + (x.p || 0), c: a.c + (x.c || 0), f: a.f + (x.f || 0), n: a.n + 1 }), { k: 0, p: 0, c: 0, f: 0, n: 0 });
  const suma = (arr) => arr.reduce((a, x) => ({ k: a.k + (x.k || 0), p: a.p + (x.p || 0), c: a.c + (x.c || 0), f: a.f + (x.f || 0) }), { k: 0, p: 0, c: 0, f: 0 });
  // Una comida del feed = un grupo: lo escaneado o añadido junto (grp) o un alimento suelto. Los escaneos antiguos sin grp se agrupan por su franja (m), como antes.
  const gk = (x) => x.grp || (x.ia ? 'ia-' + x.m : x.id);
  function grupos(d) {
    const out = [], by = {};
    for (const x of dia(d).items) { const k = gk(x); if (!by[k]) out.push(by[k] = { k, items: [] }); by[k].items.push(x); }
    return out.map((g) => ({ ...g, tot: suma(g.items), foto: (g.items.find((x) => x.foto) || {}).foto || '', t: (g.items.find((x) => x.t) || {}).t || 0,
      nom: (g.items.find((x) => x.pn) || {}).pn || g.items.map((x) => x.n.split(' · ')[0]).join(', '), ia: g.items.some((x) => x.ia), fav: g.items.some((x) => x.fav), rac: g.items[0].rac || 1 }));
  }
  const hora = (t) => (t ? new Date(t).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) : '');
  // Plan de calorías: Mifflin-St Jeor × actividad (calorias.js). El nivel sale de tu elección o, en «Auto», de los días de tu rutina.
  // El ejercicio ya cuenta dentro de ese nivel: no se suma aparte (sería contarlo dos veces).
  function plan() {
    const p = P(), kg = currentKg(), n = p.nutri || {};
    if (!p.alturaCm || !kg) return null;
    const c = CAL.calorias(p, { kg, dias: ((rutinaOf() || {}).dias || []).length, actividad: n.actividad || 'auto' });
    if (!c) return null;
    const rate = (c.deficit * 7) / 7700, meta = p.pesoObjetivo || null;
    const pl = { mode: c.modo, bmr: c.tmb, bmrMethod: 'Mifflin-St Jeor', dailyDeficit: c.deficit, rateKgPerWeek: rate, weeksToGoal: c.deficit && meta && meta < kg ? (kg - meta) / rate : undefined,
      macros: { proteinG: c.protG, fatG: c.fatG, carbsG: c.carbG } };
    return { c, pl, tdee: c.tdee, surplus: c.superavit, base: c.kcal, warnings: c.aviso };
  }
  function objetivoDia(d) {
    const PL = plan();
    if (!PL) return null;
    const m = PL.pl.macros;
    return { PL, target: PL.base, macros: { p: m.proteinG, f: m.fatG, c: m.carbsG } };
  }
  const mealNow = () => { const h = new Date().getHours(); return h < 11 ? 0 : h < 16 ? 1 : h < 19 ? 2 : 3; };

  function viewNutricion() {
    const t = todayISO(), d = st.nDate || t, tot = totales(d), od = objetivoDia(d), it = dia(d).items;
    const label = d === t ? 'Hoy' : d === E.addDays(t, -1) ? 'Ayer' : fmtDate(d, { weekday: 'long', day: 'numeric', month: 'short' });
    let h = head('Nutrición', 'Lo que comes, sumado solo.');
    const eaten = Math.round(tot.k), left = od ? od.target - eaten : 0, verTom = !od || !!st.nVerTomadas;
    // Anillo de progreso (SVG con stroke): pista gris y arco amarillo que se completa con frac (0–1).
    const ring = (frac, size, sw, inner) => { const r = (size - sw) / 2, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac || 0)), m = size / 2;
      return `<span class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${m}" cy="${m}" r="${r}" fill="none" class="trk" stroke-width="${sw}"/><circle class="arc" cx="${m}" cy="${m}" r="${r}" fill="none" stroke="#F2C116" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - f)).toFixed(1)}" style="--c:${c.toFixed(1)}" transform="rotate(-90 ${m} ${m})"/></svg>${inner ? `<span class="ring-in">${inner}</span>` : ''}</span>`; };
    const mac = (nom, ico, v, obj, cls) => { const left = obj != null ? obj - Math.round(v) : null;
      return `<div class="nd-mac ${cls}"><b class="num">${nf(left != null ? Math.abs(left) : Math.round(v))}g</b><span class="nd-l">${nom} ${left == null ? (nom === 'Proteína' ? 'tomada' : 'tomados') : left >= 0 ? (nom === 'Proteína' ? 'restante' : 'restantes') : 'de más'}</span>${ring(obj ? v / obj : 0, 52, 5, ico)}</div>`; };
    h += `<div class="daynav nd-nav">
        <button type="button" class="iconbtn" data-act="n-dia" data-v="-1" aria-label="Día anterior">${I.back}</button>
        <label class="daypick"><b>${esc(label)}</b><input type="date" data-ndate value="${d}" max="${t}" aria-label="Elegir día"></label>
        <button type="button" class="iconbtn flip" data-act="n-dia" data-v="1" aria-label="Día siguiente" ${d >= t ? 'disabled' : ''}>${I.back}</button>
      </div>
    <section class="nd">
      <div class="nd-main"><button type="button" class="nd-t" data-act="n-kt" ${od ? '' : 'disabled'} aria-label="${esc(tt('nut.alternar'))}"><b class="num ${!verTom && left < 0 ? 'bad' : ''}">${nf(verTom ? eaten : Math.abs(left))}</b><span class="nd-l">${verTom ? 'Calorías tomadas' : left >= 0 ? 'Calorías restantes' : 'Calorías sobrantes'}</span></button>
        ${ring(od ? eaten / od.target : 0, 112, 10, `<span class="ring-ico">${MAC.cal}</span>`)}</div>
      <div class="nd-macs">${mac('Proteína', MAC.pro, tot.p, od && od.macros.p, 'pro')}${mac('Hidratos', MAC.carb, tot.c, od && od.macros.c, 'carb')}${mac('Grasas', MAC.fat, tot.f, od && od.macros.f, 'fat')}</div>
      ${od ? `<p class="small muted">Objetivo = ${nf(od.PL.tdee)} de gasto diario${od.PL.pl.dailyDeficit ? ` − ${nf(od.PL.pl.dailyDeficit)} de déficit` : ''}${od.PL.surplus ? ` + ${nf(od.PL.surplus)} para ganar músculo` : ''}.</p>`
        : `<p class="small">Completa edad y estatura en tu <button class="link" data-act="tab" data-v="perfil">perfil</button> para calcular tu objetivo.</p>`}
    </section>`;

    // Hidratación (acordeón: cerrado por defecto; la cabecera resume lo bebido y la meta. Estado en st.nHidOpen: render() rehace el DOM)
    const hd = hidratacion(d);
    if (hd) {
      const lit = (ml) => `${nf(ml / 1000, 2)} L`, falta = Math.max(0, hd.meta - hd.bebido), op = !!st.nHidOpen, pct = Math.min(100, Math.round((hd.bebido / hd.meta) * 100));
      h += `<section class="card acc hid${op ? ' is-open' : ''}" data-acc="hid" aria-label="Hidratación">
        <button type="button" class="acc-head" data-act="n-acc" data-v="hid" aria-expanded="${op}" aria-controls="acc-hid">
          <span class="acc-ico">${I.drop}</span>
          <span class="acc-t"><b>Hidratación</b><span class="acc-sum num">${lit(hd.bebido)} de ${lit(hd.meta)}</span></span>
          <span class="acc-chev" aria-hidden="true">${I.chev}</span>
        </button>
        <div class="hid-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${hd.meta}" aria-valuenow="${hd.bebido}" aria-label="Agua bebida"><i style="width:${pct}%"></i></div>
        <div class="acc-body" id="acc-hid" role="region" aria-label="Detalle de hidratación"><div class="acc-in">
          <p class="small muted hid-meta">${falta ? `Te faltan ${nf(falta)} ml.` : 'Meta cumplida.'} Son 35 ml por kg (${nf(hd.kg, 1)} kg)${hd.entrena ? ' más 500 ml porque hoy entrenas' : ''}.</p>
          <div class="hid-btns"><button type="button" class="btn quiet" data-act="agua-add" data-v="250">${I.plus} 250 ml</button><button type="button" class="btn quiet" data-act="agua-add" data-v="500">${I.plus} 500 ml</button>
            <button type="button" class="btn ghost small" data-act="agua-add" data-v="-250" ${hd.bebido ? '' : 'disabled'} aria-label="Quitar 250 ml">−250</button></div>
          <ul class="hid-split">${hd.partes.map(([n, ml]) => `<li class="${n === 'Durante el entreno' ? 'is-train' : ''}"><span>${n}</span><b>${nf(ml)} ml</b></li>`).join('')}</ul>
        </div></div>
      </section>`;
    }

    // Comidas
    const prev = dia(E.addDays(d, -1)).items, ayerTxt = d === t ? 'ayer' : 'el día anterior';
    if (st.iaQuedan == null) setTimeout(() => iaEstado(), 0);
    const mac3 = (x) => `<span class="mc-m"><span>${MAC.pro}${esc(tt('nut.p'))} ${nf(x.p, 0)}g</span><span>${MAC.carb}${esc(tt('nut.c'))} ${nf(x.c, 0)}g</span><span>${MAC.fat}${esc(tt('nut.g'))} ${nf(x.f, 0)}g</span></span>`;
    // Una tarjeta por comida, de la más reciente a la más antigua: foto (o hueco oscuro), nombre y hora, calorías y macros.
    const tarjeta = (g) => `<button type="button" class="mcard" data-act="fd-open" data-v="${esc(g.k)}" aria-label="${esc(g.nom)}: ${nf(g.tot.k)} kcal"><span class="mc-th">${g.foto ? `<img src="${esc(g.foto)}" alt="">` : g.ia ? I.plate : I.bowl}</span>
      <span class="mc-b"><span class="mc-r1"><b class="mc-n">${esc(g.nom)}</b>${g.t ? `<span class="mc-h num">${hora(g.t)}</span>` : ''}</span><span class="mc-k num">${MAC.cal}<b>${nf(g.tot.k)}</b> ${esc(tt('nut.kcal.tomadas'))}</span>${mac3(g.tot)}</span></button>`;
    // Tarjeta «skeleton» mientras la IA estima las porciones (o aviso si falló).
    const skeleton = (sc) => sc.fase === 'error'
      ? `<div class="mcard sk err"><span class="mc-th">${sc.url ? `<img src="${esc(sc.url)}" alt="" class="blur">` : I.warn}</span><span class="mc-b"><b class="mc-n">No se ha podido analizar</b><span class="small muted">${esc(sc.msg)}</span><span class="mc-acts">${sc.b64 ? `<button type="button" class="link" data-act="scan-reintentar" data-v="${sc.id}">Reintentar</button>` : ''}<button type="button" class="link" data-act="scan-quitar" data-v="${sc.id}">Quitar</button></span></span></div>`
      : `<div class="mcard sk" role="status" aria-label="Estimando porciones"><span class="mc-th">${sc.url ? `<img src="${esc(sc.url)}" alt="" class="blur">` : ''}</span><span class="mc-b"><b class="mc-n">Estimando porciones...</b><span class="small muted">La IA está viendo tu plato</span></span>
          <span class="sk-ring">${ring(0.28, 44, 5, `<span class="sk-pct" data-scanpct="${sc.id}">${Math.round(sc.pct)}%</span>`)}</span></div>`;
    const scans = (st.scans || []).filter((x) => x.fecha === d);
    h += `<section class="card nfeed"><div class="card-head"><h2>Subido recientemente</h2><span class="nfeed-r">${st.iaQuedan != null && acceso() ? `<span class="small muted nowrap">IA: ${st.iaQuedan} hoy</span>` : ''}<button type="button" class="chipbtn chip" data-act="n-add" data-v="${mealNow()}">${I.plus} ${esc(tt('nut.anadir'))}</button></span></div>
      ${scans.slice().reverse().map(skeleton).join('')}${grupos(d).reverse().map(tarjeta).join('')}
      ${!it.length && !scans.length ? `<div class="empty"><b>${esc(tt('nut.vacio'))}</b><span>${esc(tt('nut.vacio.sub'))}</span></div>` : ''}
      ${!it.length && prev.length ? `<button class="btn ghost small" data-act="n-copiar">Copiar todo lo de ${ayerTxt} (${prev.length})</button>` : ''}
    </section>`;

    // Últimos 7 días (acordeón; cerrado por defecto). Cada día abre la hoja con el entreno de ese día (n7-dia → st.dia7, hoja en entreno-ui.js).
    const rows = []; let n7 = 0, k7 = 0, nEnt = 0;
    for (let i = 0; i < 7; i++) {
      const x = E.addDays(t, -i), l = totales(x), w = st.weights.find((y) => y.fecha === x), ent = (st.workouts || []).filter((y) => y.fecha === x);
      if (l.n) { n7++; k7 += l.k; }
      nEnt += ent.length;
      rows.push(`<button type="button" data-act="n7-dia" data-v="${x}" class="${x === d ? 'on' : ''}" aria-haspopup="dialog" aria-label="${i === 0 ? 'Hoy' : esc(dayName(x) + ' ' + fmtDate(x))}: ${ent.length ? ent.length + (ent.length === 1 ? ' entreno' : ' entrenos') : 'sin entreno'}, ver detalle"><span>${i === 0 ? 'Hoy' : esc(dayName(x) + ' ' + fmtDate(x))}</span><span class="num">${l.n ? nf(l.k) : '–'}</span><span class="num">${w ? nf(w.kg, 1) : '–'}</span><span class="num">${l.n ? nf(l.p) + ' g' : '–'}</span><span class="t7-m ${ent.length ? 'on' : ''}" aria-hidden="true">${ent.length ? I.dumb : ''}</span></button>`);
    }
    const op7 = !!st.n7Open, sum7 = `${n7 ? `Media ${nf(Math.round(k7 / n7))} kcal` : 'Sin comidas'} · ${nEnt} ${nEnt === 1 ? 'entreno' : 'entrenos'}`;
    h += `<section class="card acc n7${op7 ? ' is-open' : ''}" data-acc="n7" aria-label="Últimos 7 días">
      <button type="button" class="acc-head" data-act="n-acc" data-v="n7" aria-expanded="${op7}" aria-controls="acc-n7">
        <span class="acc-t"><b>Últimos 7 días</b><span class="acc-sum">${sum7}</span></span>
        <span class="acc-chev" aria-hidden="true">${I.chev}</span>
      </button>
      <div class="acc-body" id="acc-n7" role="region" aria-label="Detalle de los últimos 7 días"><div class="acc-in">
        <div class="tbl7"><div class="th"><span>Día</span><span>kcal</span><span>Peso</span><span>Proteína</span><span></span></div>${rows.join('')}</div>
        <p class="small muted acc-note">Toca un día para ver el entreno que hiciste.</p>
      </div></div>
    </section>`;
    h += checkinHTML();
    h += planCard();
    return h;
  }

  /* ----- Check-in semanal (calorías adaptativas) ----- */
  // Usa lo que Nutrición ya tiene en memoria (st.weights y los últimos 7 días de st.dias): ninguna lectura extra a Firestore.
  function comidas7d(t) {
    const out = [];
    for (let i = 0; i < 7; i++) { const x = E.addDays(t, -i), l = totales(x); if (l.n) out.push({ fecha: x, kcal: l.k }); }
    return out;
  }
  function checkinEval() {
    const p = P(), kg = currentKg(), t = todayISO();
    if (!p.alturaCm || !kg) return null;
    return CAL.evaluarCheckin({ perfil: p, pesos: st.weights || [], comidas7d: comidas7d(t), hoyISO: t, dias: ((rutinaOf() || {}).dias || []).length, actividad: (p.nutri || {}).actividad || 'auto', kg });
  }
  function checkinHTML() {
    const r = checkinEval();
    if (!r) return '';
    if (r.estado === 'listo') {
      return `<section class="ci-wrap" aria-label="Check-in semanal"><div class="ci is-listo">
        <span class="ci-ico" aria-hidden="true">${I.trend}</span>
        <div class="ci-t"><b>Check-in semanal</b><span>Tienes ${r.pesajesAct + r.pesajesAnt} pesajes en 2 semanas y ${r.diasComida} días de comidas. Compara tu objetivo con tu ritmo real.</span></div>
        <button type="button" class="ci-btn" data-act="ci-open" aria-haspopup="dialog">Revisar check-in semanal</button>
      </div></section>`;
    }
    if (r.estado === 'faltan_datos') {
      const m = r.min, de = (x, n) => `${Math.min(x, n)}/${n}`;
      return `<section class="ci-wrap" aria-label="Check-in semanal"><p class="ci ci-linea"><b>Check-in semanal</b> · Pesajes: ${de(r.pesajesAct, m.pesajes)} esta semana y ${de(r.pesajesAnt, m.pesajes)} la anterior · Comidas: ${de(r.diasComida, m.dias)} días con 800 kcal o más</p></section>`;
    }
    const cuando = r.diasRestantes === 1 ? 'mañana' : `en ${r.diasRestantes} días`;
    return `<section class="ci-wrap" aria-label="Check-in semanal"><p class="ci ci-linea"><b>Check-in semanal</b> · Próximo check-in ${cuando} (${esc(fmtDate(r.proximoISO, { day: 'numeric', month: 'short' }).replace('.', '')).replace(/ /g, '&nbsp;')}).</p></section>`;
  }
  function checkinSheet() {
    const C = st.checkin, r = C.r, a = r.planActual, b = r.planNuevo, hay = r.diffKcal !== 0;
    const rit = (x) => { const v = Math.round(x * 100) / 100; return v ? `${sgn(v, 2)} kg/sem` : '0 kg/sem'; };
    const fila = (lbl, val, sub) => `<div class="ci-f"><span class="ci-l">${lbl}</span><b class="num">${val}</b><span class="ci-s">${sub}</span></div>`;
    const mant = `Se mantiene tu objetivo: <b class="num">${nf(a.kcal)} kcal</b> al día.`;
    let prop;
    if (hay) {
      prop = `<p class="ci-k"><span class="num">${nf(a.kcal)}</span> → <b class="num">${nf(b.kcal)}</b> kcal/día <span class="ci-d num">${sgn(r.diffKcal)} kcal</span></p>
        <p class="ci-mac num">P ${nf(b.protG)} g · H ${nf(b.carbG)} g · G ${nf(b.fatG)} g</p>
        <p class="ci-why">Con lo que registras, tu gasto real queda ${r.paso < 0 ? 'por debajo' : 'por encima'} del calculado. ${r.paso < 0 ? 'Bajamos' : 'Subimos'} el objetivo la mitad de la diferencia, como máximo 150 kcal por semana.</p>`;
    } else if (r.motivo === 'suelo') {
      prop = `<p class="ci-why">Tocaría bajar ${nf(Math.abs(r.paso))} kcal, pero ya estás en tu mínimo de seguridad. ${mant}</p>`;
    } else if (r.motivo === 'tope') {
      prop = `<p class="ci-why">Ya tienes el ajuste máximo (${sgn(r.ajusteActual)} kcal). ${mant}</p>`;
    } else {
      prop = `<p class="ci-why">Tu ritmo va alineado con lo previsto. ${mant}</p>`;
    }
    const foot = hay
      ? `<button type="button" class="btn block ci-main" data-act="ci-apply" ${C.busy ? 'disabled' : ''}>Aplicar ajuste</button><button type="button" class="btn ghost block" data-act="ci-keep" ${C.busy ? 'disabled' : ''}>Mantener como está</button>`
      : `<button type="button" class="btn block ci-main" data-act="ci-keep" ${C.busy ? 'disabled' : ''}>Confirmar y seguir igual</button>`;
    return `<div class="sheet-back" data-act="ci-close"></div>
    <div class="sheet short ci-sheet" role="dialog" aria-modal="true" aria-label="Check-in semanal">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:44px"></span><h2>Check-in semanal</h2><button type="button" class="iconbtn" data-act="ci-close" aria-label="Cerrar">${I.close}</button></div>
      <div class="sheet-list ci-body">
        ${fila('Peso medio', `${nf(r.mediaPesoAnt, 1)} → ${nf(r.mediaPesoAct, 1)} kg`, `Ritmo real ${rit(r.cambioSemKg)} · objetivo ${a.modo === 'mantenimiento' ? 'mantener' : rit(r.ritmoObjKg)}`)}
        ${fila('Calorías registradas', `${nf(r.mediaKcal)} kcal/día`, `Media de ${r.diasComida} días con 800 kcal o más.`)}
        ${fila('Gasto real estimado', `${nf(r.tdeeReal)} kcal/día`, `Calculado: ${nf(a.tdee)} kcal.`)}
        <div class="ci-prop"><span class="ci-l">${hay ? 'Propuesta' : 'Resultado'}</span>${prop}</div>
        ${r.ajusteActual ? `<button type="button" class="link ci-reset" data-act="ci-reset">Restablecer cálculo base</button>` : ''}
      </div>
      <div class="sheet-foot ci-foot">${foot}</div>
    </div>`;
  }
  // Guarda el check-in (o el restablecimiento) y cierra la hoja; si falla, la hoja sigue abierta.
  async function guardarCheckin(data, msg) {
    if (st.checkin) { st.checkin.busy = true; render(); }
    try { await api.saveProfile(uid(), data); } catch (e) { if (st.checkin) st.checkin.busy = false; toast(errorText(e)); render(); return; }
    Object.assign(st.profile, data);
    st.checkin = null; st.nPlanOpen = true;
    render(); toast(msg(plan()));
  }

  function planCard() {
    const PL = plan(), n = P().nutri || {};
    if (!PL) return '';
    const pl = PL.pl;
    const pct = (x) => Math.round((x / (PL.tdee || 1)) * 100), rit = PL.c.ritmo && Math.abs(pl.rateKgPerWeek - PL.c.ritmo) < 0.02 || (PL.c.ritmo && PL.surplus) ? ` Es tu ritmo de ${nf(PL.c.ritmo, 2)} kg por semana (lo cambias en Perfil › Detalles personales).` : '';
    const modo = pl.mode === 'deficit' ? `Déficit del ${pct(pl.dailyDeficit)} % (${nf(pl.dailyDeficit)} kcal al día): unos ${nf(pl.rateKgPerWeek, 2)} kg menos por semana.${rit}` : PL.surplus ? `Superávit del ${pct(PL.surplus)} % (${nf(PL.surplus)} kcal al día) para ganar músculo: unos ${nf((PL.surplus * 7) / 7700, 2)} kg más por semana.${rit}` : 'Mantenimiento: comer lo que gastas.';
    const aj = PL.c.ajusteKcal || 0;
    return `<details class="card plan"${st.nPlanOpen ? ' open' : ''}>
      <summary><h2>Tu plan de calorías</h2></summary>
      ${aj ? `<div class="ci-aj"><p>Ajuste adaptativo: <b class="num">${sgn(aj)} kcal</b> sobre tu gasto calculado (${nf(PL.c.tdeeBase)} kcal).</p><button type="button" class="link" data-act="ci-reset">Restablecer base</button></div>` : ''}
      <p>${modo}${pl.weeksToGoal ? ` Llegarías a ${nf(P().pesoObjetivo, 1)} kg en unas <b>${nf(pl.weeksToGoal)} semanas</b>.` : ''}</p>
      ${bul(PL.warnings, 'warn')}
      <div class="stats">${stat('Metabolismo basal', nf(pl.bmr), 'kcal', esc(pl.bmrMethod || ''))}${stat('Gasto diario', nf(PL.tdee), 'kcal', `basal × ${nf(PL.c.factor, 3)}${aj ? ` ${sgn(aj)} de ajuste` : ''}`)}</div>
      <div class="field"><span>Nivel de actividad</span>${seg('n-neat', [['auto', 'Auto'], ['sedentario', 'Sedent.'], ['ligero', 'Ligera'], ['moderado', 'Moder.'], ['activo', 'Activa'], ['muy_activo', 'Muy']], n.actividad || 'auto', 'Nivel de actividad')}<small>${esc(CAL.NIVELES[PL.c.nivel].t)}: ${esc(CAL.NIVELES[PL.c.nivel].d.toLowerCase())}${n.actividad && n.actividad !== 'auto' ? '' : ' (según los días de tu rutina)'}.</small></div>
    </details>`;
  }

  /* ----- hoja «Añadir alimento» ----- */
  const misAlim = () => (P().misAlimentos || []).map((f) => ({ ...f, s: normFood(f.n), mine: true }));
  const offCache = {};
  const asFood = (id) => FOODS_BY_ID[id] || misAlim().find((f) => f.id === id) || offCache[id] || null;
  const tokMatch = (s, tk) => s.includes(tk) || (tk.length > 3 && s.includes(tk.replace(/e?s$/, '')));
  function searchFoods(q) {
    const toks = normFood(q).split(/\s+/).filter(Boolean);
    if (!toks.length) return [];
    const t0 = toks[0].replace(/e?s$/, '');
    const fr = idioma() === 'fr', sDe = (f) => (fr ? f.s + ' ' + normFood(tr(f.n)) : f.s); // en francés también busca por el nombre traducido
    return [...misAlim(), ...FOODS].filter((f) => toks.every((tk) => tokMatch(sDe(f), tk)))
      .map((f) => ({ f, r: sDe(f).startsWith(t0) || (fr && normFood(tr(f.n)).startsWith(t0)) ? 0 : sDe(f).includes(' ' + t0) ? 1 : 2 }))
      .sort((a, b) => a.r - b.r || a.f.n.length - b.f.n.length).map((x) => x.f);
  }
  function recientes() {
    const cnt = {};
    Object.values(st.dias || {}).forEach((d) => (d.items || []).forEach((x) => { if (x.fid) cnt[x.fid] = (cnt[x.fid] || 0) + 1; }));
    return Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).map(asFood).filter(Boolean).slice(0, 10);
  }
  const foodRow = (f) => `<button type="button" class="frow" data-act="n-pick" data-v="${esc(f.id)}"><span><b>${esc(f.n)}${f.mine ? ` <span class="tag">${f.id.startsWith('u:') ? 'USDA' : 'Marca'}</span>` : ''}</b><small>${nf(f.k)} kcal · P ${nf(f.p, 1)} · H ${nf(f.c, 1)} · G ${nf(f.f, 1)} <span class="muted">por 100 g</span></small></span>${I.plus}</button>`;
  function foodResults() {
    const F = st.food, q = F.q.trim();
    if (!q) {
      const rec = recientes();
      return `${rec.length ? `<div class="lgroup">Tus habituales</div>${rec.map(foodRow).join('')}` : '<p class="muted small" style="padding:6px 2px">Escribe qué has comido y pon el peso: calculamos calorías y macros.</p>'}
        <div class="lgroup">Explorar</div><div class="chips">${['pollo', 'arroz', 'pasta', 'huevo', 'yogur', 'plátano', 'pan', 'tortilla', 'bocadillo', 'pizza'].map((c) => `<button type="button" class="chip chipbtn" data-act="n-q" data-v="${c}">${c}</button>`).join('')}</div>
        <button type="button" class="btn ghost small" style="margin-top:8px" data-act="n-scan">${I.barcode} Escanear código de barras</button>
        <button type="button" class="btn ghost small" style="margin-top:8px" data-act="n-quick">Apuntar calorías a mano</button>`;
    }
    const all = searchFoods(q), res = all.slice(0, 30), O = F.off && F.off.q === q ? F.off : null;
    const off = !O ? `<button type="button" class="btn ${res.length ? 'ghost ' : ''}small" style="margin-top:8px" data-act="n-off">Buscar «${esc(q)}» en USDA y Open Food Facts</button>`
      : O.loading ? '<p class="muted small" style="padding:8px 2px">Buscando en USDA y Open Food Facts…</p>'
      : O.err ? `<p class="small" style="padding:8px 2px">${esc(O.err)}</p>`
      : O.list.length ? `<div class="lgroup">Más alimentos</div>${O.list.map(foodRow).join('')}<p class="small muted">Los productos de marca los rellena una comunidad: compáralos con la etiqueta.</p>`
      : '<p class="small muted" style="padding:8px 2px">No hay más alimentos con ese nombre.</p>';
    return `${res.map(foodRow).join('') || `<p class="muted" style="padding:6px 2px">No está en la tabla de alimentos.</p>`}
      ${all.length > res.length ? `<p class="small muted">Hay ${all.length - res.length} más: afina la búsqueda.</p>` : ''}
      ${off}
      <p class="offnote">Datos de <a href="https://fdc.nal.usda.gov" target="_blank" rel="noopener">USDA FoodData Central</a> y de productos de marca de <a href="https://es.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a> (Licencia <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a>)</p>
      <button type="button" class="btn ghost small" style="margin-top:8px" data-act="n-quick">¿No está? Apúntalo a mano</button>`;
  }
  function foodChoice(food) {
    const F = st.food, unit = food.u, mode = unit ? F.mode : 'g', gp = prepOf(food);
    const amt = num(F.amt), grams = amt > 0 ? (mode === 'u' ? amt * unit.g : amt) : 0;
    const pm = gp ? gp.find((x) => x.id === F.prep) || gp[0] : null;
    const oilOver = pm && pm.o > 0 && String(F.oil || '').trim() ? num(F.oil) : undefined;
    const v = pm ? prepVals(food, pm, grams, oilOver) : { k: Math.round((food.k * grams) / 100), p: r1((food.p * grams) / 100), c: r1((food.c * grams) / 100), f: r1((food.f * grams) / 100) };
    return { unit, mode, gp, pm, grams, v };
  }
  const calcHTML = (c) => `<div class="fcalc"><div><b class="num">${nf(c.v.k)}</b><span>kcal</span></div><div><b class="num">${nf(c.v.p, 1)}</b><span>prot.</span></div><div><b class="num">${nf(c.v.c, 1)}</b><span>hidr.</span></div><div><b class="num">${nf(c.v.f, 1)}</b><span>grasa</span></div></div>`;
  function foodSheet() {
    const F = st.food, food = F.sel ? asFood(F.sel) : null;
    let body;
    if (F.quick) {
      const Q = F.quick;
      body = `<div class="sheet-list form-grid">
        <label class="field"><span>Qué es</span><input class="input" data-fqk="n" maxlength="60" value="${esc(Q.n)}" placeholder="Ej. Menú del día"></label>
        <div class="two"><label class="field"><span>Calorías</span><input class="input" data-fqk="k" inputmode="numeric" value="${esc(Q.k)}" placeholder="650"></label>
        <label class="field"><span>Proteína (g)</span><input class="input" data-fqk="p" inputmode="decimal" value="${esc(Q.p)}" placeholder="Opcional"></label>
        <label class="field"><span>Hidratos (g)</span><input class="input" data-fqk="c" inputmode="decimal" value="${esc(Q.c)}" placeholder="Opcional"></label>
        <label class="field"><span>Grasa (g)</span><input class="input" data-fqk="f" inputmode="decimal" value="${esc(Q.f)}" placeholder="Opcional"></label></div>
        <p class="small muted">Útil para comidas fuera de casa o productos con etiqueta: copia las calorías de la ración que has tomado.</p>
      </div>
      <div class="sheet-foot"><button class="btn block" data-act="n-addquick">${esc(tt('nut.anadir'))}</button></div>`;
    } else if (F.scan) {
      const S = F.scan, er = S.err;
      body = `<div class="sheet-list form-grid">
        ${S.busy ? `<p class="scanstat" role="status"><span class="spinner" aria-hidden="true"></span>Buscando ${esc(S.code)}…</p>`
        : er ? `<div class="scanerr" role="alert"><b>${esc(er.t)}</b><span>${esc(er.d)}</span>${er.retry ? `<button type="button" class="btn small" data-act="n-scan-retry">Reintentar</button>` : ''}</div>`
        : '<p class="small muted">Apunta la cámara al código de barras del envase o escríbelo aquí debajo.</p>'}
        <button type="button" class="btn block" data-act="n-scan">${I.barcode} Abrir cámara</button>
        <form class="quick" data-form="scan" novalidate><input class="input" name="code" inputmode="numeric" pattern="[0-9]*" maxlength="14" placeholder="Código de 8 a 14 cifras" aria-label="Código de barras" value="${esc(S.code || '')}"><button class="btn small" type="submit">Buscar</button></form>
        <div class="scanalt"><button type="button" class="btn ghost small" data-act="n-unpick">Buscar por nombre</button><button type="button" class="btn ghost small" data-act="n-quick">Apuntar a mano</button></div>
        <p class="offnote">Datos de productos de marca de <a href="https://es.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a> (Licencia <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a>)</p>
      </div>`;
    } else if (food) {
      const c = foodChoice(food), extra = c.pm ? prepKcal100(c.pm) : 0;
      body = `<div class="sheet-list form-grid">
        <div><b class="fsel-n">${esc(food.n)}</b><p class="small muted">Por 100 g: ${nf(food.k)} kcal · P ${nf(food.p, 1)} · H ${nf(food.c, 1)} · G ${nf(food.f, 1)}</p></div>
        ${c.unit ? `<div class="field"><span>Medir en</span>${seg('n-mode', [['g', 'Gramos'], ['u', esc(c.unit.n) + ' (≈' + nf(c.unit.g) + ' g)']], c.mode, 'Medir en')}</div>` : ''}
        <label class="field"><span>${c.mode === 'u' ? 'Cuántas unidades' : 'Cuántos gramos'}</span><input class="input" data-famt inputmode="decimal" value="${esc(F.amt)}" placeholder="${c.mode === 'u' ? '1' : '150'}"></label>
        <div id="food-calc">${calcHTML(c)}</div>
        ${c.gp ? `<div class="field"><span>Cómo lo preparas</span><div class="chiprow">${c.gp.map((m) => `<button type="button" class="chip chipbtn ${m.id === c.pm.id ? 'on' : ''}" data-act="n-prep" data-v="${m.id}">${esc(m.n)}</button>`).join('')}</div><small>${esc(c.pm.d)}${extra > 0 ? ` <b>+${nf(extra)} kcal por 100 g.</b>` : ''}</small></div>` : ''}
        ${c.pm && c.pm.o > 0 ? `<label class="field"><span>Aceite que usas en total (g) <span class="muted">(opcional)</span></span><input class="input" data-foil inputmode="decimal" value="${esc(F.oil || '')}" placeholder="Lo habitual: ${c.grams ? nf((c.pm.o * c.grams) / 100, 1) : nf(c.pm.o, 0) + ' por 100 g'}"><small>1 cucharada sopera ≈ 13 g.</small></label>` : ''}
      </div>
      <div class="sheet-foot"><button class="btn block" id="food-add" data-act="n-addfood" ${c.grams > 0 ? '' : 'disabled'}>${esc(tt('nut.anadir'))}</button></div>`;
    } else {
      body = `<div class="fsearch"><input class="input" type="search" data-fq value="${esc(F.q)}" placeholder="Busca: pollo, arroz, yogur…" autocomplete="off" enterkeyhint="search" aria-label="Buscar alimento"><button type="button" class="iconbtn scanbtn" data-act="n-scan" aria-label="Escanear código de barras" title="Escanear código de barras">${I.barcode}</button></div>
        <div class="sheet-list" id="food-res">${foodResults()}</div>`;
    }
    const back = food || F.quick || F.scan;
    return `<div class="sheet-back" data-act="n-close"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Añadir alimento">
        <div class="sheet-grab"></div>
        <div class="sheet-head"><button type="button" class="iconbtn" data-act="${back ? 'n-unpick' : 'n-close'}" aria-label="${back ? 'Volver' : 'Cerrar'}">${back ? I.back : ICO.close}</button><h2>${back ? (F.quick ? 'A mano' : F.scan ? 'Escanear' : 'Cantidad') : 'Añadir alimento'}</h2><span style="width:36px"></span></div>
        ${back || F.grp ? '' : `<div class="fd-scanrow">${scanBtn(F.meal)}</div>`}
        ${body}
      </div>`;
  }
  // Resultado de searchUnifiedFoods (USDA u Open Food Facts, mismo esquema) → alimento de la app. Solo llegan fichas completas.
  function unifFood(x) {
    const n = x.marca && !normFood(x.nombre).includes(normFood(x.marca)) ? `${x.nombre} · ${x.marca}` : x.nombre, name = String(n).slice(0, 70);
    return { id: x.id, n: name, k: x.calorias_100g, p: x.proteina_100g, c: x.carbohidratos_100g, f: x.grasas_100g, u: x.porcion_gramos ? { n: 'ración', g: x.porcion_gramos } : null, s: normFood(name), mine: true };
  }
  const refreshRes = () => { const r = document.getElementById('food-res'); if (r) r.innerHTML = foodResults(); };
  async function buscarOFF() {
    const F = st.food, q = F.q.trim();
    if (!q) return;
    F.off = { q, loading: true, list: [] }; refreshRes();
    let res;
    try {
      const list = ((await api.buscarAlimentos({ q })).items || []).map(unifFood);
      list.forEach((f) => { offCache[f.id] = f; });
      res = { q, list };
    } catch (e) {
      res = { q, list: [], err: 'No se ha podido buscar ahora (sin conexión o servicio ocupado). Prueba en un momento o apúntalo a mano.' };
    }
    if (st.food && st.food.off && st.food.off.q === q) { st.food.off = res; refreshRes(); }
  }
  /* ----- lector de códigos de barras (69): gratis, sin IA ----- */
  // Un único lector (la cámara a pantalla completa de `abrirCamara`) sirve a «Escanear alimento» y al botón de código de barras de «Añadir alimento».
  // Usa el BarcodeDetector del navegador solo si de verdad lee EAN/UPC (Android/Chrome); si no (iPhone/Safari) usa ZXing, que se carga solo en ese momento.
  const FORMATOS_BARRAS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
  let zxingP = null;
  const cargarZXing = () => (zxingP = zxingP || import('./vendor/zxing.js').catch((e) => { zxingP = null; throw e; }));
  async function detectorNativo() {
    try {
      if (!('BarcodeDetector' in window)) return null;
      const ok = typeof window.BarcodeDetector.getSupportedFormats === 'function' ? await window.BarcodeDetector.getSupportedFormats() : FORMATOS_BARRAS;
      const formats = FORMATOS_BARRAS.filter((f) => ok.includes(f));
      return formats.length ? new window.BarcodeDetector({ formats }) : null;
    } catch (e) { return null; }
  }
  // Cámara trasera si existe (`ideal`, nunca obligatoria) y sin audio. iOS solo reproduce en línea con playsinline y muted.
  async function abrirStream() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('sin-camara');
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  }
  async function reproducir(video, stream) {
    video.muted = true; video.playsInline = true;
    video.setAttribute('muted', ''); video.setAttribute('playsinline', ''); video.setAttribute('webkit-playsinline', '');
    video.srcObject = stream;
    await video.play().catch(() => {});
  }
  // Mira el vídeo cada ~200 ms y llama a onCode(texto) con el primer código EAN/UPC válido. Devuelve { stop }. Lanza si no se puede cargar ZXing.
  async function lector(video, onCode) {
    let vivo = true, timer = 0;
    const stop = () => { vivo = false; clearTimeout(timer); };
    const nativo = await detectorNativo();
    if (nativo) {
      const loop = async () => {
        if (!vivo) return;
        try { const r = await nativo.detect(video); if (vivo && r && r[0] && r[0].rawValue) { vivo = false; onCode(r[0].rawValue); return; } } catch (e) { /* sigue */ }
        timer = setTimeout(loop, 200);
      };
      loop();
      return { stop };
    }
    const Z = await cargarZXing();
    if (!vivo) return { stop };
    const hints = new Map([
      [Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]],
      [Z.DecodeHintType.TRY_HARDER, true],
    ]);
    const reader = new Z.BrowserMultiFormatReader(hints);
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    const loop = () => {
      if (!vivo) return;
      const vw = video.videoWidth, vh = video.videoHeight;
      if (vw && vh && video.readyState >= 2) {
        // Banda central del fotograma (la del marco), reducida a 960 px de ancho: más rápido y igual de legible.
        const sh = Math.round(vh * 0.5), sy = Math.round((vh - sh) / 2), k = Math.min(1, 960 / vw);
        cv.width = Math.round(vw * k); cv.height = Math.round(sh * k);
        cx.drawImage(video, 0, sy, vw, sh, 0, 0, cv.width, cv.height);
        try { const r = reader.decodeFromCanvas(cv); if (r && vivo) { vivo = false; onCode(r.getText()); return; } } catch (e) { /* no hay código legible en este fotograma */ }
      }
      timer = setTimeout(loop, 160);
    };
    loop();
    return { stop };
  }
  // Tras leer (o querer escribir) un código: abre «Añadir alimento» en la vista del código y, si hay código, consulta Open Food Facts.
  function abrirCodigo(meal, code) {
    const q = st.food ? st.food.q : '';
    st.food = { meal, q, sel: null, mode: 'g', amt: '', prep: null, oil: '', scan: { code: code || '' } };
    if (code) { buscarCodigo(code); return; }
    render(); focusSheet();
    const i = document.querySelector('.sheet input[name="code"]'); if (i) i.focus();
  }
  async function buscarCodigo(raw) {
    const F = st.food; if (!F) return;
    const code = String(raw || '').replace(/\D/g, '');
    if (!(code.length >= 8 && code.length <= 14)) { F.scan = { code, err: { t: 'Código no válido', d: 'Un código de barras tiene entre 8 y 14 cifras. Revisa lo que has escrito.' } }; render(); return; }
    try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { /* nada */ }
    const ya = misAlim().find((x) => x.id === 'o:' + code);
    if (ya) { F.scan = null; F.sel = ya.id; F.mode = ya.u ? 'u' : 'g'; F.amt = ''; render(); return; }
    F.scan = { code, busy: true }; render();
    const vigente = () => st.food === F && F.scan && F.scan.code === code;
    try {
      const r = await api.buscarAlimentos({ ean: code }); // Open Food Facts primero; si no está, USDA Branded
      if (!vigente()) return;
      const f = r.items && r.items[0] ? unifFood(r.items[0]) : null;
      if (!f) {
        F.scan = { code, err: r.incompleto
          ? { t: 'Datos incompletos', d: `Open Food Facts conoce el código ${code}, pero no trae calorías o macros. Apúntalo a mano con la etiqueta.` }
          : { t: 'Producto no encontrado', d: `El código ${code} no está en Open Food Facts ni en USDA. Búscalo por nombre o apúntalo a mano.` } };
        render(); return;
      }
      offCache[f.id] = f;
      F.scan = null; F.sel = f.id; F.mode = f.u ? 'u' : 'g'; F.amt = ''; F.prep = null;
      render(); toast(f.n);
    } catch (e) {
      if (vigente()) { F.scan = { code, err: { t: 'No se pudo consultar el producto', d: 'Las bases de alimentos no responden ahora. Revisa la conexión y vuelve a intentarlo, o apúntalo a mano.', retry: true } }; render(); }
    }
  }
  function afterRender() { AM.programar(); pintarMapa(); if (st.view === 'main' && tabActual() === 'inicio') avisoLocal(); }

  // Los productos de marca que usas se guardan en «tus alimentos» para encontrarlos siempre.
  function recordarAlimento(food) {
    if (!food.mine || misAlim().some((x) => x.id === food.id)) return;
    const { id, n, k, p, c, f, u } = food;
    saveProfile({ misAlimentos: [{ id, n, k, p, c, f, u: u || null }, ...(P().misAlimentos || [])].slice(0, 200) });
  }
  async function guardarDia(d, items, pintar = true) {
    const agua = dia(d).aguaMl || 0;
    st.dias[d] = { ...dia(d), fecha: d, items };
    if (pintar) render();
    try { await api.saveDia(uid(), d, agua ? { items, aguaMl: agua } : { items }); } catch (e) { toast(errorText(e)); }
  }
  // Agua del día (ml): vive en el mismo documento que las comidas de esa fecha.
  async function guardarAgua(d, ml) {
    const aguaMl = Math.max(0, Math.min(10000, Math.round(ml)));
    st.dias[d] = { ...dia(d), fecha: d, aguaMl };
    render();
    try { await api.saveDia(uid(), d, { items: dia(d).items, aguaMl }); } catch (e) { toast(errorText(e)); }
  }
  // Meta de agua: ≈35 ml por kg de peso (redondeada a 50 ml) + 500 ml si ese día entrenas (según tu rutina o un entreno registrado).
  function hidratacion(d) {
    const kg = currentKg();
    if (!kg) return null;
    const r = rutinaOf(), dow = (new Date(`${d}T12:00:00`).getDay() + 6) % 7;
    const entrena = !!((r && r.dias || []).includes(dow) || (st.workouts || []).some((w) => w.fecha === d && w.tipo !== 'otro'));
    const base = Math.round((kg * 35) / 50) * 50, meta = base + (entrena ? 500 : 0);
    // Reparto práctico: si la meta es menor que la suma de los vasos fijos, se escalan; lo que sobra va «entre comidas».
    const fijo = [['Al despertar', 500], ...(entrena ? [['Durante el entreno', 750]] : []), ['Con la comida', 500], ['Con la cena', 500]];
    const suma = fijo.reduce((a, x) => a + x[1], 0), f = Math.min(1, meta / suma);
    const partes = fijo.map(([n, ml]) => [n, Math.round((ml * f) / 50) * 50]);
    const resto = Math.max(0, meta - partes.reduce((a, x) => a + x[1], 0));
    if (resto >= 50) partes.splice(entrena ? 2 : 1, 0, ['Repartido entre comidas', resto]);
    return { kg, base, meta, entrena, partes, bebido: dia(d).aguaMl || 0 };
  }
  function addItem(x) {
    const d = st.nDate || todayISO(), G = st.food.grp; // G: «Añadir más» desde el detalle → el alimento entra en esa comida
    const base = G ? dia(d).items.map((y) => (gk(y) === G ? { ...y, grp: G } : y)) : dia(d).items;
    const items = [...base, { id: nid('f'), m: st.food.meal, t: Date.now(), ...(G ? { grp: G } : {}), ...x }];
    st.food = null;
    guardarDia(d, items);
    toast(`${x.n.length > 26 ? x.n.slice(0, 25) + '…' : x.n} · ${nf(x.k)} kcal`);
  }

  /* ================================================================ */
  /* Forma: carga de entreno (CTL, ATL, TSB)                           */
  /* ================================================================ */
  function atleta() {
    const a = P().atleta || {}, edad = P().edad || 35;
    return { sex: P().sexo === 'mujer' ? 'female' : 'male', hrMax: a.fcMax || Math.round(208 - 0.7 * edad), hrRest: a.fcRep || 60, ftp: a.ftp || null, est: !a.fcMax };
  }
  function pmcData() {
    if (!T || !st.workouts.length) return null;
    const ath = atleta(), daily = {};
    for (const w of st.workouts) {
      if (!w.min) continue;
      const type = w.tipo === 'bici' ? 'ride' : w.tipo === 'cardio' ? 'run' : 'gym';
      const l = T.activityLoad({ type, durationSec: w.min * 60, avgHr: w.pulso || undefined, np: w.np || undefined, rpe: { 1: 3, 2: 5, 3: 8 }[w.esf] || 5 }, ath);
      daily[w.fecha] = (daily[w.fecha] || 0) + (l.tss || 0);
    }
    const dates = Object.keys(daily).sort();
    if (!dates.length) return null;
    const pts = T.pmc(daily, dates[0], todayISO());
    return { daily, pts, last: pts[pts.length - 1] };
  }
  const tsbCls = (v) => (v < -30 ? 'bad' : v < -10 ? 'warn' : 'ok');

  /* ================================================================ */
  /* Rutas y tiempo                                                    */
  /* ================================================================ */
  const distKm = (a, b) => { const R = 6371, rad = Math.PI / 180, dLa = (b.lat - a.lat) * rad, dLo = (b.lon - a.lon) * rad; const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  const cerca = () => st.geo && st.geo.status === 'ok' && st.geo.km <= 60;
  function locate() {
    if (!navigator.geolocation) { st.geo = { status: 'err', msg: 'Este dispositivo no permite saber tu ubicación.' }; render(); return; }
    st.geo = { status: 'busy' }; render();
    navigator.geolocation.getCurrentPosition((pos) => {
      const g = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      g.km = Math.round(distKm(g, BILBAO));
      st.geo = { ...g, status: 'ok' };
      lsSet('cadencia-geo', JSON.stringify(g));
      loadWx(true); render();
    }, () => { st.geo = { status: 'err', msg: 'No has dado permiso de ubicación. Usamos Bilbao.' }; render(); }, { timeout: 12000, maximumAge: 3600e3 });
  }
  const localHourKey = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00`; };
  async function loadWx(force) {
    if (st.wxLoading) return;
    if (!force && st.wx && Date.now() - st.wx.at < 30 * 60e3) return;
    st.wxLoading = true;
    const c = cerca() ? st.geo : BILBAO;
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat.toFixed(3)}&longitude=${c.lon.toFixed(3)}&hourly=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,wind_speed_10m&timezone=auto&forecast_days=3`;
      const r = await fetch(u);
      if (!r.ok) throw new Error('wx');
      const H = (await r.json()).hourly, now = localHourKey();
      const hours = H.time.map((t, i) => ({ time: t, t: H.temperature_2m[i], app: H.apparent_temperature[i], hum: H.relative_humidity_2m[i], rain: H.precipitation[i], wind: H.wind_speed_10m[i] })).filter((x) => x.time >= now).slice(0, 48);
      if (!hours.length) throw new Error('wx');
      st.wx = { at: Date.now(), hours, aqui: cerca() };
      st.wxErr = null;
    } catch (e) {
      st.wxErr = 'No hemos podido consultar el tiempo ahora. Elige el que más se parezca.';
    }
    st.wxLoading = false;
    if (st.view === 'main' && !st.food && !st.tl && !document.activeElement.matches('input,textarea')) render();
  }
  function wxNow() {
    if (st.wxPreset) { const pr = PRESETS.find((x) => x[0] === st.wxPreset); if (pr) return { ...pr[2], app: null, label: pr[1], src: 'preset' }; }
    if (st.wx && st.wx.hours.length) { const h = st.wx.hours[Math.min(st.wxIdx || 0, st.wx.hours.length - 1)]; return { ...h, label: RF.weatherLabel(h.rain, h.hum), src: 'api' }; }
    return { ...PRESETS[2][2], app: null, label: 'nublado', src: 'def' };
  }
  const horaTxt = (time) => { const d = time.slice(0, 10), t = todayISO(); return `${d === t ? 'Hoy' : d === E.addDays(t, 1) ? 'Mañana' : fmtDate(d, { weekday: 'long' })} ${time.slice(11, 16)}`; };
  function rankedRoutes() {
    const w = wxNow(), pm = pmcData();
    return RT.rankRoutes({ tsb: pm ? pm.last.tsb : 0, wet: w.rain >= 0.05, windKmh: w.wind, tempC: w.t });
  }
  const KIND = (k) => (RT.KIND_LABEL || {})[k] || k;

  /* ----- Mapa y rutas GPX ----- */
  const mapa = crearMapa(() => pintarMapa());
  let rutaVista = null; // id de la ruta que se está viendo (la pone viewRutas en cada pintado)
  const pares = (flat) => { const o = []; for (let i = 0; i + 1 < flat.length; i += 2) o.push([flat[i], flat[i + 1]]); return o; };
  const rutaUsuario = (id) => (st.rutas || []).find((r) => 'u:' + r.id === id);
  const comoRuta = (r) => ({ id: 'u:' + r.id, name: r.nombre, kind: 'propia', km: r.km, climbM: r.desnivel || 0, maxAltM: r.altMax || 100, description: 'Tu ruta importada desde un archivo GPX.' });
  // Pinta el mapa tras cada render: primero el GPX que acabas de abrir; si no, la ruta elegida.
  function pintarMapa() {
    const host = document.getElementById('rutamap');
    if (!host) return;
    if (!mapa.montar(host)) return;
    if (st.gpx && st.gpx.puntos) { mapa.dibujar('gpx:' + st.gpx.k, pares(st.gpx.puntos)); return; }
    const u = rutaVista && rutaUsuario(rutaVista);
    if (u) { mapa.dibujar(rutaVista, pares(u.puntos)); return; }
    const t = rutaVista && trazado(rutaVista);
    if (t) mapa.dibujar(rutaVista, t);
  }
  async function abrirGPX(file) {
    if (!file) return;
    if (file.size > MAX_BYTES) { toast('El archivo es demasiado grande (máximo 25 MB)'); return; }
    try {
      const g = leerGPX(await file.text());
      st.gpx = { ...g, k: Date.now(), nombre: g.nombre || file.name.replace(/\.gpx$/i, '').slice(0, 80) };
      render();
      const f = document.getElementById('gpx-form'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest' });
    } catch (e) { toast(e && e.message ? e.message : 'No se ha podido leer el archivo GPX'); }
  }
  async function guardarRuta(f) {
    const g = st.gpx; if (!g) return;
    const nombre = f.nombre.value.trim().slice(0, 80), km = num(f.km.value), ds = String(f.desnivel.value).trim() ? num(f.desnivel.value) : null;
    if (!nombre) { toast('Ponle un nombre a la ruta'); return; }
    if (!(km > 0 && km <= 2000)) { toast('Revisa los km'); return; }
    if (ds != null && !(ds >= 0 && ds <= 30000)) { toast('Revisa el desnivel'); return; }
    const r = { id: 'g' + Date.now().toString(36), nombre, km: Math.round(km * 10) / 10, desnivel: ds == null ? null : Math.round(ds), altMax: g.altMax, puntos: g.puntos, creado: todayISO(), origen: 'gpx' };
    try { await api.saveRuta(uid(), r); } catch (e) { toast(errorText(e)); return; }
    st.rutas = [r, ...(st.rutas || [])]; st.gpx = null; st.ruta = 'u:' + r.id; st.rutaDel = null;
    render(); toast('Ruta guardada');
  }
  function misRutasHTML() {
    const L = st.rutas || [];
    if (!L.length) return '';
    return `<section class="card"><div class="card-head"><h2>Mis rutas</h2></div><div class="routes">${L.map((r) => `<div class="route urow ${rutaVista === 'u:' + r.id ? 'on' : ''}">
      <button type="button" class="urow-m" data-act="r-ver-u" data-v="${esc(r.id)}"><span class="route-t"><b>${esc(r.nombre)}</b></span><span class="muted small">${nf(r.km, 1)} km${r.desnivel != null ? ` · ${nf(r.desnivel)} m+` : ''} · ${esc(fmtDate(r.creado || todayISO()))}</span></button>
      ${st.rutaDel === r.id ? `<button type="button" class="chipbtn chip danger" data-act="r-del-u" data-v="${esc(r.id)}">Confirmar</button>` : `<button type="button" class="chipbtn chip" data-act="r-del-u" data-v="${esc(r.id)}" aria-label="Borrar ${esc(r.nombre)}">Borrar</button>`}
    </div>`).join('')}</div></section>`;
  }
  function mapaCardHTML(selName) {
    const g = st.gpx, u = rutaVista && rutaUsuario(rutaVista);
    const nota = g ? `Ruta del archivo: <b>${nf(g.km, 1)} km</b>${g.desnivel != null ? ` · <b>${nf(g.desnivel)} m+</b>` : ''}. Revísala y guárdala.`
      : u ? `Tu ruta guardada «${esc(u.nombre)}».`
      : `Trazado <b>orientativo</b> de «${esc(selName)}»${IDA_Y_VUELTA.has(rutaVista) ? ' (ida y vuelta por el mismo camino)' : ''}: para verlo exacto, sube tu GPX.`;
    const form = g ? `<form id="gpx-form" class="form-grid gpxform" data-form="gpx" novalidate>
        <h3>Nueva ruta desde tu GPX</h3>
        <label class="field"><span>Nombre</span><input class="input" name="nombre" maxlength="80" value="${esc(g.nombre)}"></label>
        <div class="two"><label class="field"><span>Distancia (km)</span><input class="input" name="km" inputmode="decimal" value="${esc(String(g.km).replace('.', ','))}"></label>
        <label class="field"><span>Desnivel + (m)</span><input class="input" name="desnivel" inputmode="numeric" value="${g.desnivel != null ? esc(String(g.desnivel)) : ''}" placeholder="${g.desnivel == null ? 'Sin altitud en el archivo' : ''}"></label></div>
        <p class="small muted">Se ha leído en tu móvil: el archivo no se envía a ningún sitio. Solo guardamos el recorrido simplificado (${nf(g.puntos.length / 2)} puntos de ${nf(g.total)}).</p>
        <button class="btn block" type="submit">Guardar ruta</button>
        <button class="btn ghost block" type="button" data-act="gpx-cancel">Descartar</button>
      </form>` : '';
    return `<section class="card mapcard">
      <div class="card-head"><h2>Mapa</h2><button type="button" class="chipbtn chip" data-act="map-big" aria-pressed="${!!st.mapBig}">${st.mapBig ? 'Reducir' : 'Ampliar'}</button></div>
      <div id="rutamap" class="rutamap${st.mapBig ? ' big' : ''}"></div>
      <p class="small muted" id="map-nota">${nota}</p>
      <label class="btn ghost block gpxbtn"><input type="file" id="gpxfile" data-gpx accept=".gpx,application/gpx+xml,application/xml,text/xml,application/octet-stream" hidden>Subir ruta GPX</label>
      ${form}
    </section>`;
  }

  function viewRutas() {
    if (!RT || !RF) return '<section class="card"><p>No se han podido cargar las rutas.</p></section>';
    if (!st.wx && !st.wxLoading && !st.wxErr) setTimeout(() => loadWx(), 0);
    const w = wxNow(), ranked = rankedRoutes(), pm = pmcData();
    const uSel = st.ruta && String(st.ruta).startsWith('u:') ? rutaUsuario(st.ruta) : null;
    const selId = uSel ? st.ruta : st.ruta && ranked.some((x) => x.route.id === st.ruta) ? st.ruta : ranked[0].route.id;
    const sel = uSel ? comoRuta(uSel) : ranked.find((x) => x.route.id === selId).route;
    rutaVista = selId;
    let h = '';

    // Ubicación
    const g = st.geo;
    let loc;
    if (!g) loc = `<p>Las rutas son de <b>Bilbao</b>. Pronto habrá más zonas.</p><button class="btn ghost small" data-act="r-geo">${ICO.pin} Usar mi ubicación</button>`;
    else if (g.status === 'busy') loc = '<p class="muted">Buscando tu ubicación…</p>';
    else if (g.status === 'err') loc = `<p>${esc(g.msg)}</p><button class="btn ghost small" data-act="r-geo">Volver a intentar</button>`;
    else if (g.km <= 60) loc = `<p>${ICO.pin} Estás a ${nf(g.km)} km de Bilbao: el tiempo es el de tu zona.</p>`;
    else loc = `<p>${ICO.pin} Estás a ${nf(g.km)} km de Bilbao. <b>De momento solo hay rutas por Bilbao</b>; te las enseñamos con el tiempo de allí para cuando vayas.</p>`;
    h += `<section class="card loc">${loc}</section>`;
    h += mapaCardHTML(sel.name);

    // Tiempo
    const hrs = st.wx ? st.wx.hours : [];
    h += `<section class="card"><div class="card-head"><h2>Tiempo para la salida</h2>${st.wxLoading ? '<span class="spinner dark"></span>' : ''}</div>
      <div class="wxnow"><b class="num">${nf(w.t)}°</b><div><span class="wxl">${esc(w.label)}</span><span class="muted small">${w.app != null ? `Sensación ${nf(w.app)}° · ` : ''}Humedad ${nf(w.hum)} % · Viento ${nf(w.wind)} km/h${w.rain > 0 ? ` · ${nf(w.rain, 1)} mm/h` : ''}</span></div></div>
      ${hrs.length && !st.wxPreset ? `<label class="field"><span>Hora de salida</span><select class="input" data-wxh>${hrs.map((x, i) => `<option value="${i}" ${i === (st.wxIdx || 0) ? 'selected' : ''}>${esc(horaTxt(x.time))} · ${nf(x.t)}° · ${esc(RF.weatherLabel(x.rain, x.hum))}</option>`).join('')}</select></label>` : ''}
      ${st.wxErr && !st.wxPreset ? `<p class="small">${esc(st.wxErr)}</p>` : ''}
      <details class="comp"${st.wxPreset || st.wxErr ? ' open' : ''}><summary>${st.wxPreset ? 'Tiempo elegido a mano' : 'Elegir el tiempo a mano'}</summary>
        <div class="chips">${PRESETS.map(([id, l, v]) => `<button type="button" class="chip chipbtn ${st.wxPreset === id ? 'on' : ''}" data-act="r-preset" data-v="${id}">${l} · ${v.t}°</button>`).join('')}${st.wxPreset && hrs.length ? '<button type="button" class="chip chipbtn more" data-act="r-preset" data-v="">Usar la previsión</button>' : ''}</div></details>
      ${st.wx ? '<p class="small muted">Previsión: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>.</p>' : ''}
    </section>`;

    // Lista de rutas
    h += `<section class="card"><div class="card-head"><h2>Elige la salida</h2></div>
      <p class="small muted">Ordenadas según tu frescura${pm ? ` (${sgn(Math.round(pm.last.tsb))})` : ''} y el tiempo.</p>
      <div class="routes">${ranked.map((x, i) => `<button type="button" class="route ${x.route.id === selId ? 'on' : ''}" data-act="r-ruta" data-v="${x.route.id}">
        <span class="route-t"><b>${esc(x.route.name)}</b>${i === 0 ? '<span class="tag ok">Mejor hoy</span>' : ''}</span>
        <span class="muted small">${esc(KIND(x.route.kind))} · ${nf(x.route.km)} km · ${nf(x.route.climbM)} m+ · cota ${nf(x.route.maxAltM)} m</span>
        ${x.why.length ? `<span class="small why">${esc(x.why.join(' · '))}</span>` : ''}
      </button>`).join('')}</div>
      <p class="small muted">Km y desnivel orientativos: ajusta con tu ruta real.</p></section>`;
    h += misRutasHTML();

    // Plan de la ruta elegida
    const kg = currentKg() || 70, zona = st.zona || 'Z2';
    const PLd = plan();
    const inp = { distanceKm: sel.km, climbM: sel.climbM, maxAltM: sel.maxAltM, tempC: w.t, apparentC: w.app != null ? w.app : undefined, humidityPct: w.hum, precipMmH: w.rain, windKmh: w.wind, intensity: zona, weightKg: kg, saltySweater: false, gutTrained: false, inDeficit: !!(PLd && PLd.pl.mode === 'deficit'), bottleMl: 750 };
    const f = RF.fuelPlan(inp), cl = RF.clothingAdvice(inp);
    h += `<section class="card accent-card"><h2>${esc(sel.name)}</h2>
      <p>${esc(sel.description || '')}</p>
      <div class="field"><span>Intensidad</span>${seg('r-zona', [['Z2', 'Z2 base'], ['Z3', 'Z3 tempo'], ['Z4', 'Z4 umbral']], zona, 'Intensidad')}</div>
      <p class="muted small">≈ ${esc(RF.formatH(f.durationH))} · ≈ ${nf(f.kcal)} kcal gastadas</p>
      <div class="stats s3">${stat('Hidratos', nf(f.carbsGPerH), 'g/h', nf(f.carbsTotalG) + ' g en total')}${stat('Líquido', nf(f.fluidLPerH, 2), 'L/h', nf(f.fluidTotalL, 1) + ' L en total')}${stat('Sodio', nf(f.sodiumMgPerH), 'mg/h', nf(f.sodiumTotalMg) + ' mg en total')}</div>
      <p>De los hidratos, <b>${nf(f.fromDrinkGPerH)} g/h</b> en el bidón y el resto en unos <b>${nf(f.gelsPerH, 1)} geles por hora</b> (de 25 g). Llevas ${nf(f.bottles, 1)} bidones de 750 ml${f.refills > 0 ? `, con ${f.refills} ${f.refills === 1 ? 'parada' : 'paradas'} para rellenar` : ''}.</p>
      ${bul(f.notes)}
    </section>
    <section class="card"><h2>Qué ponerte</h2>${bul(cl.items)}${cl.bike && cl.bike.length ? bul(cl.bike) : ''}</section>`;

    // Presión de ruedas con la bici del taller
    const b = biciActiva();
    if (!b || ['carretera', 'gravel', 'urbana'].includes(b.tipo)) {
      const bikeKg = b && b.pesoKg ? b.pesoKg : 9.5, width = b && b.cubiertaMm ? b.cubiertaMm : 28, sys = kg + bikeKg + 1.5;
      const tp = RF.tirePressure({ systemKg: sys, widthMm: width, tubeless: !!(b && b.tubeless), wet: w.rain >= 0.05, rough: false });
      h += `<section class="card"><h2>Presión de ruedas</h2>
        <div class="stats">${stat('Delantera', nf(tp.frontBar, 1), 'bar', nf(tp.frontPsi) + ' psi')}${stat('Trasera', nf(tp.rearBar, 1), 'bar', nf(tp.rearPsi) + ' psi')}</div>
        <p class="small muted">${b ? `Con tu ${esc(b.nombre)}: ${nf(bikeKg, 1)} kg, cubiertas de ${nf(width)} mm${b.tubeless ? ' tubeless' : ''}` : `Suponiendo una bici de ${nf(bikeKg, 1)} kg y cubiertas de ${width} mm. <button class="link" data-act="tab" data-v="taller">Añade tu bici en el Taller</button>`} y ${nf(kg, 1)} kg tuyos.</p>
        ${bul(tp.notes)}</section>`;
    }

    h += `<details class="card"><summary><h2>Puertos de la zona</h2></summary><div class="list">${RT.CLIMBS.map((c) => `<div class="row"><span><b>${esc(c.name)}</b><br><span class="muted small">${esc(c.side || '')}</span></span><span class="small nowrap">${[c.lengthKm != null ? nf(c.lengthKm, 1) + ' km' : '', c.avgPct != null ? nf(c.avgPct, 1) + ' %' : '', c.summitM != null ? nf(c.summitM) + ' m' : ''].filter(Boolean).join(' · ')}</span></div>`).join('')}</div></details>`;
    return h;
  }

  function viewBici() {
    if (!st.biciSub) st.biciSub = lsGet('cadencia-bicisub') || 'rutas';
    const sub = st.biciSub === 'taller' ? 'taller' : 'rutas';
    return head('Bici', sub === 'rutas' ? 'Rutas por Bilbao y alrededores' : 'Tu bici, sus piezas y qué mejorar')
      + seg('bici-sub', [['rutas', 'Rutas'], ['taller', 'Taller']], sub, 'Rutas o Taller')
      + (sub === 'rutas' ? viewRutas() : viewTaller());
  }

  /* ================================================================ */
  /* Taller                                                            */
  /* ================================================================ */
  const garaje = () => { const g = P().garaje || {}; return { bicis: g.bicis || [], mejora: { presupuesto: 0, metas: [], deseos: [], ...(g.mejora || {}) } }; };
  const biciActiva = () => { const g = garaje(); return g.bicis.find((b) => b.id === st.biciSel) || g.bicis[0] || null; };
  const rodadasDe = (b) => { const first = garaje().bicis[0]; return st.workouts.filter((w) => w.tipo === 'bici' && (w.bici ? w.bici === b.id : first && first.id === b.id)); };
  const kmBici = (b) => (b.kmPrevios || 0) + rodadasDe(b).reduce((a, w) => a + (w.km || 0), 0);
  const kmComp = (b, c) => (c.kmIni || 0) + rodadasDe(b).filter((w) => w.fecha >= (c.desde || '0000')).reduce((a, w) => a + (w.km || 0), 0);
  async function saveGaraje(g) { await saveProfile({ garaje: g }); render(); }

  function viewTaller() {
    const g = garaje(), b = biciActiva();
    let h = '';
    if (!b) {
      return h + `<section class="card tl-empty"><button class="addbig" data-act="tl-bici"><span class="addbig-c">${I.plusBig}</span><b>Añadir mi bici</b></button>
        <p class="muted" style="text-align:center">Apunta sus componentes y te avisamos cuando toque cambiar cadena, cubiertas o pastillas según los km que hagas.</p></section>`;
    }
    if (g.bicis.length > 1) h += `<div class="chiprow">${g.bicis.map((x) => `<button type="button" class="chip chipbtn ${x.id === b.id ? 'on' : ''}" data-act="tl-sel" data-v="${esc(x.id)}">${esc(x.nombre)}</button>`).join('')}<button type="button" class="chip chipbtn more" data-act="tl-bici">${I.plus} Otra bici</button></div>`;
    const tipo = (BIKE_TIPOS.find((x) => x[0] === b.tipo) || ['', 'Bici'])[1];
    const comps = b.comps || [];
    const avisos = comps.map((c) => ({ c, km: kmComp(b, c) })).filter((x) => x.c.cadaKm && x.km >= x.c.cadaKm * 0.9);
    h += `<section class="card bike">
      <div class="card-head"><div><b class="bike-n">${esc(b.nombre)}</b><p class="muted small">${esc([tipo, b.marcaModelo, b.anio].filter(Boolean).join(' · '))}</p></div><button class="link" data-act="tl-bici" data-v="${esc(b.id)}">Editar</button></div>
      <div class="stats s3">${stat('Recorrido', nf(kmBici(b)), 'km', `${rodadasDe(b).length} salidas en la app`)}${stat('Peso', b.pesoKg ? nf(b.pesoKg, 1) : '–', b.pesoKg ? 'kg' : '', '')}${stat('Cubiertas', b.cubiertaMm ? nf(b.cubiertaMm) : '–', b.cubiertaMm ? 'mm' : '', b.tubeless ? 'tubeless' : b.cubiertaMm ? 'con cámara' : '')}</div>
      ${g.bicis.length === 1 ? `<button type="button" class="link" data-act="tl-bici">${I.plus} Añadir otra bici</button>` : ''}
    </section>`;
    if (avisos.length) h += `<section class="card warn-card"><h2>${ICO.warn} Toca revisar</h2>${avisos.map((x) => `<p><b>${esc(compDef(x.c.cat)[1])}${x.c.nombre ? ' · ' + esc(x.c.nombre) : ''}</b>: ${nf(x.km)} de ${nf(x.c.cadaKm)} km. ${x.km >= x.c.cadaKm ? 'Ya ha cumplido su vida útil.' : 'Le queda poco.'}</p>`).join('')}</section>`;

    // Componentes por grupo
    const grupos = [...new Set(COMP.map((c) => c[2]))];
    h += `<section class="card"><div class="card-head"><h2>Componentes</h2><button class="chip chipbtn" data-act="tl-comp">${I.plus} Añadir</button></div>
      ${comps.length ? grupos.map((gr) => {
        const arr = comps.filter((c) => compDef(c.cat)[2] === gr);
        if (!arr.length) return '';
        return `<div class="lgroup">${gr}</div>${arr.map((c) => {
          const km = kmComp(b, c), frac = c.cadaKm ? km / c.cadaKm : 0;
          return `<button type="button" class="comp-row" data-act="tl-comp" data-v="${esc(c.id)}">
            <span class="comp-t"><b>${esc(compDef(c.cat)[1])}</b><span class="muted small">${esc(c.nombre || 'Sin marca')}</span></span>
            <span class="comp-k"><b class="num">${nf(km)} km</b>${c.cadaKm ? `<span class="small muted">de ${nf(c.cadaKm)}</span>` : ''}</span>
            ${c.cadaKm ? pbar(frac, frac >= 1 ? 'over' : frac >= 0.9 ? 'warn' : '') : ''}
          </button>`;
        }).join('')}`;
      }).join('') : '<div class="empty"><b>Sin componentes todavía</b><span>Empieza por la cadena, las cubiertas y las pastillas: son lo que más se gasta.</span></div>'}
    </section>`;

    // Mejoras
    const M = g.mejora, pres = M.presupuesto || 0;
    const deseos = M.deseos || [], gastado = deseos.reduce((a, x) => a + (x.precio || 0), 0);
    h += `<section class="card"><h2>Mejorar la bici</h2>
      <label class="field"><span>Presupuesto</span><div class="eurin"><input class="input" data-presu inputmode="numeric" value="${pres ? esc(String(pres)) : ''}" placeholder="Ej. 500"><span>€</span></div></label>
      <div class="field"><span>Qué quieres conseguir</span><div class="chips">${METAS.map(([id, l]) => `<button type="button" class="chip chipbtn ${M.metas.includes(id) ? 'on' : ''}" data-act="tl-meta" data-v="${id}">${l}</button>`).join('')}</div></div>
      ${ideasHTML(b, M, pres)}
      <div class="lgroup">Tu lista de compra</div>
      ${deseos.length ? `<div class="list">${deseos.map((x) => `<div class="row"><span>${esc(x.n)}</span><span style="display:flex;align-items:center;gap:6px"><b class="nowrap">${x.precio ? eur(x.precio) : '–'}</b><button class="iconbtn" data-act="tl-deseo-del" data-v="${esc(x.id)}" aria-label="Quitar ${esc(x.n)}">${I.trash}</button></span></div>`).join('')}</div>
        ${pres ? `<div class="budget"><span>${eur(gastado)} de ${eur(pres)}</span><b class="${gastado > pres ? 'bad' : ''}">${gastado > pres ? `Te pasas ${eur(gastado - pres)}` : `Quedan ${eur(pres - gastado)}`}</b></div>${pbar(gastado / pres, gastado > pres ? 'over' : '')}` : ''}` : '<p class="small muted">Apunta las piezas que te interesan con su precio y verás cuánto te queda.</p>'}
      <form class="quick" data-form="deseo" novalidate><input class="input" name="n" maxlength="60" placeholder="Pieza" aria-label="Pieza"><input class="input eur" name="precio" inputmode="decimal" placeholder="€" aria-label="Precio en euros"><button class="btn small" type="submit">${I.plus}</button></form>
    </section>
    ${iaTallerHTML(b, M, pres, gastado)}`;
    return h;
  }
  function ideasHTML(b, M, pres) {
    const out = [];
    // Primero lo gastado: es la mejora que más se nota.
    (b.comps || []).forEach((c) => { const km = kmComp(b, c); if (c.cadaKm && km >= c.cadaKm) out.push(`<li><b>Cambia ${esc(compDef(c.cat)[1].toLowerCase())}</b>: lleva ${nf(km)} km. Una pieza gastada resta más que cualquier mejora.</li>`); });
    const metas = M.metas.length ? M.metas : [];
    metas.forEach((m) => (IDEAS[m] || []).forEach(([t, lo, hi]) => {
      if (pres && lo > pres) return;
      out.push(`<li>${esc(t)} <span class="muted nowrap">· ${eur(lo)}–${eur(hi)}</span></li>`);
    }));
    let gs = '';
    if (GS && pres >= 300 && ['carretera', 'gravel'].includes(b.tipo) && (metas.includes('subir') || metas.includes('ligera') || metas.includes('rapida'))) {
      const list = GS.GROUPSETS.map((x) => ({ x, t: x.parts.reduce((a, p) => a + (p.priceEUR || 0), 0) })).filter((y) => y.t > 100 && y.t <= pres && y.x.parts.length > 2).sort((a, c) => c.t - a.t).slice(0, 3);
      if (list.length) gs = `<div class="lgroup">Grupos de cambio que entran</div><ul class="bul">${list.map((y) => `<li>${esc(y.x.name)} <span class="muted nowrap">· ≈ ${eur(Math.round(y.t))}</span></li>`).join('')}</ul><p class="small muted">Comprueba antes el cuerpo de tu buje trasero y el tipo de frenos.</p>`;
    }
    if (!metas.length && !out.length) return '<p class="small muted">Elige qué quieres conseguir y te damos ideas con precios orientativos.</p>';
    return `${out.length ? `<div class="lgroup">Ideas${pres ? ' para tu presupuesto' : ''}</div><ul class="bul">${out.join('')}</ul>` : `<p class="small muted">Con ${eur(pres)} no entra ninguna de estas ideas: sube el presupuesto o elige otro objetivo.</p>`}${gs}`;
  }

  /* ----- hoja de bici o componente ----- */
  function tlSheet() {
    const S = st.tl, d = S.d;
    let body, title;
    if (S.kind === 'bici') {
      title = S.id ? 'Editar bici' : 'Nueva bici';
      body = `<label class="field"><span>Nombre</span><input class="input" data-tf="nombre" maxlength="40" value="${esc(d.nombre)}" placeholder="Ej. La de carretera"></label>
        <div class="field"><span>Tipo</span><div class="chips">${BIKE_TIPOS.map(([v, l]) => `<button type="button" class="chip chipbtn ${d.tipo === v ? 'on' : ''}" data-act="tl-set" data-k="tipo" data-v="${v}">${l}</button>`).join('')}</div></div>
        <div class="two"><label class="field"><span>Marca y modelo</span><input class="input" data-tf="marcaModelo" maxlength="60" value="${esc(d.marcaModelo)}" placeholder="Ej. Orbea Avant"></label>
        <label class="field"><span>Año</span><input class="input" data-tf="anio" inputmode="numeric" maxlength="4" value="${esc(d.anio)}" placeholder="2023"></label>
        <label class="field"><span>Peso (kg)</span><input class="input" data-tf="pesoKg" inputmode="decimal" value="${esc(d.pesoKg)}" placeholder="9,5"></label>
        <label class="field"><span>Ancho cubierta (mm)</span><input class="input" data-tf="cubiertaMm" inputmode="numeric" value="${esc(d.cubiertaMm)}" placeholder="28"></label></div>
        <div class="field"><span>Ruedas</span>${seg('tl-set" data-k="tubeless', [['0', 'Con cámara'], ['1', 'Tubeless']], d.tubeless ? '1' : '0', 'Ruedas')}</div>
        <label class="field"><span>Km que ya tenía <span class="muted">(opcional)</span></span><input class="input" data-tf="kmPrevios" inputmode="numeric" value="${esc(d.kmPrevios)}" placeholder="0"><small>Las salidas que registres en Entreno se suman solas.</small></label>`;
    } else {
      const def = compDef(d.cat);
      title = S.id ? 'Editar componente' : 'Nuevo componente';
      body = `<label class="field"><span>Pieza</span><select class="input" data-tfs="cat">${[...new Set(COMP.map((c) => c[2]))].map((gr) => `<optgroup label="${gr}">${COMP.filter((c) => c[2] === gr).map((c) => `<option value="${c[0]}" ${d.cat === c[0] ? 'selected' : ''}>${c[1]}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="field"><span>Marca y modelo <span class="muted">(opcional)</span></span><input class="input" data-tf="nombre" maxlength="60" value="${esc(d.nombre)}" placeholder="Ej. Shimano 105 HG601"></label>
        <div class="two"><label class="field"><span>Montada el</span><input class="input" type="date" data-tf="desde" value="${esc(d.desde)}" max="${todayISO()}"></label>
        <label class="field"><span>Km que ya tenía</span><input class="input" data-tf="kmIni" inputmode="numeric" value="${esc(d.kmIni)}" placeholder="0"></label>
        <label class="field"><span>Cambiar cada (km)</span><input class="input" data-tf="cadaKm" inputmode="numeric" value="${esc(d.cadaKm)}" placeholder="${def[3] ? nf(def[3]) : 'Opcional'}"></label>
        <label class="field"><span>Precio (€)</span><input class="input" data-tf="precio" inputmode="decimal" value="${esc(d.precio)}" placeholder="Opcional"></label></div>
        ${def[3] ? `<p class="small muted">Referencia: ${esc(def[1].toLowerCase())} cada ${nf(def[3])} km aprox. Depende del uso, la lluvia y el mantenimiento.</p>` : ''}
        ${S.id ? '<button type="button" class="btn ghost small" data-act="tl-renew">La he cambiado hoy</button>' : ''}`;
    }
    return `<div class="sheet-back" data-act="tl-close"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="${title}">
        <div class="sheet-grab"></div>
        <div class="sheet-head"><button type="button" class="iconbtn" data-act="tl-close" aria-label="Cerrar">${ICO.close}</button><h2>${title}</h2>${S.id ? `<button type="button" class="iconbtn" data-act="tl-del" aria-label="Borrar">${I.trash}</button>` : '<span style="width:36px"></span>'}</div>
        <div class="sheet-list form-grid">${body}${S.msg ? `<div class="msg" role="alert">${esc(S.msg)}</div>` : ''}</div>
        <div class="sheet-foot"><button class="btn block" data-act="tl-save">Guardar</button></div>
      </div>`;
  }
  function tlOpen(kind, id) {
    const b = biciActiva();
    if (kind === 'bici') {
      const x = id ? garaje().bicis.find((y) => y.id === id) : null;
      st.tl = { kind, id: x ? x.id : null, d: x ? { ...x, anio: x.anio || '', pesoKg: x.pesoKg ? nf(x.pesoKg, 1) : '', cubiertaMm: x.cubiertaMm || '', kmPrevios: x.kmPrevios || '', marcaModelo: x.marcaModelo || '' } : { nombre: '', tipo: 'carretera', marcaModelo: '', anio: '', pesoKg: '', cubiertaMm: '', tubeless: false, kmPrevios: '' } };
    } else {
      const c = id && b ? (b.comps || []).find((y) => y.id === id) : null;
      st.tl = { kind, id: c ? c.id : null, d: c ? { ...c, nombre: c.nombre || '', kmIni: c.kmIni || '', cadaKm: c.cadaKm || '', precio: c.precio || '' } : { cat: 'cadena', nombre: '', desde: todayISO(), kmIni: '', cadaKm: '', precio: '' } };
    }
    render();
  }
  async function tlSave() {
    const S = st.tl, d = S.d, g = garaje();
    const fail = (m) => { S.msg = m; render(); };
    const opt = (raw, lo, hi) => { const s = String(raw == null ? '' : raw).trim(); if (!s) return null; const v = num(s); return v >= lo && v <= hi ? v : NaN; };
    if (S.kind === 'bici') {
      if (!String(d.nombre).trim()) return fail('Ponle un nombre a la bici.');
      const peso = opt(d.pesoKg, 3, 40), mm = opt(d.cubiertaMm, 18, 120), anio = opt(d.anio, 1950, 2100), kmp = opt(d.kmPrevios, 0, 500000);
      if (Number.isNaN(peso)) return fail('El peso tiene que estar entre 3 y 40 kg.');
      if (Number.isNaN(mm)) return fail('El ancho de cubierta tiene que estar entre 18 y 120 mm.');
      if (Number.isNaN(anio)) return fail('Revisa el año.');
      if (Number.isNaN(kmp)) return fail('Revisa los km que ya tenía.');
      const o = { id: S.id || nid('b'), nombre: String(d.nombre).trim().slice(0, 40), tipo: d.tipo, marcaModelo: String(d.marcaModelo || '').trim().slice(0, 60), tubeless: !!d.tubeless, comps: d.comps || [] };
      if (peso) o.pesoKg = r1(peso); if (mm) o.cubiertaMm = Math.round(mm); if (anio) o.anio = Math.round(anio); if (kmp) o.kmPrevios = Math.round(kmp);
      g.bicis = S.id ? g.bicis.map((x) => (x.id === S.id ? o : x)) : [...g.bicis, o];
      st.biciSel = o.id;
    } else {
      const b = biciActiva();
      const kmi = opt(d.kmIni, 0, 200000), cada = opt(d.cadaKm, 50, 200000), precio = opt(d.precio, 0, 20000);
      if ([kmi, cada, precio].some(Number.isNaN)) return fail('Revisa los números: km entre 0 y 200.000, precio hasta 20.000 €.');
      if (!d.desde || d.desde > todayISO()) return fail('Elige una fecha de hoy o anterior.');
      const def = compDef(d.cat);
      const o = { id: S.id || nid('c'), cat: d.cat, desde: d.desde };
      if (String(d.nombre).trim()) o.nombre = String(d.nombre).trim().slice(0, 60);
      if (kmi) o.kmIni = Math.round(kmi);
      o.cadaKm = cada ? Math.round(cada) : def[3] || 0;
      if (!o.cadaKm) delete o.cadaKm;
      if (precio) o.precio = r1(precio);
      const comps = b.comps || [];
      b.comps = S.id ? comps.map((x) => (x.id === S.id ? o : x)) : [...comps, o];
      g.bicis = g.bicis.map((x) => (x.id === b.id ? b : x));
    }
    st.tl = null;
    await saveGaraje(g);
    toast('Guardado');
  }

  /* ================================================================ */
  /* Forma física (Peso y Cuerpo)                                      */
  /* ================================================================ */
  function viewProgreso() {
    const sub = st.progSub || 'peso';
    // Reloj (solo en Peso) y engranaje en el mismo contenedor flex, alineados y con el mismo hueco.
    let h = head('Forma física', 'Peso y cuerpo', true, `<div class="hello-ico">${sub === 'peso' ? `<button class="iconbtn hist-btn" data-act="peso-hist" aria-label="Historial de registros">${I.clock}</button>` : ''}${gearHTML()}</div>`, 'hello-gear');
    if (sub === 'peso' && st.pesoComp) return h + viewPeso(true); // detalle de una métrica: sin pestañas, el selector de la cabecera cambia de métrica
    h += seg('p-sub', [['peso', 'Peso'], ['cuerpo', 'Cuerpo'], ['rango', 'Rango'], ['amigos', `Amigos${AM.pendientes() ? `<span class="am-badge num">${AM.pendientes()}</span>` : ''}`]], sub, 'Qué ver');
    if (sub === 'cuerpo') return h + subCuerpo();
    if (sub === 'amigos') return h + AM.viewHTML();
    if (sub === 'rango') {
      const d = datosRango(st.workouts, P(), currentKg(), rutinaOf()), nuevos = logrosPorGuardar(d.logros, P().logros);
      if (nuevos.length) { const hoy = todayISO(); setTimeout(() => saveProfile({ logros: { ...(P().logros || {}), ...Object.fromEntries(nuevos.map((l) => [l.id, hoy])) } })); } // lo conseguido queda guardado aunque luego baje
      return h + rangoHTML(d, st.rkF, d.R ? ctx.cuerpoRangoHTML(d.R) : '');
    }
    return h + viewPeso(true);
  }
  function subCuerpo() {
    const p = P(), sex = p.sexo === 'mujer' ? 'female' : 'male', B = st.body || (st.body = {});
    const kg = currentKg(), sites = BD.SKINFOLD_SITES[sex];
    const res = (v, k) => (v == null || !isFinite(v) ? '' : `<div class="bfres"><div><b class="num">${nf(v, 1)} %</b><span class="muted small">${k}${kg ? ` · ${nf(BD.composition(kg, v).fatKg, 1)} kg de grasa, ${nf(BD.composition(kg, v).leanKg, 1)} kg magros` : ''}</span></div><button class="btn small" data-act="b-save" data-v="${r1(v)}">Guardar</button></div>`);
    const navy = p.alturaCm && num(B.cuello) > 0 && num(B.cintura) > 0 && (sex === 'male' || num(B.cadera) > 0) ? BD.navyBodyFat(sex, p.alturaCm, num(B.cuello), num(B.cintura), num(B.cadera) || 0) : null;
    const sk = p.edad && num(B.s1) > 0 && num(B.s2) > 0 && num(B.s3) > 0 ? BD.skinfoldBodyFat(sex, p.edad, num(B.s1), num(B.s2), num(B.s3)) : null;
    const fld = (k, l, u) => `<label class="field"><span>${l} (${u})</span><input class="input" data-body="${k}" inputmode="decimal" value="${esc(B[k] || '')}"></label>`;
    const hist = st.weights.filter((w) => w.grasa != null).slice(-8).reverse();
    return `<section class="card"><h2>% de grasa con cinta métrica</h2>
        <p class="small muted">Método de la Marina de EE. UU. Mide por la mañana, sin apretar la cinta.</p>
        <div class="two">${fld('cuello', 'Cuello', 'cm')}${fld('cintura', 'Cintura, a la altura del ombligo', 'cm')}${sex === 'female' ? fld('cadera', 'Cadera', 'cm') : ''}</div>
        <div id="b-navy">${res(navy, 'Con cinta')}</div></section>
      <section class="card"><h2>% de grasa con plicómetro</h2>
        <p class="small muted">Jackson-Pollock de 3 pliegues, lado derecho, en milímetros.</p>
        <div class="two">${fld('s1', sites[0], 'mm')}${fld('s2', sites[1], 'mm')}${fld('s3', sites[2], 'mm')}</div>
        <div id="b-sk">${res(sk, 'Con pliegues')}</div></section>
      <section class="card"><h2>Historial de % de grasa</h2>
        ${hist.length ? `<div class="list">${hist.map((w) => `<div class="row"><span>${esc(fmtDate(w.fecha, { weekday: 'short', day: 'numeric', month: 'short' }))}</span><b>${nf(w.grasa, 1)} %</b></div>`).join('')}</div>` : '<p class="small muted">Cuando guardes una medida aparecerá aquí y en la gráfica de Peso → Grasa.</p>'}
      </section>`;
  }
  /* ================================================================ */
  /* Racha semanal y resumen mensual (78)                              */
  /* ================================================================ */
  // Días por semana: los de tu rutina; sin rutina, los del cuestionario.
  const objetivoSem = () => E.metaSemanal(P(), rutinaOf()); // (88) weeklyGoalDays del perfil o, si no hay, las sesiones de la rutina
  const mesHoy = () => todayISO().slice(0, 7);
  const nombreMes = (mes) => new Date(`${mes}-15T12:00:00`).toLocaleDateString(locale(), { month: 'long' });
  const claveMesVisto = () => `cadencia-mes-visto-${st.user.uid}`;
  const mesesResumen = () => { const m = E.mesesDisponibles(st.workouts, todayISO()); return m.length ? m : [mesHoy()]; };
  const plural = (n, uno, varios) => (n === 1 ? uno : varios);

  // (88) Tarjeta del objetivo semanal: «2 / 4 entrenamientos esta semana», lunes a domingo (solo días hechos en verde; nunca en rojo),
  // selector de la meta (1-7, perfil `weeklyGoalDays`), racha de semanas y recordatorio (perfil `remindersEnabled`, por defecto activo).
  const recOn = () => P().remindersEnabled !== false;
  // (96) Días perdonados del mes (0-4). Con otro mes guardado valen 4 aunque aún no se haya escrito el reinicio.
  const perdonQuedan = () => { const p = P(), v = p.streakForgivenessRemaining; return p.streakForgivenessMonth === mesHoy() && Number.isInteger(v) ? Math.max(0, Math.min(E.PERDON_MES, v)) : E.PERDON_MES; };
  const rachaSem = () => { const p = P(); return E.calcularRachaSemanal(st.workouts, objetivoSem(), todayISO(), { quedan: perdonQuedan(), rescatadas: p.rescuedWeeks, descartadas: p.dismissedWeeks }); };
  async function decidirRacha(reavivar) {
    const r = rachaSem(), p = P();
    if (r.estado !== 'at_risk') return;
    const sem = r.enPeligro.semana, d = reavivar
      ? { streakForgivenessRemaining: perdonQuedan() - r.enPeligro.faltan, streakForgivenessMonth: mesHoy(), rescuedWeeks: [...(p.rescuedWeeks || []), sem] }
      : { dismissedWeeks: [...(p.dismissedWeeks || []), sem] };
    st.profile = { ...p, ...d }; render();
    if (reavivar) toast(tt('racha.reavivada'));
    await saveProfile(d);
  }
  function rachaSemanalHTML() {
    const meta = objetivoSem(), r = rachaSem(), g = E.progresoSemanal(st.workouts, meta, todayISO()), hoy = todayISO(), riesgo = r.estado === 'at_risk', quedan = perdonQuedan();
    const titulo = tt('sem.progreso', { n: g.n, meta });
    const racha = r.rachaActual ? `${r.rachaActual} ${plural(r.rachaActual, 'semana seguida', 'semanas seguidas')}` : '1.ª semana en marcha';
    const dias = g.dias.map((d, i) => { const ok = g.hechos.has(d); return `<li class="${ok ? 'on' : ''}${d === hoy ? ' now' : ''}" aria-label="${E.DIAS_LARGO[i]}: ${ok ? 'entrenado' : 'sin entreno'}"><span aria-hidden="true">${E.DIAS[i].charAt(0)}</span><i aria-hidden="true">${ok ? I.check : ''}</i></li>`; }).join('');
    const aviso = recOn() && g.avisar ? `<p class="sem-aviso" role="status">${esc(tt(g.faltan === 1 ? 'sem.aviso.uno' : 'sem.aviso', { n: g.faltan, d: tt(g.quedan === 1 ? 'sem.dias.uno' : 'sem.dias', { n: g.quedan }) }))}</p>` : '';
    return `<section class="sem-racha sem-meta" aria-label="${esc(titulo)}">
      <button type="button" class="sem-top" data-act="mes-open" aria-label="${esc(titulo)}. ${racha}. Mejor: ${r.mejorRacha} ${plural(r.mejorRacha, 'semana', 'semanas')}. Abrir el resumen mensual">
        <span class="sem-ico${riesgo ? ' riesgo' : ''}" aria-hidden="true">${I.flame}</span>
        <span class="sem-t"><b>${esc(titulo)}</b><span class="sem-d"><span>${racha}</span><span>Mejor: ${r.mejorRacha} sem</span></span>
          <span class="sem-perdon" title="${esc(tt('racha.perdon.titulo'))}">${esc(tt('racha.perdon', { n: quedan, max: E.PERDON_MES }))}</span></span></button>
      ${riesgo ? `<div class="sem-riesgo" role="group" aria-label="${esc(tt('racha.peligro'))}">
        <p><b>${esc(tt('racha.peligro'))}</b> ${esc(tt(r.enPeligro.faltan === 1 ? 'racha.peligro.texto.uno' : 'racha.peligro.texto', { n: r.enPeligro.faltan }))}</p>
        <div class="sem-riesgo-bt"><button type="button" class="btn small" data-act="racha-reavivar">${esc(tt(r.enPeligro.faltan === 1 ? 'racha.reavivar.uno' : 'racha.reavivar', { n: r.enPeligro.faltan }))}</button>
          <button type="button" class="btn small quiet" data-act="racha-dejar">${esc(tt('racha.dejar'))}</button></div></div>` : ''}
      <ol class="sem-dias">${dias}</ol>
      ${aviso}
      <div class="sem-pie">
        <p class="sem-goal">${esc(tt('sem.objetivo.info', { n: meta }))}</p>
        <label class="sem-rec"><input type="checkbox" data-semrec ${recOn() ? 'checked' : ''}><span>${esc(tt('sem.recordatorios'))}</span></label>
      </div></section>`;
  }
  // Selector de la meta (1-7): solo en Perfil → Preferencias; en Inicio la meta es informativa.
  const metaSemHTML = () => { const meta = objetivoSem(); return `<div class="sem-goal" role="group" aria-label="${esc(tt('sem.objetivo'))}"><span>${esc(tt('sem.objetivo'))}</span>
          <button type="button" class="sem-step" data-act="meta-sem" data-v="-1" aria-label="${esc(tt('sem.menos'))}" ${meta <= 1 ? 'disabled' : ''}>−</button>
          <b class="num" aria-live="polite">${esc(tt(meta === 1 ? 'sem.dias.uno' : 'sem.dias', { n: meta }))}</b>
          <button type="button" class="sem-step" data-act="meta-sem" data-v="1" aria-label="${esc(tt('sem.mas'))}" ${meta >= 7 ? 'disabled' : ''}>+</button></div>`; };
  async function cambiarMeta(paso) {
    const v = Math.max(1, Math.min(7, objetivoSem() + paso));
    if (v === objetivoSem()) return;
    st.profile = { ...P(), weeklyGoalDays: v }; render();
    await saveProfile({ weeklyGoalDays: v });
  }
  async function cambiarRec(on) {
    st.profile = { ...P(), remindersEnabled: on }; render();
    await saveProfile({ remindersEnabled: on });
    if (on && 'Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) { /* sin permiso: solo el aviso dentro de la app */ } }
    avisoLocal();
  }
  // Notificación local (una al día como mucho) si faltan entrenos para la meta y la persona dio permiso. El aviso fuera de la app lo manda el servidor (recordatorios).
  function avisoLocal() {
    try {
      if (!st.user || !recOn() || !('Notification' in window) || Notification.permission !== 'granted') return;
      const g = E.progresoSemanal(st.workouts, objetivoSem(), todayISO()), k = `cadencia-meta-aviso-${st.user.uid}`;
      if (!g.avisar || lsGet(k) === todayISO()) return;
      lsSet(k, todayISO());
      const body = tt(g.faltan === 1 ? 'sem.aviso.uno' : 'sem.aviso', { n: g.faltan, d: tt(g.quedan === 1 ? 'sem.dias.uno' : 'sem.dias', { n: g.quedan }) }), opt = { body, tag: 'cadencia-meta', icon: '/icons/icon-192.png' };
      if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then((r) => r.showNotification(tt('sem.objetivo'), opt)).catch(() => {});
      else new Notification(tt('sem.objetivo'), opt);
    } catch (e) { /* navegador sin notificaciones */ }
  }

  // Aviso de cierre de mes: solo con 3 entrenos o más el mes pasado y hasta que se abre ese resumen.
  function avisoMesHTML() {
    const prev = E.mesAnterior(mesHoy());
    if (st.workouts.filter((w) => String(w.fecha).startsWith(prev)).length < 3 || lsGet(claveMesVisto()) === prev) return '';
    return `<section class="mes-aviso" aria-label="Resumen mensual"><p>Resumen de ${nombreMes(prev)} disponible</p><button type="button" class="btn ghost" data-act="mes-open-prev">Ver resumen</button></section>`;
  }

  function verMes(mes) {
    st.resumenMes = { mes };
    if (mes === E.mesAnterior(mesHoy())) lsSet(claveMesVisto(), mes);
    render();
  }

  function resumenMesBody(mes) {
    const r = E.resumenMensual(st.workouts, st.weights, mes, objetivoSem(), todayISO());
    if (!r.totalEntrenos) return `<div class="prog-vacio"><b>Sin entrenos en ${nombreMes(mes)}</b><span>Cuando guardes un entreno de este mes, verás aquí tus cifras.</span></div>`;
    const met = (t, v) => `<div><span>${t}</span><b class="num">${v}</b></div>`;
    const semanas = `${r.semanasCumplidas} de ${r.semanasTotales}`;
    const h = Math.floor(r.minutosTotales / 60), min = r.minutosTotales % 60;
    const max = Math.max(1, ...r.topMusculos.map((m) => m.series));
    const datos = [`${r.diasUnicos} ${plural(r.diasUnicos, 'día entrenado', 'días entrenados')}`];
    if (r.minutosTotales) datos.push(h ? `${h} h${min ? ` ${min} min` : ''}` : `${min} min`);
    if (r.pesoDelta && r.semanasTotales) datos.push(`${semanas} semanas cumplidas`);
    return `<div class="mes-grid">
        ${met('Entrenos', nf(r.totalEntrenos))}${met('Series efectivas', nf(r.seriesEfectivas))}
        ${met('Volumen total', r.volumenKg >= 1000 ? `${nf(r.volumenKg / 1000, 1)} t` : `${nf(r.volumenKg)} kg`)}
        ${r.pesoDelta ? met('Cambio de peso', r.pesoDelta) : met('Semanas cumplidas', semanas)}
      </div>
      <p class="mes-datos">${datos.join(' · ')}</p>
      ${r.topMusculos.length ? `<h3 class="prog-h3">Músculos más trabajados</h3><ul class="mes-musc">${r.topMusculos.map((m) => `<li><span>${esc(m.etiqueta)}</span><b class="num">${nf(m.series, m.series % 1 ? 1 : 0)} series</b><span class="mes-barra" aria-hidden="true"><i style="width:${Math.round((m.series / max) * 100)}%"></i></span></li>`).join('')}</ul>` : ''}
      ${r.topEjercicios.length ? `<h3 class="prog-h3">Mejores marcas del mes</h3><ul class="prog-lista">${r.topEjercicios.map((x) => `<li><b>${esc(x.nombre)}</b><span class="num">${x.texto}</span></li>`).join('')}</ul>` : ''}`;
  }

  function resumenMesSheet() {
    const mes = st.resumenMes.mes, meses = mesesResumen(), i = meses.indexOf(mes);
    const flecha = (act, ico, texto, hay) => `<button type="button" class="iconbtn" data-act="${act}" aria-label="${texto}"${hay ? '' : ' disabled'}>${ico}</button>`;
    return `<div class="sheet-back" data-act="mes-close"></div>
      <div class="sheet mes-sheet" role="dialog" aria-modal="true" aria-label="Resumen mensual">
        <div class="sheet-grab"></div>
        <div class="sheet-head"><h2>Resumen mensual</h2><button type="button" class="iconbtn" data-act="mes-close" aria-label="Cerrar">${I.close}</button></div>
        <div class="mes-nav">${flecha('mes-prev', I.back, 'Mes anterior', i >= 0 && i < meses.length - 1)}
          <h3 aria-live="polite">${nombreMes(mes)} ${mes.slice(0, 4)}</h3>
          ${flecha('mes-next', I.chev, 'Mes siguiente', i > 0)}</div>
        <div class="mes-body">${resumenMesBody(mes)}</div>
      </div>`;
  }

  /* ================================================================ */
  /* Inicio                                                            */
  /* ================================================================ */
  function homeCards() {
    const t = todayISO(), tot = totales(t), od = objetivoDia(t);
    let h = `<section class="card"><div class="card-head"><h2>Comida de hoy</h2><button class="link" data-act="tab" data-v="nutricion">Abrir</button></div>
      <div class="kcalrow"><div><div class="big num">${nf(Math.round(tot.k))}</div><span class="muted">kcal${od ? ` de ${nf(od.target)}` : ''}</span></div>
      <button class="btn small" data-act="n-hoy">${I.plus} Apuntar</button></div>
      ${od ? pbar(tot.k / od.target, tot.k > od.target * 1.05 ? 'over' : '') : ''}
      ${od ? `<p class="small muted">Proteína ${nf(tot.p)} de ${nf(od.macros.p)} g</p>` : ''}</section>`;
    const ms = metasVis().slice(0, 3);
    if (ms.length) h += `<section class="card"><div class="card-head"><h2>Tus objetivos</h2><button class="link" data-act="nov-wk" data-v="objetivos">Ver</button></div>${ms.map((m) => metaCard(m, true)).join('')}</section>`;
    if (tieneBici() && RT) {
      if (!st.wx && !st.wxLoading && !st.wxErr) setTimeout(() => loadWx(), 0);
      const w = wxNow(), r = rankedRoutes()[0];
      h += `<section class="card"><div class="card-head"><h2>Salida recomendada</h2><button class="link" data-act="r-ver" data-v="${r.route.id}">Ver</button></div>
        <p><b>${esc(r.route.name)}</b> <span class="muted">· ${nf(r.route.km)} km · ${nf(r.route.climbM)} m+</span></p>
        <p class="small muted">${w.src === 'api' ? esc(horaTxt(st.wx.hours[Math.min(st.wxIdx || 0, st.wx.hours.length - 1)].time)) + ': ' : ''}${nf(w.t)}°, ${esc(w.label)}, viento ${nf(w.wind)} km/h${r.why.length ? ' · ' + esc(r.why.join(' · ')) : ''}</p></section>`;
    }
    return h;
  }

  /* ================================================================ */
  /* Registro de bici: elegir bici y potencia                          */
  /* ================================================================ */
  function wkBiciHTML(w) {
    const bs = garaje().bicis;
    return `${bs.length > 1 ? `<label class="field"><span>Bici</span><select class="input" data-wk="bici">${bs.map((b, i) => `<option value="${esc(b.id)}" ${(w.bici || bs[0].id) === b.id ? 'selected' : ''}>${esc(b.nombre)}</option>`).join('')}</select></label>` : ''}
      <label class="field"><span>Potencia normalizada (W) <span class="muted">(opcional)</span></span><input class="input" data-wk="np" inputmode="numeric" value="${esc(w.np || '')}" placeholder="Si tienes potenciómetro"></label>`;
  }

  /* ================================================================ */
  /* Eventos                                                           */
  /* ================================================================ */
  async function click(act, v, b) {
    if (act.startsWith('am-')) return AM.click(act, v);
    switch (act) {
      // Nutrición
      case 'n-acc': { // acordeones de Nutrición: se alterna la clase en el propio nodo (sin render) para que la transición se vea
        const k = v === 'hid' ? 'nHidOpen' : 'n7Open'; st[k] = !st[k];
        const sec = b && b.closest('[data-acc]'); if (sec) { sec.classList.toggle('is-open', !!st[k]); b.setAttribute('aria-expanded', String(!!st[k])); }
        return true;
      }
      case 'agua-add': { const d = st.nDate || todayISO(); guardarAgua(d, (dia(d).aguaMl || 0) + Number(v)); return true; }
      case 'n-dia': { const t = todayISO(), d = st.nDate || t; st.nDate = v === '0' ? t : E.addDays(d, Number(v)); if (st.nDate > t) st.nDate = t; render(); return true; }
      case 'n-ir': st.nDate = v; render(); window.scrollTo(0, 0); return true;
      case 'n-add': st.food = { meal: Number(v), q: '', sel: null, mode: 'g', amt: '', prep: null, oil: '' }; render(); focusSheet(); return true;
      case 'n-kt': st.nVerTomadas = !st.nVerTomadas; render(); return true;
      case 'n-hoy': st.plus = null; st.tab = 'nutricion'; lsSet('cadencia-tab', 'nutricion'); st.nDate = todayISO(); st.food = { meal: mealNow(), q: '', sel: null, mode: 'g', amt: '', prep: null, oil: '' }; render(); focusSheet(); return true;
      case 'n-close': st.food = null; render(); return true;
      case 'n-unpick': st.food.scan = null; st.food.sel = null; st.food.quick = null; st.food.amt = ''; st.food.prep = null; st.food.oil = ''; render(); focusSheet(); return true;
      case 'n-q': st.food.q = v; render(); return true;
      case 'n-pick': { const f = asFood(v); st.food.sel = v; st.food.mode = f && f.u ? 'u' : 'g'; st.food.amt = ''; st.food.prep = null; st.food.oil = ''; render(); const i = document.querySelector('[data-famt]'); if (i) i.focus({ preventScroll: true }); return true; }
      case 'n-prep': st.food.prep = v; render(); return true;
      case 'n-mode': st.food.mode = v; st.food.amt = ''; render(); return true;
      case 'n-quick': st.food.quick = { n: st.food.q.trim(), k: '', p: '', c: '', f: '' }; render(); return true;
      case 'n-addfood': {
        const food = asFood(st.food.sel); if (!food) return true;
        const c = foodChoice(food); if (!(c.grams > 0)) return true;
        if (c.grams > 3000) { toast('Revisa la cantidad'); return true; }
        const n = food.n + (c.pm && c.gp && c.pm.id !== c.gp[0].id ? ' · ' + c.pm.n.toLowerCase() : '');
        recordarAlimento(food);
        addItem({ n, g: Math.round(c.grams), k: c.v.k, p: c.v.p, c: c.v.c, f: c.v.f, fid: food.id, ...(c.pm ? { prep: c.pm.id } : {}) });
        return true;
      }
      case 'n-addquick': {
        const Q = st.food.quick, k = num(Q.k);
        if (!(k > 0 && k <= 5000)) { toast('Escribe las calorías (entre 1 y 5.000)'); return true; }
        const g = (x) => { const n = num(x); return n >= 0 && n < 500 ? r1(n) : 0; };
        addItem({ n: Q.n.trim().slice(0, 60) || 'Calorías a mano', k: Math.round(k), p: g(Q.p), c: g(Q.c), f: g(Q.f) });
        return true;
      }
      case 'n-del': { const d = st.nDate || todayISO(); guardarDia(d, dia(d).items.filter((x) => x.id !== v)); return true; }
      case 'n-copiar': { const d = st.nDate || todayISO(); const prev = dia(E.addDays(d, -1)).items.map((x) => ({ ...x, id: nid('f') })); guardarDia(d, prev); toast(`${prev.length} alimentos copiados`); return true; }
      case 'ci-open': {
        const r = checkinEval();
        st.checkin = r && r.estado === 'listo' ? { r, busy: false } : null;
        render(); return true;
      }
      case 'ci-close': st.checkin = null; render(); return true;
      case 'mes-open': verMes(mesHoy()); return true;
      case 'racha-reavivar': case 'racha-dejar': decidirRacha(act === 'racha-reavivar'); return true;
      case 'meta-sem': cambiarMeta(Number(b.dataset.v) || 0); return true;
      case 'mes-open-prev': verMes(E.mesAnterior(mesHoy())); return true;
      case 'mes-prev': case 'mes-next': {
        const meses = mesesResumen(), i = st.resumenMes ? meses.indexOf(st.resumenMes.mes) + (act === 'mes-prev' ? 1 : -1) : -1;
        if (!meses[i]) return true;
        verMes(meses[i]);
        const f = document.querySelector(`.mes-nav [data-act="${act}"]:not([disabled])`);
        if (f) f.focus({ preventScroll: true });
        return true;
      }
      case 'mes-close': st.resumenMes = null; render(); return true;
      case 'ci-apply': case 'ci-keep': {
        const C = st.checkin;
        if (!C || C.busy) return true;
        const r = C.r, aplicar = act === 'ci-apply' && r.diffKcal !== 0;
        const nutri = CAL.nutriTrasCheckin(P().nutri, { hoyISO: todayISO(), kcalAntes: r.planActual.kcal, kcalDespues: aplicar ? r.planNuevo.kcal : r.planActual.kcal, ajusteKcal: aplicar ? r.nuevoAjuste : r.ajusteActual, mediaPeso: r.mediaPesoAct });
        const data = aplicar ? { nutri, calorias: CAL.resumen({ ...P(), nutri }, currentKg()) } : { nutri };
        await guardarCheckin(data, (PL) => (aplicar ? `Objetivo actualizado: ${nf(PL ? PL.base : r.planNuevo.kcal)} kcal al día.` : 'Check-in guardado. El próximo, en 7 días.'));
        return true;
      }
      case 'ci-reset': {
        if (st.checkin && st.checkin.busy) return true;
        const nutri = { ...(P().nutri || {}), ajusteKcal: 0 };
        await guardarCheckin({ nutri, calorias: CAL.resumen({ ...P(), nutri }, currentKg()) }, (PL) => `Cálculo base restablecido${PL ? `: ${nf(PL.base)} kcal al día` : ''}.`);
        return true;
      }
      case 'n-neat': {
        st.nPlanOpen = true;
        const nutri = { ...(P().nutri || {}), actividad: v };
        await saveProfile({ nutri, calorias: CAL.resumen({ ...P(), nutri }, currentKg()) });
        render(); return true;
      }
      // Rutas
      case 'r-geo': locate(); return true;
      case 'r-preset': st.wxPreset = v || null; render(); return true;
      case 'r-ruta': st.ruta = v; st.gpx = null; render(); return true;
      case 'r-ver-u': st.ruta = 'u:' + v; st.gpx = null; render(); return true;
      case 'r-del-u': {
        if (st.rutaDel !== v) { st.rutaDel = v; render(); return true; }
        try { await api.deleteRuta(uid(), v); } catch (e) { toast(errorText(e)); return true; }
        st.rutas = (st.rutas || []).filter((r) => r.id !== v); st.rutaDel = null; if (st.ruta === 'u:' + v) st.ruta = null;
        render(); toast('Ruta borrada'); return true;
      }
      case 'gpx-cancel': st.gpx = null; render(); return true;
      case 'map-big': st.mapBig = !st.mapBig; render(); return true;
      case 'r-zona': st.zona = v; render(); return true;
      case 'r-ver': st.ruta = v; st.tab = 'bici'; st.biciSub = 'rutas'; lsSet('cadencia-tab', 'bici'); render(); window.scrollTo(0, 0); return true;
      case 'bici-sub': st.biciSub = v; lsSet('cadencia-bicisub', v); render(); window.scrollTo(0, 0); return true;
      // Taller
      case 'tl-bici': tlOpen('bici', v); return true;
      case 'tl-comp': tlOpen('comp', v); return true;
      case 'tl-sel': st.biciSel = v; render(); return true;
      case 'tl-close': st.tl = null; render(); return true;
      case 'tl-set': { const k = b.dataset.k; st.tl.d[k] = k === 'tubeless' ? v === '1' : v; render(); return true; }
      case 'tl-save': await tlSave(); return true;
      case 'tl-renew': { const d = st.tl.d; d.desde = todayISO(); d.kmIni = ''; render(); toast('Contador a cero: pulsa Guardar'); return true; }
      case 'tl-del': {
        const S = st.tl, g = garaje();
        if (!S.confirm) { S.confirm = true; S.msg = 'Pulsa otra vez la papelera para borrar.'; render(); return true; }
        if (S.kind === 'bici') { g.bicis = g.bicis.filter((x) => x.id !== S.id); st.biciSel = null; }
        else { const bb = biciActiva(); bb.comps = (bb.comps || []).filter((x) => x.id !== S.id); g.bicis = g.bicis.map((x) => (x.id === bb.id ? bb : x)); }
        st.tl = null; await saveGaraje(g); toast('Borrado'); return true;
      }
      case 'tl-meta': { const g = garaje(), m = g.mejora.metas; g.mejora.metas = m.includes(v) ? m.filter((x) => x !== v) : [...m, v]; await saveGaraje(g); return true; }
      case 'tl-deseo-del': { const g = garaje(); g.mejora.deseos = g.mejora.deseos.filter((x) => x.id !== v); await saveGaraje(g); return true; }
      // Progreso
      case 'p-sub': st.progSub = v; render(); return true;
      case 'rk-f': st.rkF = v; render(); return true;
      case 'rk-guia': st.rkGuia = v; render(); return true;
      case 'rk-guia-x': st.rkGuia = null; render(); return true;
      case 'p-peso': st.progSub = 'peso'; st.tab = 'progreso'; lsSet('cadencia-tab', 'progreso'); render(); window.scrollTo(0, 0); return true;
      case 'b-save': {
        const pct = Number(v), t = todayISO(), hoy = st.weights.find((w) => w.fecha === t), kg = hoy ? hoy.kg : currentKg();
        try {
          await api.addWeight(uid(), t, kg, { grasa: pct });
          st.weights = await api.listWeights(uid());
          render(); toast(`${nf(pct, 1)} % de grasa guardado`);
        } catch (e) { toast(errorText(e)); }
        return true;
      }
      case 'n-off': buscarOFF(); return true;
      // IA
      case 'pro-open': st.pro = { from: v }; render(); return true;
      case 'pro-close': st.pro = null; render(); return true;
      case 'pro-lista': { // beta sin cobros: apunta a la persona en la lista prioritaria PRO (users/{uid}.interesPro + fechaInteresPro del servidor)
        if (st.listaBusy || (st.profile && st.profile.interesPro === true)) return true;
        st.listaBusy = true; render();
        (async () => { try { await api.interesPro(uid()); st.profile = { ...st.profile, interesPro: true }; } catch (e) { toast(errorText(e)); } st.listaBusy = false; render(); })();
        return true;
      }
      case 'pro-go': if (!PAGOS_ACTIVOS) return true; if (!PRO_LINK) { toast('La suscripción estará disponible muy pronto.'); return true; } vigilarPago(); return false; // con enlace, el navegador abre Stripe
      case 'pro-welcome-close': st.proWelcome = false; render(); return true;
      case 'pro-welcome-go': st.proWelcome = false; st.tab = 'nutricion'; st.food = null; st.tl = null; lsSet('cadencia-tab', 'nutricion'); render(); window.scrollTo(0, 0); return true;
      case 'pro-refresh': refrescarPro(true); return true;
      case 'scan-open': if (st.food) { st.food = null; render(); } abrirCamara(Number(v)); return true; // si el cupo de IA está agotado, abre en modo código de barras
      case 'scan-quitar': st.scans = (st.scans || []).filter((x) => x.id !== v); render(); return true;
      case 'scan-reintentar': { const sc = (st.scans || []).find((x) => x.id === v); if (sc) analizarScan(sc); return true; }
      // Detalle de una comida (st.fd = { d: fecha, k: clave del grupo, menu, fix, txt, msg, busy })
      case 'fd-open': st.fd = { d: st.nDate || todayISO(), k: v }; render(); return true;
      case 'fd-close': if (st.fd && st.fd.busy) return true; st.fd = null; render(); return true;
      case 'fd-menu': st.fd.menu = st.fd.menu ? false : 'open'; render(); return true;
      case 'fd-fav': { const g = fdG(); if (g) fdSet(st.fd.d, g.k, (x) => ({ ...x, fav: !g.fav })); return true; }
      case 'fd-copiar': {
        const g = fdG(); if (!g) return true;
        const t = todayISO(), k = nid('g'), now = Date.now();
        st.fd.menu = false;
        guardarDia(t, [...dia(t).items, ...g.items.map((x) => ({ ...x, id: nid('f'), grp: k, t: now }))]);
        toast(tt('nut.copiado')); return true;
      }
      case 'fd-borrar': {
        if (st.fd.menu !== 'del') { st.fd.menu = 'del'; render(); return true; } // segundo toque = confirmar
        const D = st.fd; st.fd = null;
        guardarDia(D.d, dia(D.d).items.filter((x) => gk(x) !== D.k)); toast(tt('nut.borrado')); return true;
      }
      case 'fd-del-it': {
        const D = st.fd, all = dia(D.d).items, x = all.find((y) => y.id === v), rest = all.filter((y) => y.id !== v);
        if (x && x.foto) { const j = rest.findIndex((y) => gk(y) === D.k); if (j >= 0) rest[j] = { ...rest[j], foto: x.foto }; } // la foto pasa al siguiente ingrediente
        if (!rest.some((y) => gk(y) === D.k)) st.fd = null;
        guardarDia(D.d, rest); return true;
      }
      case 'fd-menos': case 'fd-mas': fdPaso(v, act === 'fd-mas' ? 1 : -1); return true;
      case 'fd-add': st.food = { meal: mealNow(), grp: st.fd.k, q: '', sel: null, mode: 'g', amt: '', prep: null, oil: '' }; render(); focusSheet(); return true;
      case 'fd-fix': st.fd.fix = !st.fd.fix; st.fd.msg = ''; render(); return true;
      case 'fd-recalc': fdRecalc(); return true;
      case 'ia-taller': iaTaller(); return true;
      case 'ia-deseo': {
        const g = garaje(), R = g.mejora.ia, x = R && R.res.recomendaciones[Number(v)]; if (!x) return true;
        const key = `${R.fecha}-${v}`, precio = Math.round(((Number(x.precio_min) || 0) + (Number(x.precio_max) || 0)) / 2 / 5) * 5;
        g.mejora.deseos = [...g.mejora.deseos, { id: nid('d'), n: `${x.pieza}${x.modelo_ejemplo ? ` (${x.modelo_ejemplo})` : ''}`.slice(0, 80), precio, iaKey: key }];
        await saveGaraje(g); toast('Añadido a tu lista de compra'); return true;
      }
      case 'n-scan': abrirCamara(st.food.meal, 'codigo'); return true; // directo al lector de barras: gratis, no mira ni gasta el cupo de IA
      case 'n-scan-retry': if (st.food && st.food.scan && st.food.scan.code) buscarCodigo(st.food.scan.code); return true;
      // Atajos (antes de Novedades; nov-wk lo usa «Tus objetivos»)
      case 'nov-rutas': st.tab = 'bici'; st.biciSub = 'rutas'; lsSet('cadencia-tab', 'bici'); lsSet('cadencia-bicisub', 'rutas'); render(); window.scrollTo(0, 0); return true;
      case 'nov-wk': st.tab = 'entreno'; st.wkTab = v; lsSet('cadencia-tab', 'entreno'); lsSet('cadencia-wktab', v); render(); window.scrollTo(0, 0); return true;
      // Objetivos
      case 'meta-new': st.meta = { d: { g: 'Bici', tipo: 'bici_km_sem', valor: '', ej: '', hasta: '' } }; if (!tieneBici()) { st.meta.d.g = 'General'; st.meta.d.tipo = 'sesiones_sem'; } render(); return true;
      case 'meta-edit': { const m = metas().find((x) => x.id === v); if (!m) return true; st.meta = { id: m.id, creado: m.creado, valorTocado: true, d: { g: metaDef(m.tipo)[1], tipo: m.tipo, valor: nf(m.valor, m.valor % 1 ? 1 : 0), ej: m.ej || '', hasta: m.hasta || '' } }; render(); return true; }
      case 'meta-close': st.meta = null; render(); return true;
      case 'meta-g': st.meta.d.g = v; st.meta.d.tipo = META_T.find((x) => x[1] === v)[0]; st.meta.msg = ''; metaAutoPeso(); render(); return true;
      case 'meta-tipo': st.meta.d.tipo = v; st.meta.msg = ''; metaAutoPeso(); render(); return true;
      case 'meta-save': await metaSave(); return true;
      case 'meta-del': {
        const S = st.meta;
        if (!S.confirm) { S.confirm = true; S.msg = 'Pulsa otra vez la papelera para borrar este objetivo.'; render(); return true; }
        st.meta = null; await saveProfile({ metas: metas().filter((x) => x.id !== S.id) }); render(); toast('Objetivo borrado'); return true;
      }
      default: return false;
    }
  }
  function focusSheet() { const i = document.querySelector('.sheet [data-fq]'); if (i && window.matchMedia('(pointer:fine)').matches) i.focus({ preventScroll: true }); }

  function input(t) {
    if (AM.input(t)) return true;
    const F = st.food;
    if (F && t.dataset.fq != null) { F.q = t.value; const r = document.getElementById('food-res'); if (r) { r.innerHTML = foodResults(); r.scrollTop = 0; } return true; }
    if (F && t.dataset.famt != null || F && t.dataset.foil != null) {
      if (t.dataset.famt != null) F.amt = t.value; else F.oil = t.value;
      const food = asFood(F.sel); if (!food) return true;
      const c = foodChoice(food), el = document.getElementById('food-calc'), btn = document.getElementById('food-add');
      if (el) el.innerHTML = calcHTML(c);
      if (btn) btn.disabled = !(c.grams > 0);
      return true;
    }
    if (F && F.quick && t.dataset.fqk) { F.quick[t.dataset.fqk] = t.value; return true; }
    if (st.tl && t.dataset.tf) { st.tl.d[t.dataset.tf] = t.value; return true; }
    if (st.meta && t.dataset.mf) {
      st.meta.d[t.dataset.mf] = t.value;
      if (t.dataset.mf === 'valor') st.meta.valorTocado = true; // si el usuario escribe su propia meta, no se la pisamos
      if (t.dataset.mf === 'ej') metaAutoPeso(); // al elegir el ejercicio, el peso se rellena con su último máximo
      return true;
    }
    if (t.dataset.iatxt != null) { st.iaTxt = t.value; return true; }
    if (st.fd && t.dataset.fdcorr != null) { st.fd.txt = t.value; return true; }
    if (st.fd && t.dataset.mg) {
      const x = dia(st.fd.d).items.find((q) => q.id === t.dataset.mg), g = num(t.value);
      if (x && x.g && g > 0 && g <= 5000) fdPintar(conCantidad(x, g));
      return true;
    }
    if (t.dataset.body) {
      const B = st.body || (st.body = {}); B[t.dataset.body] = t.value;
      // Recalcular sin redibujar toda la pantalla (para no perder el teclado).
      const keep = document.activeElement === t;
      const html = subCuerpo(), tmp = document.createElement('div'); tmp.innerHTML = html;
      ['b-navy', 'b-sk'].forEach((id) => { const a = document.getElementById(id), n = tmp.querySelector('#' + id); if (a && n) a.innerHTML = n.innerHTML; });
      if (keep) t.focus();
      return true;
    }
    return false;
  }
  async function change(t) {
    if (t.dataset.semrec != null) { cambiarRec(!!t.checked); return true; }
    if (st.fd && t.dataset.mg) { mealGramos(t.dataset.mg, t.value); return true; }
    if (t.dataset.fotoplato != null) { const f = t.files && t.files[0], m = Number(t.dataset.fotoplato); t.value = ''; if (!f) return true; st.food = null; fotoPlato(f, m); return true; }
    if (st.fd && t.dataset.fdfoto != null) { const f = t.files && t.files[0]; t.value = ''; fdFoto(f); return true; }
    if (st.fd && t.dataset.fdrac != null) { // raciones: escala calorías, macros y gramos de toda la comida
      const g = fdG(), r = num(t.value);
      if (!g) return true;
      if (!(r > 0 && r <= 20)) { toast(tt('nut.raciones.mal')); render(); return true; }
      if (r !== g.rac) fdSet(st.fd.d, g.k, (x) => ({ ...escalar(x, r / g.rac), rac: r }));
      return true;
    }
    if (st.fd && t.dataset.fdv) { // ajuste rápido del total: se reparte en proporción entre los ingredientes
      const g = fdG(), c = t.dataset.fdv, n = num(t.value), old = g ? g.tot[c] : 0, rd = (x) => (c === 'k' ? Math.round(x) : r1(x));
      if (!g) return true;
      if (!(n >= 0 && n <= (c === 'k' ? 10000 : 1000))) { toast(tt('nut.valor.mal')); render(); return true; }
      if (rd(n) === rd(old)) return true;
      const id0 = g.items[0].id;
      fdSet(st.fd.d, g.k, ({ base, ...x }) => (old > 0 ? { ...x, [c]: rd((x[c] || 0) * n / old) } : x.id === id0 ? { ...x, [c]: rd(n) } : x)); // sin `base`: los valores corregidos a mano son los nuevos de partida
      return true;
    }
    if (t.dataset.ndate != null) { if (t.value && t.value <= todayISO()) { st.nDate = t.value; render(); } return true; }
    if (t.dataset.gpx != null) { const f = t.files && t.files[0]; t.value = ''; abrirGPX(f); return true; }
    if (t.dataset.wxh != null) { st.wxIdx = Number(t.value); render(); return true; }
    if (st.tl && t.dataset.tfs) { st.tl.d[t.dataset.tfs] = t.value; st.tl.d.cadaKm = ''; render(); return true; }
    if (t.dataset.presu != null) {
      const v = String(t.value).trim() ? num(t.value) : 0;
      if (!(v >= 0 && v <= 50000)) { toast('Escribe un presupuesto entre 0 y 50.000 €'); return true; }
      const g = garaje(); g.mejora.presupuesto = Math.round(v); await saveGaraje(g); return true;
    }
    return false;
  }
  async function submit(kind, f) {
    if (kind === 'scan') { buscarCodigo(f.code.value); return true; }
    if (kind === 'gpx') { await guardarRuta(f); return true; }
    if (kind === 'deseo') {
      const n = f.n.value.trim(), pr = String(f.precio.value).trim() ? num(f.precio.value) : 0;
      if (!n) { toast('Escribe qué pieza es'); return true; }
      if (!(pr >= 0 && pr <= 20000)) { toast('Revisa el precio'); return true; }
      const g = garaje(); g.mejora.deseos = [...g.mejora.deseos, { id: nid('d'), n: n.slice(0, 60), precio: r1(pr) }];
      await saveGaraje(g); return true;
    }
    return false;
  }
  /* ================================================================ */
  /* Cadencia Pro                                                      */
  /* ================================================================ */
  const esPro = () => !!(st.profile && st.profile.isPro === true); // PRO real (suscripción, bienvenida, sondeo de pago)
  const acceso = () => canUseProFeatures(st.profile); // (97) acceso a funciones PRO/IA: beta abierta o PRO real
  // Gratis: 1 escaneo de comida al día. La fecha del último escaneo la guarda el servidor en users/{uid}.ultimoEscaneo (día de Madrid).
  const hoyES = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
  const libreAgotado = () => !acceso() && !!st.profile && st.profile.ultimoEscaneo === hoyES();
  // Botón «Escanear alimento»: abre la cámara con dos modos. Plato (IA) gasta cupo; si el gratis ya gastó su escaneo del día, entra en «Código de barras» (gratis) y la pestaña Plato lleva la etiqueta Pro y abre el modal Pro.
  // iOS borra el permiso de getUserMedia cada vez que se cierra la PWA: allí la foto del plato usa la cámara y la galería nativas (input file), que no piden permiso.
  // Sin IA disponible (cupo gastado) se mantiene el botón de siempre, que abre la cámara propia en modo código de barras.
  const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const scanBtn = (i, extra = '') => (esIOS() && !libreAgotado() && st.iaQuedan !== 0
    ? `<span class="iosfoto"><label class="chipbtn chip iachip">${ICO.camara} ${esc(tt('nut.foto.hacer'))}<input type="file" accept="image/*" capture="environment" data-fotoplato="${i}" hidden></label><label class="chipbtn chip">${ICO.imagen} ${esc(tt('nut.foto.galeria'))}<input type="file" accept="image/*" data-fotoplato="${i}" hidden></label></span>`
    : `<button type="button" class="chipbtn chip iachip" data-act="scan-open" data-v="${i}" ${extra}>${ICO.camara} Escanear alimento</button>`);
  // Cuando la cuenta pasa a Pro (el servidor lo activa al cobrar), se actualiza sola y se da la bienvenida.
  const bienvenidaKey = () => `cadencia-pro-bienvenida-${st.user ? st.user.uid : ''}`;
  function revisarBienvenida() {
    if (!esPro() || !st.user || lsGet(bienvenidaKey())) return false;
    lsSet(bienvenidaKey(), '1'); st.pro = null; st.proWelcome = true; return true;
  }
  function aplicarPro(p) {
    if (!st.profile || !p) return;
    if (st.profile.ultimoEscaneo !== p.ultimoEscaneo) st.profile.ultimoEscaneo = p.ultimoEscaneo;
    const antes = esPro(), ahora = p.isPro === true, plan = ahora ? p.proPlan : 'none', cambioPlan = st.profile.proPlan !== plan;
    if (cambioPlan) st.profile.proPlan = plan;
    if (antes === ahora) { if (cambioPlan && ahora) render(); return; }
    st.profile.isPro = ahora; st.pro = null; st.vuelveDePago = false;
    if (ahora) { st.iaQuedan = null; iaEstadoPedido = ''; revisarBienvenida(); } else lsSet(bienvenidaKey(), '');
    render();
  }
  let dejarDeEscuchar = null, sondeo = null;
  function escucharPro() {
    pararPro();
    if (!st.user || typeof api.watchProfile !== 'function') return;
    dejarDeEscuchar = api.watchProfile(st.user.uid, aplicarPro);
  }
  function pararPro() { if (dejarDeEscuchar) { try { dejarDeEscuchar(); } catch (e) { /* ya estaba parado */ } dejarDeEscuchar = null; } if (sondeo) { clearInterval(sondeo); sondeo = null; } }
  // Lee del servidor si la cuenta es Pro (al volver de pagar en Stripe, o con el botón de la ventana).
  async function refrescarPro(manual) {
    if (!st.user || !st.profile) return;
    try {
      const p = await api.getProfile(st.user.uid);
      if (p && p.isPro === true && !esPro()) aplicarPro(p);
      else if (manual) toast('Todavía no vemos tu pago. Puede tardar un minuto.');
    } catch (e) { if (manual) toast('No se ha podido comprobar. Revisa tu conexión.'); }
  }
  // Tras pulsar «Suscribirme» comprobamos cada pocos segundos durante unos minutos, por si el aviso en directo no llega.
  function vigilarPago() {
    st.vuelveDePago = true; // el usuario se va a Stripe: al volver se muestra «Ya he pagado»
    if (sondeo) clearInterval(sondeo);
    let n = 0;
    sondeo = setInterval(() => { if (esPro() || ++n > 60) { clearInterval(sondeo); sondeo = null; return; } refrescarPro(false); }, 5000);
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && st.user && st.profile && !esPro()) { refrescarPro(false); if (st.vuelveDePago && st.pro) render(); /* de vuelta de Stripe: aparece «Ya he pagado» */ } });
  const proVentajas = () => [
      [ICO.camara, 'Escanear alimento', 'Haz una foto a tu plato y la IA calcula las calorías y los macros. Tú lo revisas y lo guardas.'],
      ...(CICLISMO ? [[ICO.spark, 'Recomendaciones para tu bici', 'En el Taller, 3 piezas compatibles con tu bici y tu presupuesto, con precio aproximado.']] : []),
      [ICO.lock, 'Mapa de fatiga muscular', 'Mira qué músculos están listos, descansando o fatigados, y el mapa de calor de tu semana.'],
      [ICO.lock, 'Modo Bestia', 'En tus series: RIR, drop-sets y superseries, guardados en tu historial.'],
      [I.check, '10 consultas de IA al día', 'Se reparten entre fotos y recomendaciones, y se renuevan cada día.'],
  ];
  function proWelcomeSheet() {
    const ventajas = proVentajas(), pr = st.profile || {}, regalo = Number(pr.proCaduca) > Date.now() ? fmtDate(new Date(Number(pr.proCaduca)).toISOString().slice(0, 10)) : '';
    return `<div class="sheet-back" data-act="pro-welcome-close"></div>
      <div class="sheet short paywall" role="dialog" aria-modal="true" aria-label="Bienvenida a Cadencia Pro">
        <div class="sheet-grab"></div>
        <div class="sheet-list pw welcome">
          <div class="pw-ico">${ICO.spark}</div>
          <h3>¡Bienvenido a Cadencia Pro!</h3>
          <p>${regalo ? `Tienes Cadencia Pro de regalo hasta el <b>${regalo}</b>. Esto es lo que ya tienes desbloqueado:` : 'Gracias por apoyar Cadencia. Esto es lo que ya tienes desbloqueado:'}</p>
          <ul class="pw-list">${ventajas.map(([ic, t, d]) => `<li><span class="pw-li-i">${ic}</span><span><b>${t}</b><small>${d}</small></span></li>`).join('')}</ul>
          <button type="button" class="btn block" data-act="pro-welcome-go">Probar Escanear alimento</button>
          <button type="button" class="btn ghost block" data-act="pro-welcome-close">Empezar</button>
        </div>
      </div>`;
  }
  function proSheet() {
    const beta = !PAGOS_ACTIVOS;
    const go = beta ? listaProHTML(st.profile, st.listaBusy) : PRO_LINK
      ? `<a class="btn block" id="pro-go" href="${esc(proUrl(st.user))}" target="_blank" rel="noopener" data-act="pro-go">Suscribirme</a>`
      : '<button type="button" class="btn block" id="pro-go" data-act="pro-go">Suscribirme</button>';
    return `<div class="sheet-back" data-act="pro-close"></div>
      <div class="sheet short paywall" role="dialog" aria-modal="true" aria-label="Cadencia Pro">
        <div class="sheet-grab"></div>
        <div class="sheet-head"><button type="button" class="iconbtn" data-act="pro-close" aria-label="Cerrar">${I.back}</button><h2>Cadencia Pro</h2><span style="width:36px"></span></div>
        <div class="sheet-list pw">
          ${st.pro && st.pro.from === 'limite-scan' ? `<div class="pw-limit" role="alert"><span class="pw-limit-i">${ICO.lock}</span><b>Límite diario alcanzado.</b><span>Escanea sin límites con Cadencia Pro</span></div>` : ''}
          ${beta ? '<p class="small muted">Cadencia está en beta abierta y todo es gratis por ahora. Esto incluirá Cadencia PRO:</p>' : ''}
          ${beta ? ventajasBetaHTML(I.check) : `<ul class="pw-list">${proVentajas().map(([ic, t, d]) => `<li><span class="pw-li-i">${ic}</span><span><b>${t}</b><small>${d}</small></span></li>`).join('')}</ul>`}
          ${go}
          ${!beta && PRO_LINK ? '<p class="small muted">Paga con el mismo email de tu cuenta de Cadencia. Al volver a la app, tu cuenta se actualiza sola.</p>' : ''}
          ${!beta && st.vuelveDePago ? '<button type="button" class="btn ghost block" data-act="pro-refresh">Ya he pagado: actualizar</button>' : ''}
        </div>
      </div>`;
  }

  /* ================================================================ */
  /* IA: foto del plato y recomendación del Taller                    */
  /* ================================================================ */
  const iaQuedanTxt = () => `te quedan ${st.iaQuedan} ${st.iaQuedan === 1 ? 'consulta' : 'consultas'} hoy`;
  let iaEstadoPedido = '';
  async function iaEstado() {
    const hoy = todayISO();
    if (iaEstadoPedido === hoy || api.mode !== 'firebase' && typeof globalThis.cadenciaIAPrueba !== 'function') return;
    iaEstadoPedido = hoy;
    try { const r = await api.ia({ modo: 'estado' }); if (r && typeof r.pro === 'boolean' && st.profile) st.profile.isPro = r.pro; if (r && r.libreUsado && st.profile) st.profile.ultimoEscaneo = hoyES(); if (r && Number.isFinite(r.quedan)) { st.iaQuedan = r.quedan; if (!document.activeElement || !document.activeElement.matches('input,textarea,select')) render(); } } catch (e) { /* la IA aún no está activada: no mostramos nada */ }
  }
  // Si el servidor dice que no eres Pro (p. ej. la suscripción terminó), enseñamos el paywall.
  const noPro = (e) => { if (!(e && e.code === 'functions/permission-denied')) return false; if (st.profile) st.profile.isPro = false; st.scans = []; st.iaTallerBusy = false; st.iaTallerMsg = ''; st.pro = { from: 'servidor' }; render(); return true; };
  const iaErr = (e) => (e && e.code === 'functions/resource-exhausted' ? e.message : errorText(e));

  // Reduce la foto (lado largo 1024 px, JPEG 0,82; también convierte HEIC de iPhone) para que suba rápido y gaste menos tokens de visión.
  async function comprimir(file) {
    let img;
    try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {
      img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file); });
    }
    const k = Math.min(1, 1024 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', 0.82);
    return { url, b64: url.split(',')[1] };
  }
  // Miniatura cuadrada de 320 px (JPEG) que se guarda con la comida: tarjeta del feed y cabecera del detalle.
  async function miniatura(url) {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const side = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = 320;
    c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 320, 320);
    return c.toDataURL('image/jpeg', 0.6);
  }
  // Tras la foto se vuelve al panel: aparece una tarjeta «skeleton» y, cuando la IA responde, se guarda la comida y la tarjeta real ocupa su sitio.
  async function fotoPlato(file, meal) {
    if (!file) return;
    if (libreAgotado()) { st.pro = { from: 'limite-scan' }; render(); return; }
    if (st.iaQuedan === 0) { toast('Ya has usado tus consultas de IA de hoy'); return; }
    const sc = { id: nid('s'), meal, fecha: st.nDate || todayISO(), fase: 'cargando', msg: '', pct: 4, url: '', b64: '' };
    (st.scans = st.scans || []).push(sc); st.fd = null; render();
    try { const foto = await comprimir(file); sc.url = foto.url; sc.b64 = foto.b64; } catch (e) { sc.fase = 'error'; sc.msg = 'No se ha podido leer la foto. Prueba con otra.'; render(); return; }
    render();
    analizarScan(sc);
  }
  async function analizarScan(sc, intento = 0) {
    sc.fase = 'cargando'; sc.msg = ''; if (!intento) sc.pct = 4; render();
    try {
      const r = await api.ia({ modo: 'plato', imagen: sc.b64 });
      if (!(st.scans || []).includes(sc)) return;
      if (Number.isFinite(r.quedan)) st.iaQuedan = r.quedan;
      if (!acceso() && st.profile) st.profile.ultimoEscaneo = hoyES();
      const items = iaItems(r);
      if (!items.length) { sc.fase = 'error'; sc.msg = tt('nut.nofood'); render(); return; } // r.error === 'NO_FOOD'
      const foto = await miniatura(sc.url).catch(() => '');
      const now = Date.now(), add = items.map((it, j) => ({ ...iaAItem(it, sc.meal), grp: sc.id, t: now, ...(j === 0 && foto ? { foto } : {}), ...(j === 0 && r.nombre ? { pn: String(r.nombre).slice(0, 60) } : {}) }));
      st.scans = st.scans.filter((x) => x !== sc);
      if (!st.food && !st.fd) st.fd = { d: sc.fecha, k: sc.id }; // al terminar el análisis se abre el detalle
      guardarDia(sc.fecha, [...dia(sc.fecha).items, ...add]);
      toast(`${add.length} ${add.length === 1 ? 'alimento guardado' : 'alimentos guardados'}${st.iaQuedan != null ? ` · te quedan ${st.iaQuedan} consultas de IA hoy` : ''}`);
    } catch (e) {
      // iOS corta la conexión si la PWA pasa a segundo plano y el SDK lo da como `functions/internal` (sin respuesta del servidor): se repite una vez al volver.
      if (e && e.code === 'functions/internal' && !intento && (st.scans || []).includes(sc)) {
        await new Promise((ok) => { const ya = () => { if (document.visibilityState !== 'visible') return; document.removeEventListener('visibilitychange', ya); setTimeout(ok, 1500); }; document.addEventListener('visibilitychange', ya); ya(); });
        return analizarScan(sc, 1);
      }
      reportarIA(api, 'IA foto del plato', e);
      if (!(st.scans || []).includes(sc)) return;
      if (noPro(e)) return;
      if (e && e.code === 'functions/resource-exhausted' && e.details && e.details.codigo === 'limite-free') { if (st.profile) st.profile.ultimoEscaneo = hoyES(); st.scans = st.scans.filter((x) => x !== sc); st.pro = { from: 'limite-scan' }; render(); return; }
      console.warn('[ia plato]', e && e.code, e && e.message);
      sc.fase = 'error'; sc.msg = iaErr(e); render();
    }
  }
  // El % del skeleton es una ilusión de avance (la IA no da progreso real): sube rápido y se frena hacia el 95 %.
  setInterval(() => {
    for (const sc of st.scans || []) {
      if (sc.fase !== 'cargando') continue;
      sc.pct = Math.min(95, sc.pct + (95 - sc.pct) * 0.06 + 0.4);
      const el = document.querySelector(`[data-scanpct="${sc.id}"]`); if (el) el.textContent = Math.round(sc.pct) + '%';
    }
  }, 400);

  // Cámara propia a pantalla completa con dos modos: «Plato (IA)» (foto, gasta una consulta de IA) y «Código de barras» (lectura automática, gratis, sin IA).
  // Vive fuera de #root para que ningún render() la cierre. Si no hay cámara, queda la galería (plato) o escribir el código (barras).
  async function abrirCamara(meal, modoIni) {
    if (document.querySelector('.cam')) return;
    // La IA de plato no está disponible si el usuario gratis ya gastó su escaneo de hoy o si no quedan consultas; el código de barras sigue funcionando.
    const sinIA = () => libreAgotado() || st.iaQuedan === 0;
    let modo = modoIni === 'plato' && !sinIA() ? 'plato' : modoIni === 'codigo' || sinIA() ? 'codigo' : 'plato';
    const m = document.createElement('div');
    m.className = 'cam';
    m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Escanear alimento');
    m.innerHTML = `<video playsinline muted autoplay></video>
      <svg class="cam-frame" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 28V16a4 4 0 0 1 4-4h12"/><path d="M72 12h12a4 4 0 0 1 4 4v12"/><path d="M88 72v12a4 4 0 0 1-4 4H72"/><path d="M28 88H16a4 4 0 0 1-4-4V72"/></g></svg>
      <div class="cam-box" aria-hidden="true"><i class="cam-laser"></i></div>
      <button type="button" class="cam-x" data-cam="x" aria-label="Cerrar">${ICO.close}</button>
      <p class="cam-t"></p>
      ${betaProAvisoHTML(st.profile, 'cam-beta')}
      <p class="cam-err" hidden></p>
      <div class="cam-bar">
        <div class="cam-modes" role="group" aria-label="Qué quieres escanear">
          <button type="button" class="cam-mode" data-cam="plato" aria-pressed="false">Plato (IA)${libreAgotado() ? ' <span class="protag">Pro</span>' : ''}</button>
          <button type="button" class="cam-mode" data-cam="codigo" aria-pressed="false">${I.barcode} Código de barras</button>
        </div>
        <div class="cam-row">
          <label class="cam-gal" aria-label="Elegir de la galería"><input type="file" accept="image/*" hidden>${ICO.imagen || 'Galería'}<span>Galería</span></label>
          <button type="button" class="cam-shot" data-cam="shot" aria-label="Hacer foto" disabled><i></i></button><span></span>
        </div>
        <div class="cam-cod">
          <p class="cam-s" role="status" aria-live="polite"></p>
          <button type="button" class="cam-manual" data-cam="escribir">Escribir el código</button>
        </div>
      </div>`;
    document.body.appendChild(m);
    const video = m.querySelector('video'), shot = m.querySelector('[data-cam=shot]'), err = m.querySelector('.cam-err'), tit = m.querySelector('.cam-t'), est = m.querySelector('.cam-s');
    const AUTO = 'Detecta el código solo. No hace falta hacer foto.';
    let stream = null, cerrado = false, fallo = null, lec = null, aviso = 0;
    const pararLector = () => { clearTimeout(aviso); if (lec) lec.stop(); lec = null; };
    const cerrar = () => {
      if (cerrado) return; cerrado = true; pararLector();
      document.removeEventListener('keydown', tecla);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      m.remove();
    };
    const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
    document.addEventListener('keydown', tecla);
    const iniciarLector = async () => {
      if (lec || cerrado || !stream) return;
      const mio = lec = { stop() {} };
      est.textContent = AUTO;
      clearTimeout(aviso);
      aviso = setTimeout(() => { if (!cerrado && lec) est.textContent = 'Sin lectura todavía. Acerca el envase, busca buena luz y mantén las barras rectas dentro del marco.'; }, 12000);
      try {
        const r = await lector(video, (code) => { if (cerrado) return; cerrar(); abrirCodigo(meal, code); });
        if (lec !== mio || cerrado) { r.stop(); return; }
        lec = r;
      } catch (e) {
        lec = null; clearTimeout(aviso);
        est.textContent = 'No se ha podido cargar el lector de códigos. Comprueba la conexión e inténtalo de nuevo, o escribe el código.';
      }
    };
    const aplicar = () => {
      m.classList.toggle('cod', modo === 'codigo');
      m.classList.toggle('fail', !!fallo);
      tit.textContent = modo === 'codigo' ? 'Apunta al código de barras del envase' : 'Centra el plato dentro del marco';
      m.querySelectorAll('.cam-mode').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cam === modo)));
      shot.disabled = !stream;
      if (fallo) {
        const permiso = fallo === 'permiso';
        err.hidden = false;
        err.textContent = modo === 'codigo'
          ? (permiso ? 'No tenemos permiso para usar la cámara. Actívalo en los ajustes del navegador o escribe el código del envase.' : 'No se ha podido abrir la cámara. Puedes escribir el código del envase.')
          : (permiso ? 'No tenemos permiso para usar la cámara. Puedes elegir una foto de tu galería.' : 'No se ha podido abrir la cámara. Puedes elegir una foto de tu galería.');
      } else err.hidden = true;
      if (modo === 'codigo' && stream) iniciarLector(); else { pararLector(); est.textContent = AUTO; }
    };
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cam]'); if (!b) return;
      const a = b.dataset.cam;
      if (a === 'x') cerrar();
      else if (a === 'codigo') { modo = 'codigo'; aplicar(); }
      else if (a === 'plato') {
        if (!sinIA()) { modo = 'plato'; aplicar(); }
        else if (libreAgotado()) { cerrar(); st.pro = { from: 'limite-scan' }; render(); }
        else toast('Ya has usado tus consultas de IA de hoy');
      }
      else if (a === 'escribir') { cerrar(); abrirCodigo(meal, ''); }
      else if (a === 'shot') {
        if (!video.videoWidth) return;
        const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
        c.getContext('2d').drawImage(video, 0, 0);
        c.toBlob((bl) => { cerrar(); if (bl) fotoPlato(bl, meal); }, 'image/jpeg', 0.92);
      }
    });
    m.querySelector('input[type=file]').onchange = (e) => { const f = e.target.files && e.target.files[0]; cerrar(); if (libreAgotado()) { st.pro = { from: 'limite-scan' }; render(); return; } fotoPlato(f, meal); };
    aplicar();
    try {
      stream = await abrirStream();
      if (cerrado) { stream.getTracks().forEach((t) => t.stop()); return; }
      await reproducir(video, stream);
      aplicar();
    } catch (e) {
      fallo = e && e.name === 'NotAllowedError' ? 'permiso' : 'otro';
      aplicar();
    }
  }
  // Respuesta de la IA → filas que se revisan en pantalla.
  function iaItems(r) {
    return (r.alimentos || []).slice(0, 15).map((a) => {
      const food = a.id ? FOODS_BY_ID[a.id] : null, gp = food ? prepOf(food) : null, g = Math.max(0.5, r1(Number(a.gramos) || 100));
      const ud = String(a.racion || '').slice(0, 30), gu = Number(a.gramosPorUnidad); // ud: «1 unidad», «1 lata»… en envases
      const un = !(gu > 0) ? '' : a.unidad === 'unidad' && ud ? unidadDe({ g, ud }).un : ['rebanada', 'loncha', 'unidad', 'g'].includes(a.unidad) ? a.unidad : '';
      return {
        key: nid('i'), fid: food ? food.id : null, n: food ? food.n : String(a.nombre || 'Alimento').slice(0, 60),
        g: String(g), prep: gp ? (gp.find((m) => m.id === a.prep) || gp[0]).id : null,
        per100: { k: Number(a.kcal_100g) || 0, p: Number(a.proteina_100g) || 0, c: Number(a.hidratos_100g) || 0, f: Number(a.grasa_100g) || 0 },
        conf: a.confianza || 'media', ud, ...(un ? { un, gu } : {}),
      };
    });
  }
  function iaVals(it) {
    const g = num(it.g), food = it.fid ? asFood(it.fid) : null;
    if (!(g > 0)) return { k: 0, p: 0, c: 0, f: 0 };
    if (food) {
      const gp = prepOf(food), pm = gp ? gp.find((m) => m.id === it.prep) || gp[0] : null;
      return pm ? prepVals(food, pm, g) : { k: Math.round((food.k * g) / 100), p: r1((food.p * g) / 100), c: r1((food.c * g) / 100), f: r1((food.f * g) / 100) };
    }
    const q = it.per100;
    return { k: Math.round((q.k * g) / 100), p: r1((q.p * g) / 100), c: r1((q.c * g) / 100), f: r1((q.f * g) / 100) };
  }
  // Fila revisada de la IA → alimento guardado en el día.
  function iaAItem(it, meal) {
    const g = num(it.g), v = iaVals(it), food = it.fid ? asFood(it.fid) : null, gp = food ? prepOf(food) : null, pm = gp ? gp.find((m) => m.id === it.prep) || gp[0] : null;
    return { id: nid('f'), m: meal, n: it.n + (pm && pm.id !== gp[0].id ? ' · ' + pm.n.toLowerCase() : ''), g, k: v.k, p: v.p, c: v.c, f: v.f, ...(food ? { fid: food.id } : {}), ...(pm ? { prep: pm.id } : {}), ...(it.ud ? { ud: it.ud } : {}), ...(it.un ? { un: it.un, gu: it.gu } : {}), ia: true };
  }

  /* ----- Detalle de una comida (pantalla completa) ----- */
  const fdG = () => st.fd && grupos(st.fd.d).find((g) => g.k === st.fd.k);
  const fdSet = (d, k, fn) => guardarDia(d, dia(d).items.map((x) => (gk(x) === k ? fn(x) : x)));
  const fdUd = (x) => unidadDe(x, x.fid ? asFood(x.fid) : null);
  // «2 rebanadas» (en francés el singular llega hasta 2); sin unidad natural, lo que suma cada toque.
  function fdUdTxt(x) {
    const u = fdUd(x), n = unidades(x, u);
    return u.un === 'g' ? '±10 g' : `${n.toLocaleString(locale())} ${tt('nut.ud.' + u.un).split('|')[(idioma() === 'fr' ? n < 2 : n === 1) ? 0 : 1]}`;
  }
  const gTxt = (g) => String(g).replace('.', ',');
  // Un ingrediente ha cambiado de cantidad: se actualizan su fila y los totales en el sitio (un render() cerraría el teclado y perdería el toque y el scroll).
  function fdPintar(x) {
    const fila = document.getElementById('fi-' + x.id), g = fdG();
    if (!fila || !g) return;
    const tot = suma(g.items.map((y) => (y.id === x.id ? x : y))), caja = fila.querySelector('[data-mg]'), u = fdUd(x);
    fila.querySelector('[data-fik]').textContent = nf(x.k);
    fila.querySelector('[data-fiu]').textContent = fdUdTxt(x);
    fila.querySelector('[data-act="fd-menos"]').disabled = !paso(x, u, -1);
    fila.querySelector('[data-act="fd-mas"]').disabled = !paso(x, u, 1);
    if (caja && caja !== document.activeElement) caja.value = gTxt(x.g);
    for (const c of ['k', 'p', 'c', 'f']) { const el = document.querySelector(`.fd [data-fdv="${c}"]`); if (el) el.value = Math.round(tot[c]); }
  }
  const fdCambiar = (n) => { guardarDia(st.fd.d, dia(st.fd.d).items.map((q) => (q.id === n.id ? n : q)), false); fdPintar(n); };
  function fdPaso(id, dir) {
    const x = dia(st.fd.d).items.find((q) => q.id === id), n = x && paso(x, fdUd(x), dir);
    if (n) fdCambiar(n);
  }
  function fdView() {
    const D = st.fd, g = fdG();
    if (!g) return '';
    const busy = !!D.busy, T = (k, p) => esc(tt(k, p));
    const mac = (c, ico, nom, v) => `<label class="fd-mac">${ico}<span class="fd-ml">${nom}</span><span class="fd-mv"><input class="num" data-fdv="${c}" inputmode="decimal" value="${Math.round(v)}" aria-label="${nom} (g)"><em>g</em></span></label>`;
    const stp = (x, act, dir, signo) => `<button type="button" data-act="${act}" data-v="${esc(x.id)}" aria-label="${T(dir > 0 ? 'nut.mas1' : 'nut.menos1', { n: x.n })}" ${paso(x, fdUd(x), dir) ? '' : 'disabled'}>${signo}</button>`;
    const ing = g.items.map((x) => `<div class="fd-ing" id="fi-${esc(x.id)}"><span class="fd-in"><b>${esc(x.n)}</b><small class="num"><span data-fik>${nf(x.k)}</span> kcal</small></span>
      <button type="button" class="iconbtn bad" data-act="fd-del-it" data-v="${esc(x.id)}" aria-label="${T('nut.quitar', { n: x.n })}">${I.trash}</button>
      <div class="fd-step">${stp(x, 'fd-menos', -1, '−')}<span class="num" data-fiu aria-live="polite">${esc(fdUdTxt(x))}</span>${stp(x, 'fd-mas', 1, '+')}</div>
      ${x.g ? `<label class="fd-g"><input class="num" type="text" data-mg="${esc(x.id)}" inputmode="decimal" autocomplete="off" value="${esc(gTxt(x.g))}" aria-label="${T('nut.gramos', { n: x.n })}"><em>g</em>${ICO.lapiz}</label>` : ''}</div>`).join('');
    const menu = D.menu ? `<div class="fd-menu-back" data-act="fd-menu"></div><div class="fd-menu" role="menu">
        <label class="fd-mi" role="menuitem" tabindex="0"><input type="file" accept="image/*" data-fdfoto hidden>${T('nut.foto.cambiar')}</label>
        <button type="button" class="fd-mi" role="menuitem" data-act="fd-copiar">${T('nut.copiar')}</button>
        ${g.foto ? `<a class="fd-mi" role="menuitem" href="${esc(g.foto)}" download="cadencia-${esc(D.d)}.jpg" data-act="fd-menu">${T('nut.foto.guardar')}</a>` : ''}
        <button type="button" class="fd-mi bad" role="menuitem" data-act="fd-borrar">${D.menu === 'del' ? T('nut.borrar.ok') : T('nut.borrar')}</button>
      </div>` : '';
    const fix = D.fix ? `<div class="fd-fix"><label class="field"><span>${T('nut.fix')}</span><textarea class="input" rows="2" maxlength="500" data-fdcorr placeholder="${T('nut.fix.ph')}" ${busy ? 'disabled' : ''}>${esc(D.txt || '')}</textarea></label>
        <button type="button" class="btn ghost block" data-act="fd-recalc" ${busy ? 'disabled' : ''}>${T('nut.fix.go')}</button>
        ${betaProAvisoHTML(st.profile)}${D.msg ? `<div class="msg" role="alert">${esc(D.msg)}</div>` : ''}</div>` : '';
    return `<div class="fd" role="dialog" aria-modal="true" aria-label="${esc(g.nom)}">
      <div class="fd-hero">${g.foto ? `<img src="${esc(g.foto)}" alt="">` : `<span class="fd-ph">${g.ia ? I.plate : I.bowl}</span>`}
        <div class="fd-top"><button type="button" class="fd-cb" data-act="fd-close" aria-label="${T('plus.volver')}">${I.back}</button><b>${T('nut.titulo')}</b><button type="button" class="fd-cb" data-act="fd-menu" aria-haspopup="menu" aria-expanded="${!!D.menu}" aria-label="${T('nut.mas')}">${I.more}</button></div>
        ${menu}
      </div>
      <div class="fd-sheet${busy ? ' busy' : ''}" ${busy ? 'inert aria-busy="true"' : ''}>
        <div class="fd-r1"><button type="button" class="fd-fav${g.fav ? ' on' : ''}" data-act="fd-fav" aria-pressed="${g.fav}" aria-label="${T('nut.fav')}">${ICO.bookmark}</button>${g.t ? `<span class="fd-pill num">${hora(g.t)}</span>` : ''}</div>
        <div class="fd-r2"><h2>${esc(g.nom)}</h2><label class="fd-rac"><input class="num" data-fdrac inputmode="decimal" value="${g.rac}" aria-label="${T('nut.raciones')}">${ICO.lapiz}</label></div>
        <label class="fd-kcal">${MAC.cal}<span><span class="fd-ml">${T('nut.calorias')}</span><input class="num" data-fdv="k" inputmode="numeric" value="${Math.round(g.tot.k)}" aria-label="${T('nut.calorias')}"></span></label>
        <div class="fd-macs">${mac('p', MAC.pro, T('nut.proteina'), g.tot.p)}${mac('c', MAC.carb, T('nut.hidratos'), g.tot.c)}${mac('f', MAC.fat, T('nut.grasas'), g.tot.f)}</div>
        <div class="fd-ingh"><h3>${T('nut.ingredientes')}</h3><button type="button" class="chipbtn chip" data-act="fd-add">${I.plus} ${T('nut.anadirmas')}</button></div>
        <div class="fd-ings">${ing}</div>
        ${fix}
      </div>
      <div class="fd-foot"><button type="button" class="btn ghost" data-act="${acceso() ? 'fd-fix' : 'pro-open'}" data-v="foto" aria-expanded="${!!D.fix}">${T('nut.fix')}</button><button type="button" class="btn" data-act="fd-close">${T('nut.hecho')}</button></div>
      ${busy ? `<div class="ia-loading" role="status"><svg class="logo-mark spin-logo" viewBox="0 0 64 64" aria-hidden="true" fill="currentColor"><path d="M12 8H56V22H28V42H56V56H12Z" transform="translate(6.8 0) skewX(-12)"/></svg><p>Recalculando...</p></div>` : ''}
    </div>`;
  }
  async function fdFoto(file) {
    const D = st.fd, g = fdG();
    if (!file || !g) return;
    try {
      const foto = await miniatura((await comprimir(file)).url), id0 = g.items[0].id;
      D.menu = false;
      fdSet(D.d, g.k, (x) => { const { foto: _f, ...y } = x; return x.id === id0 ? { ...y, foto } : y; });
    } catch (e) { toast('No se ha podido leer la foto. Prueba con otra.'); }
  }
  // Cambias los gramos de un alimento: kcal y macros se ajustan en proporción.
  function mealGramos(id, txt) {
    const x = dia(st.fd.d).items.find((q) => q.id === id), g = num(txt);
    if (!x || !x.g) return;
    if (!(g > 0 && g <= 5000)) { toast('Escribe unos gramos entre 1 y 5000'); render(); return; }
    const u = fdUd(x);
    if (r1(g) !== x.g) fdCambiar({ ...conCantidad(x, g), un: u.un, gu: u.gu }); // la unidad se fija con los gramos de antes del cambio
  }
  // «Solucionar problema»: la IA recalcula la comida con la corrección escrita; la comida conserva su sitio, hora y foto.
  async function fdRecalc() {
    const D = st.fd, g = fdG(), texto = (D && D.txt || '').trim();
    if (!g) return;
    if (!texto) { D.msg = tt('nut.fix.vacio'); render(); return; }
    if (st.iaQuedan === 0) { toast('Ya has usado tus consultas de IA de hoy'); return; }
    D.msg = ''; D.busy = true; render();
    const m0 = g.items[0], actual = g.items.map((x) => { const gr = x.g > 0 ? x.g : 100, f = 100 / gr, u = x.g > 0 ? fdUd(x) : { un: 'g', gu: 1 }; return { id: x.fid || '', nombre: x.n, gramos: gr, prep: x.prep || '', kcal_100g: Math.round(x.k * f), proteina_100g: r1(x.p * f), hidratos_100g: r1(x.c * f), grasa_100g: r1(x.f * f), confianza: 'media', racion: '', cantidad: unidades(x, u), unidad: u.un, gramosPorUnidad: u.gu }; });
    try {
      const r = await api.ia({ modo: 'plato', correccion: texto.slice(0, 500), actual: { alimentos: actual, nombre: g.nom } });
      if (Number.isFinite(r.quedan)) st.iaQuedan = r.quedan;
      const nuevos = iaItems(r).map((it, j) => ({ ...iaAItem(it, m0.m), grp: D.k, t: m0.t || Date.now(), ...(m0.rac ? { rac: m0.rac } : {}), ...(m0.fav ? { fav: true } : {}), ...(j === 0 && g.foto ? { foto: g.foto } : {}), ...(j === 0 ? { pn: String(r.nombre || g.nom).slice(0, 60) } : {}) }));
      D.busy = false;
      if (!nuevos.length) { D.msg = 'La IA no ha devuelto alimentos. Prueba a explicarlo de otra forma.'; render(); return; }
      D.txt = ''; D.fix = false;
      const all = dia(D.d).items, i0 = all.findIndex((x) => gk(x) === D.k), rest = all.filter((x) => gk(x) !== D.k);
      rest.splice(Math.max(0, i0), 0, ...nuevos);
      guardarDia(D.d, rest);
      toast('Comida recalculada');
    } catch (e) {
      reportarIA(api, 'IA corregir plato', e);
      D.busy = false;
      if (noPro(e)) { st.fd = null; return; }
      D.msg = iaErr(e); render();
    }
  }

  /* ----- Taller ----- */
  function iaTallerHTML(b, M, pres, gastado) {
    const R = M.ia && M.ia.bici === b.id ? M.ia : null, busy = st.iaTallerBusy;
    if (st.iaQuedan == null) setTimeout(() => iaEstado(), 0);
    const enLista = (x) => (M.deseos || []).some((d) => d.iaKey === x);
    return `<section class="card ai-card" id="ia-taller"><h2>${ICO.spark} Recomendación con IA</h2>
      <p class="small">La IA lee tu ${esc(b.nombre)}, sus componentes y tu presupuesto, y te propone 3 piezas compatibles con precio orientativo.</p>
      ${pres ? '' : '<p class="small"><b>Pon tu presupuesto arriba</b> para pedir la recomendación.</p>'}
      <label class="field"><span>¿Qué quieres conseguir? <span class="muted">(opcional)</span></span><input class="input" data-iatxt maxlength="200" value="${esc(st.iaTxt != null ? st.iaTxt : '')}" placeholder="Ej. bajar peso en mi bici de carretera"></label>
      ${betaProAvisoHTML(st.profile)}
      ${acceso() ? `<button class="btn block" data-act="ia-taller" ${pres && !busy ? '' : 'disabled'}>${busy ? '<span class="spinner"></span> Pensando…' : R ? 'Pedir otra recomendación' : 'Pedir 3 recomendaciones'}</button>` : `<button class="btn block" data-act="pro-open" data-v="taller">Pedir 3 recomendaciones <span class="protag inv">Pro</span></button>`}
      ${st.iaQuedan != null && acceso() ? `<p class="small muted">IA: ${iaQuedanTxt()} (fotos y Taller).</p>` : ''}
      ${st.iaTallerMsg ? `<div class="msg" role="alert">${esc(st.iaTallerMsg)}</div>` : ''}
      ${R ? `<div class="iarec">
        <p>${esc(R.res.resumen || '')}</p>
        ${(R.res.recomendaciones || []).slice(0, 3).map((x, i) => {
          const key = `${R.fecha}-${i}`, dentro = (x.precio_min || 0) <= Math.max(0, pres - gastado);
          return `<div class="rec">
            <div class="rec-h"><b>${i + 1}. ${esc(x.pieza)}</b><span class="nowrap rec-p">${eur(x.precio_min)}–${eur(x.precio_max)}</span></div>
            <p class="small"><b>${esc(x.modelo_ejemplo)}</b>${x.mejora ? ` · <span class="tag ok">${esc(x.mejora)}</span>` : ''}</p>
            <p class="small">${esc(x.por_que)}</p>
            <p class="small muted">Compatibilidad: ${esc(x.compatibilidad)}</p>
            ${dentro ? '' : '<p class="small bad">No cabe en lo que te queda de presupuesto.</p>'}
            <button class="btn ghost small" data-act="ia-deseo" data-v="${i}" ${enLista(key) ? 'disabled' : ''}>${enLista(key) ? `${I.check} En tu lista` : `${I.plus} Añadir a mi lista`}</button>
          </div>`;
        }).join('')}
        ${bul((R.res.avisos || []).slice(0, 4))}
        <p class="small muted">Recomendación del ${esc(fmtDate(R.fecha))}. Precios orientativos: compruébalos en la tienda y confirma la compatibilidad antes de comprar.</p>
      </div>` : ''}
    </section>`;
  }
  async function iaTaller() {
    const g = garaje(), b = biciActiva(), M = g.mejora;
    if (!acceso()) { st.pro = { from: 'taller' }; render(); return; }
    if (!b || !M.presupuesto) return;
    st.iaTallerBusy = true; st.iaTallerMsg = ''; render();
    const gastado = (M.deseos || []).reduce((a, x) => a + (x.precio || 0), 0);
    const payload = {
      modo: 'taller',
      bici: { nombre: b.nombre, tipo: (BIKE_TIPOS.find((x) => x[0] === b.tipo) || ['', b.tipo])[1], marcaModelo: b.marcaModelo || '', anio: b.anio || null, pesoKg: b.pesoKg || null, cubiertaMm: b.cubiertaMm || null, tubeless: !!b.tubeless, km: Math.round(kmBici(b)) },
      componentes: (b.comps || []).map((c) => ({ pieza: compDef(c.cat)[1], nombre: c.nombre || '', km: Math.round(kmComp(b, c)), cadaKm: c.cadaKm || null })),
      presupuesto: M.presupuesto, gastado, deseos: (M.deseos || []).map((d) => d.n),
      metas: M.metas.map((m) => (METAS.find((x) => x[0] === m) || ['', m])[1]),
      texto: String(st.iaTxt || '').trim(),
    };
    try {
      const r = await api.ia(payload);
      if (Number.isFinite(r.quedan)) st.iaQuedan = r.quedan;
      const g2 = garaje(); g2.mejora.ia = { fecha: todayISO(), bici: b.id, res: { resumen: r.resumen || '', recomendaciones: (r.recomendaciones || []).slice(0, 3), avisos: r.avisos || [] } };
      st.iaTallerBusy = false;
      await saveGaraje(g2);
      const el = document.getElementById('ia-taller'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    } catch (e) {
      reportarIA(api, 'IA Taller', e);
      if (noPro(e)) return;
      st.iaTallerBusy = false; st.iaTallerMsg = iaErr(e); render();
    }
  }

  /* ================================================================ */
  /* Objetivos de entreno                                              */
  /* ================================================================ */
  const metas = () => P().metas || [];
  const metasVis = () => metas().filter((m) => CICLISMO || !String(m.tipo).startsWith('bici_')); // con el ciclismo apagado no se enseñan los objetivos de bici
  const metaTitulo = (m) => metaDef(m.tipo)[2].replace('{v}', nf(m.valor, m.valor % 1 ? 1 : 0)).replace('{ej}', m.ej || 'un ejercicio');
  const kmOf = (w) => w.km || 0;
  function metaSuma(tipo, ws) {
    const bici = ws.filter((w) => w.tipo === 'bici'), cardio = ws.filter((w) => w.tipo === 'cardio');
    const sum = (arr, f) => arr.reduce((a, w) => a + (f(w) || 0), 0);
    switch (tipo) {
      case 'bici_km_sem': case 'bici_km_mes': return sum(bici, kmOf);
      case 'bici_desn_sem': return sum(bici, (w) => w.elev);
      case 'cardio_min_sem': return sum(cardio, (w) => w.min);
      case 'cardio_km_sem': case 'cardio_km_mes': return sum(cardio, kmOf);
      case 'fuerza_ses_sem': return ws.filter((w) => w.tipo === 'gym').length;
      case 'sesiones_sem': return ws.length;
      case 'min_sem': return sum(ws, (w) => w.min);
      default: return 0;
    }
  }
  function mejorKg(ej) {
    const key = normFood(E.canon(ej || '')); let best = 0, fecha = null;
    if (!key) return { best, fecha };
    st.workouts.forEach((w) => (w.ejercicios || []).forEach((x) => {
      if (normFood(E.canon(x.n)) !== key) return;
      (x.series || []).forEach((sr) => { if (sr.w) return; for (const l of (x.uni ? E.ladosSerie(sr, num) : [{ kg: num(sr.kg), reps: num(sr.reps) }])) if (l.kg > best && l.reps >= 1) { best = l.kg; fecha = w.fecha; } });
    }));
    return { best, fecha };
  }
  // «Nuevo objetivo» de pesos: al elegir un ejercicio con historial, el campo de meta se rellena con el mayor peso que has registrado en él
  // (el mismo que cuenta como récord). Solo si el campo está vacío o sin tocar, y sin repintar para no perder el teclado.
  function metaAutoPeso() {
    const S = st.meta;
    if (!S || S.d.tipo !== 'fuerza_kg' || (S.valorTocado && String(S.d.valor).trim())) return;
    const { best } = mejorKg(S.d.ej);
    if (!(best > 0)) return;
    S.d.valor = nf(best, best % 1 ? 1 : 0); S.valorTocado = false;
    const el = document.querySelector('[data-mf="valor"]');
    if (el) el.value = S.d.valor;
  }
  function metaProgreso(m) {
    const d = metaDef(m.tipo), t = todayISO(), ws = st.workouts;
    if (d[4] === 'sem') {
      const mon = E.mondayOf(t), en = (a, b) => ws.filter((w) => w.fecha >= a && w.fecha <= b);
      const cur = metaSuma(m.tipo, en(mon, E.addDays(mon, 6)));
      const hist = [];
      for (let i = 7; i >= 1; i--) { const a = E.addDays(mon, -7 * i); hist.push({ a, ok: metaSuma(m.tipo, en(a, E.addDays(a, 6))) >= m.valor }); }
      const left = 6 - E.weekdayIdx(t);
      return { cur, sub: cur >= m.valor ? '¡Conseguido esta semana!' : `Esta semana · ${left ? `quedan ${left} ${left === 1 ? 'día' : 'días'}` : 'último día'}`, hist };
    }
    if (d[4] === 'mes') {
      const ym = t.slice(0, 7), cur = metaSuma(m.tipo, ws.filter((w) => w.fecha.startsWith(ym)));
      const fin = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate(), left = fin - Number(t.slice(8, 10));
      return { cur, sub: cur >= m.valor ? '¡Conseguido este mes!' : `${fmtDate(t, { month: 'long' })} · ${left ? `quedan ${left} días` : 'último día'}` };
    }
    let cur = 0, fecha = null;
    if (m.tipo === 'fuerza_kg') ({ best: cur, fecha } = mejorKg(m.ej));
    else ws.filter((w) => w.tipo === (m.tipo === 'bici_salida' ? 'bici' : 'cardio')).forEach((w) => { if ((w.km || 0) > cur) { cur = w.km; fecha = w.fecha; } });
    let sub = cur ? `Tu mejor marca: ${nf(cur, cur % 1 ? 1 : 0)} ${d[3]} (${fmtDate(fecha)})` : 'Aún sin registros';
    if (m.hasta) { const dd = Math.round((new Date(m.hasta + 'T12:00') - new Date(t + 'T12:00')) / 864e5); sub += dd >= 0 ? ` · ${dd ? `faltan ${dd} días` : 'el plazo acaba hoy'}` : ' · plazo terminado'; }
    return { cur, sub: cur >= m.valor ? `¡Conseguido! ${sub}` : sub };
  }
  function metaCard(m, mini = false) {
    const d = metaDef(m.tipo), pr = metaProgreso(m), done = pr.cur >= m.valor;
    if (mini) return `<div class="meta-mini"><span>${esc(metaTitulo(m))}</span><b class="num">${nf(pr.cur, pr.cur % 1 ? 1 : 0)}/${nf(m.valor)}</b>${pbar(pr.cur / m.valor, done ? 'done' : '')}</div>`;
    return `<button type="button" class="meta ${done ? 'done' : ''}" data-act="meta-edit" data-v="${esc(m.id)}">
      <span class="meta-h"><span class="tag">${d[1]}</span>${done ? '<span class="tag ok">Conseguido</span>' : ''}</span>
      <b class="meta-t">${esc(metaTitulo(m))}</b>
      <span class="meta-v"><b class="num">${nf(pr.cur, pr.cur % 1 ? 1 : 0)}</b> de ${nf(m.valor)} ${d[3]}</span>
      ${pbar(pr.cur / m.valor, done ? 'done' : '')}
      <small class="muted">${esc(pr.sub)}</small>
      ${pr.hist ? `<span class="wkdots" aria-label="Semanas anteriores">${pr.hist.map((h) => `<i class="${h.ok ? 'ok' : ''}" title="Semana del ${esc(fmtDate(h.a))}"></i>`).join('')}<small class="muted">últimas 7 semanas</small></span>` : ''}
    </button>`;
  }
  function viewObjetivos() {
    const ms = metasVis();
    if (!ms.length) return `<section class="card tl-empty"><button class="addbig" data-act="meta-new"><span class="addbig-c">${I.plusBig}</span><b>Añadir objetivo</b></button>
      <p class="muted" style="text-align:center">Ponte metas de cardio o pesos: km a la semana, minutos de cardio, entrenos o kilos en un ejercicio. Se van completando solas con lo que registras.</p></section>`;
    return `<div class="metas">${ms.map((m) => metaCard(m)).join('')}</div>
      <button class="btn ghost block" data-act="meta-new">${I.plus} Nuevo objetivo</button>`;
  }
  function ejerciciosConocidos() {
    const set = new Set();
    st.workouts.forEach((w) => (w.ejercicios || []).forEach((x) => set.add(x.n)));
    const r = rutinaOf(); if (r) Object.values(r.sesiones || {}).forEach((s) => (s.ej || []).forEach((x) => set.add(x.n)));
    (E.TODOS_EJERCICIOS || []).forEach((n) => set.add(n));
    return [...set];
  }
  function metaSheet() {
    const S = st.meta, d = S.d, def = metaDef(d.tipo);
    const tipos = META_T.filter((x) => x[1] === d.g);
    return `<div class="sheet-back" data-act="meta-close"></div>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Objetivo">
        <div class="sheet-grab"></div>
        <div class="sheet-head"><button type="button" class="iconbtn" data-act="meta-close" aria-label="Cerrar">${ICO.close}</button><h2>${S.id ? 'Editar objetivo' : 'Nuevo objetivo'}</h2>${S.id ? `<button type="button" class="iconbtn" data-act="meta-del" aria-label="Borrar">${I.trash}</button>` : '<span style="width:36px"></span>'}</div>
        <div class="sheet-list form-grid">
          ${seg('meta-g', META_G.map((g) => [g, g]), d.g, 'Tipo de objetivo')}
          <div class="choices tight">${tipos.map((x) => `<button type="button" class="choice" data-act="meta-tipo" data-v="${x[0]}" aria-pressed="${d.tipo === x[0]}"><span class="t">${esc(x[2].replace('{v}', '…').replace('{ej}', 'un ejercicio'))}</span><span class="tick">${d.tipo === x[0] ? I.check : ''}</span></button>`).join('')}</div>
          ${d.tipo === 'fuerza_kg' ? `<label class="field"><span>Ejercicio</span><input class="input" data-mf="ej" list="meta-ej" value="${esc(d.ej || '')}" placeholder="Ej. Press de banca con barra" autocomplete="off"><datalist id="meta-ej">${ejerciciosConocidos().map((n) => `<option value="${esc(n)}">`).join('')}</datalist></label>` : ''}
          <label class="field"><span>Meta (${def[3]})</span><input class="input" data-mf="valor" inputmode="decimal" value="${esc(d.valor)}" placeholder="Ej. ${nf(def[5])}"></label>
          ${def[4] === 'reto' ? `<label class="field"><span>Fecha límite <span class="muted">(opcional)</span></span><input class="input" type="date" data-mf="hasta" value="${esc(d.hasta || '')}" min="${todayISO()}"></label>` : ''}
          ${def[4] === 'sem' ? '<p class="small muted">Cuenta de lunes a domingo con lo que registres en Entreno.</p>' : def[4] === 'mes' ? '<p class="small muted">Cuenta desde el día 1 de cada mes.</p>' : d.tipo === 'fuerza_kg' ? '<p class="small muted">Cuenta el mayor peso que levantes en una serie de ese ejercicio.</p>' : '<p class="small muted">Cuenta tu sesión más larga.</p>'}
          ${S.msg ? `<div class="msg" role="alert">${esc(S.msg)}</div>` : ''}
        </div>
        <div class="sheet-foot"><button class="btn block" data-act="meta-save">Guardar objetivo</button></div>
      </div>`;
  }
  async function metaSave() {
    const S = st.meta, d = S.d, def = metaDef(d.tipo), v = num(d.valor);
    const fail = (m) => { S.msg = m; render(); };
    const lim = { km: 20000, m: 100000, min: 10000, kg: 500, sesiones: 14, entrenos: 21 }[def[3]] || 100000;
    if (!(v > 0 && v <= lim)) return fail(`Escribe la meta en ${def[3]} (un número mayor que 0).`);
    if (d.tipo === 'fuerza_kg' && !String(d.ej || '').trim()) return fail('Elige el ejercicio.');
    const o = { id: S.id || nid('m'), tipo: d.tipo, valor: r1(v), creado: S.creado || todayISO() };
    if (d.tipo === 'fuerza_kg') o.ej = String(d.ej).trim().slice(0, 60);
    if (def[4] === 'reto' && d.hasta) o.hasta = d.hasta;
    const list = S.id ? metas().map((x) => (x.id === S.id ? o : x)) : [...metas(), o];
    st.meta = null;
    await saveProfile({ metas: list });
    render(); toast('Objetivo guardado');
  }

  function sheet() { return st.proWelcome ? proWelcomeSheet() : st.pro ? proSheet() : st.checkin ? checkinSheet() : st.food ? foodSheet() : st.fd ? fdView() : st.tl ? tlSheet() : st.meta ? metaSheet() : st.resumenMes ? resumenMesSheet() : st.rkGuia ? guiaRangoHTML(st.rkGuia) : AM.sheet(); }
  function view(tab) {
    if (tab === 'nutricion') return viewNutricion();
    if (tab === 'bici') return viewBici();
    if (tab === 'progreso') return viewProgreso();
    return '';
  }

  return { dueloDatos: AM.dueloDatos, pararPro, afterRender, tabs, tabActual, tieneBici, cargar, view, sheet, homeCards, rachaSemanalHTML, metaSemHTML, avisoMesHTML, wkBiciHTML, click, input, change, submit, viewObjetivos };
}
