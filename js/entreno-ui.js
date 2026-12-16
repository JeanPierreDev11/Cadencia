// Entreno: tarjeta de Inicio, pestaña Entreno (semana, historial, rutinas), asistente de rutinas,
// biblioteca de ejercicios, entrenamiento en directo y registro de bici, cardio y otros.
import { esc, num, nf, todayISO, fmtDate, lsSet, lsGet, toast, I } from './util.js';
import { errorText, reportarIA } from './data.js';
import { CICLISMO } from './config.js';
import { PAGOS_ACTIVOS, canUseProFeatures, betaProAvisoHTML } from './pro.js';
import * as E from './entreno.js';
import * as CAL from './calorias.js';
import { minutosSegHTML } from './onboarding.js';
import { analizarEntreno, diagnosticoCoach, reintentarCoach } from './coach.js';
import * as C3 from './cuerpo.js';
import { pautas } from './tecnica.js';
import { crearCompartir, PLANTILLAS, tarjetasPR } from './compartir.js';
import { datosRango, logrosPorGuardar, rangoCuerpo } from './rango.js';
import { coloresRango } from '../src/utils/strengthRanking.js';
import { nuevosLogros } from '../src/utils/achievements.js';
import * as ROT from './rotacion.js';
import * as AV from './avisos.js';
import { t as tt } from '../src/i18n/index.js';

export function crearEntreno(ctx) {
  const { st, root } = ctx;
  const render = () => ctx.render();
  const api = new Proxy({}, { get: (_, k) => ctx.api[k] }); // el acceso a datos se crea al arrancar
  const M = new Proxy({}, { get: (_, k) => ctx.M[k] });
  const currentKg = () => ctx.currentKg();
  const goalById = (id) => ctx.goalById(id);
  const esPro = () => canUseProFeatures(st.profile); // (97) acceso a funciones PRO: beta abierta o PRO real

const fmtDur = (m) => { m = Math.round(m || 0); if (m < 60) return `${m} min`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${r} min` : `${h} h`; };
const fmtClock = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60; return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; };
const RT = E.RTIPOS;
const WK_DE = { fuerza: 'gym', bici: 'bici', cardio: 'cardio', otro: 'otro' }; // tipo de rutina → tipo de entreno registrado
const clone = (o) => JSON.parse(JSON.stringify(o));
const kgTxt = (v) => nf(Math.round(v * 10) / 10);
// Las series de calentamiento (w) van delante: «Anterior» y la sugerencia se leen por posición entre las series de trabajo.
const idxTrabajo = (ex, j) => ex.s.slice(0, j).filter((q) => !q.w).length;
const ultimaSerie = (ex, j) => ex.s.findLastIndex((q) => !q.w) === j;
// Recomendaciones de carga en el entreno (Perfil → Preferencias; activadas salvo que se apaguen).
const recsOn = () => !(st.profile && st.profile.recsCarga === false);
// Historial del ejercicio (últimas sesiones y peso récord), calculado una vez por ejercicio y lista de entrenos.
const memoEj = new WeakMap();
function histEj(ex) {
  const pl = !!ex.uni || cargaLive(ex) === 'por_lado', m = memoEj.get(ex);
  if (m && m.pl === pl && m.ws === st.workouts) return m;
  const r = { pl, ws: st.workouts, rec: E.pesoRecord(st.workouts, ex.n, pl), listo: E.listoParaSubir(E.sesionesEj(st.workouts, ex.n, 5), E.rangoReps(ex.n, ex.objReps)) };
  memoEj.set(ex, r); return r;
}
// Sugerencia Pro: la referencia es la última sesión tal cual; solo si el historial dice que está listo para subir (y no es la última
// serie) se propone el peso siguiente, en amarillo.
const sugSerie = (ex, j) => {
  if (!esPro() || (st.live && st.live.edit) || ex.s[j].w || !recsOn() || ultimaSerie(ex, j)) return null;
  const p = ex.prev[idxTrabajo(ex, j)], kg = p && Number(p.kg), rg = E.rangoReps(ex.n, ex.objReps);
  if (!(kg > 0) || !rg || !histEj(ex).listo) return null;
  return { kg: Math.round((kg + E.pasoCarga(ex.n, cargaLive(ex))) * 100) / 100, reps: rg.desde };
};
// Kilos de una serie (en unilateral, el lado más cargado).
const kgComa = (v) => String(v).replace('.', ',');
const kgSerie = (ex, s) => Math.max(0, ...E.ladosSerie(s, num).slice(0, ex.uni ? 2 : 1).map((l) => l.kg || 0));
// ¿Serie hecha que bate el peso récord de antes de hoy? Solo la primera que lo supera (las siguientes con el mismo peso, no).
function esRecord(ex, j) {
  const s = ex.s[j];
  if (!s || !s.done || s.w || (st.live && st.live.edit) || ex.tipo === 'cardio') return false;
  const rec = histEj(ex).rec, kg = kgSerie(ex, s);
  return rec > 0 && kg > rec && ex.s.slice(0, j).every((q) => !q.done || q.w || kgSerie(ex, q) < kg);
}
// Límite gratuito: 3 rutinas y 3 ejercicios propios. Sin Pro, al llegar a 3 se avisa en lugar de crear.
const LIM_FREE = 3;
const sobreLimite = (tipo) => !esPro() && (tipo === 'rutinas' ? rutinasList().length : ((st.profile && st.profile.ejPropios) || []).length) >= LIM_FREE;
function avisoLimite(tipo) { st.limite = { tipo }; render(); }
const abrirSuscripcion = () => { st.limite = null; st.pf = { v: 'suscripcion', f: {}, busy: false }; render(); };
// 1RM estimado (Brzycki) del ejercicio con lo que lleva escrito; vacío si no hay serie válida.
// Carga con la que se apunta el peso de un ejercicio en vivo: la elegida; si no, la que usó la última vez (perfil `cargaEj`) o la de por defecto (dos mancuernas → por lado; resto → total).
const cargaGuardada = (n) => { const c = ((st.profile && st.profile.cargaEj) || {})[E.claveEj(n)]; return c === 'por_lado' || c === 'total' ? c : E.cargaDefecto(n); };
const cargaLive = (e) => (e.carga === 'por_lado' || e.carga === 'total' ? e.carga : cargaGuardada(e.n));
// (82) Tipo de serie: normal · warmup (W: es `s.w`, fuera de récords y volumen) · dropset (D) · failure (F, RIR 0). Sin `setType` (datos antiguos) se deduce de w/dropset.
const TIPOS_SERIE = { normal: '', warmup: 'W', dropset: 'D', failure: 'F' };
const TIPO_NOMBRE = { normal: 'Serie normal', warmup: 'Calentamiento', dropset: 'Serie descendente', failure: 'Serie al fallo' };
const tipoSerie = (s) => (s && Object.prototype.hasOwnProperty.call(TIPOS_SERIE, s.setType) ? s.setType : s && s.w ? 'warmup' : s && (s.dropset || s.isDropSet) ? 'dropset' : 'normal');
// Nota fija y descanso por ejercicio (70): mapas del perfil `notasEj` {clave: texto} y `descansoEj` {clave: segundos; 0 = desactivado}, con clave E.claveEj(nombre).
const NOTA_MAX = 180;
const DESC_OPC = [0, 60, 90, 120, 150, 180, 240, 300];
const notaDe = (n) => { const v = ((st.profile && st.profile.notasEj) || {})[E.claveEj(n)]; return typeof v === 'string' ? v : ''; };
const descansoDe = (n) => { const v = ((st.profile && st.profile.descansoEj) || {})[E.claveEj(n)]; return typeof v === 'number' && v >= 0 && v <= 600 ? v : null; }; // null = sin elegir
const descTxt = (sec) => (!sec ? 'Off' : sec < 120 ? `${sec} s` : mmss(sec));
// Guarda el mapa completo (v null = quitar la clave). Va con `saveProfileMapa` para que Firestore borre las claves quitadas.
function guardarMapaEj(campo, k, v) {
  const m = { ...((st.profile && st.profile[campo]) || {}) };
  if (v == null) delete m[k]; else m[k] = v;
  st.profile = { ...st.profile, [campo]: m };
  if (st.user) Promise.resolve(api.saveProfileMapa(st.user.uid, campo, m)).catch(() => toast('No se pudo guardar. Revisa la conexión e inténtalo de nuevo.'));
}
// Guarda la nota del campo en edición (sin render: lo hace quien llama). Nunca al editar un entreno pasado.
function notaGuardar(el) {
  const L = st.live, e = L && L.ex[Number(el.dataset.nota)];
  st.notaEd = null; st.notaBorr = null;
  if (!e || L.edit) return;
  const txt = el.value.replace(/\s+/g, ' ').trim().slice(0, NOTA_MAX);
  if (txt !== notaDe(e.n)) guardarMapaEj('notasEj', E.claveEj(e.n), txt || null);
}
// 1RM con un decimal solo si lo tiene (coma española): 102,5 · 100. Mismo formato en el entreno en vivo y en Récords.
const ormTxt = (v) => { const r = Math.round(v * 10) / 10; return nf(r, Number.isInteger(r) ? 0 : 1); };
const ormHTML = (ex) => { const v = E.mejor1RM(ex.s, num, ex.uni); return v == null ? '' : `${I.crown} 1RM estimado: ${ormTxt(v)} kg`; };
// Calculadora de discos (st.discos = { i, n, total (texto), barra, nota }). Los discos que tienes se guardan en el dispositivo y en el perfil (`availablePlates`).
const DISC_TODOS = [25, 20, 15, 10, 5, 2.5, 1.25], DISC_BARRAS = [20, 15, 10, 0], DISC_CLAVE = 'cadencia-discos';
const discKg = (v) => String(v).replace('.', ',');
// Sin configurar: ninguno (el usuario marca los de su gimnasio). Manda el perfil (vale en todos sus dispositivos); si no, este dispositivo.
function discDisp() {
  const pf = st.profile && st.profile.availablePlates;
  if (Array.isArray(pf)) return DISC_TODOS.filter((d) => pf.map(Number).includes(d));
  try { const a = JSON.parse(lsGet(DISC_CLAVE) || 'null'); if (Array.isArray(a)) return DISC_TODOS.filter((d) => a.map(Number).includes(d)); } catch (e) { /* valor roto: ninguno */ }
  return [];
}
function discGuardar(lista) {
  lsSet(DISC_CLAVE, JSON.stringify(lista));
  st.profile = { ...st.profile, availablePlates: lista };
  if (st.user) Promise.resolve(api.saveProfile(st.user.uid, { availablePlates: lista })).catch(() => toast('No se pudo guardar. Revisa la conexión e inténtalo de nuevo.'));
}
function discosResHTML() {
  const D = st.discos, total = num(D.total), disp = discDisp();
  if (!disp.length) return `<p class="disc-msg" role="status">Selecciona abajo los discos disponibles en tu gimnasio</p>`;
  if (!(total >= 0) || total > 600) return `<p class="disc-msg" role="status">Escribe un peso total entre 0 y 600 kg.</p>`;
  const r = E.calcularDiscos(total, D.barra, disp), K = 25;
  const barraTxt = `la barra (${discKg(D.barra)} kg)`;
  if (r.menorQueBarra) return `<p class="disc-msg" role="status">${discKg(total)} kg es menos que la barra de ${discKg(D.barra)} kg. Elige otra barra o usa solo la barra.</p>`;
  const placas = r.porLado.flatMap((d) => Array.from({ length: d.n }, () => d.kg));
  const vis = `<div class="disc-vis" aria-hidden="true"><span class="disc-manga"></span><span class="disc-tope"></span>${placas.map((kg) => `<span class="disc-p ${kg < 10 ? 'fino' : ''}" style="--h:${Math.round(38 + 62 * Math.min(1, kg / K))}%"><i>${discKg(kg)}</i></span>`).join('')}<span class="disc-fin"></span></div>`;
  const lado = r.porLado.length ? `Por lado: ${r.porLado.map((d) => `${d.n} × ${discKg(d.kg)} kg`).join(' · ')}` : (D.barra ? 'Solo la barra, sin discos.' : 'Sin discos.');
  const exacto = Math.abs(r.diferencia) < 0.001;
  const est = exacto ? (D.barra ? `Peso exacto con ${barraTxt}.` : 'Peso exacto sin barra.')
    : `No sale exacto con tus discos. Lo más cercano: <b class="num">${discKg(r.pesoReal)} kg</b> (${r.diferencia > 0 ? '+' : '−'}${discKg(Math.abs(r.diferencia))} kg).`;
  return `${vis}
    <p class="disc-lado"><b>${esc(lado)}</b></p>
    <p class="disc-real"><span class="num">${discKg(r.pesoReal)}</span> kg <span class="small muted">en total</span></p>
    <p class="disc-msg ${exacto ? 'ok' : ''}" role="status">${est}</p>`;
}
function discosSheetHTML() {
  const D = st.discos, disp = discDisp();
  const chip = (attr, on, txt, aria) => `<button type="button" class="disc-chip ${on ? 'on' : ''}" ${attr} aria-pressed="${on}" aria-label="${aria}">${txt}</button>`;
  return `<div class="sheet-back" data-act="disc-close"></div>
    <div class="sheet short disc-sheet" role="dialog" aria-modal="true" aria-label="Calculadora de discos">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:44px"></span><h2>Discos</h2><button type="button" class="iconbtn" data-act="disc-close" aria-label="Cerrar">${I.close}</button></div>
      <div class="sheet-list disc-body">
        ${D.n ? `<p class="small muted disc-ej">${esc(D.n)}${D.nota ? ` · ${esc(D.nota)}` : ''}</p>` : ''}
        <label class="disc-lbl" for="disc-total">Peso total (kg)</label>
        <div class="disc-peso">
          <button type="button" class="disc-step" data-act="disc-step" data-v="-2.5" aria-label="Restar 2,5 kg">-2,5</button>
          <input class="input num" id="disc-total" data-disc-total inputmode="decimal" value="${esc(D.total)}" placeholder="Ej. 80" autocomplete="off">
          <button type="button" class="disc-step" data-act="disc-step" data-v="2.5" aria-label="Sumar 2,5 kg">+2,5</button>
        </div>
        <div class="disc-res" id="disc-res">${discosResHTML()}</div>
        <p class="disc-lbl">Barra</p>
        <div class="disc-chips c4" role="group" aria-label="Peso de la barra">${DISC_BARRAS.map((b) => chip(`data-act="disc-barra" data-v="${b}"`, D.barra === b, `${discKg(b)} kg`, b ? `Barra de ${discKg(b)} kg` : 'Sin barra (máquina)')).join('')}</div>
        <p class="disc-lbl">Discos que tienes</p>
        <div class="disc-chips c7" role="group" aria-label="Discos disponibles">${DISC_TODOS.map((d) => chip(`data-act="disc-disp" data-v="${d}"`, disp.includes(d), discKg(d), `Discos de ${discKg(d)} kg${disp.includes(d) ? ', disponibles' : ', no disponibles'}`)).join('')}</div>
      </div>
      <div class="sheet-foot"><button type="button" class="btn block" data-act="disc-close">Listo</button></div>
    </div>`;
}
// Repinta solo el resultado y el estado de los botones: la hoja y su zona con scroll no se tocan (así no salta arriba).
function discosPintar() {
  const D = st.discos; if (!D) return;
  const cuerpo = document.querySelector('.disc-body'), y = cuerpo ? cuerpo.scrollTop : 0, disp = discDisp();
  const el = document.getElementById('disc-res'); if (el) el.innerHTML = discosResHTML();
  document.querySelectorAll('.disc-chip[data-act="disc-barra"]').forEach((b) => { const on = Number(b.dataset.v) === D.barra; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  document.querySelectorAll('.disc-chip[data-act="disc-disp"]').forEach((b) => { const d = Number(b.dataset.v), on = disp.includes(d); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `Discos de ${discKg(d)} kg${on ? ', disponibles' : ', no disponibles'}`); });
  if (cuerpo) cuerpo.scrollTop = y;
}
const rutinaOf = () => { const r = st.profile && st.profile.rutina; return r && Array.isArray(r.dias) && r.dias.length && r.sesiones ? r : null; };
// Todas tus rutinas guardadas; la activa es la que usa la semana, Inicio y el entrenamiento en directo.
function rutinasList() {
  const p = st.profile || {}, a = rutinaOf();
  let list = Array.isArray(p.rutinas) ? p.rutinas.filter((x) => x && x.id && Array.isArray(x.dias)) : [];
  if (a) {
    if (!a.id) { a.id = 'r1'; a.nombre = a.nombre || 'Mi rutina'; }
    list = list.some((x) => x.id === a.id) ? list.map((x) => (x.id === a.id ? a : x)) : [a, ...list];
  }
  return list;
}
const nidR = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
// Ciclo semanal (perfil `rotation`, ver rotacion.js): qué rutina toca esta semana y, si no es la activa, la pone como `rutina`.
const rotacion = () => (st.profile && st.profile.rotation) || null;
const cicloInfo = () => ROT.getActiveRoutineFromRotation(rotacion(), rutinasList());
const CICLO_MAX = 4;
let rotPend = null;
async function aplicarRotacion() {
  if (!st.user || !st.profile || st.view !== 'main' || rotPend) return false;
  const c = cicloInfo(), act = rutinaOf();
  if (!c || (act && act.id === c.routine.id)) return false;
  const data = { rutina: c.routine };
  recalc(data);
  rotPend = api.saveProfile(st.user.uid, data);
  try { await rotPend; st.profile = { ...st.profile, ...data }; return true; } finally { rotPend = null; }
}
const rotarYPintar = () => aplicarRotacion().then((c) => { if (c) render(); }).catch(() => { /* sin conexión: se reintenta al volver */ });
// (88) Rutina flexible: la rutina es una lista ordenada de sesiones (Día 1…N, ver E.sesionesOrden) que se hacen cualquier día.
// Solo HOY tiene sesión prevista (la siguiente al último entreno de la rutina) y nunca hay días «perdidos» en rojo.
// «Mover entreno» (perfil `salvavidas`) ya no se ofrece: con sesiones sin día fijo no hace falta; los datos antiguos se ignoran.
const ordenSes = (r) => E.sesionesOrden(r).filter((x) => CICLISMO || x.s.t !== 'bici');
const sigSesion = () => { const r = (rutinasList(), rutinaOf()); return r ? E.siguienteSesion(ordenSes(r), r.id || null, st.workouts) : null; };
const metaSem = () => E.metaSemanal(st.profile, rutinaOf());
const dayPlan = (iso) => { if (iso !== todayISO() || st.workouts.some((w) => w.fecha === iso)) return null; const x = sigSesion(); return x ? x.s : null; };
// Sesión de la rutina con la que se abre un entreno en vivo: { rid, d } (d = clave de la sesión en `sesiones`). Se guarda en el entreno (`ses`)
// para calcular la siguiente y, al guardar, ofrecer incorporar los ejercicios añadidos en vivo (rutNuevos).
function planRef() {
  const a = (rutinasList(), rutinaOf()), x = sigSesion();
  return a && x ? { rid: a.id || null, d: x.d } : null;
}
const moverInfo = () => null;
// Día elegido en la tira semanal (por defecto hoy; si es de otra semana, vuelve a hoy).
// Semana que se ve en «Semana» (lunes ISO): la actual o una anterior elegida con el selector (st.wkSem). Nunca una futura.
const semVista = () => { const cm = E.mondayOf(todayISO()), v = st.wkSem; return v && v < cm && E.mondayOf(v) === v ? v : cm; };
// Día elegido en la tira. En la semana actual, hoy por defecto; en una anterior, el último día con entreno (o el lunes).
const diaSel = () => {
  const t = todayISO(), m = semVista(), fin = E.addDays(m, 6), v = st.wkDia;
  if (v && v >= m && v <= fin) return v;
  if (m === E.mondayOf(t)) return t;
  const hechos = st.workouts.filter((w) => w.fecha >= m && w.fecha <= fin).map((w) => w.fecha).sort();
  return hechos.length ? hechos[hechos.length - 1] : m;
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const ICO_COACH = '<svg class="coach-ico" viewBox="0 0 24 24" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g stroke="var(--accent-text)"><path d="M12 4.5C10.5 3.2 8 3.4 6.8 5 5 5.2 3.8 6.8 4.2 8.6 3 9.6 2.9 11.6 4 12.8 3.4 14.6 4.4 16.4 6.2 16.8 6.8 18.4 8.6 19.4 10.2 18.8 10.9 19.4 11.5 19.5 12 19.5"/><path d="M12 4.5C13.5 3.2 16 3.4 17.2 5 19 5.2 20.2 6.8 19.8 8.6 21 9.6 21.1 11.6 20 12.8 20.6 14.6 19.6 16.4 17.8 16.8 17.2 18.4 15.4 19.4 13.8 18.8 13.1 19.4 12.5 19.5 12 19.5"/><path d="M12 4.5v15"/><path d="M12 9.5H9.5L8 8M12 14.5H9.5L8 13M12 8h2.5L16 9.5M12 12.5h3l1.5 1.5"/></g><g fill="var(--accent-text)" stroke="none"><circle cx="7.4" cy="7.4" r=".8"/><circle cx="7.4" cy="12.5" r=".8"/><circle cx="16.6" cy="10" r=".8"/><circle cx="17.1" cy="14.5" r=".8"/></g></svg>';
const tipoIcon = (t) => (t === 'bici' ? I.bike : t === 'cardio' ? I.heart : t === 'otro' ? I.ball : I.dumb);
const goalsKind = () => E.planKind(st.profile && st.profile.objetivos);
const sesDuracion = (s) => (s.t === 'fuerza' ? `${(s.ej || []).length} ejercicios` : fmtDur(s.min));
const sesResumen = (s) => {
  if (s.t === 'fuerza' && s.ej && s.ej.length) { const n = s.ej.map((e) => e.n); return n.length > 2 ? `${n.slice(0, 2).join(', ')} y ${n.length - 2} más` : n.join(' y '); }
  if (s.guia) return `${s.guia.maq} · ${s.guia.items.map((q) => q.v).join(' · ')}`;
  if ((s.t === 'bici' || s.t === 'cardio') && s.ses) { const x = E.sesionPorId(s.ses); return x ? x.d : ''; }
  return s.det || '';
};
// Pauta de cardio de la rutina: máquina, 3 datos (tiempo, velocidad, pendiente/resistencia…) y el porqué. Se sanea al guardar.
const guiaLimpia = (g) => {
  if (!g || typeof g !== 'object') return null;
  const t = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  const items = (Array.isArray(g.items) ? g.items : []).map((q) => ({ k: t(q && q.k, 24), v: t(q && q.v, 40) })).filter((q) => q.k && q.v).slice(0, 5);
  return t(g.maq, 40) && items.length ? { maq: t(g.maq, 40), items, por: t(g.por, 200) } : null;
};
const guiaHTML = (g, cls = '') => (g ? `<div class="cguia ${cls}"><b class="cguia-t">${I.heart}<span>${esc(g.maq)}</span></b>
  <ul class="cguia-ch">${g.items.map((q) => `<li><span>${esc(q.k)}</span><b>${esc(q.v)}</b></li>`).join('')}</ul>
  ${g.por ? `<p class="small muted cguia-p">${esc(g.por)}</p>` : ''}</div>` : '');
const EQ_ICO = {
  barra: '<path d="M2 12h20M5 8v8M8 6v12M16 6v12M19 8v8"/>',
  mancuernas: '<path d="M4 10v4M7 7v10M17 7v10M20 10v4M7 12h10"/>',
  maquina: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M5 9h14M12 9v7M9 16h6"/>',
  polea: '<path d="M5 3h14M12 3v3"/><circle cx="12" cy="8.5" r="2.5"/><path d="M12 11v6M9 20h6M12 17v3"/>',
  multipower: '<path d="M5 3v18M19 3v18M5 10h14M3 21h4M17 21h4"/>',
  kettlebell: '<circle cx="12" cy="14.5" r="6"/><path d="M8.5 9.5a3.5 3.5 0 0 1 7 0"/>',
  banda: '<path d="M4 17c4-9 12-9 16 0"/><path d="M4 12c4-7 12-7 16 0"/>',
  corporal: '<circle cx="12" cy="4.5" r="2"/><path d="M12 7v7M7 10l5-1.5 5 1.5M8.5 21l3.5-7 3.5 7"/>',
};
const eqIcon = (eq) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${EQ_ICO[eq] || EQ_ICO.corporal}</svg>`;

/* ---------- tarjeta en Inicio ---------- */
// Racha: días entrenados seguidos (los descansos programados no la rompen). Color según días: 0 gris, 1-3 amarillo, 4-6 naranja, 7+ rojo «On Fire».
function rachaActual() {
  return E.streakDays(st.workouts, todayISO(), undefined, E.huecoDeMeta(metaSem())); // (88) la meta semanal decide cuántos descansos seguidos aguanta la racha
}
function fuegoHTML(n, grande = false) {
  const nivel = n >= 7 ? 'fire' : n >= 4 ? 'hot' : n >= 1 ? 'on' : 'off';
  const fill = { off: '#333333', on: '#F2C116', hot: '#FF6A00', fire: 'url(#fg-fire)' }[nivel];
  const svg = `<svg viewBox="0 0 48 60" aria-hidden="true" focusable="false"><defs><linearGradient id="fg-fire" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC21A"/><stop offset=".45" stop-color="#FF5A1F"/><stop offset="1" stop-color="#E0161B"/></linearGradient></defs><path fill="${fill}" d="M24 1c2 13 17 19 17 36 0 12-7 22-17 22S7 49 7 37c0-8 4-13 8-19 1 6 4 8 6 8 0-8-2-17 3-25z"/></svg>`;
  return `<span class="flame ${nivel} ${grande ? 'lg' : ''}" role="img" aria-label="Racha de ${n} ${n === 1 ? 'día' : 'días'}">${svg}<b class="num">${n}</b></span>`;
}

function homeTraining() {
  const r = rutinaOf();
  const tarjeta = (titulo, l1, l2) => `<section class="card tap" data-act="tab" data-v="entreno" role="button" tabindex="0" aria-label="${esc(titulo)}: abrir Entreno">
    <h2>${esc(titulo)}</h2>${l1 ? `<p>${esc(l1)}</p>` : ''}${l2 ? `<p class="small muted">${esc(l2)}</p>` : ''}</section>`;
  if (!r) return tarjeta('Entreno de hoy', 'Añade tu rutina y la app te dirá qué toca cada día.', '');
  const today = todayISO(), stt = E.weekStats(st.workouts, E.mondayOf(today));
  const dp = dayPlan(today), doneToday = st.workouts.some((w) => w.fecha === today);
  const x = sigSesion(), l1 = doneToday ? 'Hoy ya has entrenado. Buen trabajo.' : dp ? sesDuracion(dp) : '';
  return tarjeta(x ? `${tt('sem.siguiente.titulo')}: ${tt('sem.dia', { n: x.i + 1 })} · ${x.s.nombre || RT[x.s.t]}` : 'Tu rutina', l1, `Esta semana: ${stt.n} de ${metaSem()} sesiones · ${fmtDur(stt.min)}`);
}

/* ---------- pestaña Entreno ---------- */
function viewEntreno() {
  if (!rutinaOf()) {
    const hist = st.workouts.length ? `<div class="hello-ico"><button type="button" class="iconbtn hist-btn" data-act="wk-hist" aria-label="Historial de entrenos">${I.clock}</button>${ctx.gearHTML()}</div>` : ''; // sin rutina también se puede ver y borrar lo guardado
    return `<header class="hello${hist ? ' hello-gear' : ''}">${ctx.avatarHTML()}<div><h1>Entreno</h1></div>${hist}</header>${ctx.stravaBtn ? ctx.stravaBtn() : ''}<div class="wk-empty"><button type="button" class="addbig" data-act="rw-start"><span class="addbig-c">${I.plusBig}</span><span>Añadir rutina</span></button><button type="button" class="btn ghost" data-act="rut-imp">Importar rutina con un código</button></div>`;
  }
  const sub = ['semana', 'rutina', 'objetivos', 'records'].includes(st.wkTab) ? st.wkTab : 'semana';
  const mon = sub === 'semana' ? semVista() : E.mondayOf(todayISO()), sun = E.addDays(mon, 6);
  const body = sub === 'rutina' ? wkRutina() : sub === 'objetivos' ? M.viewObjetivos() : sub === 'records' ? wkRecords() : wkSemana();
  // Reloj (historial) y engranaje comparten contenedor flex: misma línea y mismo hueco.
  return `<header class="hello hello-gear">${ctx.avatarHTML()}<div><h1>Entreno</h1><p>Semana del ${esc(fmtDate(mon))} al ${esc(fmtDate(sun))}</p></div>
      <div class="hello-ico"><button type="button" class="iconbtn hist-btn" data-act="wk-hist" aria-label="Historial de entrenos">${I.clock}</button>${ctx.gearHTML()}</div></header>
    ${ctx.stravaBtn ? ctx.stravaBtn() : ''}
    <div class="seg four" role="group" aria-label="Secciones de entreno">
      ${[['semana', 'Semana'], ['rutina', 'Rutinas'], ['objetivos', 'Objetivos'], ['records', 'Récords']].map(([v, t]) => `<button type="button" data-act="wktab" data-v="${v}" aria-pressed="${sub === v}">${t}</button>`).join('')}
    </div>
    ${body}`;
}

function barsChart(series) {
  const W = 340, H = 140, P = { l: 4, r: 4, t: 18, b: 22 };
  const max = Math.max(60, ...series.map((s) => s.min));
  const bw = (W - P.l - P.r) / series.length;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Horas de entreno por semana">
    <line class="gl" x1="${P.l}" x2="${W - P.r}" y1="${H - P.b}" y2="${H - P.b}"/>
    ${series.map((s, i) => {
      const h = Math.max((s.min / max) * (H - P.t - P.b), s.min ? 3 : 0), x = P.l + i * bw + bw * 0.16, w = bw * 0.68, y = H - P.b - h;
      return `<rect class="bar ${i === series.length - 1 ? 'cur' : ''}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="4"/>
        ${s.min ? `<text x="${(x + w / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}">${nf(s.min / 60, 1)}</text>` : ''}
        <text x="${(x + w / 2).toFixed(1)}" y="${H - 6}">${esc(fmtDate(s.lunes))}</text>`;
    }).join('')}
  </svg>`;
}

// Selector de semanas: mismo formato que el de días de Nutrición (flechas + etiqueta que abre el calendario).
function semNavHTML(mon, curMon) {
  const sun = E.addDays(mon, 6), corto = (d) => fmtDate(d, { day: 'numeric', month: 'short' });
  const label = mon === curMon ? 'Esta semana' : mon === E.addDays(curMon, -7) ? 'Semana pasada' : `${corto(mon)} – ${corto(sun)}`;
  return `<div class="daynav nd-nav wk-nav">
      <button type="button" class="iconbtn" data-act="wk-sem" data-v="-1" aria-label="Semana anterior">${I.back}</button>
      <label class="daypick"><b>${esc(label)}</b><input type="date" data-wksem value="${esc(mon === curMon ? todayISO() : mon)}" max="${todayISO()}" aria-label="Elegir semana"></label>
      <button type="button" class="iconbtn flip" data-act="wk-sem" data-v="1" aria-label="Semana siguiente" ${mon >= curMon ? 'disabled' : ''}>${I.back}</button>
    </div>`;
}
function wkSemana() {
  const today = todayISO(), curMon = E.mondayOf(today), mon = semVista(), pasada = mon !== curMon, ws = st.workouts, r = rutinaOf();
  const stt = E.weekStats(ws, mon), sel = diaSel();
  // Tocar un día solo lo selecciona (métricas y plan de ese día abajo); registrar se hace con el botón de la tarjeta del día.
  const cells = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const date = E.addDays(mon, i), did = ws.some((w) => w.fecha === date), dp = dayPlan(date);
    const state = did ? 'done' : dp ? 'plan' : 'rest'; // (88) sin días «perdidos»: la rutina no tiene días fijos
    const label = `${E.DIAS_LARGO[i]}: ${did ? 'entrenado' : dp ? dp.nombre + ', siguiente sesión' : 'sin entreno'}`;
    return `<button type="button" class="dc ${state} ${date === today ? 'now' : ''}" data-act="wk-dia" data-date="${date}" aria-pressed="${date === sel}" aria-label="${esc(label)}"><span>${E.DIAS[i]}</span><i>${did ? I.check : dp ? tipoIcon(dp.t) : ''}</i></button>`;
  }).join('');

  // Si tu rutina no tiene bici y sí fuerza, el panel habla de series y kilos movidos en lugar de sesiones y distancia.
  const soloFuerza = (!CICLISMO || r.dias.every((d) => r.sesiones[d].t !== 'bici')) && r.dias.some((d) => r.sesiones[d].t === 'fuerza');
  const streak = rachaActual(), hoy = E.dayStats(ws, sel);
  // Semana anterior: las métricas son las de TODA la semana (tiempo, series, volumen y días completados).
  if (pasada) {
    const dias = new Set(ws.filter((w) => w.fecha >= mon && w.fecha <= E.addDays(mon, 6)).map((w) => w.fecha)).size;
    return `${semNavHTML(mon, curMon)}
    <section class="card"><h2>Semana del ${esc(fmtDate(mon, { day: 'numeric', month: 'short' }))}</h2><div class="weekstrip">${cells}</div></section>
    ${diaHTML(sel, today)}
    <div class="stats" aria-label="Resumen de la semana">
      <section class="stat"><span class="label">Tiempo</span><span class="val num nowrap">${fmtDur(stt.min).replace(' min', '')}${stt.min % 60 ? '<em>min</em>' : ''}</span></section>
      ${soloFuerza ? `<section class="stat"><span class="label">Series</span><span class="val num">${nf(stt.sets)}</span></section>`
        : `<section class="stat"><span class="label">${CICLISMO ? 'Distancia en bici' : 'Distancia'}</span><span class="val num">${nf(stt.km, 1)}<em>km</em></span></section>`}
      <section class="stat"><span class="label">Volumen total</span><span class="val num">${nf(stt.vol)}<em>kg</em></span></section>
      <section class="stat"><span class="label">Días completados</span><span class="val num">${dias}<em>de ${metaSem()}</em></span></section>
    </div>
    <section class="card"><h2>Horas por semana</h2>${barsChart(E.weeksSeries(ws, mon, 8))}</section>`;
  }
  const caja2 = soloFuerza
    ? `<section class="stat"><span class="label">Series</span><span class="val num">${nf(hoy.sets)}</span></section>`
    : `<section class="stat"><span class="label">Sesiones</span><span class="val num">${stt.n}<em>de ${metaSem()}</em></span></section>`;
  const caja3 = soloFuerza
    ? `<section class="stat"><span class="label">Volumen total</span><span class="val num">${nf(hoy.vol)}<em>kg</em></span></section>`
    : `<section class="stat"><span class="label">${CICLISMO ? 'Distancia en bici' : 'Distancia'}</span><span class="val num">${nf(stt.km, 1)}<em>km</em></span>${stt.elev ? `<span class="hint">+${nf(stt.elev)} m de desnivel</span>` : ''}</section>`;
  const ci = cicloInfo();
  const cicloTop = ci ? `<div class="ciclo-top"><span class="ciclo-badge">Semana ${ci.weekIndex + 1} de ${ci.totalWeeks} · Ciclo</span><button type="button" class="ciclo-swap" data-act="ciclo-swap" aria-label="Pasar a la semana ${(ci.weekIndex + 1) % ci.totalWeeks + 1} del ciclo esta semana">⇄</button></div>` : '';
  return `${semNavHTML(mon, curMon)}
    <section class="card">${cicloTop}<h2>${ci ? esc(ci.routine.nombre || 'Rutina') : 'Tu semana'}</h2><div class="weekstrip">${cells}</div></section>
    ${diaHTML(sel, today)}
    <div class="stats" aria-label="Métricas del ${esc(sel === today ? 'día de hoy' : fmtDate(sel, { weekday: 'long', day: 'numeric' }))}">
      <section class="stat"><span class="label">Tiempo</span><span class="val num nowrap">${fmtDur(hoy.min).replace(' min', '')}${hoy.min % 60 ? '<em>min</em>' : ''}</span></section>
      ${caja2}
      ${caja3}
      <section class="stat"><span class="label">Calorías</span><span class="val num">${nf(hoy.kcal)}<em>kcal</em></span><span class="hint">Estimadas según tu peso</span></section>
    </div>
    <section class="card racha-card"><h2>Racha</h2>${fuegoHTML(streak, true)}
      <p class="small muted">Los descansos no la rompen. Vuelve a 0 si faltas a un día con entreno.</p></section>
    ${volMusculoHTML()}
    <section class="card"><h2>Horas por semana</h2>${barsChart(E.weeksSeries(ws, mon, 8))}</section>`;
}

// (77) Series efectivas por músculo: «Esta semana» o «Últimos 7 días», cada una frente al periodo anterior.
// Las marcas en 10 y 20 series son solo una referencia: sin colores de alerta.
function volMusculoHTML() {
  const modo = st.volModo === '7d' ? '7d' : 'semana';
  const filas = E.seriesSemanalesPorMusculo(st.workouts, todayISO(), modo);
  const max = Math.max(22, ...filas.map((f) => f.series)), pct = (v) => `${Math.round((v / max) * 1000) / 10}%`;
  const antes = modo === '7d' ? 'los 7 días anteriores' : 'la semana anterior';
  const fila = (f) => {
    const d = f.delta, txt = d > 0 ? `+${ormTxt(d)}` : d < 0 ? `−${ormTxt(-d)}` : '=';
    const voz = d ? `${ormTxt(Math.abs(d))} ${d > 0 ? 'más' : 'menos'} que ${antes}` : `igual que ${antes}`;
    return `<li class="vol-row"><span class="vol-n">${esc(f.etiqueta)}</span>
      <span class="vol-bar" aria-hidden="true"><i style="width:${pct(f.series)}"></i><s style="left:${pct(10)}"></s><s style="left:${pct(20)}"></s></span>
      <b class="vol-v num">${ormTxt(f.series)} ${f.series === 1 ? 'serie' : 'series'}</b><span class="vol-d num" aria-label="${voz}">${txt}</span></li>`;
  };
  return `<section class="card vol-card"><h2>Series por músculo</h2>
    <div class="opc-fila" role="group" aria-label="Periodo de las series">
      ${[['semana', 'Esta semana'], ['7d', 'Últimos 7 días']].map(([v, t]) => `<button type="button" data-act="vol-modo" data-v="${v}" aria-pressed="${modo === v}">${t}</button>`).join('')}
    </div>
    ${filas.length ? `<ul class="vol-list">${filas.map(fila).join('')}</ul>
    <p class="small muted">Músculo principal: 1 serie. Secundario: 0,5. Sin calentamiento. Las marcas señalan 10 y 20 series. El cambio compara con ${antes}${modo === 'semana' ? ' completa' : ''}.</p>`
    : `<p class="small muted">Sin series de fuerza en ${modo === '7d' ? 'los últimos 14 días' : 'esta semana ni en la anterior'}.</p>`}
  </section>`;
}

// (77) Hoja de progresión de un ejercicio: st.progEj = { n, m: métrica, r: rango, i: punto elegido }.
const PROG_MET = [['orm1', '1RM est.'], ['peso', 'Peso máx.'], ['volumen', 'Volumen']];
const PROG_RANGOS = [['1m', '1M'], ['3m', '3M'], ['6m', '6M'], ['todo', 'Todo']];
const PG = { W: 340, H: 180, l: 40, r: 10, t: 12, b: 24 };
function progAbrir(n) {
  const p = E.progresionEjercicio(st.workouts, n);
  st.exView = null;
  st.progEj = { n, m: p.conDatos[0] || 'orm1', r: 'todo', i: null, t: 'resumen' };
  render();
}
function progDatos() {
  const P = st.progEj, p = E.progresionEjercicio(st.workouts, P.n, P.r, { hoy: todayISO(), metrica: P.m });
  const campo = E.METRICAS_PROG[P.m], pts = p.puntos.filter((x) => x[campo] > 0);
  const i = P.i == null || P.i >= pts.length ? pts.length - 1 : P.i;
  return { P, p, campo, pts, i };
}
const progFecha = (f) => fmtDate(f, { day: 'numeric', month: 'short', year: 'numeric' });
function progKg(v, p, m, uniPto) {
  if (v == null) return '–';
  const lado = m !== 'volumen' && p.porLado && !p.cargaMixta ? (uniPto ? ' por lado' : ' c/u') : '';
  return `${m === 'volumen' ? nf(Math.round(v)) : ormTxt(v)} kg${lado}`;
}
// Posición de cada punto: x proporcional a la fecha, y con un margen sobre el mínimo y el máximo.
function progEscala(pts, campo) {
  const dia = (f) => Date.parse(f) / 86400000, d0 = dia(pts[0].fecha), dd = dia(pts[pts.length - 1].fecha) - d0;
  const vs = pts.map((x) => x[campo]), lo0 = Math.min(...vs), hi0 = Math.max(...vs), m = (hi0 - lo0) * 0.15 || Math.max(1, hi0 * 0.1);
  const lo = Math.max(0, lo0 - m), hi = hi0 + m;
  const x = (p, i) => PG.l + (dd ? (dia(p.fecha) - d0) / dd : i / (pts.length - 1)) * (PG.W - PG.l - PG.r);
  const y = (v) => PG.t + (1 - (v - lo) / (hi - lo)) * (PG.H - PG.t - PG.b);
  return { lo, hi, y, xy: pts.map((p, i) => [x(p, i), y(p[campo])]) };
}
function progDetalleHTML({ P, p, campo, pts, i }) {
  const x = pts[i];
  return `<b>${esc(progFecha(x.fecha))}</b><span class="num">${PROG_MET.find(([m]) => m === P.m)[1]}: ${progKg(x[campo], p, P.m, x.uni)}</span><span class="num">${esc(x.detalleSeries)}</span>`;
}
function progGraficaHTML(d) {
  const { P, p, campo, pts, i } = d;
  const vacio = (t, s) => `<div class="prog-vacio"><b>${t}</b><span>${s}</span></div>`;
  if (!p.total) return vacio('Sin sesiones', 'Guarda un entreno con este ejercicio y aparecerá aquí.');
  if (!p.conDatos.includes(P.m)) return vacio('Sin datos para esta métrica', P.m === 'orm1' ? 'El 1RM estimado necesita una serie con kilos de 1 a 12 repeticiones.' : 'No has apuntado kilos en este ejercicio.');
  if (p.total === 1) return vacio('1 sesión registrada', 'Tras la 2.ª sesión aparecerá la curva.');
  if (pts.length < 2) return vacio(pts.length ? '1 sesión en este periodo' : 'Sin sesiones en este periodo', 'Elige un periodo más largo para ver la curva.');
  const E0 = progEscala(pts, campo), xy = E0.xy, base = PG.H - PG.b, f = (v) => v.toFixed(1);
  const linea = xy.map(([x, y], k) => `${k ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
  const rejilla = [E0.lo, (E0.lo + E0.hi) / 2, E0.hi].map((v) => `<line class="prog-gl" x1="${PG.l}" x2="${PG.W - PG.r}" y1="${f(E0.y(v))}" y2="${f(E0.y(v))}"/><text x="${PG.l - 6}" y="${f(E0.y(v) + 4)}" text-anchor="end">${nf(Math.round(v))}</text>`).join('');
  const r = pts.length > 30 ? 2 : 3.5;
  return `<div class="prog-graf" data-act="prog-punto" tabindex="0" role="group" aria-label="Curva de ${PROG_MET.find(([m]) => m === P.m)[1]}: toca un punto o usa las flechas">
      <svg class="prog-svg" viewBox="0 0 ${PG.W} ${PG.H}" aria-hidden="true">
        <defs><linearGradient id="prog-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-opacity=".2"/><stop offset="1" stop-opacity="0"/></linearGradient></defs>
        ${rejilla}<line class="prog-gl" x1="${PG.l}" x2="${PG.l}" y1="${PG.t}" y2="${base}"/>
        <path d="${linea}L${f(xy[xy.length - 1][0])} ${base}L${f(xy[0][0])} ${base}Z" fill="url(#prog-grad)"/>
        <line class="prog-guia" x1="${f(xy[i][0])}" x2="${f(xy[i][0])}" y1="${PG.t}" y2="${base}"/>
        <path class="prog-ln" d="${linea}"/>
        ${xy.map(([x, y], k) => `<circle class="prog-pt${k === i ? ' on' : ''}" data-r="${r}" cx="${f(x)}" cy="${f(y)}" r="${k === i ? 5.5 : r}"/>`).join('')}
        <text x="${PG.l}" y="${PG.H - 6}">${esc(pts[0].fechaCorta)}</text><text x="${PG.W - PG.r}" y="${PG.H - 6}" text-anchor="end">${esc(pts[pts.length - 1].fechaCorta)}</text>
      </svg></div>
    <div class="prog-det" aria-live="polite">${progDetalleHTML(d)}</div>`;
}
function progBodyHTML() {
  const d = progDatos(), { P, p } = d, R = p.resumen;
  const mejor = { orm1: R.mejorOrm1, peso: R.mejorPeso, volumen: R.mejorVolumen }[P.m];
  const signo = (v, t) => (v > 0 ? `+${t(v)}` : v < 0 ? `−${t(-v)}` : '=');
  const celda = (t, v, s = '') => `<div><span>${t}</span><b class="num">${v}</b>${s ? `<small class="num">${s}</small>` : ''}</div>`;
  const chips = (act, lista, activo, nombre) => `<div class="opc-fila" role="group" aria-label="${nombre}">${lista.map(([v, t]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${activo === v}">${t}</button>`).join('')}</div>`;
  const nota = p.cargaMixta ? 'Hay sesiones apuntadas por lado y otras con el peso total: compara con cuidado.'
    : p.porLado ? `Peso y 1RM son por lado${p.puntos.some((x) => x.uni) ? ' (el mayor de los dos)' : ''}. El volumen suma ambos lados.` : '';
  const pr = E.mejorMarca(st.workouts, P.n);
  return `${pr ? `<div class="pr-card"><span>Récord personal</span><b class="num">${esc(pr.serieTexto)}</b><small>${esc(progFecha(pr.fecha))}</small></div>` : ''}
    ${chips('prog-met', PROG_MET, P.m, 'Métrica')}
    ${chips('prog-rango', PROG_RANGOS, P.r, 'Periodo')}
    <div class="prog-stats">
      ${celda('Mejor marca', progKg(mejor || null, p, P.m, p.puntos.some((x) => x.uni)))}
      ${celda('Última sesión', progKg(R.ultimoValor, p, P.m, p.puntos.some((x) => x.uni)), R.ultimaFecha ? esc(progFecha(R.ultimaFecha)) : '')}
      ${celda('Progreso en el periodo', R.deltaAbs == null ? '–' : `${signo(R.deltaAbs, (v) => (P.m === 'volumen' ? nf(Math.round(v)) : ormTxt(v)))} kg`, R.deltaPct == null ? '' : `${signo(R.deltaPct, ormTxt)} %`)}
    </div>
    ${nota ? `<p class="small muted prog-nota">${nota}</p>` : ''}
    ${progGraficaHTML(d)}`;
}
function progSheetHTML() {
  if (!st.progEj) return '';
  const nombre = cap(st.progEj.n);
  return `<div class="sheet-back" data-act="prog-close"></div>
    <div class="sheet prog-sheet prog-full" role="dialog" aria-modal="true" aria-label="Progresión: ${esc(nombre)}">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><h2>${esc(nombre)}</h2>${E.mejorMarca(st.workouts, st.progEj.n) ? `<button type="button" class="iconbtn prog-share" data-act="pr-open" data-n="${esc(st.progEj.n)}" aria-label="Compartir récord de ${esc(nombre)}">${I.share}</button>` : ''}<button type="button" class="iconbtn" data-act="prog-close" aria-label="Cerrar">${I.close}</button></div>
      <div class="seg prog-tabs" role="tablist" aria-label="Vista">${[['resumen', 'Resumen'], ['historial', 'Historial']].map(([v, t]) => `<button type="button" role="tab" data-act="prog-tab" data-v="${v}" aria-selected="${st.progEj.t === v}" aria-pressed="${st.progEj.t === v}">${t}</button>`).join('')}</div>
      <div class="prog-body">${st.progEj.t === 'historial' ? histEjHTML(st.progEj.n) : progBodyHTML()}</div>
    </div>`;
}
// Cambiar de métrica, periodo o punto solo toca el interior de la hoja (no pierde el scroll ni el foco).
function progRefrescar(foco) {
  const body = root.querySelector('.prog-body');
  if (!body) return render();
  body.innerHTML = progBodyHTML();
  const el = foco && body.querySelector(foco);
  if (el) el.focus({ preventScroll: true });
}
function progElegir(i) {
  st.progEj.i = i;
  const d = progDatos(), pts = root.querySelectorAll('.prog-pt'), guia = root.querySelector('.prog-guia'), det = root.querySelector('.prog-det');
  pts.forEach((c, k) => { c.classList.toggle('on', k === d.i); c.setAttribute('r', k === d.i ? 5.5 : c.dataset.r); });
  if (pts[d.i] && guia) { guia.setAttribute('x1', pts[d.i].getAttribute('cx')); guia.setAttribute('x2', pts[d.i].getAttribute('cx')); }
  if (det) det.innerHTML = progDetalleHTML(d);
}
// El punto más cercano al dedo (primero en horizontal): así toda la gráfica es zona táctil.
function progTocar(e, caja) {
  const rect = caja.querySelector('svg').getBoundingClientRect(), x = ((e.clientX - rect.left) / rect.width) * PG.W, y = ((e.clientY - rect.top) / rect.height) * PG.H;
  const d = progDatos(), { xy } = progEscala(d.pts, d.campo);
  let mejor = 0, dist = Infinity;
  xy.forEach(([px, py], k) => { const v = Math.abs(px - x) + Math.abs(py - y) / 100; if (v < dist) { dist = v; mejor = k; } });
  progElegir(mejor);
}
root.addEventListener('keydown', (e) => {
  if (!st.progEj || !e.target.classList || !e.target.classList.contains('prog-graf') || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  e.preventDefault();
  const d = progDatos();
  progElegir(Math.max(0, Math.min(d.pts.length - 1, d.i + (e.key === 'ArrowLeft' ? -1 : 1))));
});

// Tarjeta del día elegido en la tira: lo registrado (con Coach AI), lo previsto, «Registrar sesión» y «Mover entreno».
function diaHTML(sel, today) {
  const esHoy = sel === today, futuro = sel > today, dp = dayPlan(sel), pro = esPro();
  const hechos = st.workouts.filter((w) => w.fecha === sel);
  const titulo = esHoy ? 'Hoy' : cap(fmtDate(sel, { weekday: 'long', day: 'numeric', month: 'short' }));
  const reg = (txt, cls = 'ghost') => (futuro ? '' : `<button type="button" class="btn ${cls} block" data-act="wk-new" data-date="${sel}">${txt}</button>`);
  const plan = dp ? `<p class="today-line">${tipoIcon(dp.t)}<span><b>${esc(dp.nombre)}</b> · ${sesDuracion(dp)}<br><span class="muted small">${esc(sesResumen(dp))}</span></span></p>` : '';
  if (hechos.length) {
    return `<section class="card dia-card ${esHoy ? 'ok-card' : ''}"><h2>${esc(titulo)}</h2>
      ${esHoy ? '<p><b>Ya has entrenado hoy.</b> Come bien y descansa.</p>' : ''}
      ${hechos.map((w) => `<div class="dia-wk"><div class="list">${wkRow(w, false)}</div>${aiHTML(w, true)}</div>`).join('')}
      ${reg('Registrar otra sesión')}
      ${hechos.filter(puedeCompartir).map((w, _, a) => `<button type="button" class="btn quiet block" data-act="cp-open" data-v="${esc(w.id)}">${I.share} Compartir entrenamiento${a.length > 1 ? ` · ${esc(w.nombre || 'Sesión')}` : ''}</button>`).join('')}</section>`;
  }
  if (dp) {
    const x = sigSesion(), n = ordenSes(rutinaOf()).length;
    const empezar = `<button type="button" class="btn block" data-act="wk-new" data-date="${today}" data-tipo="${WK_DE[dp.t]}">${dp.t === 'fuerza' ? 'Empezar entrenamiento' : 'Registrar entreno'}</button>`;
    return `<section class="card dia-card"><h2>${esc(tt('sem.siguiente.titulo'))}${x ? ` · ${esc(tt('sem.dia', { n: x.i + 1 }))} / ${n}` : ''}</h2>${plan}${empezar}${reg('Registrar sesión')}<button type="button" class="btn quiet block" data-act="plus-reg">${esc(tt('plus.otra'))}</button></section>`;
  }
  const desc = esHoy ? 'Hoy no hay ninguna sesión pendiente. Si te apetece moverte, puedes registrar una sesión extra.' : futuro ? 'Entrena cuando te venga bien: tu rutina no tiene días fijos.' : 'No hay ningún entreno registrado este día.';
  return `<section class="card dia-card"><h2>${esc(titulo)}</h2><p>${desc}</p>${reg('Registrar sesión')}</section>`;
}

/* ---------- Coach AI (Pro): bajo demanda y guardado en el propio entreno ---------- */
// Campos del documento users/{uid}/entrenos/{id}: aiNota (0-10), aiTitulo, aiTexto (= resumen), aiParaLlegarAl10[] (2-3 puntos; análisis anteriores a 2026-11-18 no lo tienen), aiConsejos[], aiDemo, aiFecha.
const AI_CAMPOS = ['aiNota', 'aiTitulo', 'aiTexto', 'aiParaLlegarAl10', 'aiConsejos', 'aiDemo', 'aiFecha'];
// Análisis guardado (o null). Uno de ejemplo (aiDemo, del modo prueba o de la maqueta antigua) no vale con Firebase: se puede pedir el real.
const aiDe = (w) => (w && Number.isFinite(Number(w.aiNota)) && !(w.aiDemo && !api.local)
  ? { nota: Number(w.aiNota), titulo: w.aiTitulo || '', resumen: w.aiTexto || '', llegar10: Array.isArray(w.aiParaLlegarAl10) ? w.aiParaLlegarAl10 : [], consejos: Array.isArray(w.aiConsejos) ? w.aiConsejos : [], demo: !!w.aiDemo } : null);
// Compartir entreno (45): modal con plantillas dibujadas en canvas. Se abre al terminar un entreno y desde el botón de compartir de cada entreno guardado.
const CP = crearCompartir({ st, root, render: () => render(), aiDe, rango: () => datosRango(st.workouts, st.profile, currentKg(), rutinaOf()), duelo: (uid) => M.dueloDatos(uid) });
const CP_NOTA = Math.max(0, PLANTILLAS.findIndex((p) => p.id === 'coach')); // plantilla con la nota del Coach AI
const puedeCompartir = (w) => w.tipo === 'gym' && (w.ejercicios || []).some((e) => !E.exCardio(e));
const compartirBtn = (w) => (puedeCompartir(w) ? `<button type="button" class="iconbtn cp-share" data-act="cp-open" data-v="${esc(w.id)}" aria-label="Compartir entreno">${I.share}</button>` : '');
const aiPosible = (w) => !!w && w.tipo === 'gym' && (w.ejercicios || []).length > 0;
function aiHTML(w, compacto = false) {
  if (!aiPosible(w)) return '';
  const ai = aiDe(w), pend = (st.aiPend || {})[w.id], pro = esPro();
  if (ai) {
    const pct = Math.max(0, Math.min(100, ai.nota * 10));
    return `<div class="ai-res ${compacto ? 'sm' : ''}">
      ${betaProAvisoHTML(st.profile)}
      <span class="ai-lbl ai-lbl-top">${ICO_COACH}<span>Coach AI${ai.demo ? ' <em class="ai-demo">Ejemplo</em>' : ''}</span></span>
      <div class="ai-score ${compacto ? 'sm' : ''}" style="--p:${pct.toFixed(0)}"><b class="num">${nf(ai.nota, 1)}</b><span>/ 10</span></div>
      <p class="ai-tit">${esc(ai.titulo)}</p>
      <section class="ai-box"><span class="ai-lbl">Análisis</span><p>${esc(ai.resumen)}</p></section>
      ${ai.llegar10.length ? `<section class="ai-box ai-diez ${ai.nota >= 10 ? 'is-diez' : ''}"><span class="ai-lbl">${ai.nota >= 10 ? 'Por qué es un 10/10' : 'Qué faltó para el 10/10'}</span><ul>${ai.llegar10.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></section>` : ''}
      ${ai.consejos.length ? `<section class="ai-box"><span class="ai-lbl">Para la próxima sesión</span><ul>${ai.consejos.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></section>` : ''}</div>`;
  }
  if (pend === 'cargando') return `<div class="ai-load" role="status"><span class="ai-spin" aria-hidden="true"></span><span class="sr-only">Analizando…</span><span class="small muted ai-msg" aria-hidden="true">${fraseCoach()}</span></div>`;
  return `${betaProAvisoHTML(st.profile)}${pend && pend.error ? `<p class="small muted" role="alert">${esc(pend.error)}</p>` : ''}
    <button type="button" class="btn block ai-btn ${pro ? '' : 'is-locked'}" data-act="ai-pedir" data-v="${esc(w.id)}">Solicitar Análisis AI ${I.brain}${pro ? '' : ' <span class="protag">Pro</span>'}</button>`;
}
// Frases que rotan bajo la ruedita mientras el Coach AI trabaja (una nueva cada 2,5 s; la primera siempre «Analizando…»).
const FRASES_COACH = ['Analizando tu entreno…', 'Leyendo repeticiones…', 'Analizando pesos…', 'Revisando el volumen…', 'Midiendo la intensidad…', 'Comparando con tu rutina…', 'Calculando la densidad…', 'Buscando tu progresión…', 'Preparando tus consejos…'];
let coachT0 = 0, coachTimer = null;
const fraseCoach = () => FRASES_COACH[Math.floor((Date.now() - coachT0) / 2500) % FRASES_COACH.length];
// Cambia el texto en el sitio (sin repintar toda la pantalla); se para solo cuando ya no hay análisis en curso.
function rotarFrasesCoach() {
  if (coachTimer) return;
  coachT0 = Date.now();
  coachTimer = setInterval(() => {
    if (!Object.values(st.aiPend || {}).includes('cargando')) { clearInterval(coachTimer); coachTimer = null; return; }
    document.querySelectorAll('.ai-msg').forEach((el) => { const f = fraseCoach(); if (el.textContent !== f) el.textContent = f; });
  }, 500);
}
// Pide el análisis (solo al pulsar el botón); el servidor lo guarda en el documento del entreno (en modo prueba, la app) y repinta. Si ya está guardado, no vuelve a pedirlo.
async function pedirCoach(id) {
  const w0 = st.workouts.find((x) => x.id === id);
  st.aiPend = st.aiPend || {};
  if (!aiPosible(w0) || aiDe(w0) || st.aiPend[id] === 'cargando') return;
  st.aiPend[id] = 'cargando'; rotarFrasesCoach(); render();
  // Reintento automático (2026-11-19): en el móvil una petición larga se corta sola (el SDK da `internal`/500) aunque el servidor siga y termine bien.
  // Volver a llamar es seguro: si ya terminó devuelve lo guardado sin gastar consulta; si sigue en marcha, el candado del servidor responde `aborted` y no duplica nada.
  const t0 = Date.now();
  for (let intento = 0; ; intento++) {
    try { await coachUna(id, w0); st.aiPend[id] === 'cargando' && delete st.aiPend[id]; break; } catch (e) {
      const c = e && e.code;
      const sinRed = typeof navigator !== 'undefined' && navigator.onLine === false;
      if (!sinRed && reintentarCoach(c, intento, Date.now() - t0)) { diagnosticoCoach(e, id); await new Promise((r) => setTimeout(r, c === 'functions/aborted' ? 6000 : 4000)); if (!st.user || !st.workouts.some((x) => x.id === id)) { delete st.aiPend[id]; return render(); } continue; }
      reportarIA(api, 'Coach AI', e);
      st.aiPend[id] = { error: `${textoCoach(e)} (${diagnosticoCoach(e, id)})` }; // p. ej. «… (Error 503)» / «(Timeout)»
      break;
    }
  }
  render();
}
// Mensaje para el usuario: `internal` en el móvil casi siempre es una conexión cortada, no un fallo de la IA.
function textoCoach(e) {
  const c = e && e.code;
  if (c === 'functions/internal') return 'Se ha cortado la conexión durante el análisis. Pulsa otra vez: si ya estaba hecho, aparecerá al instante.';
  if (c === 'functions/aborted') return 'Tu análisis sigue preparándose. Pulsa otra vez en unos segundos.';
  return errorText(e);
}
// Una llamada completa: pide el análisis y, si llega bien, actualiza el entreno en memoria.
async function coachUna(id, w0) {
  const res = await analizarEntreno(api, w0); // con Firebase lo analiza Gemini en el servidor y ya queda guardado
  const nota = Number(res && res.nota);
  if (!Number.isFinite(nota)) throw new Error('Respuesta no válida');
  const w = st.workouts.find((x) => x.id === id);
  if (!w || !st.user) { delete st.aiPend[id]; return; } // borrado o sesión cerrada mientras tanto
  const nuevo = { ...w,
    aiNota: Math.round(Math.max(0, Math.min(10, nota)) * 10) / 10,
    aiTitulo: String(res.titulo || '').slice(0, 80),
    aiTexto: String(res.resumen != null ? res.resumen : res.analisis || '').slice(0, 1200), // `analisis` = nombre antiguo (servidor anterior al 18-11)
    aiParaLlegarAl10: (Array.isArray(res.paraLlegarAl10) ? res.paraLlegarAl10 : []).slice(0, 3).map((c) => String(c).slice(0, 300)),
    aiConsejos: (Array.isArray(res.consejos) ? res.consejos : []).slice(0, 5).map((c) => String(c).slice(0, 300)),
    aiDemo: !!res.demo,
    aiFecha: res.aiFecha || new Date().toISOString() };
  if (!res.guardado) await api.saveWorkout(st.user.uid, nuevo);
  st.workouts = st.workouts.map((x) => (x.id === id ? nuevo : x));
  delete st.aiPend[id];
}

function wkRow(w, mod) {
  const sub = [fmtDate(w.fecha, { weekday: 'short', day: 'numeric', month: 'short' }), fmtDur(w.min)];
  if (w.km) sub.push(`${nf(w.km, 1)} km`);
  if (w.elev) sub.push(`+${nf(w.elev)} m`);
  if (CICLISMO && w.fuente === 'strava') sub.push('Strava');
  const ne = (w.ejercicios || []).length; if (ne) sub.push(`${ne} ${ne === 1 ? 'ejercicio' : 'ejercicios'}`);
  const icoT = w.tipo === 'gym' ? 'fuerza' : w.tipo;
  return `<div class="row wrow"><span class="wico">${tipoIcon(icoT)}</span>
    <span class="wtxt"><b>${esc(w.nombre || E.TIPOS[w.tipo] || 'Entreno')}</b><span class="muted small">${esc(sub.join(' · '))}</span></span>
    <span class="wkcal muted small">${w.kcal ? nf(w.kcal) + ' kcal' : ''}</span>
    ${compartirBtn(w)}${mod ? `<button type="button" class="iconbtn" data-act="wk-edit" data-v="${esc(w.id)}" aria-label="Editar entreno">${I.pencil}</button><button type="button" class="iconbtn bad" data-act="wk-del-ask" data-v="${esc(w.id)}" aria-label="Borrar entreno">${I.trash}</button>` : ''}</div>`;
}

/* ---------- pestaña Récords ---------- */
// Récords personales (antes estaban dentro del Historial): fuerza (mejor serie de cada ejercicio), cardio y bici.
// La fuerza va por grupo muscular, en acordeones: por defecto solo se ve abierto el primero que tenga récords.
const REC_GRUPOS = [
  ['pecho', 'Pecho', ['pecho']], ['hombro', 'Hombro', ['hombro']], ['espalda', 'Espalda', ['espalda']],
  ['biceps', 'Bíceps', ['biceps']], ['triceps', 'Tríceps', ['triceps']],
  ['pierna', 'Pierna', ['cuadriceps', 'femoral', 'gluteo', 'gemelos', 'aductores', 'abductores']],
  ['core', 'Core', ['core']], ['antebrazo', 'Antebrazo', ['antebrazo']],
];
const grupoRecord = (n) => { const x = E.ejercicio(n), g = x && x.m; const f = REC_GRUPOS.find(([, , ms]) => ms.includes(g)); return f ? f[0] : 'otros'; };
function wkRecords() {
  const r = E.records(st.workouts);
  const fecha = (f) => esc(fmtDate(f, { day: 'numeric', month: 'short', year: 'numeric' }));
  const fila = (t, v, f, extra = '', sub = '') => `<div class="row rec-row"><span>${esc(t)}<br><span class="muted small">${fecha(f)}${extra}</span></span><span class="rec-v"><b class="nowrap num">${esc(v)}</b>${sub}</span></div>`;
  const pro = esPro();
  // 1RM estimado (Pro): el mismo cálculo que el entreno en vivo. Con carga por lado el kg es de cada lado (c/u); en unilateral, de un lado.
  const ormSub = (e) => (pro && e.orm ? `<span class="rec-orm small">${I.crown}<span>1RM est. <span class="num">${ormTxt(e.orm.v)}</span> kg${e.uni ? ' por lado' : e.carga === 'por_lado' ? ' c/u' : ''}</span></span>` : '');
  const grupos = new Map(); // id → { t, filas[] } en el orden de REC_GRUPOS
  for (const [id, t] of REC_GRUPOS) grupos.set(id, { t, filas: [] });
  grupos.set('otros', { t: 'Otros', filas: [] });
  for (const e of r.gym) {
    grupos.get(grupoRecord(e.n)).filas.push(`<div class="rec-fila"><button type="button" class="row rec-row rec-prog" data-act="prog-open" data-n="${esc(e.n)}"><span class="rec-t">${esc(cap(e.n))}<br><span class="muted small">${fecha(e.best.fecha)} · ${e.veces} ${e.veces === 1 ? 'sesión' : 'sesiones'}</span></span><span class="rec-v"><b class="nowrap num">${esc(e.best.kg > 0 ? `${nf(e.best.kg, 1)} kg × ${e.best.reps}` : `${e.best.reps} reps`)}</b>${ormSub(e)}</span><span class="rec-ir" aria-hidden="true">${I.chev}</span></button><button type="button" class="rec-share" data-act="pr-open" data-n="${esc(e.n)}" aria-label="Compartir récord de ${esc(cap(e.n))}">${I.share}</button></div>`);
  }
  const cardio = (r.cardio || []).map((c) => {
    const p = [];
    if (c.km) p.push(fila(`${c.n} · más distancia`, `${nf(c.km.v, 1)} km`, c.km.fecha));
    if (c.min) p.push(fila(`${c.n} · más tiempo`, fmtDur(c.min.v), c.min.fecha));
    if (c.kmh) p.push(fila(`${c.n} · más rápido`, `${nf(c.kmh.v, 1)} km/h`, c.kmh.fecha));
    return p.join('');
  });
  const bici = [];
  if (r.bici.km) bici.push(fila('Salida más larga', `${nf(r.bici.km.v, 1)} km`, r.bici.km.fecha));
  if (r.bici.elev) bici.push(fila('Más desnivel', `${nf(r.bici.elev.v)} m`, r.bici.elev.fecha));
  if (r.bici.min) bici.push(fila('Más tiempo en bici', fmtDur(r.bici.min.v), r.bici.min.fecha));
  grupos.set('cardio', { t: 'Cardio', filas: cardio });
  if (CICLISMO) grupos.set('bici', { t: 'Bici', filas: bici });
  const con = [...grupos].filter(([, g]) => g.filas.length);
  const mensual = st.workouts.length ? `<button type="button" class="mes-chip" data-act="mes-open">${I.trend}<span>Resumen mensual</span>${I.chev}</button>` : '';
  if (!con.length) {
    return `${mensual}<section class="card"><div class="empty"><b>Aún no hay récords</b><span>Termina un entreno y aquí verás tu mejor serie de cada ejercicio, tus marcas de cardio${CICLISMO ? ' y tus salidas en bici' : ''}.</span></div></section>`;
  }
  const rec = st.recOpen || {}, primero = con[0][0];
  const acordeon = ([id, g]) => {
    const open = id in rec ? !!rec[id] : id === primero;
    return `<section class="card rec-card rec-acc ${open ? 'open' : ''}">
      <button type="button" class="rec-head" data-act="rec-toggle" data-v="${id}" aria-expanded="${open}" aria-controls="rec-${id}">
        <h2>${g.t}</h2><span class="rec-n">${g.filas.length}</span><span class="chev" aria-hidden="true">${I.chev}</span></button>
      <div class="list" id="rec-${id}" ${open ? '' : 'hidden'}>${g.filas.join('')}</div></section>`;
  };
  // Sin Pro: un solo aviso arriba (no un candado en cada fila), solo si hay algún ejercicio con 1RM calculable.
  const aviso = !pro && r.gym.some((e) => e.orm) ? `<section class="rec-pro" aria-label="1RM estimado con Cadencia PRO"><p>${I.crown}<span>Cadencia PRO incluye el cálculo de 1RM estimado en todos tus ejercicios.</span></p><button type="button" class="rec-pro-btn" data-act="rec-pro">Ver Cadencia PRO</button></section>` : '';
  return `${mensual}${aviso}${con.map(acordeon).join('')}
    <p class="small muted rec-nota">En fuerza cuenta tu mejor serie (más peso para sus repeticiones). Las de calentamiento no cuentan. Toca un ejercicio de fuerza para ver su progresión.${pro ? ' El 1RM estimado usa la fórmula de Brzycki con series de 1 a 12 repeticiones.' : ''}</p>`;
}

function wkHistSheetHTML() {
  const ws = st.workouts, mod = !!st.wkMod;
  let body;
  if (!ws.length) body = `<div class="empty"><b>Todavía no hay entrenos</b><span>Pulsa «Iniciar entreno» y aquí verás tu historial. Tus récords están en la pestaña «Récords».</span></div>`;
  else body = `<div class="list">${ws.map((w) => wkRow(w, mod)).join('')}</div>`;
  return `<div class="sheet-back" data-act="wk-hist-close"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Historial de entrenos">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><button type="button" class="iconbtn" data-act="wk-hist-close" aria-label="Cerrar">${I.back}</button><h2>Historial de entrenos</h2>
        ${ws.length ? `<button type="button" class="link" data-act="wk-mod">${mod ? 'Listo' : 'Editar o borrar'}</button>` : '<span style="width:36px"></span>'}</div>
      <div class="sheet-list">${body}</div>
    </div>`;
}
function wkDelSheetHTML() {
  const w = st.workouts.find((x) => x.id === st.wkDel);
  return `<div class="sheet-back" data-act="wk-del-no"></div>
    <div class="sheet short" role="alertdialog" aria-modal="true" aria-label="Borrar entreno">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><button type="button" class="iconbtn" data-act="wk-del-no" aria-label="Cancelar">${I.back}</button><h2>Borrar entreno</h2><span style="width:36px"></span></div>
      <div class="sheet-list form-grid">
        <p>¿Borrar <b>${esc(w ? w.nombre || E.TIPOS[w.tipo] || 'este entreno' : '')}</b>${w ? ` del ${esc(fmtDate(w.fecha, { weekday: 'long', day: 'numeric', month: 'long' }))}` : ''}?</p>
        <p class="small muted">Se borra de tu cuenta y de tus récords. No se puede deshacer.</p>
        <button type="button" class="btn block danger-solid" data-act="wk-del-yes">Borrar entreno</button>
        <button type="button" class="btn ghost block" data-act="wk-del-no">Cancelar</button>
      </div>
    </div>`;
}

/* ---------- editor de rutina (se usa en el asistente y en la sección Rutina) ---------- */
const reNew = (draft, src) => ({ draft, src, alt: null, ses: null, dirty: false, msg: '' });

// Cinta en el editor de rutinas: intervalos planificados (Min · Vel · Inc). Se guardan en rx.intervalos y salen como referencia en el entreno.
const intervalosDe = (e) => { if (!Array.isArray(e.intervalos) || !e.intervalos.length) e.intervalos = [{ tiempo: primerNumero(e.reps) || '20', velocidad: '', inclinacion: '' }]; return e.intervalos; };
function rxCintaHTML(d, i, e) {
  const ints = intervalosDe(e), campos = E.CARDIO_MODOS.cinta;
  return `<div class="ltab cardio c3 cinta simple rx-int">
    <div class="lrow-h"><span>Int.</span>${campos.map((c) => `<span>${c.t}</span>`).join('')}</div>
    ${ints.map((q, j) => `<div class="lset"><span class="num sn">${j + 1}</span>${campos.map((c) => `<label class="c-in"><input class="input" data-re="${d}.ej.${i}.int.${j}.${c.k}" inputmode="${c.im}" value="${esc(valTxt(q[c.k]))}" placeholder="${esc(c.ph)}" aria-label="${esc(c.t)} del intervalo ${j + 1}"><i aria-hidden="true">${c.u}</i></label>`).join('')}</div>`).join('')}
    <div class="lex-foot"><button type="button" class="btn quiet small" data-act="re-int-add" data-v="${d}.${i}">${I.plus} Añadir intervalo</button>
      ${ints.length > 1 ? `<button type="button" class="link" data-act="re-int-del" data-v="${d}.${i}">Quitar el último</button>` : ''}</div>
  </div>`;
}
function rxHTML(d, i, e, s, re) {
  const key = `${d}.${i}`, x = E.ejercicio(e.n);
  // Foto y nombre abren la ficha del ejercicio (GIF grande, cómo hacerlo y músculos). «Cambiar» abre la biblioteca completa ya filtrada por alternativas de este hueco.
  return `<div class="rx">
    <div class="rx-top"><button type="button" class="rx-view" data-act="ex-view" data-n="${esc(e.n)}" aria-label="Ver cómo se hace ${esc(e.n)}">${exThumb(x || { eq: 'corporal' })}<span class="rx-n">${esc(e.n)}<span class="small muted">${x ? E.MUSCULOS[x.m] : ''}</span></span></button><button type="button" class="iconbtn" data-act="re-del" data-v="${key}" aria-label="Quitar ${esc(e.n)}">${I.close}</button></div>
    ${e.guia ? guiaHTML(guiaLimpia(e.guia), 'in-ed') : ''}
    ${E.esCinta(e) ? rxCintaHTML(d, i, e) : ''}
    <div class="rx-bot">
      ${E.esCinta(e) ? '<span></span>' : `<span class="rx-sr"><input class="input" data-re="${d}.ej.${i}.series" inputmode="numeric" value="${esc(e.series)}" aria-label="Series de ${esc(e.n)}"><span>×</span><input class="input" data-re="${d}.ej.${i}.reps" value="${esc(e.reps)}" aria-label="Repeticiones de ${esc(e.n)}"></span>`}
      <button type="button" class="btn quiet small" data-act="re-lib-swap" data-v="${key}">${I.swap} Cambiar</button>
    </div>
  </div>`;
}

function dayCardHTML(R, d, re) {
  const s = R.sesiones[d];
  const dl = `día ${diaN(R, d)}`;
  const tp = re && re.mix ? ['fuerza', ...(CICLISMO ? ['bici'] : []), 'cardio', 'otro'] : R.tipos.filter((t) => CICLISMO || t !== 'bici' || s.t === 'bici');
  const sel = tp.length > 1
    ? `<select class="input sel" data-ret="${d}" aria-label="Tipo de entreno del ${dl}">${tp.map((t) => `<option value="${t}" ${s.t === t ? 'selected' : ''}>${RT[t]}</option>`).join('')}</select>`
    : `<span class="tag">${RT[s.t]}</span>`;
  let body = '';
  if (s.t === 'fuerza') {
    body = `<div class="rx-list">${s.ej.length ? s.ej.map((e, i) => rxHTML(d, i, e, s, re)).join('') : '<p class="small muted">Aún no hay ejercicios. Añade los que hagas este día.</p>'}</div>
      <button type="button" class="btn quiet small" data-act="re-lib-add" data-v="${d}">${I.plus} Añadir ejercicios</button>`;
  } else if (s.t === 'bici' || s.t === 'cardio') {
    const ses = s.ses ? E.sesionPorId(s.ses) : null;
    const open = re.ses === d || !ses;
    body = `${s.guia ? guiaHTML(guiaLimpia(s.guia), 'in-ed') : ses ? `<p class="small">${esc(ses.d)}</p>` : ''}
      ${open ? `<div class="alts"><span class="small muted">${ses ? 'Alternativas' : 'Elige una sesión'}</span>
          ${E.alternativasSesion(s.t, s.ses).map((a) => `<button type="button" class="altses" data-act="re-ses" data-v="${d}" data-id="${a.id}"><b>${esc(a.n)} · ${fmtDur(a.min)}</b><span class="small muted">${esc(a.d)}</span></button>`).join('')}
          ${ses ? `<button type="button" class="link" data-act="re-ses-close" data-v="${d}">Cerrar</button>` : ''}</div>`
        : `<button type="button" class="btn quiet small" data-act="re-ses-open" data-v="${d}">${I.swap} Cambiar sesión</button>`}`;
  } else {
    body = `<label class="field"><span>Notas <span class="muted">(opcional)</span></span><input class="input" data-re="${d}.det" value="${esc(s.det || '')}" maxlength="80" placeholder="Ej. Partido con amigos"></label>`;
  }
  // En fuerza no se pregunta el tiempo: lo mide el cronómetro al entrenar.
  const kmBox = s.t === 'bici' || s.t === 'cardio' ? `<label class="minbox"><input class="input" data-re="${d}.km" inputmode="decimal" value="${esc(s.km || '')}" aria-label="Kilómetros del ${dl}"><span>km</span></label>` : '';
  const minBox = s.t === 'fuerza' ? '' : kmBox + `<label class="minbox"><input class="input" data-re="${d}.min" inputmode="numeric" value="${esc(s.min || '')}" aria-label="Minutos del ${dl}"><span>min</span></label>`;
  const otras = rutinasList().filter((x) => x.id !== (re.rid || (st.rw && st.rw.rid)));
  const abierto = re.copy === d;
  const copiar = otras.length ? `<div class="copyday"><button type="button" class="btn quiet small" data-act="re-copy-open" data-v="${d}" aria-expanded="${abierto}">${I.copy || I.plus} Copiar día de otra rutina</button>
    ${abierto ? `<div class="alts"><span class="small muted">Elige el día que quieres traer aquí (sustituye este día)</span>${otras.map((r) => [...r.dias].sort((a, b) => a - b).map((dd) => {
      const ss = r.sesiones[dd], det = ss.t === 'fuerza' ? `${(ss.ej || []).length} ejercicios` : `${ss.min || ''} min`;
      return `<button type="button" class="altses" data-act="re-copy" data-v="${d}" data-rid="${esc(r.id)}" data-d="${dd}"><b>${esc(r.nombre || 'Rutina')} · Día ${diaN(r, dd)}</b><span class="small muted">${esc(ss.nombre || RT[ss.t])} · ${esc(det)}</span></button>`;
    }).join('')).join('')}</div>` : ''}</div>` : '';
  // Cada día es un acordeón: la cabecera pliega o despliega el nombre, los ejercicios y «Copiar día». Plegado enseña un resumen.
  const plegado = !!(re.fold && re.fold[d]);
  const nEj = s.t === 'fuerza' ? s.ej.length : 0;
  const resumen = s.t === 'fuerza' ? `${s.nombre ? `${s.nombre} · ` : ''}${nEj} ${nEj === 1 ? 'ejercicio' : 'ejercicios'}` : s.nombre || RT[s.t];
  return `<section class="card rday ${plegado ? 'folded' : ''}" id="rday-${d}">
    <div class="rd-head"><button type="button" class="rd-toggle" data-act="re-fold" data-v="${d}" aria-expanded="${!plegado}" aria-controls="rd-body-${d}"><span class="chev" aria-hidden="true">${I.chev}</span><b>Día ${diaN(R, d)}</b>${plegado ? `<span class="rd-sum small muted">${esc(resumen)}</span>` : ''}</button>${sel}</div>
    ${moverFilaHTML(R, d)}
    <div class="rd-fold" id="rd-body-${d}" ${plegado ? 'hidden' : ''}>
      <div class="rd-name"><input class="input" data-re="${d}.nombre" value="${esc(s.nombre || '')}" maxlength="40" aria-label="Nombre de la sesión del ${dl}">${minBox}</div>
      ${body}
      ${copiar}
    </div>
  </section>`;
}
// (88) Número de la sesión (Día 1…N) a partir de su clave 0-6.
const diaN = (R, d) => [...R.dias].sort((a, b) => a - b).indexOf(d) + 1;
const editorHTML = (re) => `${[...re.draft.dias].sort((a, b) => a - b).map((d) => dayCardHTML(re.draft, d, re)).join('')}`;

/* ---------- Rutina propuesta: mover días a mano y ajustes con IA (asistente de rutinas, paso «editor») ---------- */
// Nombre corto de una sesión para la previsualización semanal («Push · Empuje» → «Push»).
const nombreCorto = (s) => { const n = String((s && s.nombre) || '').split(/\s*[·\-–]\s*/)[0].trim(); return n || RT[(s && s.t) || 'fuerza']; };
// Mover un día: «Subir/Bajar» intercambia su contenido con el día de entreno anterior o siguiente; «Pasar a…» lo lleva a cualquier día de la semana (si está ocupado, los dos se intercambian).
function moverFilaHTML(R, d) {
  const orden = [...R.dias].sort((a, b) => a - b), i = orden.indexOf(d), dl = `día ${i + 1}`;
  return `<div class="rd-move" role="group" aria-label="Mover el ${dl}">
    <button type="button" class="btn quiet small mv" data-act="re-up" data-v="${d}" ${i <= 0 ? 'disabled' : ''} aria-label="Subir: intercambiar el ${dl} con el día de entreno anterior">${I.up} Subir</button>
    <button type="button" class="btn quiet small mv" data-act="re-dn" data-v="${d}" ${i >= orden.length - 1 ? 'disabled' : ''} aria-label="Bajar: intercambiar el ${dl} con el día de entreno siguiente">${I.dn} Bajar</button>
    <button type="button" class="btn quiet small mv" data-act="re-rest" data-v="${d}" ${orden.length <= 1 ? 'disabled' : ''} aria-label="Quitar la sesión del ${dl}">Quitar sesión</button>
  </div>`;
}
// Mueve la sesión del día `de` al día `a` (intercambio si `a` ya tenía sesión). No usa IA. Devuelve 'swap' | 'move' | null.
function reMover(re, de, a) {
  const R = re.draft;
  if (de === a || a < 0 || a > 6 || !R.sesiones[de]) return null;
  const hay = !!R.sesiones[a], sesA = R.sesiones[a], fold = { ...(re.fold || {}) }, fDe = fold[de], fA = fold[a];
  R.sesiones[a] = R.sesiones[de];
  if (hay) { R.sesiones[de] = sesA; fold[de] = fA; fold[a] = fDe; }
  else { delete R.sesiones[de]; R.dias = [...R.dias.filter((x) => x !== de), a].sort((x, y) => x - y); fold[a] = fDe; delete fold[de]; }
  re.fold = fold; re.alt = re.ses = re.copy = null; re.dirty = true; re.msg = '';
  return hay ? 'swap' : 'move';
}
// Tras repintar, lleva la vista al día que acaba de moverse.
const irADia = (d) => setTimeout(() => { const el = document.getElementById('rday-' + d); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 30);

// Chat de ajustes con IA bajo la rutina propuesta. Estado en st.re.chat = { txt, busy, msg, err, avisos, resumen, undo, cuota:{usadas,quedan,limite,pro} }.
const RCH_LIM_FREE = 3, RCH_LIM_PRO = 10;
const RCH_SUG = ['Divide la pierna en 2 días distintos', 'Mete más volumen de hombro', 'Máximo 5 ejercicios por día'];
const ICO_ENVIAR = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>';
const chatDe = (re) => (re.chat = re.chat || { txt: '', busy: false, msg: '', err: '', avisos: [], resumen: '', undo: null, cuota: null });
// Cuántos ajustes quedan hoy: la cuota viene del servidor (contador diario persistente); el límite lo marca el plan actual.
const rchCuota = (c) => { const pro = esPro(), limite = pro ? RCH_LIM_PRO : RCH_LIM_FREE, usadas = c.cuota ? Math.min(limite, Number(c.cuota.usadas) || 0) : null; return { pro, limite, usadas, quedan: usadas == null ? null : limite - usadas }; };
const rchTxtCuota = (q) => (q.quedan == null ? '' : q.pro ? `${q.quedan}/${q.limite} ajustes PRO restantes hoy` : `${q.quedan}/${q.limite} ajustes restantes hoy`);
function rchHTML(re) {
  const c = chatDe(re), q = rchCuota(c), agotado = q.quedan === 0, off = c.busy || agotado;
  const aviso = agotado
    ? (q.pro
      ? `<p class="small muted rch-lim" role="status">Has usado tus ${q.limite} ajustes PRO de hoy. Mañana tendrás otros ${q.limite}. Mientras tanto puedes mover los días y editar los ejercicios a mano.</p>`
      : `<div class="rch-lim" role="status"><p><b>Has usado tus ${q.limite} ajustes de hoy.</b> ${PAGOS_ACTIVOS ? 'Pasa a PRO y tendrás' : 'Cadencia PRO, próximamente, tendrá'} hasta ${RCH_LIM_PRO} ajustes con IA al día.</p><button type="button" class="btn small" data-act="lim-pro">Ver Cadencia PRO</button></div>`)
    : '';
  return `<section class="card rch" id="rch" aria-label="Ajustes de la rutina con IA">
    <div class="rch-h"><span class="rch-t">${I.brain} Ajusta tu rutina con IA</span><span class="rch-q ${agotado ? 'zero' : ''}" id="rch-q" role="status">${esc(rchTxtCuota(q))}</span></div>
    ${betaProAvisoHTML(st.profile)}
    <p class="small muted">Pide un cambio concreto: la IA lo aplica a esta rutina y respeta tu perfil y tus objetivos. No se guarda nada hasta que pulses «Guardar rutina».</p>
    <div class="rch-sug">${RCH_SUG.map((t, i) => `<button type="button" class="chip chipbtn" data-act="rch-sug" data-v="${i}" ${off ? 'disabled' : ''}>${esc(t)}</button>`).join('')}</div>
    <div class="rch-row">
      <textarea class="input rch-in" data-rch rows="2" maxlength="300" placeholder="Ej. Quiero que el lunes sea pierna, pero dividida en 2 días" aria-label="Qué quieres cambiar de la rutina" ${off ? 'disabled' : ''}>${esc(c.txt)}</textarea>
      <button type="button" class="btn rch-go ${agotado ? 'is-locked' : ''}" data-act="rch-send" aria-label="${agotado ? 'Ajustes agotados hoy' : 'Enviar ajuste'}" ${c.busy || (!agotado && !c.txt.trim()) ? 'disabled' : ''}>${c.busy ? '<span class="spinner"></span>' : agotado ? I.lock : ICO_ENVIAR}</button>
    </div>
    ${c.busy ? '<p class="small muted" role="status">Ajustando tu rutina…</p>' : ''}
    ${c.err ? `<div class="msg" role="alert">${esc(c.err)}</div>` : ''}
    ${c.msg && !c.busy ? `<div class="rch-ans" role="status"><b>Hecho.</b> ${esc(c.msg)}${c.resumen ? `<span class="small muted rch-sem">${esc(c.resumen)}</span>` : ''}${(c.avisos || []).map((a) => `<span class="small muted rch-av">${esc(a)}</span>`).join('')}</div>` : ''}
    ${c.undo && !c.busy ? '<button type="button" class="link rch-undo" data-act="rch-undo">Deshacer el último ajuste</button>' : ''}
    ${aviso}
  </section>`;
}
// Catálogo que se le da a la IA: ejercicios base de fuerza que puede hacer con su material (+ los que ya lleva la rutina), agrupados por músculo.
function catalogoParaIA(R) {
  const out = {}, add = (x) => { if (!x || !x.m || x.m === 'cardio' || E.tipoEjercicio(x) !== 'fuerza') return; const l = (out[x.m] = out[x.m] || []); if (!l.includes(x.n)) l.push(x.n); };
  for (const x of E.todosEjercicios()) if (x.base && (!R.equipo || x.eq === 'corporal' || R.equipo.includes(x.eq))) add(x);
  for (const d of R.dias) { const s = R.sesiones[d]; if (s && s.t === 'fuerza') for (const e of s.ej) add(E.ejercicio(e.n)); }
  return out;
}
// Lo que se eligió al crear la rutina, para «ajustarRutina». `minutosSesion` (73): los de la rutina o, si no tiene, los del perfil (60 sin dato).
// El servidor solo lee las claves que conoce (lista cerrada de `contextoRutina`); hoy ignora esta y usa `minutosSesion` del perfil.
const contextoIA = (R) => ({ exp: R.exp || '', donde: dondeDe(R.donde), eq: R.eqSel || [], prio: R.prio || '', minutosSesion: E.minutosDe(R.minutos || (st.profile && st.profile.minutosSesion)) });
// La rutina como la entiende la IA (sin guías de cardio ni intervalos: esos ejercicios se conservan aparte).
function rutinaParaIA(R) {
  return { dias: [...R.dias].sort((a, b) => a - b).map((d) => {
    const s = R.sesiones[d], o = { dia: d, tipo: s.t, nombre: String(s.nombre || '') };
    if (s.foco) o.foco = s.foco;
    if (s.t === 'fuerza') o.ejercicios = s.ej.filter((e) => !E.exCardio(e)).map((e) => ({ nombre: E.canon(e.n), series: Math.round(num(e.series)) || 3, reps: String(e.reps || '') }));
    else if (num(s.min) > 0) o.min = Math.round(num(s.min));
    return o;
  }) };
}
// Nombre de ejercicio devuelto por la IA → ejercicio de la biblioteca. Exacto; si no, el más parecido por raíces de palabras («Abductores en máquina» → «Abducción en máquina»).
const ESTOP = new Set(['de', 'en', 'con', 'la', 'el', 'a', 'al', 'una', 'un', 'por', 'y', 'del', 'los', 'las']);
const eTok = (n) => E.normTxt(n).split(/[^a-z0-9]+/).filter((t) => t && !ESTOP.has(t)).map((t) => t.slice(0, 5));
function ejercicioIA(nombre) {
  const x = E.ejercicio(nombre); if (x) return { x, aprox: false };
  const t = eTok(nombre); if (!t.length) return null;
  let mejor = null, pun = 0;
  for (const c of E.todosEjercicios()) {
    if (E.tipoEjercicio(c) !== 'fuerza') continue;
    const u = eTok(c.n), com = t.filter((k) => u.includes(k)).length, sc = com / Math.max(t.length, u.length);
    if (com >= Math.min(2, t.length) && sc > pun) { mejor = c; pun = sc; }
  }
  return mejor && pun >= 0.66 ? { x: mejor, aprox: true } : null;
}
// Rutina devuelta por la IA → nuevo borrador. Valida cada ejercicio con la biblioteca de la app: los que no existen se descartan y se avisa. Lanza si no queda ninguna sesión.
function aplicarAjusteIA(R, res) {
  const out = clone(R), avisos = [], dias = [];
  out.sesiones = {};
  const nuevoDe = (x) => { const o = R.sesiones[x.origen]; return Number.isInteger(x.origen) && x.origen >= 0 && o ? o : null; };
  for (const x of res.dias || []) {
    const d = Number(x.dia), orig = nuevoDe(x), nombreDia = E.DIAS_LARGO[d];
    if (!(d >= 0 && d <= 6) || out.sesiones[d]) continue;
    let s = null;
    if (x.tipo !== 'fuerza') {
      s = orig && orig.t === x.tipo ? clone(orig) : { t: x.tipo, nombre: String(x.nombre || RT[x.tipo]).slice(0, 40), min: Math.round(num(x.min)) || 45, ...(x.tipo === 'otro' ? { det: '' } : { km: '', ses: null }) };
    } else {
      const prevPorNombre = new Map(); for (const dd of R.dias) for (const e of (R.sesiones[dd].ej || [])) prevPorNombre.set(E.normTxt(E.canon(e.n)), e);
      const ej = [];
      for (const e of x.ejercicios || []) {
        const r = ejercicioIA(e.nombre), xe = r && r.x;
        if (!xe) { avisos.push(`«${e.nombre}» no está en la biblioteca de Cadencia y no se ha añadido.`); continue; }
        if (r.aprox) avisos.push(`«${e.nombre}» se ha interpretado como «${xe.n}».`);
        if (E.tipoEjercicio(xe) === 'cardio' || ej.some((q) => E.normTxt(q.n) === E.normTxt(xe.n))) continue;
        const prev = prevPorNombre.get(E.normTxt(xe.n)), sr = Math.round(num(e.series)), reps = String(e.reps || '').trim().slice(0, 20);
        ej.push({ ...(prev ? clone(prev) : {}), n: xe.n, m: xe.m, series: sr >= 1 && sr <= 10 ? sr : (prev ? prev.series : 3), reps: reps || (prev ? prev.reps : '8-12') });
      }
      const cardio = orig && orig.t === 'fuerza' ? clone(orig.ej.filter((e) => E.exCardio(e))) : [];
      if (!ej.length && orig && orig.t === 'fuerza' && orig.ej.some((e) => !E.exCardio(e))) { s = clone(orig); avisos.push(`El ${nombreDia.toLowerCase()} se ha dejado como estaba: la IA no propuso ejercicios válidos.`); }
      else if (!ej.length && !cardio.length) { avisos.push(`No se ha creado el ${nombreDia.toLowerCase()}: la IA no propuso ejercicios válidos.`); continue; }
      else s = { t: 'fuerza', nombre: String(x.nombre || (orig && orig.nombre) || RT.fuerza).slice(0, 40), ...(x.foco && E.SES_FUERZA[x.foco] ? { foco: x.foco } : orig && orig.foco && !x.foco ? { foco: orig.foco } : {}), ej: [...ej, ...cardio] };
    }
    out.sesiones[d] = s; dias.push(d);
  }
  if (!dias.length) throw Object.assign(new Error('La IA no devolvió ninguna sesión válida.'), { code: 'rutina/vacia' });
  out.dias = dias.sort((a, b) => a - b);
  out.tipos = [...new Set([...(R.tipos || []), ...out.dias.map((d) => out.sesiones[d].t)])];
  return { draft: out, avisos: [...new Set(avisos)].slice(0, 4) };
}
// «Lun Pierna A · Mié Push · Vie Pierna B»: cómo queda la semana tras un ajuste (se ve aunque la previsualización de arriba esté fuera de pantalla).
const resumenSemana = (R) => [...R.dias].sort((a, b) => a - b).map((d, i) => `D${i + 1} ${nombreCorto(R.sesiones[d])}`).join(' · ');
// Cuántos ajustes quedan hoy: se pide al servidor al entrar en la previsualización (no gasta ninguno) y se refresca sin repintar todo (el texto que se esté escribiendo no se toca).
async function rchEstado() {
  const re = st.re; if (!re || re.src !== 'rw') return;
  const c = chatDe(re); if (c.cuota || c.cargando) return;
  c.cargando = true;
  try { c.cuota = await api.ajustarRutina({ modo: 'estado' }); } catch (e) { /* sin red o servidor sin desplegar: se verá al enviar */ }
  c.cargando = false;
  if (st.re !== re || !c.cuota) return;
  if (rchCuota(c).quedan === 0) return render(); // ya no le quedan: se bloquea el chat
  const q = document.getElementById('rch-q'); if (q) q.textContent = rchTxtCuota(rchCuota(c));
}
async function rchEnviar() {
  const re = st.re; if (!re || re.src !== 'rw') return;
  const c = chatDe(re), q = rchCuota(c), txt = c.txt.trim();
  if (c.busy) return;
  if (q.quedan === 0) { if (q.pro) return; st.limite = { tipo: 'ajustes', limite: q.limite }; return render(); } // sin ajustes: no se envía nada (el aviso PRO se reutiliza)
  if (txt.length < 3) return;
  c.busy = true; c.err = ''; c.msg = ''; c.avisos = []; c.resumen = ''; render();
  try {
    const res = await api.ajustarRutina({ rutina: rutinaParaIA(re.draft), catalogo: catalogoParaIA(re.draft), contexto: contextoIA(re.draft), instruccion: txt });
    const { draft, avisos } = aplicarAjusteIA(re.draft, res);
    if (st.re !== re) return; // cerró el asistente mientras esperaba
    c.undo = { draft: re.draft, fold: re.fold || {} };
    re.draft = draft; re.fold = {}; re.alt = re.ses = re.copy = null; re.dirty = true; re.msg = '';
    c.cuota = { usadas: res.usadas, quedan: res.quedan, limite: res.limite, pro: res.pro };
    c.msg = String(res.mensaje || 'Rutina actualizada.'); c.avisos = avisos; c.resumen = resumenSemana(draft); c.txt = '';
  } catch (e) {
    reportarIA(api, 'Ajustar rutina IA', e);
    if (st.re !== re) return;
    const d = e && e.details;
    if (d && d.codigo === 'ajustes-limite') { // el servidor dice que ya no le quedan (otro dispositivo, contador adelantado…)
      c.cuota = { usadas: d.usadas, quedan: 0, limite: d.limite, pro: d.pro };
      if (!d.pro) st.limite = { tipo: 'ajustes', limite: d.limite }; else c.err = e.message;
    } else c.err = e && e.code === 'rutina/vacia' ? 'La IA no ha devuelto una rutina válida. Prueba con otras palabras (esta solicitud sí cuenta).' : errorText(e);
  }
  c.busy = false; render();
}

/* ---------- Mis rutinas › Modificar: propuesta de la IA como BORRADOR (no toca la rutina guardada hasta «Aceptar cambios») ---------- */
// Estado en st.rmod = { rid, base, prop, prev, fase:'ask'|'prop', dia:-1|0..6, txt, busy, saving, err, msg, avisos, hist:[{q,a,dia}], cuota, confirmar, descartar }.
//  base = la rutina tal como se ve en el editor al abrir (nunca cambia); prop = borrador actual de la IA (se calcula SIEMPRE sobre prop si existe: así «Pedir otro ajuste» afina la propuesta).
const RM_SUG = ['Añade abductores al día de pierna', 'Cambia un ejercicio por otro parecido', 'Menos ejercicios y más series'];
const RM_MAX = 240; // el servidor corta la petición en 300: queda sitio para el prefijo del día
const rmClave = (e) => E.normTxt(E.canon(e.n));
const rmSerie = (e) => `${Math.round(num(e.series)) || 3} × ${String(e.reps || '').trim() || '10'}`;
const rmFuerza = (s) => (s && s.t === 'fuerza' ? s.ej || [] : []);
// Compara la rutina original (A) con la propuesta (B), día a día. Devuelve una lista de {d, estado:'nuevo'|'quitado'|'cambio'|'igual', ...} con las filas ya marcadas.
function difRutina(A, B) {
  const dias = [...new Set([...A.dias, ...B.dias])].sort((x, y) => x - y), out = [];
  for (const d of dias) {
    const a = A.dias.includes(d) ? A.sesiones[d] : null, b = B.dias.includes(d) ? B.sesiones[d] : null;
    if (!a && !b) continue;
    if (!a) { out.push({ d, estado: 'nuevo', s: b, filas: rmFuerza(b).map((e) => ({ n: e.n, ser: rmSerie(e), tag: 'nuevo' })), quita: [], notas: [] }); continue; }
    if (!b) { out.push({ d, estado: 'quitado', s: a, filas: [], quita: rmFuerza(a).map((e) => ({ n: e.n, ser: rmSerie(e) })), notas: [] }); continue; }
    const notas = [];
    if (a.t !== b.t) notas.push(`Pasa de ${RT[a.t]} a ${RT[b.t]}.`);
    if (String(a.nombre || '') !== String(b.nombre || '')) notas.push(`Nombre: «${a.nombre || RT[a.t]}» → «${b.nombre || RT[b.t]}».`);
    let filas = [], quita = [];
    if (a.t === 'fuerza' && b.t === 'fuerza') {
      const mA = new Map(rmFuerza(a).map((e) => [rmClave(e), e])), mB = new Map(rmFuerza(b).map((e) => [rmClave(e), e]));
      filas = rmFuerza(b).map((e) => { const o = mA.get(rmClave(e)); return !o ? { n: e.n, ser: rmSerie(e), tag: 'nuevo' } : rmSerie(o) !== rmSerie(e) ? { n: e.n, ser: rmSerie(e), tag: 'ajustado', antes: rmSerie(o) } : { n: e.n, ser: rmSerie(e), tag: '' }; });
      quita = rmFuerza(a).filter((e) => !mB.has(rmClave(e))).map((e) => ({ n: e.n, ser: rmSerie(e) }));
      const oA = rmFuerza(a).map(rmClave).filter((k) => mB.has(k)).join('|'), oB = rmFuerza(b).map(rmClave).filter((k) => mA.has(k)).join('|');
      if (oA !== oB) notas.push('Cambia el orden de los ejercicios.');
    } else if (b.t === 'fuerza') filas = rmFuerza(b).map((e) => ({ n: e.n, ser: rmSerie(e), tag: 'nuevo' }));
    else {
      if (num(a.min) !== num(b.min)) notas.push(`Duración: ${nf(num(a.min))} → ${nf(num(b.min))} min.`);
      if (num(a.km) !== num(b.km)) notas.push(`Distancia: ${nf(num(a.km))} → ${nf(num(b.km))} km.`);
    }
    const cambia = notas.length || quita.length || filas.some((f) => f.tag);
    out.push({ d, estado: cambia ? 'cambio' : 'igual', s: b, filas, quita, notas });
  }
  return out;
}
const rmCambios = (R) => (R.prop ? difRutina(R.base, R.prop).filter((x) => x.estado !== 'igual') : []);
function rmResumen(dif) {
  let n = 0, q = 0, a = 0, dn = 0, dq = 0;
  for (const x of dif) { if (x.estado === 'nuevo') dn++; else if (x.estado === 'quitado') dq++; n += x.filas.filter((f) => f.tag === 'nuevo').length; a += x.filas.filter((f) => f.tag === 'ajustado').length; q += x.quita.length; }
  const pl = (k, s, p) => `${k} ${k === 1 ? s : p}`, t = [];
  if (n) t.push(`Añade ${pl(n, 'ejercicio', 'ejercicios')}`); if (q) t.push(`Quita ${pl(q, 'ejercicio', 'ejercicios')}`); if (a) t.push(`Ajusta ${pl(a, 'ejercicio', 'ejercicios')}`);
  if (dn) t.push(`${pl(dn, 'día nuevo', 'días nuevos')}`); if (dq) t.push(`${pl(dq, 'día quitado', 'días quitados')}`);
  return t.join(' · ');
}
function rmDiaHTML(x) {
  const nm = x.s && (x.s.nombre || RT[x.s.t]), tag = { nuevo: 'Día nuevo', quitado: 'Día quitado', cambio: 'Modificado' }[x.estado];
  return `<section class="rm-day ${x.estado}" aria-label="${esc(E.DIAS_LARGO[x.d])}: ${esc(tag)}">
    <div class="rm-dh"><b>${E.DIAS_LARGO[x.d]}</b><span class="rm-dn">${esc(nm || '')}</span><span class="rm-st">${tag}</span></div>
    ${x.notas.map((t) => `<p class="small muted rm-nota">${esc(t)}</p>`).join('')}
    <div class="rm-rows">${x.filas.map((f) => `<div class="rm-row ${f.tag}"><span class="rm-en">${f.tag === 'nuevo' ? '<i class="rm-tag" aria-hidden="true">Nuevo</i>' : f.tag === 'ajustado' ? '<i class="rm-tag" aria-hidden="true">Ajustado</i>' : ''}${esc(f.n)}</span><span class="rm-es">${f.tag === 'ajustado' ? `<s>${esc(f.antes)}</s> ` : ''}${esc(f.ser)}</span></div>`).join('')}
      ${x.quita.map((f) => `<div class="rm-row quita"><span class="rm-en"><i class="rm-tag" aria-hidden="true">Se quita</i><s>${esc(f.n)}</s></span><span class="rm-es"><s>${esc(f.ser)}</s></span></div>`).join('')}</div>
  </section>`;
}
const rmBurbujas = (arr) => arr.map((h) => `<div class="rm-bub me"><span class="rm-who">Tú${h.dia >= 0 ? ` · ${E.DIAS_LARGO[h.dia]}` : ''}</span>${esc(h.q)}</div><div class="rm-bub"><span class="rm-who">Cadencia</span>${esc(h.a)}</div>`).join('');
function rutModSheetHTML() {
  const R = st.rmod, cur = R.prop || R.base, q = rchCuota(R), agotado = q.quedan === 0, off = R.busy || R.saving || agotado;
  const nombre = (rutinasList().find((x) => x.id === R.rid) || {}).nombre || 'Rutina';
  const dif = R.fase === 'prop' ? difRutina(R.base, R.prop) : [], camb = dif.filter((x) => x.estado !== 'igual'), igual = dif.filter((x) => x.estado === 'igual');
  let body = '', foot = '';
  if (R.fase === 'prop') {
    body = `${rmBurbujas(R.hist.slice(-1))}
      ${camb.length ? `<div class="rm-sum" role="status"><b>Propuesta de la IA</b><span>${esc(rmResumen(camb))}</span></div>${camb.map(rmDiaHTML).join('')}${igual.length ? `<p class="small muted rm-same">Sin cambios: ${igual.map((x) => E.DIAS[x.d]).join(' · ')}</p>` : ''}`
        : `<div class="rm-sum" role="status"><b>Sin cambios aplicables</b><span>${(R.avisos || []).length ? 'La IA no ha devuelto ningún ejercicio que se pueda aplicar, aunque su mensaje diga lo contrario. No se guardará nada. Pide otro ajuste nombrando el ejercicio y el día.' : 'La propuesta es igual a lo que ya tienes. Pide otro ajuste con otras palabras.'}</span></div>`}
      ${(R.avisos || []).map((a) => `<p class="small muted rm-aviso">${esc(a)}</p>`).join('')}
      ${R.err ? `<div class="msg" role="alert">${esc(R.err)}</div>` : ''}
      ${R.prev ? '<button type="button" class="link rm-undo" data-act="rm-prev">Volver a la propuesta anterior</button>' : ''}`;
    foot = `<button type="button" class="btn block" data-act="rm-ok" ${R.saving || !camb.length ? 'disabled' : ''}>${R.saving ? '<span class="spinner"></span>' : 'Aceptar cambios'}</button>
         <div class="rm-two"><button type="button" class="btn quiet" data-act="rm-otro" ${R.saving ? 'disabled' : ''}>Pedir otro ajuste</button><button type="button" class="btn ghost" data-act="rm-cancel" ${R.saving ? 'disabled' : ''}>Dejar como estaba</button></div>`;
  } else {
    const dias = [...cur.dias].sort((a, b) => a - b).filter((d) => cur.sesiones[d]);
    const aviso = agotado
      ? (q.pro ? `<p class="small muted rch-lim" role="status">Has usado tus ${q.limite} ajustes PRO de hoy. Mañana tendrás otros ${q.limite}. Mientras tanto puedes editar los ejercicios a mano.</p>`
        : `<div class="rch-lim" role="status"><p><b>Has usado tus ${q.limite} ajustes de hoy.</b> ${PAGOS_ACTIVOS ? 'Pasa a PRO y tendrás' : 'Cadencia PRO, próximamente, tendrá'} hasta ${RCH_LIM_PRO} ajustes con IA al día.</p><button type="button" class="btn small" data-act="lim-pro">Ver Cadencia PRO</button></div>`) : '';
    body = `${betaProAvisoHTML(st.profile)}${R.hist.length ? `<div class="rm-chat" aria-label="Conversación">${rmBurbujas(R.hist)}</div>` : ''}
      ${R.prop ? `<p class="small muted rm-recap">Borrador actual: ${esc(rmResumen(rmCambios(R)) || 'sin cambios todavía')}. Tu rutina guardada no cambia hasta que aceptes.</p>` : ''}
      <div class="rm-sec"><span class="rm-lbl" id="rm-l-dia">¿Qué día quieres cambiar?</span>
        <div class="rm-dias" role="group" aria-labelledby="rm-l-dia"><button type="button" class="chip chipbtn ${R.dia < 0 ? 'on' : ''}" data-act="rm-dia" data-v="-1" aria-pressed="${R.dia < 0}" ${off ? 'disabled' : ''}>Toda la rutina</button>${dias.map((d) => `<button type="button" class="chip chipbtn ${R.dia === d ? 'on' : ''}" data-act="rm-dia" data-v="${d}" aria-pressed="${R.dia === d}" ${off ? 'disabled' : ''}>Día ${diaN(cur, d)} · ${esc(nombreCorto(cur.sesiones[d]))}</button>`).join('')}</div>
        <p class="small muted">${R.dia >= 0 ? `Solo se tocará el ${E.DIAS_LARGO[R.dia].toLowerCase()}. Para repartir o mover días, elige «Toda la rutina».` : 'La IA puede tocar cualquier día si hace falta.'}</p></div>
      <div class="rm-sec"><label class="rm-lbl" for="rm-in">Tu petición</label>
        <div class="rch-sug">${RM_SUG.map((t, i) => `<button type="button" class="chip chipbtn" data-act="rm-sug" data-v="${i}" ${off ? 'disabled' : ''}>${esc(t)}</button>`).join('')}</div>
        <textarea class="input rch-in rm-in" id="rm-in" data-rm rows="3" maxlength="${RM_MAX}" placeholder="Ej. Quiero añadir abductores el día de pierna" ${off ? 'disabled' : ''}>${esc(R.txt)}</textarea></div>
      <p class="small muted rm-q ${agotado ? 'zero' : ''}" id="rm-q" role="status">${esc(rchTxtCuota(q))}</p>
      ${R.busy ? '<p class="small muted" role="status"><span class="spinner"></span> Preparando tu propuesta…</p>' : ''}
      ${R.err ? `<div class="msg" role="alert">${esc(R.err)}</div>` : ''}${aviso}`;
    foot = `<button type="button" class="btn block" data-act="rm-send" ${R.busy || R.saving || agotado || R.txt.trim().length < 3 ? 'disabled' : ''}>${R.busy ? '<span class="spinner"></span>' : 'Proponer cambios'}</button>
      <div class="rm-two">${R.prop ? '<button type="button" class="btn quiet" data-act="rm-ver" ' + (R.busy ? 'disabled' : '') + '>Ver la propuesta</button>' : ''}<button type="button" class="btn ghost" data-act="rm-cancel" ${R.busy ? 'disabled' : ''}>${R.prop ? 'Dejar como estaba' : 'Cancelar'}</button></div>`;
  }
  if (R.confirmar) foot = `<div class="rm-conf" role="alertdialog" aria-label="Descartar la propuesta"><p><b>Tienes una propuesta sin aplicar.</b> Si sales, se descarta y tu rutina se queda como estaba.</p>
      <button type="button" class="btn block" data-act="rm-seguir">Seguir revisando</button><button type="button" class="btn ghost block" data-act="rm-cancel">Descartar propuesta</button></div>`;
  return `<div class="sheet-back" data-act="rm-salir"></div>
    <div class="sheet rmod" role="dialog" aria-modal="true" aria-label="Modificar rutina con IA">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:44px"></span><h2>Modificar rutina</h2><button type="button" class="iconbtn" data-act="rm-salir" aria-label="Cerrar">${I.close}</button></div>
      <p class="small muted rm-sub">${esc(nombre)} · ${R.fase === 'prop' ? 'Revisa la propuesta antes de guardar.' : 'Cuéntale a la IA qué quieres cambiar.'}</p>
      <div class="sheet-list rm-body" id="rm-body">${body}</div>
      <div class="sheet-foot rm-foot">${foot}</div>
    </div>`;
}
// Cuántos ajustes quedan hoy (no gasta ninguno); actualiza solo el texto para no pisar lo que se esté escribiendo.
async function rmEstado(forzar) {
  const R = st.rmod; if (!R || (R.cuota && !forzar) || R.cargando) return;
  R.cargando = true;
  try { R.cuota = await api.ajustarRutina({ modo: 'estado' }); if (st.re) chatDe(st.re).cuota = R.cuota; } catch (e) { /* sin red o servidor sin desplegar: se verá al enviar */ }
  R.cargando = false;
  if (st.rmod !== R || !R.cuota) return;
  if (rchCuota(R).quedan === 0) return render();
  const q = document.getElementById('rm-q'); if (q) q.textContent = rchTxtCuota(rchCuota(R));
}
function rmAbrir(rid) {
  const re = st.re; if (!re || re.src !== 'tab' || re.rid !== rid) return;
  const base = clone(re.draft);
  if (!base.dias.some((d) => base.sesiones[d] && base.sesiones[d].t === 'fuerza')) return toast('La IA solo ajusta rutinas con días de fuerza.');
  st.rmod = { rid, base, prop: null, prev: null, fase: 'ask', dia: -1, txt: '', busy: false, saving: false, err: '', msg: '', avisos: [], hist: [], cuota: re.chat && re.chat.cuota ? { ...re.chat.cuota } : null, confirmar: false, descartar: false };
  render(); rmEstado(true);
}
async function rmEnviar() {
  const R = st.rmod; if (!R || R.busy || R.saving) return;
  const q = rchCuota(R), txt = R.txt.trim();
  if (q.quedan === 0 || txt.length < 3) return;
  const cur = R.prop || R.base;
  if (R.dia >= 0 && !(cur.dias.includes(R.dia) && cur.sesiones[R.dia])) R.dia = -1;
  const dia = R.dia, instruccion = (dia >= 0 ? `Solo el ${E.DIAS_LARGO[dia].toLowerCase()} (día ${diaN(cur, dia)}, ${nombreCorto(cur.sesiones[dia]).slice(0, 20)}): ${txt}` : txt).slice(0, 300);
  R.busy = true; R.err = ''; render();
  try {
    const res = await api.ajustarRutina({ rutina: rutinaParaIA(cur), catalogo: catalogoParaIA(cur), contexto: contextoIA(cur), instruccion });
    if (st.rmod !== R) return; // cerró el panel mientras esperaba
    let draft, avisos;
    if (dia >= 0) { // con un día elegido solo cuenta ese día: los demás se conservan tal cual, diga lo que diga la IA
      const x = (res.dias || []).find((z) => Number(z.dia) === dia && Number(z.origen) === dia);
      if (!x) { draft = cur; avisos = [`La IA no ha dejado el ${E.DIAS_LARGO[dia].toLowerCase()} como se esperaba y no se ha cambiado nada. Prueba con otras palabras o elige «Toda la rutina».`]; }
      else { const r2 = aplicarAjusteIA(cur, { ...res, dias: [x] }); draft = clone(cur); draft.sesiones[dia] = r2.draft.sesiones[dia]; draft.tipos = r2.draft.tipos; avisos = r2.avisos; }
    } else ({ draft, avisos } = aplicarAjusteIA(cur, res));
    R.prev = R.prop ? { prop: R.prop, msg: R.msg, avisos: R.avisos } : null;
    R.prop = draft; R.msg = String(res.mensaje || 'He preparado una propuesta.'); R.avisos = avisos; R.hist.push({ q: txt, a: R.msg, dia });
    R.cuota = { usadas: res.usadas, quedan: res.quedan, limite: res.limite, pro: res.pro }; if (st.re) chatDe(st.re).cuota = R.cuota; R.txt = ''; R.fase = 'prop'; R.confirmar = false;
  } catch (e) {
    reportarIA(api, 'Modificar rutina IA', e);
    if (st.rmod !== R) return;
    const d = e && e.details;
    if (d && d.codigo === 'ajustes-limite') { R.cuota = { usadas: d.usadas, quedan: 0, limite: d.limite, pro: d.pro }; if (st.re) chatDe(st.re).cuota = R.cuota; if (d.pro) R.err = e.message; }
    else R.err = e && e.code === 'rutina/vacia' ? 'La IA no ha devuelto una rutina válida. Prueba con otras palabras (esta solicitud sí cuenta).' : errorText(e);
  }
  R.busy = false; render();
  const ta = document.getElementById('rm-in'); if (R.fase === 'ask' && ta) ta.focus();
}
// «Aceptar cambios»: aquí (y solo aquí) se sobrescribe la rutina guardada. saveRutina valida (normRutina) y conserva id, nombre y código de compartir.
async function rmAceptar() {
  const R = st.rmod; if (!R || R.busy || R.saving || !R.prop || !rmCambios(R).length) return;
  R.saving = true; R.err = ''; render();
  try {
    const err = await saveRutina(R.prop, R.rid);
    if (st.rmod !== R) return;
    if (err) { R.saving = false; R.err = err; return render(); }
    st.rmod = null; st.re = null; render(); toast('Rutina actualizada');
  } catch (e) { if (st.rmod !== R) return; R.saving = false; R.err = errorText(e); render(); }
}
// Cierre «suave» (fondo, X, arrastrar, Esc): con una propuesta sin aplicar pide confirmación; «Dejar como estaba» (rm-cancel) descarta directamente pasando por la animación de cierre.
function rmSalir() {
  const R = st.rmod; if (!R) return;
  if (R.busy || R.saving) return toast(R.saving ? 'Guardando la rutina…' : 'La IA está preparando tu propuesta…');
  if (!R.descartar && R.prop && rmCambios(R).length && !R.confirmar) { R.confirmar = true; return render(); }
  st.rmod = null; render();
}
function rmClick(act, b) {
  const R = st.rmod; if (!R) return false;
  if (act === 'rm-salir') { rmSalir(); return true; }
  if (act === 'rm-cancel') { if (R.busy || R.saving) return true; R.descartar = true; const f = document.querySelector('.sheet-back[data-act="rm-salir"]'); if (f) f.click(); else rmSalir(); return true; }
  if (act === 'rm-seguir') { R.confirmar = false; render(); return true; }
  if (act === 'rm-dia') { if (!R.busy) { R.dia = Number(b.dataset.v); render(); } return true; }
  if (act === 'rm-sug') { R.txt = RM_SUG[Number(b.dataset.v)] || ''; R.err = ''; render(); const ta = document.getElementById('rm-in'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } return true; }
  if (act === 'rm-send') { rmEnviar(); return true; }
  if (act === 'rm-ok') { rmAceptar(); return true; }
  if (act === 'rm-otro') { R.fase = 'ask'; R.err = ''; R.txt = ''; R.confirmar = false; render(); const ta = document.getElementById('rm-in'); if (ta) ta.focus(); return true; }
  if (act === 'rm-ver') { if (R.prop) { R.fase = 'prop'; R.err = ''; render(); } return true; }
  if (act === 'rm-prev') { if (R.prev && !R.busy) { R.prop = R.prev.prop; R.msg = R.prev.msg; R.avisos = R.prev.avisos; R.prev = null; R.hist.pop(); R.err = ''; render(); } return true; }
  return false;
}

// Limpia y valida la rutina antes de guardarla. Devuelve { rutina } o { error }.
function normRutina(R) {
  const used = [...new Set(R.dias.map((d) => R.sesiones[d].t))];
  const out = { tipos: used.length ? used : R.tipos, otro: String(R.otro || '').trim().slice(0, 30), dias: [...R.dias].sort((a, b) => a - b), modo: R.modo,
    split: R.split || 'auto', exp: R.exp || '', equipo: R.equipo || null, eqSel: R.eqSel || [], donde: dondeDe(R.donde), flex: !!R.flex, deporte: R.deporte || '', prio: RW_PRIO.some(([k]) => k === R.prio) ? R.prio : '', minutos: E.minutosDe(R.minutos), sesiones: {} };
  for (const d of out.dias) {
    const s = R.sesiones[d];
    const o = { t: s.t, nombre: String(s.nombre || '').trim().slice(0, 40) || RT[s.t] };
    if (s.t === 'fuerza') {
      if (!s.ej.length) return { error: `Añade al menos un ejercicio al ${E.DIAS_LARGO[d].toLowerCase()}, o cambia ese día a otro tipo de entreno.` };
      if (s.foco) o.foco = s.foco;
      o.ej = s.ej.map((e) => {
        const sr = Math.round(num(e.series)); const x = E.ejercicio(e.n);
        if (E.esCinta(e)) { // intervalos de la cinta: números o vacío; sin tiempo no se guardan
          const rango = (v, lo, hi) => { const n = num(v); return String(v ?? '').trim() !== '' && n >= lo && n <= hi ? Math.round(n * 10) / 10 : ''; };
          const ints = intervalosDe(e).map((q) => ({ tiempo: rango(q.tiempo, 0.5, 600), velocidad: rango(q.velocidad, 0.5, 30), inclinacion: rango(q.inclinacion, 0, 30) })).filter((q) => q.tiempo !== '').slice(0, 20);
          const tot = ints.reduce((a, q) => a + q.tiempo, 0);
          const rc = { n: E.canon(e.n), m: 'cardio', series: Math.max(1, ints.length), reps: `${nf(tot || 20)} min`, intervalos: ints.length ? ints : [{ tiempo: 20, velocidad: '', inclinacion: '' }] };
          const gc = guiaLimpia(e.guia); if (gc) rc.guia = gc;
          return rc;
        }
        const base = { n: e.n, m: e.m || (x ? x.m : ''), series: sr >= 1 && sr <= 10 ? sr : 3, reps: String(e.reps || '').trim().slice(0, 20) || '10' };
        const gj = guiaLimpia(e.guia); if (gj) base.guia = gj;
        if (E.INTENSIDADES[e.int]) base.int = e.int;
        return base;
      });
    } else {
      const m = Math.round(num(s.min));
      o.min = m >= 5 && m <= 600 ? m : 60;
      if (s.t === 'bici' || s.t === 'cardio') { o.ses = s.ses || null; const k = num(s.km); if (k > 0 && k <= 500) o.km = Math.round(k * 10) / 10; const gs = s.t === 'cardio' ? guiaLimpia(s.guia) : null; if (gs) o.guia = gs; }
      else o.det = String(s.det || '').trim().slice(0, 80);
    }
    out.sesiones[d] = o;
  }
  return { rutina: out };
}

// Los días de entreno de la rutina activa cambian el nivel de actividad «Auto»: se actualizan las calorías guardadas.
function recalc(data) {
  const kg = st.weights.length ? st.weights[st.weights.length - 1].kg : st.profile.pesoKg, c = CAL.resumen({ ...st.profile, ...data }, kg);
  if (c) data.calorias = c;
}

// rid: la rutina que estás editando; sin rid se crea una nueva (y pasa a ser la activa).
async function saveRutina(R, rid) {
  const res = normRutina(R);
  if (res.error) return res.error;
  const list = rutinasList(), act = rutinaOf(), id = rid || nidR(), prev = list.find((x) => x.id === id);
  if (!prev && sobreLimite('rutinas')) { st.limite = { tipo: 'rutinas' }; return `Límite gratuito alcanzado (${LIM_FREE}/${LIM_FREE}). Desbloquea rutinas ilimitadas con Cadencia PRO`; }
  const rut = { ...res.rutina, id, nombre: (prev && prev.nombre) || (list.length ? `Rutina ${list.length + 1}` : 'Mi rutina'), ...(prev && prev.shareCode ? { shareCode: prev.shareCode } : {}) };
  const data = { rutinas: prev ? list.map((x) => (x.id === id ? rut : x)) : [...list, rut] };
  if (!act || act.id === id || (!rid && !cicloInfo())) data.rutina = rut; // con el ciclo activo, una rutina nueva no pasa a ser la activa
  if (rut.tipos.includes('bici') && st.profile.ciclismo !== true) data.ciclismo = true;
  recalc(data);
  await api.saveProfile(st.user.uid, data);
  st.profile = { ...st.profile, ...data };
  return '';
}
async function saveRutinas(list, activa) {
  const data = { rutinas: list };
  if (activa) data.rutina = activa;
  recalc(data);
  await api.saveProfile(st.user.uid, data);
  st.profile = { ...st.profile, ...data };
}

/* ---------- sección Rutina ---------- */
function wkRutina() {
  const list = rutinasList(), act = rutinaOf(), mod = !!st.rutMod, ciclo = cicloInfo();
  const abierta = list.find((x) => x.id === st.rutSel) || null;
  if (abierta && (!st.re || st.re.src !== 'tab' || st.re.rid !== abierta.id)) { st.re = reNew(clone(abierta), 'tab'); st.re.rid = abierta.id; }
  if (!abierta && st.re && st.re.src === 'tab') st.re = null;
  const nSes = (x) => `${x.dias.length} ${x.dias.length === 1 ? 'sesión' : 'sesiones'}`;
  const resumen = (x) => `${nSes(x)} · ${x.tipos.filter((t) => CICLISMO || t !== 'bici').map((t) => (t === 'otro' && x.otro ? x.otro : RT[t])).join(', ')}`;
  const cuerpo = (r) => {
    const re = st.re, esActiva = r.id === act.id;
    const split = r.tipos.includes('fuerza') && r.split && E.SPLITS[r.split] ? ` · ${E.SPLITS[r.split].t}` : '';
    return `<div class="rutbody" id="rut-${esc(r.id)}">
      <label class="field"><span>Nombre de la rutina</span><input class="input" data-rutname maxlength="30" value="${esc(r.nombre || '')}"></label>
      <p><b>${nSes(r)}</b> · ${r.tipos.filter((t) => CICLISMO || t !== 'bici').map((t) => (t === 'otro' && r.otro ? r.otro : RT[t])).join(', ')}${esc(split)}</p>
      <p class="small muted">${r.modo === 'propuesta' ? 'Propuesta de la app según tus objetivos.' : 'Rutina creada por ti.'} Toca «Cambiar» en un ejercicio o sesión para ver alternativas.</p>
      ${esActiva ? '' : ciclo ? '<p class="small muted">Con el ciclo semanal activo, la rutina en uso cambia sola cada lunes.</p>' : `<button class="btn block" data-act="rut-use">Usar esta rutina</button>`}
      <div class="rut-acts">
        <button class="btn small rut-mod-ia" data-act="rm-open" data-rid="${esc(r.id)}">${I.brain} Modificar</button>
        <button class="btn ghost small" data-act="rw-start" data-rid="${esc(r.id)}">Cambiar sesiones o tipos</button>
        <button class="btn ghost small" data-act="rut-dup">Duplicar</button>
        <button class="btn ghost small" data-act="rut-share">${I.share} Compartir</button>
      </div>
      ${editorHTML(re)}
      ${re.msg ? `<div class="msg" role="alert">${esc(re.msg)}</div>` : ''}
    </div>`;
  };
  return `<section class="card">
      <div class="card-head"><h2>Mis rutinas</h2><span class="head-acts">
        <button type="button" class="iconbtn ${mod ? 'on' : ''}" data-act="rut-mod" aria-pressed="${mod}" aria-label="${mod ? 'Terminar de editar rutinas' : 'Editar o borrar rutinas'}">${mod ? I.check : I.pencil}</button>
        <button class="chip chipbtn" data-act="rut-imp">Importar</button><button class="chip chipbtn" data-act="rut-new">${I.plus} Nueva</button></span></div>
      <button type="button" class="ciclo-acc ${ciclo ? 'on' : ''}" data-act="ciclo-open" aria-label="Ciclo semanal: ${ciclo ? `activo, ${ciclo.totalWeeks} semanas` : 'desactivado'}"><span class="ciclo-ico" aria-hidden="true">↻</span><b>Ciclo semanal</b><small>${ciclo ? `Activo · ${ciclo.totalWeeks} semanas` : 'Desactivado'}</small></button>
      <div class="rutacc">${list.map((x) => {
        const open = abierta && abierta.id === x.id;
        return `<div class="rutitem ${open ? 'open' : ''}">
          <div class="rutline">
            <button type="button" class="rutrow ${open ? 'on' : ''}" data-act="rut-sel" data-v="${esc(x.id)}" aria-expanded="${open}" aria-controls="rut-${esc(x.id)}">
              <span><b>${esc(x.nombre || 'Rutina')}</b><small class="muted">${esc(resumen(x))}</small></span>${x.id === act.id ? '<span class="tag ok">En uso</span>' : ''}<span class="chev" aria-hidden="true">${I.chev}</span></button>
            ${mod ? `<button type="button" class="iconbtn" data-act="rut-edit" data-v="${esc(x.id)}" aria-label="Editar ${esc(x.nombre || 'rutina')}">${I.pencil}</button><button type="button" class="iconbtn bad" data-act="rut-del-ask" data-v="${esc(x.id)}" aria-label="Borrar ${esc(x.nombre || 'rutina')}">${I.trash}</button>` : ''}
          </div>
          ${open ? cuerpo(x) : ''}
        </div>`;
      }).join('')}</div>
    </section>
    ${abierta ? `<div class="savebar" id="re-savebar" ${st.re.dirty ? '' : 'hidden'}><button type="button" class="btn block" data-act="re-save">Guardar cambios</button></div>` : ''}`;
}
// Compartir: muestra el código; Importar: pide un código y copia la rutina a tu cuenta.
function rutShareSheetHTML() {
  const S = st.rutShare, imp = S.mode === 'import';
  return `<div class="sheet-back" data-act="rut-share-close"></div>
    <div class="sheet short" role="dialog" aria-modal="true" aria-label="${imp ? 'Importar rutina' : 'Compartir rutina'}">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><button type="button" class="iconbtn" data-act="rut-share-close" aria-label="Cerrar">${I.back}</button><h2>${imp ? 'Importar rutina' : 'Compartir rutina'}</h2><span style="width:36px"></span></div>
      <div class="sheet-list form-grid">${imp ? `
        <p class="small muted">Escribe el código de 6 caracteres que te han pasado. Se añadirá una copia a tus rutinas.</p>
        <label class="field"><span>Código</span><input class="input code-in" id="rut-code" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="ABC123"></label>
        ${S.msg ? `<div class="msg" role="alert">${esc(S.msg)}</div>` : ''}
        <button type="button" class="btn block" data-act="rut-imp-go" ${S.busy ? 'disabled' : ''}>${S.busy ? '<span class="spinner"></span>' : 'Importar'}</button>`
      : S.code ? `
        <p class="small muted">Pásale este código a quien quieras. Podrá importar «${esc(S.nombre || 'tu rutina')}» desde Entreno → Importar.</p>
        <div class="share-code" aria-label="Código de la rutina">${esc(S.code)}</div>
        <button type="button" class="btn block" data-act="rut-copy" data-v="${esc(S.code)}">Copiar código</button>
        <p class="small muted">Si cambias la rutina, vuelve a pulsar Compartir para actualizar lo que verán.</p>`
      : '<p><span class="spinner"></span> Generando código…</p>'}</div>
    </div>`;
}
// Modal «Ciclo semanal»: activar/desactivar y elegir qué rutina va en cada semana. st.ciclo = { on, ids, msg, busy }.
function cicloSheetHTML() {
  const C = st.ciclo, list = rutinasList(), pocas = list.length < 2;
  const opts = (sel) => list.map((r) => `<option value="${esc(r.id)}" ${r.id === sel ? 'selected' : ''}>${esc(r.nombre || 'Rutina')}</option>`).join('');
  const fila = (id, i) => `<div class="ciclo-fila"><label class="field"><span>Semana ${i + 1}</span><select class="input" data-ciclo="${i}">${opts(id)}</select></label>${i >= 2 ? `<button type="button" class="iconbtn" data-act="ciclo-quitar" data-v="${i}" aria-label="Quitar semana ${i + 1}">✕</button>` : ''}</div>`;
  return `<div class="sheet-back" data-act="ciclo-close"></div>
    <div class="sheet short ciclo-sheet" role="dialog" aria-modal="true" aria-label="Ciclo semanal">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><button type="button" class="iconbtn" data-act="ciclo-close" aria-label="Cerrar">${I.back}</button><h2>Ciclo semanal</h2><span style="width:36px"></span></div>
      <div class="sheet-list form-grid">
        <div class="ciclo-sw"><span><b>Alternar rutinas cada semana</b><small class="muted">Cada lunes pasa a la rutina de la semana siguiente.</small></span>
          <button type="button" class="switch" role="switch" data-act="ciclo-on" aria-checked="${C.on}" aria-label="Alternar rutinas cada semana" ${pocas ? 'disabled' : ''}><i></i></button></div>
        ${pocas ? '<p class="small muted">Necesitas al menos 2 rutinas. Crea o importa otra en «Nueva».</p>' : C.on ? `
        ${C.ids.map(fila).join('')}
        ${C.ids.length < CICLO_MAX ? `<button type="button" class="btn ghost small ciclo-add" data-act="ciclo-add">+ Añadir semana</button>` : ''}
        <p class="small muted">Al guardar, esta semana pasa a ser la Semana 1.</p>` : ''}
        ${C.msg ? `<div class="msg" role="alert">${esc(C.msg)}</div>` : ''}
        <button type="button" class="btn block" data-act="ciclo-save" ${C.busy || pocas ? 'disabled' : ''}>${C.busy ? '<span class="spinner"></span>' : 'Guardar'}</button>
      </div>
    </div>`;
}
function rutDelSheetHTML() {
  const r = rutinasList().find((x) => x.id === st.rutDelAsk), esAct = r && rutinaOf() && r.id === rutinaOf().id, otras = rutinasList().length - 1;
  return `<div class="sheet-back" data-act="rut-del-no"></div>
    <div class="sheet short" role="alertdialog" aria-modal="true" aria-label="Borrar rutina">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><button type="button" class="iconbtn" data-act="rut-del-no" aria-label="Cancelar">${I.back}</button><h2>Borrar rutina</h2><span style="width:36px"></span></div>
      <div class="sheet-list form-grid">
        <p>¿Borrar la rutina <b>${esc(r ? r.nombre || 'Rutina' : '')}</b>?</p>
        <p class="small muted">${esAct ? (otras ? 'Es la que usas ahora: pasarás a usar otra de tus rutinas. ' : 'Es tu única rutina: tendrás que crear otra para ver tu semana. ') : ''}No se puede deshacer.</p>
        <button type="button" class="btn block danger-solid" data-act="rut-del-yes">Borrar rutina</button>
        <button type="button" class="btn ghost block" data-act="rut-del-no">Cancelar</button>
      </div>
    </div>`;
}

/* ---------- asistente para crear la rutina (una pregunta por pantalla) ---------- */
const RW_MAIN = [
  { id: 'fuerza', t: 'Fuerza', s: 'Gimnasio, calistenia…', ico: () => I.dumb },
  ...(CICLISMO ? [{ id: 'bici', t: 'Bici', s: 'Carretera, rodillo…', ico: () => I.bike }] : []),
  { id: 'cardio', t: 'Running', s: 'Correr en calle, cinta o monte', ico: () => I.pulse },
  { id: 'otro', t: 'Otro deporte', s: 'Fútbol, natación…', ico: () => I.ball },
];
const RW_EXP = [['nuevo', 'Debutante'], ['meses', 'Unos meses'], ['anio', 'Alrededor de 1 año'], ['anios', 'Años'], ['compite', 'Compito']];
// Qué quieres priorizar (decide cuántos días de pierna y de torso lleva la semana). Sin elegir, la mujer parte de «Glúteo y pierna».
const RW_PRIO = [['inferior', 'Glúteo y pierna', 'Más días y más volumen de tren inferior'], ['torso', 'Pecho y espalda', 'Más días de tren superior'], ['brazos', 'Hombros y brazos', 'Más trabajo de hombro y brazo'], ['equilibrado', 'Todo equilibrado', 'Reparto parejo entre tren superior e inferior']];
const prioDePerfil = (p = {}) => { const r = p.rutina && p.rutina.prio; return RW_PRIO.some(([k]) => k === r) ? r : p.sexo === 'mujer' ? 'inferior' : 'equilibrado'; };
const RW_DONDE = [['gym', 'Gimnasio', 'Máquinas, poleas y peso libre'], ['casa', 'Casa', 'Con poco o ningún material'], ['parque', 'Parque', 'Barras, paralelas y tu peso']];
const RW_MAT = [['maquina', 'Máquinas / poleas'], ['mancuernas', 'Mancuernas'], ['barra', 'Barras'], ['banda', 'Bandas elásticas'], ['kettlebell', 'Kettlebells'], ['ninguno', 'Solo peso corporal']];
const RW_DIV = [['ppl', 'Push · Pull · Legs', 'Empuje, tirón y pierna'], ['tp', 'Torso / Pierna', 'Tren superior e inferior'], ['full', 'Full body', 'Todo el cuerpo cada día'], ['weider', 'Un músculo por día', 'Pecho, espalda, pierna, hombro y brazos'], ['deporte', 'Fuerza para deporte', 'Potencia y core para tu deporte'], ['custom', 'Personalizado', 'Tú decides qué haces cada día']];
const RW_DEPORTES = ['Fútbol', 'Baloncesto', ...(CICLISMO ? ['Bici'] : []), 'Pádel', 'Tenis', 'Natación', 'Running', 'Esquí'];
const EQ_DEF = { gym: ['maquina', 'mancuernas', 'barra'], casa: ['ninguno'], parque: ['ninguno'] };
// «Dónde entrenas» es una lista (['gym', 'casa']). Las rutinas guardadas antes con un solo texto ('gym') se leen como ['gym'].
const dondeDe = (x) => (Array.isArray(x) ? x : x ? [x] : []).filter((k) => EQ_DEF[k]);
// Material por defecto de los sitios elegidos; «ninguno» (peso corporal) solo si no hay nada más.
const eqDeDonde = (ds) => { const eq = [...new Set(ds.flatMap((k) => EQ_DEF[k]))]; return eq.length > 1 ? eq.filter((x) => x !== 'ninguno') : eq; };
// Lo que se contestó en el cuestionario inicial (experiencia, dónde, material, días por semana y minutos por sesión) precarga una rutina NUEVA; se puede cambiar paso a paso.
function inicioDesdePerfil() {
  const p = st.profile || {};
  return { exp: RW_EXP.some(([k]) => k === p.experiencia) ? p.experiencia : '', donde: dondeDe(p.donde), eq: Array.isArray(p.eqSel) ? [...p.eqSel] : [], n: p.diasSemana >= 1 && p.diasSemana <= 7 ? p.diasSemana : 0, prio: prioDePerfil(p), minutos: E.minutosDe(p.minutosSesion) };
}
const rwSteps = (o) => {
  if (o.main === 'fuerza') return ['tipo', 'exp', 'donde', 'material', 'n', 'dias', 'modo', ...(o.modo === 'propia' ? ['division'] : ['prio']), 'editor'];
  if (o.main === 'bici' || o.main === 'cardio') return ['tipo', 'exp', 'n', 'modo', 'editor'];
  if (o.main === 'otro') return ['tipo', 'otro', 'n', 'editor'];
  return ['tipo'];
};
const rwStep = (o) => rwSteps(o)[o.step] || 'tipo';
const expBars = (k) => `<span class="bars" aria-hidden="true">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= k ? 'on' : ''}" style="height:${6 + i * 3}px"></i>`).join('')}</span>`;

function rwStart(rid, nueva) {
  const r = nueva ? null : rutinasList().find((x) => x.id === rid) || rutinaOf();
  if (!r && sobreLimite('rutinas')) return avisoLimite('rutinas'); // crear una rutina nueva
  const base = { step: 0, main: '', exp: '', donde: [], eq: [], n: 0, dias: [], flex: false, prio: prioDePerfil(st.profile), minutos: E.minutosDe(st.profile && st.profile.minutosSesion), modo: '', division: '', deporte: '', otro: '', msg: '', anim: 'fwd' };
  st.rw = r
    ? { ...base, rid: r.id, main: r.tipos[0] || '', otro: r.otro || '', n: r.dias.length, dias: [...r.dias], flex: !!r.flex, exp: r.exp || '', donde: dondeDe(r.donde), eq: r.eqSel ? [...r.eqSel] : [], deporte: r.deporte || '', ...(r.minutos ? { minutos: E.minutosDe(r.minutos) } : {}) }
    : { ...base, nueva: true, ...inicioDesdePerfil() };
  st.re = null;
  render(); window.scrollTo(0, 0);
}

function rwCanNext() {
  const o = st.rw, s = rwStep(o);
  if (s === 'tipo') return !!o.main;
  if (s === 'exp') return !!o.exp;
  if (s === 'donde') return o.donde.length > 0;
  if (s === 'material') return o.eq.length > 0;
  if (s === 'otro') return o.otro.trim().length > 0;
  if (s === 'n') return o.n > 0;
  if (s === 'dias') return o.n > 0;
  if (s === 'prio') return !!o.prio;
  if (s === 'modo') return !!o.modo;
  if (s === 'division') return !!o.division && (o.division !== 'deporte' || !!o.deporte);
  return true;
}

function viewRutWizard() {
  const o = st.rw, s = rwStep(o), steps = rwSteps(o), total = steps.length;
  const pct = o.main ? Math.min(100, ((o.step + 1) / total) * 100) : 8;
  const tick = (on) => `<span class="tick">${on ? I.check : ''}</span>`;
  const ch = (act, v, on, inner, extra = '') => `<button type="button" class="choice" data-act="${act}" data-v="${esc(v)}" aria-pressed="${on}" ${extra}>${inner}</button>`;
  let body = '', next = 'Siguiente', hint = '';
  if (s === 'tipo') {
    body = `<h1 class="ob-title">¿Qué tipo de entreno haces?</h1>
      <div class="choices big">${RW_MAIN.map((x) => ch('rw-main', x.id, o.main === x.id, `<span class="ico">${x.ico()}</span><span class="t">${x.t}<small>${x.s}</small></span>${tick(o.main === x.id)}`)).join('')}</div>`;
    hint = 'Toca una opción para continuar.';
  } else if (s === 'exp') {
    body = `<h1 class="ob-title">¿Cuánta experiencia tienes${o.main === 'fuerza' ? ' con las pesas' : o.main === 'bici' ? ' en bici' : ''}?</h1>
      <div class="choices big">${RW_EXP.map(([k, t], i) => ch('rw-exp', k, o.exp === k, `<span class="t">${t}</span>${expBars(i + 1)}`)).join('')}</div>`;
  } else if (s === 'donde') {
    body = `<h1 class="ob-title">¿Dónde entrenas?</h1>
      <p class="ob-sub">Marca todos los sitios donde entrenas.</p>
      <div class="choices big">${RW_DONDE.map(([k, t, sub]) => ch('rw-donde', k, o.donde.includes(k), `<span class="t">${t}<small>${sub}</small></span>${tick(o.donde.includes(k))}`)).join('')}</div>`;
  } else if (s === 'material') {
    body = `<h1 class="ob-title">¿Qué material tienes?</h1><p class="ob-sub">Marca todo lo que puedas usar. Solo te propondremos ejercicios con eso.</p>
      <div class="choices">${RW_MAT.map(([k, t]) => ch('rw-eq', k, o.eq.includes(k), `<span class="ico">${eqIcon(k === 'ninguno' ? 'corporal' : k)}</span><span class="t">${t}</span>${tick(o.eq.includes(k))}`)).join('')}</div>`;
  } else if (s === 'otro') {
    body = `<h1 class="ob-title">¿Qué deporte practicas?</h1>
      <label class="field"><span>Deporte</span><input class="input" data-rw="otro" value="${esc(o.otro)}" maxlength="30" placeholder="Ej. Fútbol, natación…" autocomplete="off"></label>
      <div class="chips">${RW_DEPORTES.map((d) => `<button type="button" class="chip chipbtn ${o.otro === d ? 'on' : ''}" data-act="rw-dep-otro" data-v="${esc(d)}">${esc(d)}</button>`).join('')}</div>`;
  } else if (s === 'n') {
    body = `<h1 class="ob-title">¿Cuántas sesiones tiene tu rutina?</h1><p class="ob-sub">Día 1, Día 2… Las haces en orden, el día de la semana que te venga bien.</p>
      <div class="numgrid big">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button type="button" class="numbtn num" data-act="rw-n" data-v="${n}" aria-pressed="${o.n === n}">${n}</button>`).join('')}</div>`;
    if (o.main === 'otro') next = 'Crear rutina';
  } else if (s === 'dias') { // (88) sin días fijos: este paso solo pregunta la duración (solo fuerza)
    body = `<h1 class="ob-title">¿Cuánto dura cada sesión?</h1><p class="ob-sub">Sin días fijos: haz cada sesión el día que te venga bien.</p>
      ${minutosSegHTML(o.minutos, 'rw-min', 'Duración por sesión', 'Ajusta cuántos ejercicios y series lleva cada día.')}`;
  } else if (s === 'prio') {
    const mujer = st.profile && st.profile.sexo === 'mujer';
    body = `<h1 class="ob-title">¿Qué quieres priorizar?</h1>
      <p class="ob-sub">Repartimos los días de pierna y de torso según esto, tu nivel y tus ${o.n || ''} días.</p>
      <div class="choices big">${RW_PRIO.map(([k, t, sub]) => ch('rw-prio', k, o.prio === k, `<span class="t">${t}<small>${sub}</small></span>${tick(o.prio === k)}`)).join('')}</div>`;
    hint = mujer ? 'Te lo hemos preseleccionado según tu perfil. Puedes cambiarlo.' : 'Si dudas, elige «Todo equilibrado».';
    next = 'Crear rutina';
  } else if (s === 'modo') {
    const goals = (st.profile.objetivos || []).map(goalById).filter(Boolean).map((g) => g.t.toLowerCase());
    const prop = o.main === 'cardio' ? 'Plan de running con rodajes suaves, series y tirada larga' : o.main === 'bici' ? 'Base aeróbica en zona 2, series y salida larga' : `Adaptada a tus objetivos${goals.length ? ': ' + goals.join(', ') : ''}`;
    body = `<h1 class="ob-title">¿Cómo quieres tu rutina?</h1>
      <div class="choices big">
        ${ch('rw-modo', 'propuesta', o.modo === 'propuesta', `<span class="ico">${I.spark}</span><span class="t">Te proponemos una<small>${esc(prop)}</small></span>${tick(o.modo === 'propuesta')}`)}
        ${ch('rw-modo', 'propia', o.modo === 'propia', `<span class="ico">${I.pencil}</span><span class="t">Personalizada<small>${o.main === 'fuerza' ? 'Eliges la división y los ejercicios de cada día' : 'Pones tú los km o el tiempo de cada día'}</small></span>${tick(o.modo === 'propia')}`)}
      </div>`;
  } else if (s === 'division') {
    body = `<h1 class="ob-title">Elige tu división</h1>
      <div class="choices big">${RW_DIV.map(([k, t, sub]) => ch('rw-div', k, o.division === k, `<span class="t">${t}<small>${sub}</small></span>${tick(o.division === k)}`)).join('')}</div>
      ${o.division === 'deporte' ? `<div class="field"><span>¿Para qué deporte?</span><div class="chips">${RW_DEPORTES.map((d) => `<button type="button" class="chip chipbtn ${o.deporte === d ? 'on' : ''}" data-act="rw-dep" data-v="${esc(d)}">${esc(d)}</button>`).join('')}</div></div>` : ''}`;
    if (o.division === 'deporte') next = 'Crear rutina';
  } else {
    const km = o.main === 'bici' || o.main === 'cardio';
    body = `<h1 class="ob-title">${o.modo === 'propuesta' ? 'Tu rutina propuesta' : 'Programa tus días'}</h1>
      <p class="ob-sub">${o.modo === 'propuesta' ? 'Toca «Cambiar» para ver alternativas y ajusta ' + (km ? 'los km o el tiempo' : 'lo que quieras') + '.' + (o.main === 'fuerza' ? ' Puedes mover los días con los botones de cada uno o pedirle un cambio a la IA al final.' : '') : km ? 'Elige la sesión de cada día y pon su objetivo de km o de tiempo.' : o.main === 'fuerza' ? 'Añade los ejercicios exactos de cada día.' : 'Pon el tiempo y una nota en cada día.'}</p>
      ${o.flex ? '<p class="small muted">Los días son orientativos: puedes entrenar otro día y registrarlo igual.</p>' : ''}
      ${editorHTML(st.re)}
      ${o.main !== 'otro' ? `<button type="button" class="btn quiet small" data-act="re-mix" aria-pressed="${!!st.re.mix}">${st.re.mix ? 'Un solo tipo de entreno' : 'Mezclar tipos de entreno'}</button>` : ''}
      ${o.main === 'fuerza' ? rchHTML(st.re) : ''}`;
    next = 'Guardar rutina';
  }
  const msg = s === 'editor' ? st.re.msg : o.msg;
  const anim = o.anim ? ` step-in ${o.anim}` : ''; o.anim = null;
  const volvio = (o.maxStep || 0) > o.step; // si ya habías avanzado y has vuelto atrás, hay botón para seguir
  const showNext = volvio || (!(['tipo', 'exp', 'modo'].includes(s)) && !(s === 'n') && !(s === 'division' && o.division !== 'deporte'));
  return `<form class="screen" data-form="rw" novalidate>
    <div class="ob-top">
      <button type="button" class="ob-back" data-act="rw-back" aria-label="${o.step === 0 ? 'Cerrar' : 'Atrás'}">${o.step === 0 ? I.close : I.back}</button>
      <div class="ob-track" aria-hidden="true" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <span class="ob-count">${s !== 'editor' && o.main ? `${o.step + 1} de ${total}` : ''}</span>
    </div>
    <div class="ob-body${anim}">${body}${hint ? `<p class="small muted">${hint}</p>` : ''}${msg ? `<div class="msg" role="alert">${esc(msg)}</div>` : ''}</div>
    <div class="ob-foot">${showNext || s === 'editor' ? `<button class="btn block" type="submit" data-rwnext ${rwCanNext() && !o.saving ? '' : 'disabled'}>${o.saving ? '<span class="spinner"></span>' : next}</button>` : ''}</div>
  </form>`;
}

// Lo que has respondido → configuración para el motor de rutinas.
function rwCfg(o) {
  const fuerza = o.main === 'fuerza';
  const gymCompleto = o.donde.includes('gym') && ['maquina', 'mancuernas', 'barra'].every((x) => o.eq.includes(x)) && !o.eq.includes('ninguno');
  return { tipos: [o.main], dias: o.dias.length === o.n ? [...o.dias] : [...E.DIAS_DEF[o.n]], // (88) la clave 0-6 solo ordena las sesiones otro: o.main === 'otro' ? o.otro.trim() : '',
    split: 'auto', exp: o.exp, sexo: st.profile && st.profile.sexo, prio: fuerza ? o.prio : '', equipo: fuerza ? E.expandirEquipo(gymCompleto ? ['gym'] : o.eq) : null, run: o.main === 'cardio', escalar: o.main === 'bici' || o.main === 'cardio', minutos: E.minutosDe(o.minutos) };
}
// Rutina personalizada de fuerza: los días ya traen su enfoque (Push, Pierna…) pero sin ejercicios.
function rwPersonalizada(o) {
  const cfg = rwCfg(o), R = E.rutinaVacia(cfg, st.profile.objetivos);
  if (o.main === 'fuerza') {
    const split = o.division === 'deporte' ? (o.deporte === 'Bici' ? 'cicl' : 'dep') : o.division === 'custom' ? 'auto' : o.division;
    R.split = split;
    if (o.division !== 'custom') {
      const ord = E.splitOrden(split, R.dias.length, goalsKind());
      R.dias.forEach((d, i) => { const key = ord[i % ord.length]; R.sesiones[d] = { t: 'fuerza', nombre: E.SES_FUERZA[key].n, foco: key, ej: [] }; });
    }
  }
  return R;
}
// Mismas respuestas del asistente = mismo borrador (así «Atrás» y «Siguiente» no pierden lo que ya programaste).
const rwKey = (o) => JSON.stringify([o.main, o.exp, [...o.donde].sort(), [...o.eq].sort(), o.n, [...o.dias].sort(), o.flex, o.modo, o.division, o.deporte, o.otro.trim(), o.main === 'fuerza' ? o.prio : '', o.main === 'fuerza' ? E.minutosDe(o.minutos) : 60]);
function rwGenerar() {
  const o = st.rw, key = rwKey(o), old = st.re && st.re.src === 'rw' ? st.re : null;
  if (old && old.genKey === key) { o.step = rwSteps(o).length - 1; o.maxStep = Math.max(o.maxStep || 0, o.step); o.anim = 'fwd'; render(); window.scrollTo(0, 0); rchEstado(); return; }
  const cfg = rwCfg(o);
  const R = o.modo === 'propuesta' && o.main !== 'otro' ? E.proponerRutina(cfg, st.profile.objetivos) : rwPersonalizada(o);
  R.eqSel = o.main === 'fuerza' ? [...o.eq] : []; R.donde = [...o.donde]; R.flex = o.flex; R.deporte = o.deporte; R.exp = o.exp; R.prio = o.main === 'fuerza' && o.modo !== 'propia' ? o.prio : '';
  const nuevo = reNew(R, 'rw'); nuevo.genKey = key;
  // Cambiaste una respuesta anterior: lo que ya habías programado a mano pasa al nuevo borrador (día a día, en orden) si el tipo de sesión es el mismo.
  if (old && (old.dirty || old.draft.modo === 'propia')) {
    const antes = [...old.draft.dias].sort((x, y) => x - y), ahora = [...R.dias].sort((x, y) => x - y);
    ahora.forEach((d, i) => {
      const prev = old.draft.sesiones[antes[i]];
      if (prev && prev.t === R.sesiones[d].t && (prev.t !== 'fuerza' || prev.ej.length)) R.sesiones[d] = clone(prev);
    });
    nuevo.ref = old.ref; nuevo.mix = old.mix; nuevo.dirty = true;
  }
  st.re = nuevo;
  o.step = rwSteps(o).length - 1; o.maxStep = Math.max(o.maxStep || 0, o.step); o.anim = 'fwd';
  render(); window.scrollTo(0, 0);
  rchEstado();
}
// Avance automático al tocar una opción de respuesta única (con un instante para ver la selección).
function rwAuto() {
  const o = st.rw, step = o.step;
  setTimeout(() => { if (st.rw === o && o.step === step && rwCanNext()) rwNext(); }, 170);
}

async function rwNext() {
  const o = st.rw;
  if (!rwCanNext()) return;
  o.msg = '';
  const s = rwStep(o);
  if ((s === 'modo' && o.main !== 'fuerza') || s === 'division' || s === 'prio' || (s === 'dias' && o.main === 'otro')) return rwGenerar();
  if (s !== 'editor') { o.step++; o.maxStep = Math.max(o.maxStep || 0, o.step); o.anim = 'fwd'; render(); window.scrollTo(0, 0); return; }
  o.saving = true; st.re.msg = ''; render();
  try {
    const err = await saveRutina(st.re.draft, o.nueva ? null : o.rid);
    if (err) { o.saving = false; st.re.msg = err; return render(); }
    const otra = !o.nueva && rutinaOf() && o.rid !== rutinaOf().id;
    st.rutSel = otra ? o.rid : null;
    st.rw = null; st.re = null; st.tab = 'entreno'; st.wkTab = otra ? 'rutina' : 'semana'; lsSet('cadencia-wktab', st.wkTab);
    render(); window.scrollTo(0, 0); toast('Rutina guardada');
  } catch (e) { o.saving = false; st.re.msg = errorText(e); render(); }
}

/* ---------- panel de ejercicios (sube desde abajo) ---------- */
const M_ORD = Object.keys(E.MUSCULOS);

// Mapa del cuerpo (dibujo propio): principales en color fuerte, secundarios en suave.
const BODY = {
  front: [
    ['ne', 'r', 27, 15, 6, 6], ['sh', 'e', 17, 26, 6, 5], ['sh', 'e', 43, 26, 6, 5], ['ch', 'e', 25, 32, 6.5, 5], ['ch', 'e', 35, 32, 6.5, 5],
    ['bi', 'e', 12.5, 40, 3.5, 7], ['bi', 'e', 47.5, 40, 3.5, 7], ['fo', 'e', 9.5, 56, 3, 8], ['fo', 'e', 50.5, 56, 3, 8],
    ['ab', 'r', 25, 38, 10, 23], ['ab', 'e', 21, 50, 2.5, 8], ['ab', 'e', 39, 50, 2.5, 8], ['abd', 'e', 18.5, 65, 3, 5], ['abd', 'e', 41.5, 65, 3, 5],
    ['qu', 'e', 22, 83, 5, 14], ['qu', 'e', 38, 83, 5, 14], ['ad', 'e', 27.5, 77, 2.2, 8], ['ad', 'e', 32.5, 77, 2.2, 8],
    ['ca', 'e', 22, 112, 3.5, 11], ['ca', 'e', 38, 112, 3.5, 11],
  ],
  back: [
    ['ne', 'r', 27, 15, 6, 6], ['tp', 'p', '30,18 41,25 30,37 19,25'], ['sh', 'e', 17, 26, 6, 5], ['sh', 'e', 43, 26, 6, 5],
    ['mb', 'r', 26, 29, 8, 14], ['la', 'e', 22, 41, 5.5, 10], ['la', 'e', 38, 41, 5.5, 10], ['lb', 'r', 25.5, 47, 9, 10],
    ['tr', 'e', 12.5, 40, 3.5, 7], ['tr', 'e', 47.5, 40, 3.5, 7], ['fo', 'e', 9.5, 56, 3, 8], ['fo', 'e', 50.5, 56, 3, 8],
    ['abd', 'e', 18.5, 62, 3, 4], ['abd', 'e', 41.5, 62, 3, 4], ['gl', 'e', 24.5, 67, 5.5, 6], ['gl', 'e', 35.5, 67, 5.5, 6],
    ['ha', 'e', 22.5, 86, 5, 12], ['ha', 'e', 37.5, 86, 5, 12], ['ad', 'e', 28, 80, 2, 6], ['ad', 'e', 32, 80, 2, 6],
    ['ca', 'e', 22, 110, 4, 10], ['ca', 'e', 38, 110, 4, 10],
  ],
};
// Grupo muscular → músculo concreto del mapa (por si el ejercicio no trae el detalle «mu»).
const GRUPO_MAP = { pecho: 'ch', espalda: 'la', hombro: 'sh', biceps: 'bi', triceps: 'tr', antebrazo: 'fo', cuadriceps: 'qu', femoral: 'ha', gluteo: 'gl', gemelos: 'ca', core: 'ab', aductores: 'ad', abductores: 'abd' };
const MUSC_ESPALDA = new Set(['la', 'mb', 'lb', 'tp', 'gl', 'ha', 'tr']);
// Silueta y degradados, definidos UNA vez en la página: cada tarjeta solo los referencia (<use>), así el scroll va ligero.
const ANATOMIA_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="an-body" x1="0" x2="1"><stop offset="0" style="stop-color:var(--an-b1)"/><stop offset=".5" style="stop-color:var(--an-b2)"/><stop offset="1" style="stop-color:var(--an-b1)"/></linearGradient>
  <radialGradient id="an-mp" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="#ff6a5c"/><stop offset=".55" stop-color="#e0201a"/><stop offset="1" stop-color="#8e0c08"/></radialGradient>
  <radialGradient id="an-ms" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="#ff6a5c" stop-opacity=".6"/><stop offset="1" stop-color="#8e0c08" stop-opacity=".55"/></radialGradient>
  <symbol id="an-sil" viewBox="0 0 60 130"><g fill="url(#an-body)">
    <circle cx="30" cy="8" r="6.5"/><rect x="27" y="13" width="6" height="7" rx="2"/>
    <path d="M16 25C22 20 38 20 44 25L42 45C40 54 39 60 40 70L20 70C21 60 20 54 18 45Z"/>
    <rect x="8.5" y="25" width="8" height="24" rx="4"/><rect x="43.5" y="25" width="8" height="24" rx="4"/>
    <rect x="6" y="48" width="7" height="19" rx="3.5"/><rect x="47" y="48" width="7" height="19" rx="3.5"/>
    <rect x="16.5" y="67" width="11" height="33" rx="5.5"/><rect x="32.5" y="67" width="11" height="33" rx="5.5"/>
    <rect x="18" y="98" width="8" height="27" rx="4"/><rect x="34" y="98" width="8" height="27" rx="4"/>
    <ellipse cx="22" cy="125" rx="3.8" ry="2"/><ellipse cx="38" cy="125" rx="3.8" ry="2"/></g></symbol>
</defs></svg>`;
document.body.insertAdjacentHTML('beforeend', ANATOMIA_DEFS);
// Figura anatómica: cuerpo gris con relieve y los músculos del ejercicio en rojo (principal fuerte, secundarios suaves).
// Es el sustituto hasta conectar imágenes 3D reales (ver IMGDB en ejercicios.js). lado: 'ambos' | 'front' | 'back'.
// fills: { clave de músculo: [relleno, opacidad?] }. Dibuja la silueta y solo esos músculos.
function figura(fills, lado, nombres = '') {
  const part = (parts, dx) => `<use href="#an-sil" x="${dx}" width="60" height="130"/><g transform="translate(${dx} 0)">${parts.filter(([k]) => fills[k]).map(([k, t, a, b, c, d]) => {
    const f = `fill="${fills[k][0]}"${fills[k][1] != null ? ` fill-opacity="${fills[k][1]}"` : ''}`;
    return t === 'e' ? `<ellipse ${f} cx="${a}" cy="${b}" rx="${c}" ry="${d}"/>` : t === 'r' ? `<rect ${f} x="${a}" y="${b}" width="${c}" height="${d}" rx="2.5"/>` : `<polygon ${f} points="${a}"/>`; }).join('')}</g>`;
  const solo = lado === 'ambos' ? null : lado === 'back' ? BODY.back : BODY.front;
  return `<svg class="anat" viewBox="${solo ? '0 0 64 130' : '0 0 128 130'}" role="img" aria-label="${esc(nombres)}">${solo ? part(solo, 2) : part(BODY.front, 2) + part(BODY.back, 66)}</svg>`;
}
function anatomia(x, lado = 'ambos') {
  let { p, s: sec } = E.musculosDet(x);
  if (!p.length && GRUPO_MAP[x.m]) p = [GRUPO_MAP[x.m]];
  const fills = {};
  sec.forEach((k) => { fills[k] = ['url(#an-ms)']; }); p.forEach((k) => { fills[k] = ['url(#an-mp)']; });
  return figura(fills, lado, [...p, ...sec].map((k) => E.MUSC_DET[k]).filter(Boolean).join(', '));
}
const chipIcono = (m) => { if (m === 'cardio') return I.heart; const k = GRUPO_MAP[m]; return k ? anatomia({ m, mu: k + '|' }, MUSC_ESPALDA.has(k) ? 'back' : 'front') : ''; };
// Miniatura cuadrada de un ejercicio: GIF de ExerciseDB (IMGDB) si existe; si no, la misma figura anatómica de la Biblioteca (un solo lado, el del músculo principal).
const exThumb = (x) => {
  x = x || { eq: 'corporal' };
  const i3 = E.imgDb(x, 180), k = E.musculosDet(x).p[0] || GRUPO_MAP[x.m];
  if (!i3 && E.tipoEjercicio(x) === 'cardio') return `<span class="thumb thumb-cardio" aria-hidden="true">${I.heart}</span>`;
  return `<span class="thumb">${i3 ? `<img class="exdb" src="${esc(i3)}" alt="" loading="lazy" decoding="async">` : anatomia(x, MUSC_ESPALDA.has(k) ? 'back' : 'front')}</span>`;
};

// o = { mode: 'add' | 'swap', ctx: 're' | 'live', d, i }
function libOpen(o) {
  const r = rutinaOf();
  let rec = [], usados = [], from = '', R = null;
  if (o.ctx === 're') {
    R = st.re.draft; const s = R.sesiones[o.d];
    usados = s.ej.map((e) => e.n);
    rec = s.foco ? E.musculosDe(s.foco) : [...new Set(s.ej.map((e) => e.m).filter(Boolean))];
    if (o.mode === 'swap') from = s.ej[o.i].n;
  } else {
    const L = st.live;
    usados = L.ex.map((e) => e.n);
    rec = L.foco ? E.musculosDe(L.foco) : [...new Set(L.ex.map((e) => e.m).filter(Boolean))];
    if (o.mode === 'swap') from = L.ex[o.i].n;
  }
  const equipo = (R && R.equipo) || (r && r.equipo) || null;
  st.lib = { ...o, q: '', sel: [], rec, usados, from, equipo, soloEq: !!equipo, eqF: 'todo', crear: null, det: null, anim: true,
    m: o.mode === 'swap' ? 'alt' : rec.length ? 'rec' : 'todos' };
  render();
  st.lib.anim = false;
}

function libItems() {
  const L = st.lib, q = E.normTxt(L.q);
  let items;
  if (q && L.m !== 'alt') items = E.todosEjercicios().slice(); // al buscar, se busca en todos
  else if (L.m === 'alt') items = E.alternativas({ n: L.from }, L.usados, L.equipo, true).map(E.ejercicio).filter(Boolean); // viables para este hueco: mismo movimiento y músculo, tu material primero
  else if (L.m === 'rec') items = E.todosEjercicios().filter((x) => L.rec.includes(x.m)).sort((a, b) => L.rec.indexOf(a.m) - L.rec.indexOf(b.m));
  else if (L.m === 'fav') items = E.todosEjercicios().filter((x) => favs().includes(x.n));
  else if (L.m === 'todos') items = E.todosEjercicios().slice().sort((a, b) => M_ORD.indexOf(a.m) - M_ORD.indexOf(b.m));
  else items = E.todosEjercicios().filter((x) => x.m === L.m);
  if (L.eqF !== 'todo') items = items.filter((x) => x.eq === L.eqF);
  else if (L.equipo && L.soloEq) items = items.filter((x) => x.eq === 'corporal' || L.equipo.includes(x.eq));
  if (q) items = E.buscarEjercicios(items, L.q, (x) => `${E.MUSCULOS[x.m] || ''} ${E.EQUIPOS[x.eq] || ''}`);
  return items;
}

const BM_ICO = (on) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>`;
// Los favoritos guardados con un nombre antiguo (ejercicio repetido que se retiró) pasan a su nombre nuevo.
const favs = () => [...new Set((st.profile.ejFavs || []).map(E.canon))];
function libListHTML() {
  const L = st.lib, items = libItems();
  if (!items.length) return `<div class="empty"><b>${L.m === 'fav' && !L.q ? 'Aún no has guardado ejercicios' : 'No hay ejercicios así'}</b><span>${L.m === 'fav' && !L.q ? 'Toca el marcador de una tarjeta para guardarlo aquí.' : 'Prueba otro grupo o equipo, o créalo con «Crear».'}</span></div>`;
  const grouped = !L.q && (L.m === 'todos' || L.m === 'rec');
  const used = new Set(L.usados.map((n) => E.normTxt(E.canon(n)))), fv = favs();
  let prev = '', out = `<p class="small muted lcount">${items.length} ${items.length === 1 ? 'ejercicio' : 'ejercicios'}</p>`;
  for (const x of items) {
    if (grouped && x.m !== prev) { out += `<div class="lgroup">${E.MUSCULOS[x.m]}</div>`; prev = x.m; }
    const inUse = L.mode === 'add' && used.has(E.normTxt(x.n)), on = L.sel.includes(x.n), saved = fv.includes(x.n);
    const imgdb = E.imgDb(x, 180);
    out += `<div class="lcard ${on ? 'on' : ''} ${inUse ? 'used' : ''}">
      <button type="button" class="lc-main" data-act="lib-pick" data-n="${esc(x.n)}" ${inUse ? 'disabled' : ''} aria-label="${esc(x.n)}${inUse ? ' (ya está en la sesión)' : ''}">
        <span class="lc-img ${E.tipoEjercicio(x) === 'cardio' ? 'lc-cardio' : ''}">${imgdb ? `<img class="exdb" src="${esc(imgdb)}" alt="" loading="lazy" decoding="async">` : E.tipoEjercicio(x) === 'cardio' ? I.heart : anatomia(x)}</span>
        <b class="lc-n">${esc(x.n)}</b><span class="lc-m">${esc(E.MUSCULOS[x.m] || '')}${x.propio ? ' · Tuyo' : ''}</span></button>
      <button type="button" class="lc-ico lc-bm ${saved ? 'on' : ''}" data-act="lib-fav" data-n="${esc(x.n)}" aria-pressed="${saved}" aria-label="${saved ? 'Quitar de guardados' : 'Guardar'} ${esc(x.n)}">${BM_ICO(saved)}</button>
      <button type="button" class="lc-ico lc-info" data-act="lib-det" data-n="${esc(x.n)}" aria-label="Ver cómo se hace ${esc(x.n)}">?</button>
      ${on ? `<span class="lc-ck" aria-hidden="true">${I.check}</span>` : ''}
    </div>`;
  }
  return `<div class="lgrid">${out}</div>`;
}
// Carrusel de grupos musculares: solo cambia el estado de los botones y la lista, sin repintar la hoja (así no se pierde el scroll ni el teclado).
function libChipsHTML() {
  const L = st.lib;
  const chips = [...(L.mode === 'swap' ? [['alt', 'Alternativas', '']] : []), ...(L.rec.length ? [['rec', 'Recomendados', '']] : []), ['fav', 'Guardados', BM_ICO(false)], ['todos', 'Todos', ''], ...Object.entries(E.MUSCULOS).map(([k, v]) => [k, v, chipIcono(k)])];
  return `<div class="lchips" role="group" aria-label="Grupo muscular">${chips.map(([k, t, ico]) => `<button type="button" class="lchip ${L.m === k ? 'on' : ''}" data-act="lib-m" data-v="${k}" aria-pressed="${L.m === k}">${ico ? `<span class="lchip-i">${ico}</span>` : ''}${esc(t)}</button>`).join('')}</div>`;
}

function libFootLabel() { const n = st.lib.sel.length; return n ? `Añadir ${n} ${n === 1 ? 'ejercicio' : 'ejercicios'}` : 'Elige ejercicios'; }

function libDetHTML(x) {
  const L = st.lib, { p, s } = E.musculosDet(x), i3 = E.imgDb(x, 360);
  const used = L.mode === 'add' && L.usados.map((n) => E.normTxt(E.canon(n))).includes(E.normTxt(x.n));
  const on = L.sel.includes(x.n);
  return `<div class="sheet-head"><button type="button" class="iconbtn" data-act="lib-det-close" aria-label="Volver">${I.back}</button><h2 class="det-title">${esc(x.n)}</h2><span style="width:36px"></span></div>
    <div class="sheet-list det">
      <div class="det-hero ${E.tipoEjercicio(x) === 'cardio' ? 'lc-cardio' : ''} ${i3 ? 'det-hero-db' : ''}">${i3 ? `<img class="exdb" src="${esc(i3)}" alt="${esc(x.n)}">` : E.tipoEjercicio(x) === 'cardio' ? I.heart : anatomia(x)}</div>
      <div class="det-body">
        <div class="det-mus">
          ${p.length ? `<p><span class="dot mp"></span><b>Principal:</b> ${esc(p.map((k) => E.MUSC_DET[k]).join(', '))}</p>` : ''}
          ${s.length ? `<p><span class="dot ms"></span><b>Secundarios:</b> ${esc(s.map((k) => E.MUSC_DET[k]).join(', '))}</p>` : ''}
          ${E.tipoEjercicio(x) === 'cardio' ? `<p><b>Cardio:</b> en el entreno apuntas ${esc((E.CARDIO_MODOS[E.modoCardio(x.n)] || []).map((c) => c.t.toLowerCase()).join(', '))} en lugar de kilos y repeticiones.</p>` : ''}
          <p class="small muted">Equipo: ${E.EQUIPOS[x.eq] || 'Otro'}</p>
        </div></div>
    </div>
    <div class="sheet-foot">${L.mode === 'swap' ? `<button type="button" class="btn block" data-act="lib-pick" data-n="${esc(x.n)}">Usar este ejercicio</button>`
      : used ? `<button type="button" class="btn block" disabled>Ya está en la sesión</button>`
      : `<button type="button" class="btn block ${on ? 'quiet' : ''}" data-act="lib-det-toggle" data-n="${esc(x.n)}">${on ? 'Quitar de la selección' : 'Seleccionar'}</button>`}</div>`;
}

function libSheetHTML() {
  const L = st.lib;
  let inner;
  if (L.det) inner = libDetHTML(E.ejercicio(L.det) || { n: L.det, eq: 'otro' });
  else if (L.crear) {
    const c = L.crear;
    inner = `<div class="sheet-head"><button type="button" class="iconbtn" data-act="lib-crear-cancel" aria-label="Volver">${I.back}</button><h2>Crear ejercicio</h2><span style="width:36px"></span></div>
      <div class="sheet-list form-grid">
        <label class="field"><span>Nombre</span><input class="input" data-libc="n" maxlength="50" value="${esc(c.n)}" placeholder="Ej. Press inclinado en máquina"></label>
        <label class="field"><span>Grupo muscular</span><select class="input" data-libc="m">${Object.entries(E.MUSCULOS).map(([k, v]) => `<option value="${k}" ${c.m === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="field"><span>Equipo</span><select class="input" data-libc="eq">${Object.entries(E.EQUIPOS).map(([k, v]) => `<option value="${k}" ${c.eq === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        ${c.msg ? `<div class="msg" role="alert">${esc(c.msg)}</div>` : ''}
      </div>
      <div class="sheet-foot"><button type="button" class="btn block" data-act="lib-crear-save">Guardar ejercicio</button></div>`;
  } else {
    const title = L.mode === 'swap' ? 'Cambiar ejercicio' : 'Añadir ejercicios';
    const gOpts = [...(L.mode === 'swap' ? [['alt', 'Alternativas']] : []), ...(L.rec.length ? [['rec', 'Recomendados para esta sesión']] : []), ['todos', 'Todos'], ...Object.entries(E.MUSCULOS)];
    inner = `<div class="sheet-head"><button type="button" class="iconbtn" data-act="lib-close" aria-label="Cerrar">${I.close}</button><h2>${title}</h2><button type="button" class="btn quiet small" data-act="lib-crear">${I.plus} Crear</button></div>
      ${L.mode === 'swap' ? `<p class="small muted sheet-sub">En lugar de <b>${esc(L.from)}</b></p>` : ''}
      <input class="input" type="search" data-libq placeholder="Buscar ejercicio" value="${esc(L.q)}" aria-label="Buscar ejercicio" autocomplete="off">
      ${libChipsHTML()}
      <div class="filters one">
        <label class="field"><span>Equipo</span><select class="input" data-libeqf aria-label="Equipo"><option value="todo">Todo</option>${Object.entries(E.EQUIPOS).map(([k, v]) => `<option value="${k}" ${L.eqF === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      </div>
      ${L.equipo && L.eqF === 'todo' ? `<label class="eqtoggle"><input type="checkbox" data-libeq ${L.soloEq ? 'checked' : ''}> Solo con mi material</label>` : ''}
      <div class="sheet-list" id="lib-list">${libListHTML()}</div>
      ${L.mode === 'add' ? `<div class="sheet-foot"><button type="button" class="btn block" id="lib-addbtn" data-act="lib-add" ${L.sel.length ? '' : 'disabled'}>${libFootLabel()}</button></div>` : ''}`;
  }
  return `<div class="sheet-back" data-act="lib-close"></div>
    <div class="sheet ${L.anim ? 'anim' : ''}" role="dialog" aria-modal="true" aria-label="Ejercicios"><div class="sheet-grab"></div>${inner}</div>`;
}

// Ficha del ejercicio (modal de cristal oscuro) que se abre al tocar la foto o el nombre de un ejercicio de una rutina.
function exViewHTML() {
  const n = st.exView && st.exView.n;
  if (!n) return '';
  const x = E.ejercicio(n) || { n, eq: 'otro' }, i3 = E.imgDb(x, 360), cardio = E.tipoEjercicio(x) === 'cardio';
  let { p, s } = E.musculosDet(x);
  if (!p.length && GRUPO_MAP[x.m]) p = [GRUPO_MAP[x.m]];
  const { pasos, equipo } = pautas(x);
  const chips = [...p.map((k) => ['mp', k]), ...s.map((k) => ['ms', k])].filter(([, k]) => E.MUSC_DET[k]);
  const k0 = p[0] || '', lado = MUSC_ESPALDA.has(k0) ? 'back' : 'front';
  return `<div class="sheet-back exv-back" data-act="ex-close"></div>
    <div class="sheet exview" role="dialog" aria-modal="true" aria-label="Ejercicio: ${esc(x.n)}">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><h2 class="det-title">${esc(x.n)}</h2><button type="button" class="iconbtn" data-act="ex-close" aria-label="Cerrar">${I.close}</button></div>
      <div class="sheet-list exv">
        <div class="exv-hero ${cardio ? 'lc-cardio' : ''}">${i3 ? `<img class="exdb exercise-tutorial-gif" src="${esc(i3)}" alt="${esc(x.n)}">` : cardio ? I.heart : anatomia(x)}</div>
        ${!cardio && E.progresionEjercicio(st.workouts, n).total ? `<button type="button" class="exv-prog" data-act="prog-open" data-n="${esc(n)}">${I.trend}<span>Ver progresión</span>${I.chev}</button>` : ''}
        <section class="exv-sec">
          <h3>Músculos implicados</h3>
          <div class="exv-mus">
            ${cardio ? '' : C3.ejHTML(sexoCuerpo(), p, s, lado, anatomia(x, lado), chips.map(([, k]) => E.MUSC_DET[k]).join(', ') || 'Músculos implicados')}
            <div class="exv-chips">${chips.length ? chips.map(([c, k]) => `<span class="exv-chip ${c}">${esc(E.MUSC_DET[k])}</span>`).join('') : `<span class="exv-chip mp">${esc(E.MUSCULOS[x.m] || 'Cuerpo completo')}</span>`}
              <p class="small exv-leg"><span class="dot mp"></span>Principal <span class="dot ms"></span>Secundario</p></div>
          </div>
          <p class="small exv-eq">Equipo: ${esc(E.EQUIPOS[x.eq] || 'Otro')}</p>
        </section>
        ${pasos.length ? `<section class="exv-sec">
          <h3>Cómo realizarlo</h3>
          <ol class="exv-steps">${pasos.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
          ${equipo ? `<p class="small exv-tip">${esc(equipo)}</p>` : ''}
          <p class="small exv-note">Pautas generales para este tipo de movimiento.</p>
        </section>` : ''}
      </div>
    </div>`;
}

function libApply(names) {
  const L = st.lib, kind = goalsKind();
  if (L.ctx === 're') {
    const R = st.re.draft, s = R.sesiones[L.d];
    if (L.mode === 'swap') { const ex = s.ej[L.i], n = names[0], x = E.ejercicio(n); ex.reps = E.repsPara(n, ex.reps, kind); ex.n = n; ex.m = x ? x.m : ''; }
    else names.forEach((n) => {
      const ex = E.nuevoEjercicio(n, kind, R.exp), rf = st.re.ref;
      // Si ya rellenaste el primer ejercicio (p. ej. 3 × 6-8), los nuevos salen con lo mismo.
      if (rf && num(rf.series) >= 1 && String(rf.reps || '').trim()) { ex.series = rf.series; ex.reps = String(rf.reps).trim(); }
      s.ej.push(ex);
    });
    st.re.dirty = true; st.re.alt = null;
  } else {
    const Lv = st.live;
    if (L.mode === 'swap') { const ex = Lv.ex[L.i]; Lv.ex[L.i] = liveEx(names[0], ex.s.length, ex.obj); }
    else names.forEach((n) => Lv.ex.push({ ...liveEx(n, 3, ''), extra: true })); // extra = añadido durante el entreno (al guardar se ofrece sumarlo a la rutina)
    liveSave();
  }
  st.lib = null; render();
  toast(L.mode === 'swap' ? `Cambiado por ${names[0]}` : names.length === 1 ? `${names[0]} añadido` : `${names.length} ejercicios añadidos`);
}

async function libCrearSave() {
  const c = st.lib.crear, n = String(c.n || '').trim().slice(0, 50);
  if (!n) { c.msg = 'Escribe el nombre del ejercicio.'; return render(); }
  const existe = E.ejercicio(n);
  const nombre = existe ? existe.n : n;
  if (!existe && sobreLimite('ejercicios')) return avisoLimite('ejercicios');
  if (!existe) {
    const propios = [...(st.profile.ejPropios || []), { n, m: c.m, eq: c.eq }];
    try { await api.saveProfile(st.user.uid, { ejPropios: propios }); } catch (e) { c.msg = errorText(e); return render(); }
    st.profile.ejPropios = propios; E.setPropios(propios);
  }
  if (st.lib.mode === 'swap') return libApply([nombre]);
  st.lib.crear = null; st.lib.q = ''; st.lib.m = 'todos'; st.lib.eqF = 'todo';
  if (!st.lib.sel.includes(nombre)) st.lib.sel.push(nombre);
  render(); toast(existe ? 'Ese ejercicio ya existía: lo hemos marcado' : 'Ejercicio creado');
}

/* ---------- entrenamiento de fuerza en directo ---------- */
const liveSave = () => lsSet('cadencia-live', st.live ? JSON.stringify(st.live) : null);
// "8-12" → 8 · "10 por pierna" → 10 · "30-45 s" → 30
const primerNumero = (t) => { const m = String(t || '').match(/\d+/); return m ? m[0] : ''; };
// Bloque vacío de cardio (los campos que no use su modo se quedan vacíos y no se guardan).
const bloqueCardio = (int) => ({ min: '', kmh: '', inc: '', km: '', nivel: '', int: int || 'correr', done: false });
// Intervalo de la cinta: { tiempo, velocidad, inclinacion, completada }. Al añadir uno se copian velocidad e inclinación del anterior.
const intervaloCinta = (ant) => ({ tiempo: '', velocidad: ant ? ant.velocidad || '' : '', inclinacion: ant ? ant.inclinacion || '' : '', completada: false });
// Hecho = ✓ marcado (fuerza y otros bloques usan `done`; los intervalos de la cinta, `completada`).
const hecha = (s) => !!(s && (s.done || s.completada));
const marcar = (s, v) => { if ('completada' in s) s.completada = v; else s.done = v; };
// Intervalos planificados en la rutina (rx.intervalos) → valores de referencia (texto con coma).
const planCinta = (ej) => (ej && Array.isArray(ej.intervalos) ? ej.intervalos.slice(0, 20) : []);
function liveEx(n, nSets, obj, ej) {
  const x = E.ejercicio(n), prev = E.lastSets(st.workouts, n) || [];
  if (E.tipoEjercicio(x) === 'cardio') { // cardio: bloques/intervalos (tiempo, distancia, velocidad…) en lugar de series de kg × reps
    const cm = E.modoCardio(n), base = { n: x ? x.n : n, m: 'cardio', tipo: 'cardio', cm, obj: obj || '', objReps: '', uni: false, superset: false, prev };
    if (cm === 'cinta') { const plan = planCinta(ej); return { ...base, guia: guiaLimpia(ej && ej.guia), plan, s: Array.from({ length: Math.max(1, plan.length) }, () => intervaloCinta()) }; }
    const int = (prev[0] && prev[0].int) || (ej && ej.int) || (x && x.int) || 'correr';
    return { ...base, guia: guiaLimpia(ej && ej.guia), s: [bloqueCardio(int)] };
  }
  const objReps = obj ? obj.split('×')[1].trim() : '';
  return { n, m: x ? x.m : '', obj: obj || '', objReps, uni: false, carga: cargaGuardada(n), superset: false, prev, s: Array.from({ length: Math.max(1, Math.min(10, nSets || 3)) }, () => ({ kg: '', reps: '', done: false, rir: '', dropset: false })) };
}
// Sesiones que puede elegir como título: las de su rutina y las de su tipo de entrenamiento.
function liveOpciones() {
  const r = rutinaOf(), out = [];
  const add = (nombre, foco, ej) => { if (nombre && !out.some((o) => o.nombre === nombre)) out.push({ nombre, foco: foco || '', ej: ej || null }); };
  if (r) for (const d of r.dias) { const s = r.sesiones[d]; if (s && s.t === 'fuerza') add(s.nombre, s.foco, s.ej); }
  const split = r && r.split && r.split !== 'auto' ? r.split : null;
  if (split) for (const k of E.splitOrden(split, 3, goalsKind())) add(E.SES_FUERZA[k].n, k, null);
  return out;
}
function liveCargarSesion(op) {
  const L = st.live, r = rutinaOf();
  const ej = op.ej || E.sesionFuerza(op.foco, goalsKind(), { exp: r && r.exp, equipo: r && r.equipo }).ej;
  L.nombre = op.nombre; L.foco = op.foco || ''; L.custom = false;
  const d = op.ej && r ? r.dias.find((x) => r.sesiones[x] && r.sesiones[x].t === 'fuerza' && r.sesiones[x].nombre === op.nombre) : null; // sesión de la rutina elegida (las de «split» sin ej no son de la rutina)
  L.plan = d != null ? { rid: (rutinasList(), r.id || null), d } : null;
  L.ex = ej.map((e) => liveEx(e.n, e.series, `${e.series} × ${e.reps}`, e));
}
// (92) Solo existe el entreno acompañado: se entra directo (si ya hay uno en curso, se continúa).
const empezarFuerza = (fecha, ses) => startLive(fecha, 'guiado', ses);
// Pro: resumen al terminar (st.resumen = { id, nombre, vol, sets, min, record }). El Coach AI NO se pide solo: botón «Solicitar Análisis AI ${I.brain}».
function resumenSheetHTML() {
  const r = st.resumen, w = st.workouts.find((x) => x.id === r.id);
  // Un solo foco amarillo: sin análisis, el principal es «Solicitar Análisis AI» (y Compartir va de secundario); con el análisis ya hecho, Compartir pasa a principal
  // y abre la plantilla vertical, la que lleva la nota del Coach AI.
  const conAi = !!aiDe(w);
  const nPR = tarjetasPR(st.ultimosPR).length; // récords batidos en este entreno (79)
  const bloquePR = nPR ? `<section class="sum-pr" aria-label="Récords personales"><p>Has batido ${nPR} ${nPR === 1 ? 'récord personal' : 'récords personales'}</p><button type="button" data-act="pr-share-last">${I.share}<span>Compartir récord</span></button></section>` : '';
  return `<div class="sheet-back" data-act="sum-close"></div>
    <div class="sheet short ai-sheet" role="dialog" aria-modal="true" aria-label="Resumen del entreno">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:36px"></span><h2>Entreno guardado</h2><button type="button" class="iconbtn" data-act="sum-close" aria-label="Cerrar">${I.back}</button></div>
      <div class="sum-pro ai-body">
        <span class="sum-lbl">${esc(r.nombre)}${r.record && !nPR ? ' · ¡Nuevo récord!' : ''}</span>
        ${bloquePR}
        <div class="ai-stats"><span><b class="num">${nf(r.vol)}</b> kg movidos</span><span><b class="num">${r.sets}</b> ${r.sets === 1 ? 'serie' : 'series'}</span><span><b class="num">${esc(fmtDur(r.min))}</b></span></div>
        ${aiHTML(w)}
        ${w && puedeCompartir(w) ? `<button type="button" class="btn ${conAi ? '' : 'quiet'} block" data-act="cp-open" data-v="${esc(w.id)}"${conAi ? ` data-i="${CP_NOTA}"` : ''}>${I.share} Compartir entreno</button>` : ''}
        <button type="button" class="btn ghost block" data-act="sum-close">Listo</button>
      </div>
    </div>`;
}
function limiteSheetHTML() {
  if (st.limite && st.limite.tipo === 'ajustes') { // chat de ajustes de rutina con IA: 3 al día sin Pro, 10 con Pro
    const n = st.limite.limite || RCH_LIM_FREE;
    return `<div class="sheet-back" data-act="lim-close"></div>
    <div class="sheet short limite" role="alertdialog" aria-modal="true" aria-label="Ajustes con IA agotados hoy">
      <div class="sheet-grab"></div>
      <div class="lim-body">
        <span class="lim-ico">${I.lock}</span>
        <span class="lim-count num">${n}/${n}</span>
        <p class="lim-t">Has usado tus ${n} ajustes con IA de hoy. ${PAGOS_ACTIVOS ? 'Pasa a Cadencia PRO y tendrás' : 'Cadencia PRO, próximamente, tendrá'} hasta ${RCH_LIM_PRO} ajustes al día.</p>
        <button type="button" class="btn block" data-act="lim-pro">Ver Cadencia PRO</button>
        <button type="button" class="btn ghost block" data-act="lim-close">Ahora no</button>
        <span class="small muted">Tu rutina no cambia: puedes seguir moviendo los días y editando los ejercicios a mano, y guardarla. Mañana tendrás otros ${n} ajustes.</span>
      </div>
    </div>`;
  }
  const rut = st.limite && st.limite.tipo === 'rutinas', que = rut ? 'rutinas' : 'ejercicios propios';
  return `<div class="sheet-back" data-act="lim-close"></div>
    <div class="sheet short limite" role="alertdialog" aria-modal="true" aria-label="Límite gratuito alcanzado">
      <div class="sheet-grab"></div>
      <div class="lim-body">
        <span class="lim-ico">${I.lock}</span>
        <span class="lim-count num">${LIM_FREE}/${LIM_FREE}</span>
        <p class="lim-t">Límite gratuito alcanzado (${LIM_FREE}/${LIM_FREE}). ${PAGOS_ACTIVOS ? 'Desbloquea' : 'Cadencia PRO, próximamente, tendrá'} ${rut ? 'rutinas' : 'ejercicios'} ilimitad${rut ? 'as' : 'os'}${PAGOS_ACTIVOS ? ' con Cadencia PRO' : ''}</p>
        <button type="button" class="btn block" data-act="lim-pro">Ver Cadencia PRO</button>
        <button type="button" class="btn ghost block" data-act="lim-close">Ahora no</button>
        <span class="small muted">Tus ${que} actuales se mantienen: puedes usarlos, editarlos o borrarlos.</span>
      </div>
    </div>`;
}
// Calentamiento Inteligente (Pro): eliges 1, 2 o 3 series; el peso sale del peso de trabajo (rellenado si lo hay, editable).
const CAL_TXT = { 1: 'Rápido', 2: 'Normal', 3: 'Completo' };
function calentarSheetHTML() {
  const c = st.calentar, x = st.live && st.live.ex[c.i];
  const opt = (n) => `<button type="button" class="cal-opt" data-act="cal-n" data-v="${n}" aria-label="${n} ${n === 1 ? 'serie' : 'series'} de calentamiento">
      <b class="num">${n}</b><span><b>${CAL_TXT[n]}</b><small class="muted">${E.CALENTAMIENTO[n].map(([p, r]) => `${r} reps al ${Math.round(p * 100)} %`).join(' · ')}</small></span></button>`;
  return `<div class="sheet-back" data-act="cal-close"></div>
    <div class="sheet short" role="dialog" aria-modal="true" aria-label="Calentamiento inteligente">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><button type="button" class="iconbtn" data-act="cal-close" aria-label="Cerrar">${I.back}</button><h2>${I.flame} Calentamiento</h2><span style="width:36px"></span></div>
      <div class="sheet-list cal-sheet">
        <p class="small muted">${c.auto ? `Peso de trabajo de ${esc(x ? x.n : 'este ejercicio')} calculado con tus series. Puedes cambiarlo.` : `No tenemos peso de ${esc(x ? x.n : 'este ejercicio')}. ¿Con cuántos kilos vas a trabajar?`}</p>
        <label class="field"><span>Peso de trabajo (kg)</span><input class="input" data-calkg inputmode="decimal" value="${esc(c.kg)}" placeholder="Ej. 60" autocomplete="off"></label>
        <p class="cal-q">¿Cuántas series de calentamiento?</p>
        <div class="cal-opts">${[1, 2, 3].map(opt).join('')}</div>
        ${c.msg ? `<div class="msg" role="alert">${esc(c.msg)}</div>` : ''}
      </div>
    </div>`;
}
// «Mover entreno» (Pro): elegir a qué día libre de esta semana se pasa la sesión. El día original cuenta como descanso y la racha no se rompe.
function moverSheetHTML() {
  const de = st.moverSel, inf = moverInfo(de), dp = dayPlan(de), hoy = todayISO();
  const dia = (iso) => (iso === hoy ? 'Hoy' : cap(fmtDate(iso, { weekday: 'long' }))) + ' · ' + fmtDate(iso, { day: 'numeric', month: 'short' });
  const opt = (iso) => `<button type="button" class="regopt" data-act="wk-mover-a" data-v="${iso}">${tipoIcon(dp ? dp.t : 'fuerza')}<span><b>${esc(dia(iso))}</b><small class="muted">Día de descanso</small></span></button>`;
  return `<div class="sheet-back" data-act="mover-close"></div>
    <div class="sheet short" role="dialog" aria-modal="true" aria-label="Mover entreno">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><button type="button" class="iconbtn" data-act="mover-close" aria-label="Cerrar">${I.back}</button><h2>Mover entreno</h2><span style="width:36px"></span></div>
      <div class="sheet-list">
        <p class="small muted">${dp ? `<b>${esc(dp.nombre)}</b> del ${esc(fmtDate(de, { weekday: 'long', day: 'numeric', month: 'short' }))}. ` : ''}Elige un día de descanso de esta semana. El día original contará como descanso y tu racha seguirá intacta.</p>
        ${inf && inf.ok ? inf.destinos.map(opt).join('') : `<p class="small muted">${esc(inf ? inf.msg : 'Esta sesión ya no se puede mover.')}</p>`}
      </div>
    </div>`;
}
// Detalle de un día de «Últimos 7 días» (Nutrición): el entreno que se hizo ese día (sesión, duración, ejercicios y series) o, si no hubo, qué tocaba.
// Reutiliza wkRow, E.seriesDe/E.volumenDe y las mismas reglas de carga/unilateral que el resto de la app. Estado: st.dia7 = fecha ISO.
function serieTxt(e, s) {
  const kg = (v) => `${nf(Number(v) || 0, Number(v) % 1 ? 1 : 0)} kg`;
  if (e.uni) {
    const [I_, D_] = E.ladosSerie(s);
    return `I ${I_.kg ? kg(I_.kg) + ' × ' : ''}${I_.reps} · D ${D_.kg ? kg(D_.kg) + ' × ' : ''}${D_.reps}`;
  }
  const k = Number(s.kg) || 0, r = s.reps !== '' && s.reps != null ? s.reps : '–';
  return k ? `${kg(k)}${E.cargaDe(e) === 'por_lado' ? ' c/u' : ''} × ${r}` : `${r} reps`;
}
function cardioTxt(s) {
  const t = E.cv(s, 'tiempo') ?? E.cv(s, 'min'), km = E.cv(s, 'km'), v = E.cv(s, 'velocidad') ?? E.cv(s, 'kmh');
  const p = []; if (t) p.push(`${nf(Number(t), 1).replace(',0', '')} min`); if (km) p.push(`${nf(Number(km), 1)} km`); if (v) p.push(`${nf(Number(v), 1)} km/h`);
  return p.join(' · ') || 'Completado';
}
function dia7SheetHTML() {
  const iso = st.dia7, hoy = todayISO(), ws = (st.workouts || []).filter((w) => w.fecha === iso);
  const tit = (iso === hoy ? 'Hoy' : cap(fmtDate(iso, { weekday: 'long' }))) + ' · ' + fmtDate(iso, { day: 'numeric', month: 'short' });
  const bloque = (w) => {
    const ejs = (w.ejercicios || []).filter((e) => e && (e.series || []).length);
    const series = E.seriesDe(w), vol = Math.round(E.volumenDe(w));
    const st3 = (l, v) => `<section class="stat"><span class="label">${l}</span><span class="val num">${v}</span></section>`;
    const resumen = series ? `<div class="stats s3 d7-stats">${st3('Duración', w.min ? fmtDur(w.min) : '–')}${st3('Series', nf(series))}${st3('Volumen', nf(vol) + ' kg')}</div>` : '';
    const lista = ejs.map((e) => {
      const car = E.exCardio(e), sr = e.series || [];
      return `<div class="d7-ex"><b>${esc(e.n)}</b><div class="d7-sets">${sr.map((s) => `<span class="d7-set${s.w ? ' is-w' : ''}">${s.w ? 'Cal. ' : ''}${esc(car ? cardioTxt(s) : serieTxt(e, s))}</span>`).join('')}</div></div>`;
    }).join('');
    return `<div class="d7-wk"><div class="list">${wkRow(w, false)}</div>${resumen}${lista ? `<div class="d7-exs">${lista}</div>` : (w.notas ? `<p class="small muted">${esc(w.notas)}</p>` : '')}</div>`;
  };
  let cuerpo;
  if (ws.length) cuerpo = ws.map(bloque).join('');
  else {
    const dp = dayPlan(iso);
    cuerpo = `<div class="empty d7-empty"><b>${dp ? (iso === hoy ? `Hoy toca ${esc(dp.nombre)}` : `No registraste ${esc(dp.nombre)}`) : 'Día de descanso'}</b><span>${dp ? (iso === hoy ? 'Todavía no has registrado ningún entreno hoy.' : 'No hay ningún entreno guardado este día.') : 'No hubo entreno este día.'}</span></div>`;
  }
  return `<div class="sheet-back" data-act="n7-close"></div>
    <div class="sheet short d7-sheet" role="dialog" aria-modal="true" aria-label="Entreno del ${esc(tit)}">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><button type="button" class="iconbtn" data-act="n7-close" aria-label="Cerrar">${I.back}</button><h2>${esc(tit)}</h2><span style="width:36px"></span></div>
      <div class="sheet-list d7-body">${cuerpo}
        <button type="button" class="btn quiet block" data-act="n7-ir" data-v="${esc(iso)}">Ver comidas de este día</button>
      </div>
    </div>`;
}
// ses (opcional, botón «+»): { rid, d } = esa sesión de esa rutina; 'libre' = entreno vacío. Sin ses: la siguiente sesión de la rutina activa (si hoy toca).
function startLive(fecha, modo = 'guiado', ses) {
  if (st.live) {
    st.liveMin = false; st.wk = null; render(); window.scrollTo(0, 0);
    if (st.live.fecha !== fecha) toast('Ya tienes un entrenamiento de fuerza en curso');
    return;
  }
  const elegida = ses && ses !== 'libre' ? rutinasList().find((r) => r.id === ses.rid) : null, sx = elegida && elegida.sesiones && elegida.sesiones[ses.d];
  const dp = ses ? (sx && sx.t === 'fuerza' ? sx : null) : dayPlan(fecha), plan = dp && dp.t === 'fuerza' ? dp : null;
  st.live = { uid: st.user.uid, fecha, start: Date.now(), nombre: plan ? plan.nombre : 'Entrenamiento', foco: (plan && plan.foco) || '', custom: ses === 'libre' || (!plan && !liveOpciones().length), modo, plan: plan ? (sx ? { rid: ses.rid, d: ses.d } : planRef()) : null,
    ex: plan ? plan.ej.map((e) => liveEx(e.n, e.series, `${e.series} × ${e.reps}`, e)) : [], msg: '' };
  st.liveMin = false; st.wk = null; liveSave(); render(); window.scrollTo(0, 0);
}
// Una serie cuenta si la marcaste con ✓ o si escribiste algo en ella.
// Un calentamiento viene rellenado de antemano: con ✓ cuenta solo si lo marcaste (al editar, que no tiene ✓, cuenta si lo dejas escrito).
const CAMPOS_NUM = ['min', 'kmh', 'inc', 'km', 'nivel', 'tiempo', 'velocidad', 'inclinacion'];
const lleno = (v) => v != null && String(v).trim() !== '';
// Un intervalo de cinta cuenta si está ✓ o tiene el tiempo escrito (velocidad e inclinación vienen copiadas del anterior).
const serieCuenta = (s, ex) => (ex && ex.tipo === 'cardio' ? (ex.cm === 'cinta' ? hecha(s) || lleno(s.tiempo) : hecha(s) || CAMPOS_NUM.some((k) => lleno(s[k])))
  : s.w && !livePlano(st.live) ? !!s.done : s.done || String(s.reps).trim() !== '' || String(s.kg).trim() !== '');
function liveTotals() {
  let vol = 0, sets = 0;
  for (const ex of st.live.ex) if (ex.tipo !== 'cardio') { const e = { n: ex.n, uni: ex.uni, carga: cargaLive(ex) }; for (const s of ex.s) if (s.done && !s.w) { sets++; vol += E.volumenSerie(s, e, num); } }
  return { vol: Math.round(vol), sets };
}
// Rellena un bloque de cardio vacío con lo de la última vez. true si tiene tiempo o distancia.
// Referencia de un bloque/intervalo: lo planificado en la rutina; si no, la misma posición de la última vez (o la última).
const refCardio = (ex, j) => (ex.plan && ex.plan[j]) || ex.prev[j] || ex.prev[ex.prev.length - 1] || null;
function rellenarCardio(ex, j) {
  const s = ex.s[j], p = refCardio(ex, j);
  if (p) for (const c of E.CARDIO_MODOS[ex.cm] || []) if (c.k !== 'int' && !lleno(s[c.k]) && lleno(E.cv(p, c.k))) s[c.k] = String(E.cv(p, c.k)).replace('.', ',');
  return lleno(s.tiempo) || lleno(s.min) || lleno(s.km);
}
// Duración del entreno en minutos a partir de la HORA DE INICIO guardada (no de un contador que iOS congela al bloquear el móvil).
// Si el entreno es de otro día (registro a posteriori) o el reloj no tiene sentido, se estima con 3 min por serie.
const isoDe = (ts) => E.toISO(new Date(ts));
const liveConReloj = (L) => !!L && !L.edit && Number.isFinite(L.start) && L.fecha === isoDe(L.start);
const minTranscurridos = (L) => Math.round((Date.now() - L.start) / 60000);
function minPropuestos(L, nSets) {
  if (L.edit) return Math.max(1, Math.round(L.orig.min || 0) || nSets * 3);
  const est = Math.max(15, nSets * 3), real = liveConReloj(L) ? minTranscurridos(L) : 0;
  if (!livePlano(L) && real >= 1) return Math.min(600, real);
  return Math.min(600, real >= 10 ? real : est); // registro a posteriori: el reloj solo vale si llevas un rato; si no, estimación (editable)
}
// Entreno con reloj: el de hoy (aunque pase de medianoche: cuenta desde la hora de inicio).
const liveIsToday = () => liveConReloj(st.live);
// Sin temporizador solo al editar un entreno ya guardado (un entreno guardado en «simple registro» antes del cambio 92 sigue como acompañado).
const livePlano = (L) => !!L.edit;
// Guiado: consejo de peso tras cada serie hecha (doble progresión, E.consejoCarga).
function sugerencia(ex, j) {
  const s = ex.s[j], rg = E.rangoReps(ex.n, ex.objReps);
  // Solo cuando hace falta: nunca en la última serie ni con las recomendaciones apagadas.
  if (!s.done || !rg || !recsOn() || ultimaSerie(ex, j)) return '';
  const primera = idxTrabajo(ex, j) === 0;
  // Unilateral: cuenta el lado con menos repeticiones.
  const dato = (q) => { if (!q) return null; const l = E.ladosSerie(q, num).slice(0, ex.uni ? 2 : 1); return { kg: Math.max(...l.map((x) => x.kg)), reps: Math.round(Math.min(...l.map((x) => x.reps))) }; };
  const { kg, reps } = dato(s), rir = num(s.rir);
  if (!(reps >= 1)) return '';
  // Sin lastre (dominadas, fondos, flexiones… a 0 kg) no hay peso que bajar: asistencia, +1 rep o, con margen (RIR ≥ 2) pasado el tope, lastre.
  if (!(kg > 0)) return ex.objReps ? sugerenciaCorporal(reps, rg.lo, rg.hi, rir, primera) : '';
  const antes = ex.s.slice(0, j).filter((q) => q.done && !q.w).pop();
  const c = E.consejoCarga({ kg, reps, rir }, rg, dato(antes), dato(ex.prev[idxTrabajo(ex, j)]));
  // Subir: solo en la primera serie y con holgura clara (2 reps sobre el tope o RIR ≥ 2). Bajar: por debajo del mínimo sin margen.
  if (c === 'sube' && primera && (reps >= rg.hi + 2 || rir >= 2)) return `${I.up} Sube peso (+${String(E.pasoCarga(ex.n, cargaLive(ex))).replace('.', ',')} kg)`;
  return c === 'baja' ? `${I.dn} Baja el peso` : '';
}

function liveTitleHTML(L) {
  const ops = liveOpciones();
  const sel = L.custom ? '__custom' : ops.some((o) => o.nombre === L.nombre) ? L.nombre : '__custom';
  return `<span class="live-title">
    <select class="title-sel" data-livetitle aria-label="Sesión de hoy">
      ${ops.map((o) => `<option value="${esc(o.nombre)}" ${sel === o.nombre ? 'selected' : ''}>${esc(o.nombre)}</option>`).join('')}
      <option value="__custom" ${sel === '__custom' ? 'selected' : ''}>Personalizado…</option>
    </select>
    ${sel === '__custom' ? `<input class="input title-in" data-livename value="${esc(L.custom || !ops.some((o) => o.nombre === L.nombre) ? (L.nombre === 'Entrenamiento' ? '' : L.nombre) : '')}" maxlength="40" placeholder="Ej. Pierna y hombro" aria-label="Nombre del entrenamiento">` : ''}
    <span class="small muted">${liveIsToday() ? 'Hoy' : esc(fmtDate(L.fecha, { weekday: 'long', day: 'numeric', month: 'long' }))}</span>
  </span>`;
}

// Modo Bestia: RIR (0-5) y drop-set por serie. Sin Pro se ven atenuados y al tocarlos sale «Función Pro».
function bestiaHTML(e, i, j, s) {
  if (!esPro()) return `<div class="lxtra is-locked"><span class="rir-wrap"><span>RIR</span><input class="rir-in" value="" placeholder="–" readonly tabindex="-1" aria-disabled="true" data-act="live-lock" aria-label="RIR serie ${j + 1} (función Pro)"></span></div>`;
  return `<div class="lxtra"><label class="rir-wrap"><span>RIR</span><input class="rir-in${kpOn(i, j, 'rir')}" data-lv="${i}.${j}.rir" data-act="live-kp" readonly inputmode="none" value="${esc(s.rir)}" placeholder="0-5" aria-label="RIR serie ${j + 1} de ${esc(e.n)}"></label></div>`;
}
// Fila de un bloque de cardio (equivale a la fila de serie .lset de fuerza). Los campos dependen del modo del ejercicio (E.CARDIO_MODOS):
// cinta → Min · km/h · Incl. % · aire libre → km · Min · Ritmo (Caminata/Trote/Correr) · estática → Min · Nivel.
const valTxt = (v) => (lleno(v) ? String(v).replace('.', ',') : '');
function cardioBlockHTML(e, i, plano) {
  const campos = E.CARDIO_MODOS[e.cm] || E.CARDIO_MODOS.aire, last = e.prev[e.prev.length - 1], cinta = e.cm === 'cinta';
  const uno = (q) => campos.map((c) => (c.k === 'int' ? E.INTENSIDADES[q.int] || '' : lleno(E.cv(q, c.k)) ? `${valTxt(E.cv(q, c.k))} ${c.u || c.t.toLowerCase()}` : '')).filter(Boolean).join(' · ');
  const prevTxt = cinta ? (e.prev.length ? `${e.prev.length} ${e.prev.length === 1 ? 'intervalo' : 'intervalos'} (${e.prev.slice(0, 3).map(uno).join(' | ')}${e.prev.length > 3 ? ' …' : ''})` : '') : last ? uno(last) : '';
  const cols = campos.length, nom = cinta ? 'intervalo' : 'bloque';
  return `<section class="lex lex-cardio">
    <div class="lex-head"><button type="button" class="rx-view lex-view" data-act="ex-view" data-n="${esc(e.n)}" aria-label="Ver cómo se hace ${esc(e.n)}"><span class="thumb thumb-cardio" aria-hidden="true">${I.heart}</span>
      <span class="lex-t"><b>${esc(e.n)}</b><span class="small muted">Cardio${e.obj ? ` · Objetivo ${esc(e.obj)}` : ''}</span></span></button>
      <button type="button" class="iconbtn" data-act="live-swap" data-v="${i}" aria-label="Cambiar ${esc(e.n)}">${I.swap}</button>
      <button type="button" class="iconbtn" data-act="live-del" data-v="${i}" aria-label="Quitar ${esc(e.n)}">${I.trash}</button></div>
    ${guiaHTML(e.guia, 'in-live')}
    ${prevTxt ? `<p class="small muted c-prev">La última vez: ${esc(prevTxt)}</p>` : ''}
    <div class="ltab cardio c${cols} ${cinta ? 'cinta' : ''} ${plano ? 'simple' : ''}">
      <div class="lrow-h"><span>${cinta ? 'Int.' : 'Bloque'}</span>${campos.map((c) => `<span>${c.t}</span>`).join('')}${plano ? '' : '<span></span>'}</div>
      ${e.s.map((s, j) => { const ref = refCardio(e, j); const fin = !plano && hecha(s), lk = fin ? ' readonly tabindex="-1" aria-readonly="true"' : ''; return `<div class="lset ${fin ? 'on is-done' : ''}"><span class="num sn">${j + 1}</span>
        ${campos.map((c) => (c.k === 'int'
          ? `<select class="input c-int" data-lv="${i}.${j}.int"${fin ? ' disabled' : ''} aria-label="Ritmo del bloque ${j + 1} de ${esc(e.n)}">${Object.entries(E.INTENSIDADES).map(([k, t]) => `<option value="${k}" ${s.int === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`
          : `<label class="c-in"><input class="input" data-lv="${i}.${j}.${c.k}" inputmode="${c.im}"${c.step ? ` data-step="${c.step}"` : ''} value="${esc(s[c.k] || '')}" placeholder="${esc(ref && lleno(E.cv(ref, c.k)) ? valTxt(E.cv(ref, c.k)) : c.ph)}"${lk} aria-label="${esc(c.t)} del ${nom} ${j + 1} de ${esc(e.n)}">${c.u ? `<i aria-hidden="true">${c.u}</i>` : ''}</label>`)).join('')}
        ${plano ? '' : `<button type="button" class="chk" data-act="live-done" data-v="${i}.${j}" aria-pressed="${hecha(s)}" aria-label="${hecha(s) ? 'Desmarcar' : 'Marcar'} ${nom} ${j + 1} como hecho">${I.check}</button>`}
      </div>`; }).join('')}
    </div>
    <div class="lex-foot"><button type="button" class="btn quiet small" data-act="live-set-add" data-v="${i}">${I.plus} Añadir ${nom}</button>
      ${e.s.length > 1 ? `<button type="button" class="link" data-act="live-set-del" data-v="${i}">Quitar el último</button>` : ''}</div>
  </section>`;
}
// (82) Fila deslizable de píldoras bajo el título: Tutorial · Reemplazar · Descanso · Discos · Notas · Historial (+ Unilateral y Calentar si aplican).
// Debajo, la nota guardada, su editor y el selector de descanso (abierto desde la píldora).
function liveHerramientasHTML(e, i, L, plano, pro, conPeso, uniOk) {
  const nota = notaDe(e.n), ed = st.notaEd === i && !L.edit, ds = descansoDe(e.n), abierto = st.descSel === i && !plano;
  const pill = (act, ico, txt, extra = '', on = false) => `<button type="button" class="lv-pill ${on ? 'on' : ''}" data-act="${act}" data-v="${i}" ${extra}>${ico}<span>${txt}</span></button>`;
  const dAct = ds == null ? restDur() : ds; // sin elegir: el descanso por defecto; Off = no arranca solo
  const fila = [
    `<button type="button" class="lv-pill" data-act="ex-view" data-n="${esc(e.n)}" aria-label="Tutorial de ${esc(e.n)}">${I.body}<span>Tutorial</span></button>`,
    pill('live-swap', I.swap, 'Reemplazar', `aria-label="Reemplazar ${esc(e.n)}"`),
    plano ? '' : pill('live-desc', I.timer, `Descanso ${descTxt(dAct)}`, `aria-expanded="${abierto}" aria-label="Descanso tras cada serie de ${esc(e.n)}: ${ds == null ? `${descTxt(dAct)} por defecto` : ds ? descTxt(ds) : 'desactivado'}. Tocar para cambiar"`, ds != null),
    E.usaDiscos(E.ejercicio(e.n)) ? pill('live-discos', I.plates, 'Discos', `aria-label="Calcular los discos para ${esc(e.n)}"`) : '',
    L.edit ? '' : pill('live-nota', I.note, 'Notas', `aria-label="${nota ? 'Editar' : 'Añadir'} la nota fija de ${esc(e.n)}"`, !!nota),
    pill('live-hist', I.trend, 'Historial', `aria-label="Historial y analíticas de ${esc(e.n)}"`),
    uniOk ? pill('live-uni', I.dumb, 'Unilateral', `data-u="${e.uni ? 0 : 1}" aria-pressed="${!!e.uni}" aria-label="Unilateral (filas I y D) en ${esc(e.n)}"`, !!e.uni) : '',
    !L.edit && conPeso ? `<button type="button" class="lv-pill ${pro ? '' : 'is-locked'}" data-act="live-warm" data-v="${i}" aria-label="Calentamiento para ${esc(e.n)}${pro ? '' : ' (Cadencia Pro)'}">${I.flame}<span>Calentar</span>${pro ? '' : '<span class="protag">Pro</span>'}</button>` : '',
  ].join('');
  const opc = abierto ? `<div class="lex-desc" role="group" aria-label="Descanso entre series de ${esc(e.n)}">${DESC_OPC.map((sec) => `<button type="button" data-act="live-desc-set" data-v="${i}" data-s="${sec}" aria-pressed="${ds === sec}">${descTxt(sec)}</button>`).join('')}</div>` : '';
  const notaH = ed
    ? `<div class="lex-nota-ed"><input class="input" data-nota="${i}" maxlength="${NOTA_MAX}" value="${esc(st.notaBorr != null ? st.notaBorr : nota)}" placeholder="Ajuste de máquina, agarre o recordatorio..." enterkeyhint="done" aria-label="Nota fija de ${esc(e.n)}"><button type="button" class="btn small" data-act="live-nota-ok" data-v="${i}">Guardar</button></div>`
    : nota ? (L.edit ? `<p class="lex-nota">${I.note}<span>${esc(nota)}</span></p>` : `<button type="button" class="lex-nota" data-act="live-nota" data-v="${i}" aria-label="Nota de ${esc(e.n)}: ${esc(nota)}. Tocar para editar">${I.note}<span>${esc(nota)}</span></button>`) : '';
  return `<div class="lv-tools" role="toolbar" aria-label="Herramientas de ${esc(e.n)}">${fila}</div>${opc}${notaH}`;
}
// Foto circular del ejercicio (abre el tutorial). Sin imagen de la biblioteca: la figura dibujada.
const fotoEj = (e, x) => { const src = x && E.imgDb(x, 180); return `<button type="button" class="lv-foto" data-act="ex-view" data-n="${esc(e.n)}" aria-label="Tutorial de ${esc(e.n)}">${src ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">` : exThumb(x || { eq: 'corporal' })}</button>`; };
/* ---------- (82) entreno activo: tipo de serie, menú del ejercicio, teclado propio y Cadencia Coach ---------- */
// Hojas de la app que tapan el entreno: mientras estén abiertas no se pintan el teclado ni las hojas propias del entreno.
const otraHoja = () => !!(st.progEj || st.exView || st.lib || st.discos || st.calentar || st.liveFin || st.codigo || st.pro || st.pf || st.limite || st.resumen || st.compartir || st.rutNuevos || st.postEnt || st.aviso);
// Número de serie = botón que abre «Tipo de serie». Muestra W / D / F o el número de la serie de trabajo.
function snBtn(e, i, j, s, wi, dos2) {
  const tp = tipoSerie(s), pr = esRecord(e, j), letra = pr ? I.trophy : TIPOS_SERIE[tp] || String(wi + 1);
  return `<button type="button" class="num sn lv-sn t-${tp}${pr ? ' sn-pr' : ''}" data-act="live-tipo" data-v="${i}.${j}" aria-label="${s.w ? 'Serie de calentamiento' : `Serie ${wi + 1}`}${pr ? ' (nuevo récord)' : ''}: ${TIPO_NOMBRE[tp]}. Cambiar el tipo de serie">${letra}${dos2 ? '<b class="lado-t" aria-hidden="true">I</b>' : ''}</button>`;
}
function tipoSheetHTML() {
  const T = st.lvTipo, ex = T && st.live.ex[T.i], s = ex && ex.s[T.j];
  if (!s) return '';
  const tp = tipoSerie(s), pro = esPro(), n = idxTrabajo(ex, T.j) + 1;
  const op = (v, letra, sub, lock) => `<button type="button" class="tipo-op ${lock ? 'is-locked' : ''}" data-act="live-tipo-set" data-v="${v}" aria-pressed="${tp === v}"><span class="lv-sn t-${v}" aria-hidden="true">${letra}</span><span class="tipo-t"><b>${TIPO_NOMBRE[v]}</b><small>${sub}</small></span>${lock ? '<span class="protag">Pro</span>' : ''}</button>`;
  return `<div class="sheet-back" data-act="live-tipo-close"></div>
    <div class="sheet short lv tipo-sheet" role="dialog" aria-modal="true" aria-label="Tipo de serie">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:44px"></span><h2>Tipo de serie</h2><button type="button" class="iconbtn" data-act="live-tipo-close" aria-label="Cerrar">${I.close}</button></div>
      <div class="sheet-list">
        <p class="small muted">${esc(ex.n)} · ${s.w ? 'calentamiento' : `serie ${n}`}</p>
        ${op('normal', '1', 'Cuenta para récords y volumen.')}
        ${op('warmup', 'W', 'No cuenta para récords ni volumen efectivo.')}
        ${op('dropset', 'D', 'Bajas el peso y sigues sin descanso.', !pro)}
        ${op('failure', 'F', 'Hasta el fallo: se apunta RIR 0.', !pro)}
        <button type="button" class="btn block tipo-del" data-act="live-tipo-del">× Eliminar serie</button>
      </div>
    </div>`;
}
// Peso sospechoso al marcar ✓: confirmar o volver a escribirlo.
function pesoSheetHTML() {
  const P = st.confPeso, ex = P && st.live.ex[P.i];
  if (!ex) return '';
  const kg = kgComa(P.kg);
  return `<div class="sheet-back" data-act="live-peso-fix"></div>
    <div class="sheet short lv" role="alertdialog" aria-modal="true" aria-label="Confirmar peso">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:44px"></span><h2>¿Seguro que este peso es correcto?</h2><button type="button" class="iconbtn" data-act="live-peso-fix" aria-label="Cerrar">${I.close}</button></div>
      <div class="sheet-list form-grid">
        <p>${P.rec ? `Has puesto ${kg} kg (tu récord anterior es ${kgComa(P.rec)} kg)` : `Has puesto ${kg} kg (tu serie anterior es ${kgComa(P.ant)} kg)`}</p>
        <p class="small muted">${esc(ex.n)}</p>
        <button type="button" class="btn block" data-act="live-done" data-v="${P.i}.${P.j}" data-ok="1">Confirmar ${kg} kg</button>
        <button type="button" class="btn ghost block" data-act="live-peso-fix">Corregir</button>
      </div>
    </div>`;
}
function menuSheetHTML() {
  const i = st.lvMenu, ex = i != null && st.live.ex[i];
  if (!ex) return '';
  const fila = (act, ico, t, cls = '') => `<button type="button" class="menu-op ${cls}" data-act="${act}" data-v="${i}">${ico}<span>${t}</span></button>`;
  return `<div class="sheet-back" data-act="live-menu-close"></div>
    <div class="sheet short lv menu-sheet" role="dialog" aria-modal="true" aria-label="Opciones de ${esc(ex.n)}">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:44px"></span><h2>${esc(ex.n)}</h2><button type="button" class="iconbtn" data-act="live-menu-close" aria-label="Cerrar">${I.close}</button></div>
      <div class="sheet-list">
        ${ex.tipo === 'cardio' ? '' : fila('live-hist', I.trend, 'Historial y analíticas')}
        ${fila('live-swap', I.swap, 'Reemplazar ejercicio')}
        ${fila('live-del', I.trash, 'Quitar ejercicio', 'del')}
      </div>
    </div>`;
}

// Teclado numérico propio (sin el del móvil). st.kp = { i, j, k: kg|reps|kgD|repsD|rir, nuevo } (nuevo: la primera tecla sustituye el valor).
const kpOn = (i, j, k) => (st.kp && st.kp.i === i && st.kp.j === j && st.kp.k === k ? ' kp-on' : '');
function kpInfo() {
  const K = st.kp, L = st.live, ex = K && L && L.ex[K.i], s = ex && ex.s[K.j];
  if (!s || ex.tipo === 'cardio' || st.lvTipo || st.lvMenu != null || st.ccOpen) return null;
  if (K.k === 'rir' ? !esPro() || s.w : !livePlano(L) && hecha(s)) return null; // serie hecha: bloqueada hasta desmarcar el ✓ (el RIR se puede poner después)
  return { K, ex, s };
}
function kpTitulo(ex, k) {
  const lado = ex.uni ? (k.endsWith('D') ? ' · derecha' : ' · izquierda') : '';
  if (k === 'rir') return 'RIR (repeticiones en reserva)';
  if (k === 'reps' || k === 'repsD') return `Repeticiones${lado}`;
  return ex.uni ? `Peso${lado} (kg)` : cargaLive(ex) === 'por_lado' ? 'Peso por lado (kg/lado)' : 'Peso (kg)';
}
function keypadHTML() {
  const d = kpInfo();
  if (!d) return '';
  const { K, ex, s } = d, peso = K.k === 'kg' || K.k === 'kgD', paso = peso ? 2.5 : 1, pro = esPro(), pasoTxt = String(paso).replace('.', ',');
  const tecla = (t, v, lbl) => `<button type="button" class="kp-k" data-act="live-kp-key" data-v="${v}" aria-label="${lbl || t}">${t}</button>`;
  const rir = [0, 1, 2, 3].map((r) => `<button type="button" class="kp-rir ${pro ? '' : 'is-locked'}" data-act="live-kp-rir" data-v="${r}" aria-pressed="${String(s.rir) === String(r)}" aria-label="RIR ${r}${pro ? '' : ' (función Pro)'}">${r}</button>`).join('');
  return `<div class="kp lv" id="kp" role="group" aria-label="Teclado numérico">
    <div class="kp-top"><b>${kpTitulo(ex, K.k)}</b><small>${esc(ex.n)} · ${s.w ? 'calentamiento' : `serie ${idxTrabajo(ex, K.j) + 1}`}</small></div>
    <div class="kp-body">
      <div class="kp-grid">${'123456789'.split('').map((n) => tecla(n, n)).join('')}${peso ? tecla(',', '.', 'Coma decimal') : '<span></span>'}${tecla('0', '0')}${tecla('⌫', 'del', 'Borrar')}</div>
      <div class="kp-side">
        <button type="button" class="kp-hide" data-act="live-kp-hide" aria-label="Ocultar teclado">${I.down}</button>
        <div class="kp-rirs" role="group" aria-label="RIR de esta serie"><span class="kp-rl" aria-hidden="true">RIR</span>${rir}</div>
        <div class="kp-step"><button type="button" data-act="live-kp-step" data-v="-${paso}" aria-label="Restar ${pasoTxt}">−${pasoTxt}</button><button type="button" data-act="live-kp-step" data-v="${paso}" aria-label="Sumar ${pasoTxt}">+${pasoTxt}</button></div>
        <button type="button" class="kp-next" data-act="live-kp-next">Siguiente</button>
      </div>
    </div>
  </div>`;
}
// Volumen y 1RM en pantalla tras cambiar un valor (sin render: no se pierde el scroll).
function livePintarTotales(i) {
  const tt = liveTotals(), vEl = document.getElementById('live-vol'); if (vEl) vEl.textContent = `${nf(tt.vol)} kg`;
  const sEl = document.getElementById('live-sets'); if (sEl) sEl.textContent = tt.sets;
  const oEl = esPro() && root.querySelector(`[data-orm="${i}"]`);
  if (oEl) { const h = ormHTML(st.live.ex[Number(i)]); oEl.innerHTML = h; oEl.hidden = !h; }
}
function kpEscribir(val) {
  const d = kpInfo(); if (!d) return;
  const { K, s } = d; s[K.k] = val; liveSave();
  const el = root.querySelector(`[data-lv="${K.i}.${K.j}.${K.k}"]`); if (el) el.value = val;
  livePintarTotales(K.i);
}
// Pulsación de una tecla sobre el valor actual (texto con coma decimal, como el resto del entreno).
function kpTecla(cur, v, k, nuevo) {
  cur = nuevo ? '' : String(cur == null ? '' : cur);
  if (v === 'del') return cur.slice(0, -1);
  if (k === 'rir') return Number(v) <= 5 ? v : cur;
  if (v === '.') return cur.includes(',') ? cur : `${cur || '0'},`;
  const peso = k === 'kg' || k === 'kgD';
  if (/,\d{2}$/.test(cur) || cur.replace(',', '').length >= (peso ? 5 : 3)) return cur;
  return cur === '0' ? v : cur + v;
}
const kpPaso = (cur, ph, paso, k) => {
  const base = lleno(cur) ? num(cur) : num(ph), n = Math.max(0, Math.round(((Number.isFinite(base) ? base : 0) + paso) * 100) / 100);
  return String(k === 'rir' ? Math.min(5, n) : n).replace('.', ',');
};
function kpActivar(lv) {
  const [i, j, k] = lv.split('.'), antes = !!document.getElementById('kp'), misma = antes && st.kp && st.kp.i === Number(i) && st.kp.j === Number(j);
  st.kp = { i: Number(i), j: Number(j), k, nuevo: true };
  if (!kpInfo()) { st.kp = null; return render(); }
  if (!antes) render();
  else {
    root.querySelectorAll('.kp-on').forEach((x) => x.classList.remove('kp-on'));
    const kpEl = document.getElementById('kp'); if (kpEl) kpEl.outerHTML = keypadHTML();
  }
  const el = root.querySelector(`[data-lv="${lv}"]`);
  if (!el) return;
  el.classList.add('kp-on');
  if (!misma) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); // kg ↔ reps ↔ RIR de la misma serie: sin scroll; si cambia de serie, solo se mueve si queda tapada (scroll-margin = alto del teclado)
}
// «Siguiente»: el próximo campo en el orden de la pantalla (kg → reps → I/D → RIR de esa misma serie → fila siguiente), sin series hechas.
function kpSiguiente() {
  const K = st.kp, todos = [...root.querySelectorAll('.screen.live input[data-act="live-kp"]')], yo = `${K.i}.${K.j}.${K.k}`;
  const desde = todos.findIndex((x) => x.dataset.lv === yo), fila = `${K.i}.${K.j}.`;
  const L = st.live, s = L.ex[K.i] && L.ex[K.i].s[K.j], rirOk = K.k !== 'rir' && s && !s.w && esPro();
  const sig = todos.slice(desde + 1).find((x) => (x.dataset.lv.endsWith('.rir') ? rirOk && x.dataset.lv === `${fila}rir` : !x.closest('.is-done')));
  if (sig) return kpActivar(sig.dataset.lv);
  st.kp = null; render();
}

// Cadencia Coach (Pro): st.cc = { start, msgs: [{ r: 'u'|'c', t, fuera }], txt, busy, err, quedan, limite } y st.ccOpen. Los mensajes viven solo en memoria y en esta sesión.
function coachSesion() {
  const L = st.live;
  let rec = {};
  try { const r = E.recuperacion(st.workouts); for (const [k, v] of Object.entries(r)) rec[E.MUSC_DET[k] || k] = Math.round(v); } catch (e) { rec = {}; }
  if (!L) { // (88) «Acompañamiento» desde el botón «+»: sin entreno en curso, el Coach ve el último entreno de fuerza y la siguiente sesión
    const u = [...st.workouts].filter((w) => w.tipo === 'gym' && (w.ejercicios || []).length).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))[0], x = sigSesion();
    return { nombre: `Sin entreno en curso${u ? ` · último: ${u.nombre || 'Entreno'} (${u.fecha})` : ''}${x ? ` · siguiente: ${x.s.nombre || RT[x.s.t]}` : ''}`, minutos: null, fatiga: rec,
      ejercicios: u ? u.ejercicios.map((e) => (E.exCardio(e) ? { n: e.n, cardio: true } : { n: e.n, carga: e.carga, uni: !!e.uni, series: (e.series || []).map((q) => ({ tipo: q.w ? 'warmup' : q.isDropSet ? 'dropset' : 'normal', kg: q.kg, reps: q.reps, kgD: q.kgD, repsD: q.repsD, rir: q.rir, hecha: q.done !== false })) })) : [] };
  }
  // (98) Contexto corto para que responda antes: el ejercicio actual (el del teclado o el primero con series sin hacer) con sus últimas 3 series hechas
  // + la siguiente, y el resto solo por nombre.
  const fuerza = L.ex.filter((e) => e.tipo !== 'cardio'), kpEx = st.kp && L.ex[st.kp.i];
  const cur = (kpEx && kpEx.tipo !== 'cardio' && kpEx) || fuerza.find((e) => e.s.some((q) => !q.done)) || fuerza[fuerza.length - 1];
  const serie = (q) => ({ tipo: tipoSerie(q), kg: q.kg, reps: q.reps, kgD: q.kgD, repsD: q.repsD, rir: q.rir, hecha: !!q.done });
  const ss = cur ? [...cur.s.filter((q) => q.done).slice(-3), ...cur.s.filter((q) => !q.done).slice(0, 1)] : [];
  return {
    nombre: L.nombre, minutos: liveConReloj(L) ? minTranscurridos(L) : null, fatiga: rec,
    actual: cur ? { n: cur.n, carga: cargaLive(cur), uni: !!cur.uni, series: ss.map(serie) } : null,
    ejercicios: L.ex.filter((e) => e !== cur).map((e) => ({ n: e.n, ...(e.tipo === 'cardio' ? { cardio: true } : {}) })),
  };
}
function coachSheetHTML() {
  const C = st.cc;
  if (!st.ccOpen || !C) return '';
  const pro = esPro();
  const head = `<div class="sheet-back" data-act="live-coach-close"></div>
    <div class="sheet lv cc-sheet ${pro ? '' : 'short'}" role="dialog" aria-modal="true" aria-label="Cadencia Coach">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:44px"></span><h2>Cadencia Coach</h2><button type="button" class="iconbtn" data-act="live-coach-close" aria-label="Cerrar">${I.close}</button></div>`;
  if (!pro) return `${head}<div class="sheet-list cc-lock">
      <span class="cc-ico" aria-hidden="true">${I.cadencia}</span><span class="protag">Pro</span>
      <p><b>El chat en vivo durante el entreno es una función PRO.</b></p>
      <p class="small muted">Pregunta por técnica, cargas, RIR, descansos o sustituciones y Cadencia Coach responde con los datos de esta sesión.</p>
      <button type="button" class="btn block" data-act="pro-open" data-v="coach">Ver ventajas PRO</button>
      <button type="button" class="btn ghost block" data-act="cod-open">Canjear código de invitación</button>
    </div></div>`;
  const off = C.busy || C.quedan === 0;
  return `${head}${betaProAvisoHTML(st.profile, 'cc-beta')}<div class="sheet-list cc-list" id="cc-list" aria-live="polite">
      ${C.msgs.length ? C.msgs.map((m) => `<p class="cc-m ${m.r === 'u' ? 'yo' : 'co'}${m.fuera ? ' fuera' : ''}">${esc(m.t)}</p>`).join('') : '<p class="small muted cc-vacio">Pregunta por técnica, cargas, RIR, descansos, sustituciones o recuperación. Cadencia Coach ve los ejercicios y las series de esta sesión.</p>'}
      ${C.busy ? '<p class="cc-m co cc-busy" role="status">Pensando…</p>' : ''}
      ${C.err ? `<p class="msg" role="alert">${esc(C.err)}</p>` : ''}
    </div>
    <div class="cc-foot">
      <textarea class="input" data-cc rows="2" maxlength="500" placeholder="${C.quedan === 0 ? 'Mañana tendrás más mensajes' : 'Ej. ¿Subo a 82,5 kg en la siguiente?'}" aria-label="Mensaje para Cadencia Coach" ${C.quedan === 0 ? 'disabled' : ''}>${esc(C.txt)}</textarea>
      <button type="button" class="btn" data-act="live-coach-send" ${off || C.txt.trim().length < 2 ? 'disabled' : ''}>Enviar</button>
    </div>
    ${C.quedan != null ? `<p class="small muted cc-q" role="status">Te quedan ${C.quedan} de ${C.limite} mensajes hoy.</p>` : ''}
  </div>`;
}
/* ---------- (92) botón central «+»: Registrar entreno, Registrar pesaje y Añadir comida (n-hoy, en secciones.js) ---------- */
// st.plus = 'menu' | 'reg'. «Registrar pesaje» abre el mismo «Añadir registro» de Forma física (st.pesoSheet). La lista marca con «SIGUIENTE» la sesión que toca en la rutina activa (E.siguienteSesion).
function plusSheetHTML() {
  if (!st.plus) return '';
  const head = (titulo, back) => `<div class="sheet-back" data-act="plus-close"></div>
    <div class="sheet short plus-sheet" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <div class="sheet-grab"></div>
      <div class="sheet-head">${back ? `<button type="button" class="iconbtn" data-act="plus-menu" aria-label="${esc(tt('plus.volver'))}">${I.back}</button>` : '<span style="width:36px"></span>'}<h2>${esc(titulo)}</h2><button type="button" class="iconbtn" data-act="plus-close" aria-label="${esc(tt('plus.cerrar'))}">${I.close}</button></div>`;
  if (st.plus === 'menu') {
    const opt = (act, ico, t1, t2) => `<button type="button" class="plus-opt" data-act="${act}"><span class="plus-ico" aria-hidden="true">${ico}</span><span><b>${esc(t1)}</b><small>${esc(t2)}</small></span></button>`;
    return `${head(tt('plus.titulo'), false)}<div class="sheet-list plus-menu">
      ${opt('plus-reg', I.dumb, tt('plus.registrar'), tt('plus.registrar.sub'))}
      ${opt('plus-peso', I.scale, tt('plus.peso'), tt('plus.peso.sub'))}
      ${opt('n-hoy', I.plate, tt('plus.comida'), tt('plus.comida.sub'))}
    </div></div>`;
  }
  const act = rutinaOf(), x = sigSesion(), lista = rutinasList().slice().sort((a, b) => (b.id === (act && act.id)) - (a.id === (act && act.id)));
  const fila = (r, o) => {
    const sig = act && r.id === act.id && x && x.d === o.d;
    return `<button type="button" class="plus-ses ${sig ? 'sig' : ''}" data-act="plus-ses" data-rid="${esc(r.id)}" data-d="${o.d}"><span class="plus-n">${esc(tt('sem.dia', { n: o.i + 1 }))}</span><span class="plus-t"><b>${esc(o.s.nombre || RT[o.s.t])}</b><small class="muted">${esc(sesDuracion(o.s))}</small></span>${sig ? `<span class="plus-badge">${esc(tt('plus.siguiente'))}</span>` : ''}</button>`;
  };
  return `${head(tt('plus.registrar'), true)}<div class="sheet-list plus-reg">
    <button type="button" class="plus-libre" data-act="plus-libre">${I.plus}<span>${esc(tt('plus.libre'))}</span></button>
    ${lista.map((r) => `<section class="plus-rut"><h3>${esc(r.nombre || 'Rutina')}${act && r.id === act.id ? ` <span class="tag ok">${esc(tt('plus.enuso'))}</span>` : ''}</h3>${ordenSes(r).map((o) => fila(r, o)).join('')}</section>`).join('') || `<p class="small muted">${esc(tt('plus.sinrutina'))}</p>`}
  </div></div>`;
}
function plusClick(act, b) {
  const hoy = todayISO();
  if (act === 'plus-open' || act === 'plus-menu') { st.plus = 'menu'; return render(); }
  if (act === 'plus-close') { st.plus = null; return render(); }
  if (act === 'plus-reg') { st.plus = 'reg'; return render(); }
  if (act === 'plus-peso') { st.plus = null; st.pesoEdit = null; st.pesoSheet = true; return render(); }
  if (act === 'plus-libre') { st.plus = null; return empezarFuerza(hoy, 'libre'); }
  if (act === 'plus-ses') {
    const r = rutinasList().find((y) => y.id === b.dataset.rid), d = Number(b.dataset.d), s = r && r.sesiones && r.sesiones[d];
    st.plus = null;
    if (!s) return render();
    if (s.t === 'fuerza') return empezarFuerza(hoy, { rid: r.id, d });
    st.wk = { ...newWk(hoy, WK_DE[s.t]), nombre: s.nombre || '', min: s.min ? String(s.min) : '', ses: { rid: r.id, d } }; render(); return window.scrollTo(0, 0);
  }
}
// iOS no encoge la pantalla al abrir el teclado: mueve el documento y deja negro. Con el Coach abierto se pega la hoja a la zona visible.
function ccViewport() {
  const vv = window.visualViewport, h = document.documentElement;
  const kb = !!(vv && st.ccOpen && window.innerHeight - vv.height > 80);
  h.classList.toggle('cc-kb', kb);
  if (kb) { h.style.setProperty('--vv-top', `${vv.offsetTop}px`); h.style.setProperty('--vv-h', `${vv.height}px`); ccBajar(); }
}
if (typeof window !== 'undefined' && window.visualViewport) { window.visualViewport.addEventListener('resize', ccViewport); window.visualViewport.addEventListener('scroll', ccViewport); }
const ccBajar = () => { const l = document.getElementById('cc-list'); if (l) l.scrollTop = l.scrollHeight; };
async function coachEnviar() {
  const C = st.cc, t = C ? C.txt.trim() : '';
  if (!C || C.busy || t.length < 2 || !esPro()) return;
  const historial = C.msgs.slice(-6).map((m) => ({ r: m.r, t: m.t }));
  C.msgs.push({ r: 'u', t }); C.txt = ''; C.busy = true; C.err = ''; render(); ccBajar();
  let vivo = null; // respuesta llegando por trozos: se escribe en su burbuja sin render() (no se cierra el teclado)
  try {
    const r = await api.coachChat({ mensaje: t, historial, sesion: coachSesion() }, (trozo) => {
      if (!vivo) { vivo = { r: 'c', t: '' }; C.msgs.push(vivo); C.busy = false; if (st.cc === C) { render(); ccBajar(); } }
      vivo.t += trozo;
      const el = document.querySelector('#cc-list .cc-m.co:last-of-type'); if (el && st.cc === C) { el.textContent = vivo.t; ccBajar(); }
    });
    const texto = r?.respuesta || r?.reply || r?.text || vivo?.t;
    if (typeof texto !== 'string' || !texto.trim()) throw Object.assign(new Error(`coachChat sin texto válido: ${JSON.stringify(r)?.slice(0, 200)}`), { code: 'coach/sin-texto' });
    if (vivo) C.msgs.splice(C.msgs.indexOf(vivo), 1);
    C.msgs.push({ r: 'c', t: texto, fuera: !!r?.fuera });
    if (Number.isFinite(r?.quedan)) { C.quedan = r.quedan; C.limite = r.limite; }
  } catch (e) {
    console.error('[Cadencia Coach]', e && e.code, e && e.message, e && e.stack);
    reportarIA(api, 'Cadencia Coach', e);
    if (vivo) C.msgs.splice(C.msgs.indexOf(vivo), 1);
    C.msgs.pop(); C.txt = t; // el mensaje vuelve al campo para reintentar
    // Mensajes del servidor (límite, saturado…) ya van en español; cualquier otro fallo (red, JS) no se enseña crudo.
    C.err = e && e.details && e.message ? e.message : 'No se pudo conectar con Cadencia Coach. Inténtalo de nuevo en unos segundos.';
    const dt = e && e.details; if (dt && dt.codigo === 'chat-limite') { C.quedan = 0; C.limite = dt.limite || C.limite; }
  }
  C.busy = false;
  if (st.cc === C) { render(); ccBajar(); }
}

// Historial de un ejercicio (pestaña «Historial» de la hoja de progresión): sesión a sesión, con tipo de serie, carga, reps (o I/D) y RIR.
function histEjHTML(n) {
  const clave = E.claveEj(n), filas = [];
  for (const w of [...st.workouts].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))) {
    for (const e of w.ejercicios || []) {
      if (E.exCardio(e) || E.claveEj(e.n) !== clave) continue;
      const ss = (e.series || []).filter((q) => q && q.done !== false);
      if (ss.length) filas.push({ w, e, ss });
    }
  }
  if (!filas.length) return '<div class="prog-vacio"><b>Sin sesiones</b><span>Guarda un entreno con este ejercicio y aparecerá aquí.</span></div>';
  const v = (x) => (x == null || x === '' ? '–' : ormTxt(Number(x) || 0));
  return `<ul class="hist-ses">${filas.slice(0, 60).map(({ w, e, ss }) => {
    const pl = !e.uni && E.cargaDe(e) === 'por_lado'; let k = 0;
    return `<li><div class="hist-h"><b>${esc(progFecha(w.fecha))}</b><span class="small muted">${esc(w.nombre || '')}</span></div>
      <table class="hist-tab"><thead><tr><th scope="col">Serie</th><th scope="col">${e.uni ? 'kg I / D' : pl ? 'kg/lado' : 'kg'}</th><th scope="col">${e.uni ? 'Repes I / D' : 'Repes'}</th><th scope="col">RIR</th></tr></thead>
      <tbody>${ss.map((q) => {
        const tp = tipoSerie(q), lbl = q.w ? 'W' : (k++, TIPOS_SERIE[tp] || String(k));
        const kg = e.uni && !q.w ? `${v(q.kg)} / ${v(q.kgD != null ? q.kgD : q.kg)}` : v(q.kg), reps = e.uni && !q.w ? `${q.reps} / ${q.repsD != null ? q.repsD : q.reps}` : String(q.reps);
        return `<tr><td><span class="lv-sn t-${tp}" aria-label="${TIPO_NOMBRE[tp]}">${lbl}</span></td><td class="num">${kg}</td><td class="num">${esc(reps)}</td><td class="num">${q.rir != null && q.rir !== '' ? esc(String(q.rir)) : '–'}</td></tr>`;
      }).join('')}</tbody></table></li>`;
  }).join('')}</ul>${filas.length > 60 ? `<p class="small muted">Se muestran las 60 últimas de ${filas.length}.</p>` : ''}`;
}

function viewLive() {
  const L = st.live, t = liveTotals(), today = liveIsToday(), plano = livePlano(L), pro = esPro();
  const fmtKg = (v) => (v ? String(v).replace('.', ',') : '');
  const blocks = L.ex.map((e, i) => {
    if (e.tipo === 'cardio') return cardioBlockHTML(e, i, plano);
    const x = E.ejercicio(e.n), uniOk = E.puedeUnilateral(e.n), conPeso = !x || x.eq !== 'corporal', car = cargaLive(e); // car: 'total' | 'por_lado' (qué es el kg que se escribe)
    return `<section class="lex ${i > 0 && L.ex[i - 1].superset ? 'ss-next' : ''} ${e.superset ? 'ss-first' : ''}">
      ${i > 0 && L.ex[i - 1].superset ? '<span class="ss-tag">Superserie</span>' : ''}
      <div class="lex-head lv-head">${fotoEj(e, x)}
        <span class="lex-t"><b>${esc(e.n)}</b><span class="small muted">${x ? E.MUSCULOS[x.m] : ''}${e.obj ? ` · Objetivo ${esc(e.obj)}` : ''}</span>${esPro() ? `<span class="orm" data-orm="${i}" ${ormHTML(e) ? '' : 'hidden'}>${ormHTML(e)}</span>` : ''}</span>
        <button type="button" class="iconbtn" data-act="live-menu" data-v="${i}" aria-label="Más opciones de ${esc(e.n)}">${I.more}</button></div>
      ${liveHerramientasHTML(e, i, L, plano, pro, conPeso, uniOk)}
      <div class="ltab ${plano ? 'simple' : ''}">
        <div class="lrow-h"><span>Serie</span><span>Anterior</span>${e.uni ? '<span class="kgh">kg (por lado)</span>' : conPeso ? `<button type="button" class="kg-pill" data-act="live-carga" data-v="${i}" aria-label="Los kilos son ${car === 'por_lado' ? 'de un solo lado' : 'el peso total'} en ${esc(e.n)}. Tocar para cambiar a ${car === 'por_lado' ? 'peso total' : 'peso por lado'}">kg (${car === 'por_lado' ? 'por lado' : 'total'})</button>` : '<span>kg</span>'}<span>Reps</span>${plano ? '' : '<span></span>'}</div>
        ${e.s.map((s, j) => { const wi = idxTrabajo(e, j), p = s.w ? null : e.prev[wi]; const sg = sugSerie(e, j); const phKg = sg ? (sg.kg ? fmtKg(sg.kg) : 'kg') : p && p.kg ? fmtKg(p.kg) : '–'; const phR = sg ? String(sg.reps) : p ? String(p.reps) : s.w ? '–' : e.objReps || '–'; const pc = sg ? ' ph-sug' : ''; const sug = plano || s.w ? '' : sugerencia(e, j); const fin = !plano && !!s.done, lk = fin ? ' readonly tabindex="-1" aria-readonly="true"' : ''; const dos2 = e.uni && !s.w; // dos2: serie desdoblada en Izquierda y Derecha
          const chk = plano ? '' : `<button type="button" class="chk" data-act="live-done" data-v="${i}.${j}" aria-pressed="${!!s.done}" aria-label="${s.done ? 'Desmarcar' : 'Marcar'} serie ${j + 1} como hecha">${I.check}</button>`;
          const kgAria = e.uni ? '' : car === 'por_lado' ? ' de cada lado' : ' totales';
          const pI = p ? `${p.kg ? fmtKg(p.kg) + ' × ' : ''}${p.reps}` : '—';
          const pD = p ? `${(p.kgD != null ? p.kgD : p.kg) ? fmtKg(p.kgD != null ? p.kgD : p.kg) + ' × ' : ''}${p.repsD != null ? p.repsD : p.reps}` : '—';
          const phKgD = lleno(s.kg) ? s.kg : phKg, phRD = lleno(s.reps) ? s.reps : phR;
          return `<div class="lset ${s.w ? 'is-w' : ''} ${fin ? 'on is-done' : ''} ${dos2 ? 'lset-i' : ''}">
          ${snBtn(e, i, j, s, wi, dos2)}
          <span class="prev">${pI}</span>
          <input class="input${pc}${kpOn(i, j, 'kg')}" data-lv="${i}.${j}.kg" data-act="live-kp" readonly inputmode="none" value="${esc(s.kg)}" placeholder="${esc(phKg)}"${lk} aria-label="Kilos${kgAria}${dos2 ? ' del lado izquierdo' : ''} serie ${j + 1} de ${esc(e.n)}">
          <input class="input${pc}${kpOn(i, j, 'reps')}" data-lv="${i}.${j}.reps" data-act="live-kp" readonly inputmode="none" value="${esc(s.reps)}" placeholder="${esc(phR)}"${lk} aria-label="Repeticiones${dos2 ? ' del lado izquierdo' : ''} serie ${j + 1} de ${esc(e.n)}">
          ${dos2 ? (plano ? '' : '<span></span>') : chk}
        </div>${dos2 ? `<div class="lset lset-d ${fin ? 'on is-done' : ''}">
          <span class="num sn sn-d" aria-hidden="true">D</span>
          <span class="prev">${pD}</span>
          <input class="input${pc}${kpOn(i, j, 'kgD')}" data-lv="${i}.${j}.kgD" data-act="live-kp" readonly inputmode="none" value="${esc(s.kgD == null ? '' : s.kgD)}" placeholder="${esc(phKgD)}"${lk} aria-label="Kilos del lado derecho serie ${j + 1} de ${esc(e.n)}">
          <input class="input${pc}${kpOn(i, j, 'repsD')}" data-lv="${i}.${j}.repsD" data-act="live-kp" readonly inputmode="none" value="${esc(s.repsD == null ? '' : s.repsD)}" placeholder="${esc(phRD)}"${lk} aria-label="Repeticiones del lado derecho serie ${j + 1} de ${esc(e.n)}">
          ${chk}
        </div>` : ''}${s.w ? '' : bestiaHTML(e, i, j, s)}${sug ? `<p class="lsug">${sug}</p>` : ''}`; }).join('')}
      </div>
      <div class="lex-foot"><button type="button" class="btn quiet small" data-act="live-set-add" data-v="${i}">${I.plus} Añadir serie</button>
        ${e.s.some((q) => q.w) ? `<button type="button" class="link" data-act="live-w-del" data-v="${i}">Quitar calentamiento</button>` : ''}
        ${e.s.length > 1 ? `<button type="button" class="link" data-act="live-set-del" data-v="${i}">Quitar la última</button>` : ''}</div>
      ${i < L.ex.length - 1 && L.ex[i + 1].tipo !== 'cardio' ? (pro
        ? `<button type="button" class="ss-btn" data-act="live-sup" data-v="${i}" aria-pressed="${!!e.superset}">${e.superset ? 'Superserie con ' + esc(L.ex[i + 1].n) : 'Enlazar con el siguiente: Superserie'}</button>`
        : `<button type="button" class="ss-btn is-locked" data-act="live-lock" aria-disabled="true">${I.lock} Superserie · Pro</button>`) : ''}
    </section>`;
  }).join('');
  const kp = otraHoja() ? '' : keypadHTML();
  return `<div class="screen live ${kp ? 'kp-open' : ''}">
    <div class="live-top">
      <button type="button" class="ob-back" data-act="live-min" aria-label="Minimizar">${I.down}</button>
      ${liveTitleHTML(L)}
      ${plano ? '' : `<button type="button" class="lv-coach" data-act="live-coach" aria-label="Cadencia Coach: pregunta durante el entreno${pro ? '' : ' (Pro)'}">${I.cadencia}</button>`}
      <button type="button" class="btn small" data-act="live-fin">${plano ? 'Guardar' : 'Finalizar'}</button>
    </div>
    <div class="live-stats ${plano ? 'two' : ''}">
      ${plano ? '' : `<div><span>Duración</span><b class="num" id="live-dur">${today ? fmtClock(Date.now() - L.start) : 'Estimada'}</b></div>`}
      <div><span>Volumen</span><b class="num" id="live-vol">${nf(t.vol)} kg</b></div>
      <div><span>Series</span><b class="num" id="live-sets">${t.sets}</b></div>
    </div>
    <p class="small muted live-hint">${L.edit ? 'Corrige kilos, repeticiones o series y pulsa Guardar: se sobrescribe este entreno.' : 'Los números grises son tu referencia (la última vez o el objetivo). Si marcas ✓ sin escribir, se apunta ese valor.'}</p>
    ${blocks || `<div class="empty"><b>Aún no hay ejercicios</b><span>Elige la sesión arriba o añade los que vayas a hacer.</span></div>`}
    <button type="button" class="btn block" data-act="live-lib">${I.plus} Añadir ejercicios</button>
    ${L.msg ? `<div class="msg" role="alert" id="live-msg">${esc(L.msg)}</div>` : ''}
    <button type="button" class="link center" data-act="live-discard">${L.edit ? 'Cancelar edición' : 'Descartar entrenamiento'}</button>
    ${L.edit ? `<button type="button" class="link center bad" data-act="wk-del-ask" data-v="${esc(L.edit)}">Eliminar entrenamiento</button>` : ''}
    ${plano ? '' : restHTML()}
    ${kp}
  </div>${otraHoja() ? '' : tipoSheetHTML() + menuSheetHTML() + coachSheetHTML() + pesoSheetHTML()}`;
}
const liveBarHTML = () => `<button type="button" class="livebar" data-act="live-open"><span class="dot"></span><span><b>${esc(st.live.nombre)}</b><span class="small"><span id="live-bar-t">${liveIsToday() ? fmtClock(Date.now() - st.live.start) : 'En curso'}</span><span id="live-bar-rest"></span></span></span><span class="small">Volver</span></button>`;

/* ---------- descanso entre series ---------- */
// Al marcar una serie, cuenta atrás (90 s por defecto; si la ajustas, se recuerda para la próxima).
const REST_DEF = 90;
const restDur = () => { const v = Number(lsGet('cadencia-rest')); return v >= 15 && v <= 600 ? v : REST_DEF; };
let audioCtx = null;
function restStart(sec) { // sec: descanso del ejercicio (70); sin él, el de por defecto
  const dur = sec > 0 ? sec : restDur();
  st.rest = { end: Date.now() + dur * 1000, dur, done: false, ej: sec > 0 };
  // El sonido tiene que prepararse durante un toque (si no, el iPhone no lo deja sonar luego).
  try { const AC = window.AudioContext || window.webkitAudioContext; if (AC && !audioCtx) audioCtx = new AC(); if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) { /* sin sonido */ }
}
function restAjustar(sec) {
  const R = st.rest; if (!R) return;
  const left = Math.max(0, R.end - Date.now()) / 1000, nl = Math.max(0, left + sec);
  R.dur = Math.max(15, Math.min(600, Math.round((R.dur + sec) / 15) * 15));
  if (!R.ej) lsSet('cadencia-rest', String(R.dur)); // el ajuste solo cambia el de por defecto, no el elegido para el ejercicio
  R.end = Date.now() + nl * 1000;
  if (nl <= 0) restFin(); else restPaint();
}
function pitido() {
  try {
    if (!audioCtx) return;
    [0, 0.25, 0.5].forEach((t) => { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination); const t0 = audioCtx.currentTime + t; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18); o.start(t0); o.stop(t0 + 0.2); });
  } catch (e) { /* sin sonido */ }
}
function restFin() {
  const R = st.rest; if (!R || R.done) return;
  R.done = true; R.end = Date.now();
  pitido();
  try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { /* nada */ }
  toast('¡Descanso terminado! A por la siguiente serie');
  restPaint();
  setTimeout(() => { if (st.rest === R) { st.rest = null; restPaint(); } }, 6000);
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function restHTML() {
  const R = st.rest; if (!R) return '';
  const left = Math.max(0, Math.ceil((R.end - Date.now()) / 1000));
  return `<div class="restbar ${R.done ? 'fin' : ''}" id="restbar" role="timer" aria-live="off">
    <div class="rest-prog"><i id="rest-prog" style="width:${R.done ? 100 : Math.max(0, 100 - (left / R.dur) * 100).toFixed(1)}%"></i></div>
    <div class="rest-row">
      <span class="rest-t"><small>${R.done ? '¡Listo!' : 'Descanso'}</small><b class="num" id="rest-t">${R.done ? 'Siguiente serie' : mmss(left)}</b></span>
      ${R.done ? '' : `<button type="button" class="restbtn" data-act="rest-menos" aria-label="Quitar 30 segundos">−30s</button><button type="button" class="restbtn" data-act="rest-mas" aria-label="Añadir 30 segundos">+30s</button>`}
      <button type="button" class="restbtn skip" data-act="rest-saltar">${R.done ? 'Cerrar' : 'Saltar'}</button>
    </div>
  </div>`;
}
// Actualiza solo la barra de descanso (sin redibujar la pantalla, para no cerrar el teclado).
function restPaint() {
  const el = document.getElementById('restbar'), html = restHTML();
  if (el && html) {
    const R = st.rest, left = Math.max(0, Math.ceil((R.end - Date.now()) / 1000));
    if (el.classList.contains('fin') !== R.done) { el.outerHTML = html; return; }
    const t = document.getElementById('rest-t'), p = document.getElementById('rest-prog');
    if (t) t.textContent = R.done ? 'Siguiente serie' : mmss(left);
    if (p) p.style.width = `${R.done ? 100 : Math.max(0, 100 - (left / R.dur) * 100).toFixed(1)}%`;
  } else if (el && !html) el.remove();
  else if (!el && html && st.live && !st.liveMin) { const host = document.querySelector('.screen.live'); if (host) host.insertAdjacentHTML('beforeend', html); }
  const lb = document.getElementById('live-bar-rest');
  if (lb) lb.textContent = st.rest && !st.rest.done ? ` · descanso ${mmss(Math.max(0, Math.ceil((st.rest.end - Date.now()) / 1000)))}` : '';
}
setInterval(() => {
  const R = st.rest;
  if (!R) return;
  if (!R.done && Date.now() >= R.end) restFin(); else if (!R.done) restPaint();
}, 250);

// El reloj SIEMPRE se calcula como ahora − hora de inicio (st.live.start). En iOS los setInterval se congelan con el móvil
// bloqueado: no pasa nada, porque no se suman segundos; al volver a la app se repinta al momento con la hora real.
function relojPaint() {
  if (!st.live || !liveIsToday()) return;
  const t = fmtClock(Date.now() - st.live.start);
  const a = document.getElementById('live-dur'), b = document.getElementById('live-bar-t');
  if (a) a.textContent = t; if (b) b.textContent = t;
}
setInterval(relojPaint, 1000);
let ocultaDesde = 0;
const alVolver = () => {
  if (document.visibilityState === 'hidden') { ocultaDesde = Date.now(); return; }
  // Vuelta a la app tras un rato fuera (no una foto o un pago de segundos): con entreno en curso, se cae dentro de él.
  if (st.live && st.liveMin && st.view === 'main' && ocultaDesde && Date.now() - ocultaDesde > 60000) { st.liveMin = false; render(); window.scrollTo(0, 0); }
  ocultaDesde = 0;
  relojPaint();
  const R = st.rest; if (R && !R.done) { if (Date.now() >= R.end) restFin(); else restPaint(); }
};
document.addEventListener('visibilitychange', alVolver);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') rotarYPintar(); });
setInterval(rotarYPintar, 600000); // por si la app sigue abierta al pasar al lunes
window.addEventListener('pageshow', alVolver);

// Peso de trabajo: la última serie con kilos de hoy; si no hay, la última serie de la última vez (historial).
function pesoObjetivo(ex) {
  for (let j = ex.s.length - 1; j >= 0; j--) { const q = ex.s[j]; if (!q.w && num(q.kg) > 0) return num(q.kg); }
  for (let j = ex.prev.length - 1; j >= 0; j--) if (num(ex.prev[j].kg) > 0) return num(ex.prev[j].kg);
  return 0;
}
function aplicarCalentamiento(i, kg, n = 3) {
  const ex = st.live.ex[i], w = E.calentamiento(kg, n);
  if (!w.length) return false;
  ex.s.unshift(...w.map((q) => ({ kg: String(q.kg).replace('.', ','), reps: String(q.reps), done: false, rir: '', dropset: false, w: true })));
  liveSave(); render();
  toast(`${w.length} ${w.length === 1 ? 'serie' : 'series'} de calentamiento para ${kgTxt(kg)} kg`);
  return true;
}

// Rellena una serie con la referencia (la última vez, o el objetivo) si está vacía.
function rellenarSerie(ex, j) {
  const s = ex.s[j], p = ex.prev[idxTrabajo(ex, j)], sg = sugSerie(ex, j);
  if (s.w) return !!String(s.reps).trim();
  const lado = () => { // Unilateral: lo que falte en la Derecha se copia de la Izquierda
    if (!ex.uni) return;
    if (!String(s.kgD == null ? '' : s.kgD).trim() && String(s.kg).trim()) s.kgD = s.kg;
    if (!String(s.repsD == null ? '' : s.repsD).trim() && String(s.reps).trim()) s.repsD = s.reps;
  };
  if (sg) {
    if (!String(s.reps).trim()) s.reps = String(sg.reps);
    if (!String(s.kg).trim() && sg.kg) s.kg = String(sg.kg).replace('.', ',');
    lado(); return true;
  }
  if (!String(s.reps).trim()) s.reps = p ? String(p.reps) : primerNumero(ex.objReps);
  if (!String(s.kg).trim() && p && p.kg) s.kg = String(p.kg).replace('.', ',');
  lado(); return !!String(s.reps).trim();
}

// Lee lo apuntado y lo valida. Devuelve { ejs, nSets } o null (y enseña el error).
function liveRecoger() {
  const L = st.live, ejs = [];
  const fail = (m) => { st.liveFin = null; L.msg = m; render(); toast(m); const el = document.getElementById('live-msg'); if (el) el.scrollIntoView({ block: 'center' }); return null; };
  if (!(L.nombre || '').trim()) L.nombre = 'Entrenamiento';
  for (let i = 0; i < L.ex.length; i++) {
    const ex = L.ex[i], series = [];
    if (ex.tipo === 'cardio') { // bloques de cardio { min?, km?, nivel?, int? } · cinta: intervalos { tiempo, velocidad?, inclinacion?, completada }
      const campos = E.CARDIO_MODOS[ex.cm] || E.CARDIO_MODOS.aire, nom = ex.cm === 'cinta' ? 'intervalo' : 'bloque';
      for (let j = 0; j < ex.s.length; j++) {
        const s = ex.s[j];
        if (!serieCuenta(s, ex)) continue;
        if (!rellenarCardio(ex, j)) return fail(`Apunta el tiempo${campos.some((c) => c.k === 'km') ? ' o la distancia' : ''} del ${nom} ${j + 1} de «${ex.n}».`);
        const q = {};
        for (const c of campos) {
          if (c.k === 'int') { if (E.INTENSIDADES[s.int]) q.int = s.int; continue; }
          if (!lleno(s[c.k])) continue;
          const v = num(s[c.k]);
          if (!(v >= c.lo && v <= c.hi)) return fail(`Revisa «${c.t}» del ${nom} ${j + 1} de «${ex.n}»: entre ${nf(c.lo)} y ${nf(c.hi)}.`);
          q[c.k] = Math.round(v * 10) / 10;
        }
        if (ex.cm === 'cinta') { if (!(q.tiempo > 0)) return fail(`Apunta los minutos del intervalo ${j + 1} de «${ex.n}».`); q.completada = true; }
        series.push(q);
      }
      if (series.length) ejs.push({ n: ex.n, tipo: 'cardio', series });
      continue;
    }
    for (let j = 0; j < ex.s.length; j++) {
      const s = ex.s[j];
      if (!serieCuenta(s, ex)) continue;
      if (!String(s.reps).trim()) rellenarSerie(ex, j);
      const reps = Math.round(num(s.reps)), kg = String(s.kg).trim() ? num(s.kg) : 0;
      if (!(reps >= 1 && reps <= 200) || !(kg >= 0 && kg <= 600)) return fail(`Revisa la serie ${s.w ? 'de calentamiento' : idxTrabajo(ex, j) + 1} de «${ex.n}»: repeticiones entre 1 y 200 y kilos entre 0 y 600.`);
      const q = { kg: Math.round(kg * 100) / 100, reps };
      if (s.w) { q.w = true; q.setType = 'warmup'; series.push(q); continue; } // calentamiento: se guarda marcado, no cuenta en estadísticas
      const tp = tipoSerie(s); q.setType = esPro() || tp === 'normal' ? tp : 'normal'; // (82) D y F son de Pro, como el RIR y el drop set
      if (ex.uni) { // Unilateral: kg/reps = Izquierda · kgD/repsD = Derecha (lo vacío copia la Izquierda)
        const rD = String(s.repsD == null ? '' : s.repsD).trim() ? Math.round(num(s.repsD)) : reps, kD = String(s.kgD == null ? '' : s.kgD).trim() ? num(s.kgD) : kg;
        if (!(rD >= 1 && rD <= 200) || !(kD >= 0 && kD <= 600)) return fail(`Revisa el lado derecho de la serie ${idxTrabajo(ex, j) + 1} de «${ex.n}»: repeticiones entre 1 y 200 y kilos entre 0 y 600.`);
        q.kgD = Math.round(kD * 100) / 100; q.repsD = rD;
      }
      if (esPro()) { // Modo Bestia (solo Pro): rir, isDropSet e isSuperset
        if (String(s.rir).trim() !== '') q.rir = Math.max(0, Math.min(5, Math.round(num(s.rir)) || 0));
        if (s.dropset) q.isDropSet = true;
        if (ex.superset && L.ex[i + 1] && L.ex[i + 1].tipo !== 'cardio') q.isSuperset = true;
      }
      series.push(q);
    }
    if (series.length) ejs.push(ex.uni ? { n: ex.n, carga: cargaLive(ex), uni: true, series } : { n: ex.n, carga: cargaLive(ex), series });
  }
  if (!ejs.some((e) => E.trabajo(e.series).length)) return fail('Apunta al menos una serie o un bloque de cardio (escribe los datos o márcalo con ✓) para guardar el entrenamiento.');
  return { ejs, nSets: E.seriesDe({ ejercicios: ejs }) };
}

// «Finalizar»/«Guardar» abre la hoja final con la duración (horas y minutos) ya calculada y editable.
function liveAbrirFin() {
  const L = st.live, r = liveRecoger();
  if (!r) return;
  const m = minPropuestos(L, r.nSets);
  L.msg = ''; st.liveFin = { h: String(Math.floor(m / 60)), m: String(m % 60), auto: liveConReloj(L) && !livePlano(L), nSets: r.nSets, nCar: r.ejs.filter((e) => e.tipo === 'cardio').length, msg: '' };
  render();
}
function finSheetHTML() {
  const f = st.liveFin, L = st.live, t = liveTotals(), r = { nSets: f.nSets || 0 }, nCar = f.nCar || 0;
  const hint = L.edit ? 'Es la duración que tenía guardada. Cámbiala si no era correcta.'
    : f.auto ? 'Calculada desde la hora a la que empezaste. Si se te olvidó terminar, corrígela.'
    : 'Es una estimación. Pon lo que duró de verdad.';
  return `<div class="sheet-back" data-act="fin-close"></div>
    <div class="sheet short" role="dialog" aria-modal="true" aria-label="Terminar entreno">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><button type="button" class="iconbtn" data-act="fin-close" aria-label="Volver al entreno">${I.back}</button><h2>${L.edit ? 'Guardar cambios' : 'Terminar entreno'}</h2><span style="width:36px"></span></div>
      <div class="sheet-list form-grid fin-sheet">
        <p class="fin-res"><b>${esc(L.nombre || 'Entrenamiento')}</b><br><span class="small muted">${r.nSets} ${r.nSets === 1 ? 'serie' : 'series'}${t.vol ? ` · ${nf(t.vol)} kg` : ''}${nCar ? ` · ${nCar} de cardio` : ''}</span></p>
        <div class="field"><span>Duración total</span>
          <div class="dur-in">
            <label><input class="input num" data-fin="h" inputmode="numeric" maxlength="2" value="${esc(f.h)}" aria-label="Horas"><span>h</span></label>
            <label><input class="input num" data-fin="m" inputmode="numeric" maxlength="2" value="${esc(f.m)}" aria-label="Minutos"><span>min</span></label>
          </div></div>
        <p class="small muted">${hint}</p>
        ${f.msg ? `<div class="msg" role="alert">${esc(f.msg)}</div>` : ''}
        <button type="button" class="btn block" data-act="fin-ok">Guardar entreno</button>
      </div>
    </div>`;
}
/* ---------- «Has añadido X hoy: ¿lo incorporas a tu rutina?» (al guardar un entreno en vivo) ---------- */
// Ejercicios de fuerza que se AÑADIERON en vivo (no los cambiados con «Cambiar») y que no están en la sesión de la rutina de la que partió el entreno.
// Cada uno lleva como objetivo las series de trabajo y el rango de repeticiones de hoy. Devuelve { rid, d, nombre, items } o null (sin sesión de rutina o sin nada nuevo).
function ejerciciosNuevos(L, ejs) {
  const ref = L.plan, r = ref && rutinasList().find((x) => x.id === ref.rid), s = r && r.sesiones && r.sesiones[ref.d];
  if (!s || s.t !== 'fuerza' || !Array.isArray(s.ej)) return null;
  const k = (n) => E.normTxt(E.canon(n)), enRutina = new Set(s.ej.map((e) => k(e.n))), extra = new Set(L.ex.filter((x) => x.extra && x.tipo !== 'cardio').map((x) => k(x.n)));
  const vistos = new Set(), items = [];
  for (const e of ejs) {
    if (e.tipo === 'cardio' || !extra.has(k(e.n)) || enRutina.has(k(e.n)) || vistos.has(k(e.n))) continue;
    const tr = E.trabajo(e.series);
    if (!tr.length) continue;
    vistos.add(k(e.n));
    const reps = tr.map((q) => q.reps), lo = Math.min(...reps), hi = Math.max(...reps);
    items.push({ n: e.n, series: Math.min(10, tr.length), reps: lo === hi ? String(lo) : `${lo}-${hi}`, on: true });
  }
  return items.length ? { rid: ref.rid, d: ref.d, nombre: s.nombre || r.nombre || 'tu rutina', items } : null;
}
// Cuestionario opcional post-entreno de la beta (64): 5 preguntas sí/no, todas opcionales (se pueden desmarcar) con una explicación breve opcional.
// Va el último de la cadena de hojas (tras «Tu rutina», «Compartir Entreno» y el resumen Pro). «OMITIR DE MOMENTO» siempre visible.
// Frecuencia (editar aquí): sale en el primer entreno completado. Tras OMITIR (o cerrar la hoja) vuelve en el siguiente entreno completado;
// tras ENVIAR, en el PE_CADA-ésimo entreno completado o cuando pasen PE_DIAS días (lo que ocurra antes). Tiene prioridad sobre el aviso de Ko-fi (que queda para otro momento).
const PE_CADA = 4;
const PE_DIAS = 10;
const PE_CLAVE = (uid) => 'cadencia-pe-freq-' + uid; // localStorage por usuario: { a: 'envio' | 'omitir', t: ms, n: entrenos completados desde entonces }
const PE_DIA_MS = 86400000;
// Pura: dado el estado guardado y la hora, decide si toca enseñar la hoja y cuál es el estado nuevo (suma un entreno completado si estaba omitida).
function peDecidir(est, ahora) {
  if (!est || (est.a !== 'envio' && est.a !== 'omitir') || !Number.isFinite(est.t)) return { mostrar: true, est: est || null };
  const dias = (ahora - est.t) / PE_DIA_MS;
  if (dias < 0) return { mostrar: true, est: null }; // reloj raro (fecha futura): se ignora el estado
  if (est.a === 'omitir') return { mostrar: true, est };
  const n = Math.max(0, Math.floor(Number(est.n) || 0)); // entrenos completados sin cuestionario desde el último envío
  if (n + 1 >= PE_CADA || dias >= PE_DIAS) return { mostrar: true, est };
  return { mostrar: false, est: { ...est, n: n + 1 } }; // este entreno cuenta como uno completado sin cuestionario
}
function peLeer() { try { return JSON.parse(localStorage.getItem(PE_CLAVE(st.user.uid)) || 'null'); } catch { return null; } }
function peGuardar(est) { try { localStorage.setItem(PE_CLAVE(st.user.uid), JSON.stringify(est)); } catch { /* sin almacenamiento: se enseña como siempre */ } }
// Se llama una vez al terminar un entreno de fuerza nuevo: ¿toca enseñar «Tu opinión»?
function postEntToca() {
  if (!st.user) return false;
  const d = peDecidir(peLeer(), Date.now());
  if (d.est) peGuardar(d.est);
  return d.mostrar;
}
const postEntRegistrar = (a) => { if (st.user) peGuardar({ a, t: Date.now(), n: 0 }); }; // 'envio' u 'omitir'
const PE_PREG = [
  ['interfaz', '¿Has entendido con claridad la interfaz?'],
  ['comodidad', '¿Te ha resultado cómodo usarlo durante el entreno?'],
  ['ia', '¿Te ha aportado algo útil la IA (al ajustar rutinas o analizar la sesión)?'],
  ['registro', '¿Has podido anotar tus series, pesos y sensaciones sin que te frene el ritmo?'],
  ['volver', '¿Te gustaría volver a usar la app en tu próximo entrenamiento?'],
];
const PE_MAX = 200;
const postEntNuevo = () => ({ r: {}, t: {}, busy: false, msg: '' });
const postEntListo = () => !!st.postEnt && PE_PREG.some(([k]) => st.postEnt.r[k] === true || st.postEnt.r[k] === false || String(st.postEnt.t[k] || '').trim());
function postEntSheetHTML() {
  const P = st.postEnt;
  const preg = ([k, txt]) => {
    const r = P.r[k];
    return `<div class="pe-q"><p class="pe-qt" id="peq-${k}">${esc(txt)}</p>
      <div class="pe-yn" role="group" aria-labelledby="peq-${k}">
        <button type="button" class="pe-b${r === true ? ' on' : ''}" data-act="pe-r" data-v="${k}:1" aria-pressed="${r === true}" ${P.busy ? 'disabled' : ''}>SÍ</button>
        <button type="button" class="pe-b${r === false ? ' on' : ''}" data-act="pe-r" data-v="${k}:0" aria-pressed="${r === false}" ${P.busy ? 'disabled' : ''}>NO</button>
      </div>
      <input class="input pe-t" type="text" data-pe="${k}" maxlength="${PE_MAX}" autocomplete="off" placeholder="Explícalo en una línea (opcional)" aria-label="Explicación opcional: ${esc(txt)}" value="${esc(P.t[k] || '')}" ${P.busy ? 'disabled' : ''}></div>`;
  };
  return `<div class="sheet-back exv-back" data-act="pe-omitir"></div>
    <div class="sheet short pe" role="dialog" aria-modal="true" aria-label="Opinión sobre el entreno">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:44px"></span><h2>Tu opinión</h2><button type="button" class="iconbtn" data-act="pe-omitir" aria-label="Omitir de momento" ${P.busy ? 'disabled' : ''}>${I.close}</button></div>
      <div class="pe-body">
        <p class="pe-intro">Estás en la beta de Cadencia. Son cinco preguntas de sí o no y todas son opcionales: responde solo las que quieras. Para quitar una respuesta, vuelve a pulsarla.</p>
        ${PE_PREG.map(preg).join('')}
      </div>
      <div class="pe-foot">
        ${P.msg ? `<div class="msg" role="alert">${esc(P.msg)}</div>` : ''}
        <button type="button" class="btn block" data-act="pe-send" ${postEntListo() && !P.busy ? '' : 'disabled'}>${P.busy ? '<span class="spinner"></span>' : 'Enviar'}</button>
        <button type="button" class="btn ghost block" data-act="pe-omitir" ${P.busy ? 'disabled' : ''}>OMITIR DE MOMENTO</button>
      </div>
    </div>`;
}
// Cambia SÍ/NO y el botón «Enviar» sin repintar la hoja (no pierde el scroll ni el foco del texto).
function postEntPintar(k) {
  const P = st.postEnt; if (!P) return;
  root.querySelectorAll('[data-act="pe-r"]').forEach((b) => { const [q, n] = String(b.dataset.v).split(':'); if (q !== k) return; const on = P.r[k] === (n === '1'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  postEntBoton();
}
function postEntBoton() { const b = root.querySelector('[data-act="pe-send"]'); if (b && st.postEnt && !st.postEnt.busy) b.disabled = !postEntListo(); }
async function postEntEnviar() {
  const P = st.postEnt;
  if (!P || P.busy || !postEntListo()) return;
  const respuestas = {}, explicaciones = {};
  PE_PREG.forEach(([k]) => {
    respuestas[k] = P.r[k] === true || P.r[k] === false ? P.r[k] : null;
    const x = String(P.t[k] || '').trim().slice(0, PE_MAX); if (x) explicaciones[k] = x;
  });
  const body = root.querySelector('.pe-body'), top = body ? body.scrollTop : 0;
  const volver = () => { const b = root.querySelector('.pe-body'); if (b) b.scrollTop = top; };
  P.busy = true; P.msg = ''; render(); volver();
  try { await api.enviarPostEntreno(st.user.uid, respuestas, explicaciones); postEntRegistrar('envio'); st.postEnt = null; render(); toast('Gracias. Hemos recibido tu opinión'); }
  catch (e) { P.busy = false; P.msg = 'No se ha podido enviar. Revisa la conexión e inténtalo de nuevo.'; render(); volver(); }
}
function rutNuevosSheetHTML() {
  const R = st.rutNuevos, varios = R.items.length > 1, sel = R.items.filter((x) => x.on).length;
  const lista = R.items.map((x) => `<b>${esc(x.n)}</b>`);
  const nombres = lista.length > 1 ? `${lista.slice(0, -1).join(', ')} y ${lista[lista.length - 1]}` : lista[0];
  const fila = (x, i) => `<button type="button" class="rnv-it${x.on ? ' on' : ''}" data-act="rn-toggle" data-v="${i}" role="checkbox" aria-checked="${x.on}" ${varios ? '' : 'tabindex="-1"'}>
      ${varios ? `<span class="rnv-box" aria-hidden="true">${x.on ? '✓' : ''}</span>` : ''}
      <span class="rnv-t"><b>${esc(x.n)}</b><small>${x.series} × ${esc(x.reps)} (lo de hoy como objetivo)</small></span></button>`;
  return `<div class="sheet-back exv-back" data-act="rn-close"></div>
    <div class="sheet short rnv" role="dialog" aria-modal="true" aria-label="Añadir a la rutina">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:36px"></span><h2>Tu rutina</h2><button type="button" class="iconbtn" data-act="rn-close" aria-label="Solo por hoy">${I.back}</button></div>
      <div class="rnv-body">
        <p class="rnv-q">Has añadido ${nombres} hoy. ¿Quieres incorporar${varios ? 'los' : 'lo'} a tu rutina de <b>${esc(R.nombre)}</b>?</p>
        <div class="rnv-list">${R.items.map(fila).join('')}</div>
        ${R.msg ? `<div class="msg" role="alert">${esc(R.msg)}</div>` : ''}
        <button type="button" class="btn block" data-act="rn-add" ${sel && !R.busy ? '' : 'disabled'}>${R.busy ? 'Guardando…' : 'Añadir a la rutina'}</button>
        <button type="button" class="btn ghost block" data-act="rn-close" ${R.busy ? 'disabled' : ''}>Solo por hoy</button>
      </div>
    </div>`;
}
async function rutNuevosAplicar() {
  const R = st.rutNuevos;
  if (!R || R.busy) return;
  const sel = R.items.filter((x) => x.on);
  if (!sel.length) { st.rutNuevos = null; return render(); }
  R.busy = true; R.msg = ''; render();
  try {
    const list = rutinasList(), r = list.find((x) => x.id === R.rid), s = r && r.sesiones && r.sesiones[R.d];
    if (!s || s.t !== 'fuerza' || !Array.isArray(s.ej)) throw new Error('Esa sesión ya no está en tu rutina.');
    const ya = new Set(s.ej.map((e) => E.normTxt(E.canon(e.n))));
    const nuevos = sel.filter((x) => !ya.has(E.normTxt(E.canon(x.n)))).map((x) => ({ n: x.n, m: (E.ejercicio(x.n) || {}).m || '', series: x.series, reps: x.reps }));
    if (nuevos.length) {
      const rut = { ...r, sesiones: { ...r.sesiones, [R.d]: { ...s, ej: [...s.ej, ...nuevos] } } }, act = rutinaOf();
      await saveRutinas(list.map((x) => (x.id === r.id ? rut : x)), act && act.id === r.id ? rut : null);
    }
    st.rutNuevos = null; render();
    toast(sel.length === 1 ? `${sel[0].n} añadido a tu rutina` : `${sel.length} ejercicios añadidos a tu rutina`);
  } catch (e) { R.busy = false; R.msg = `No se ha podido guardar en tu rutina: ${errorText(e)}`; render(); }
}

// Candado síncrono (no se guarda en localStorage): un doble toque o un reintento con la petición aún en curso no envía otra.
let liveGuardando = false;
const nuevoIdEntreno = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
async function liveFinish() {
  const L = st.live, f = st.liveFin, r = liveRecoger();
  if (!r || !f || liveGuardando) return;
  const { ejs, nSets } = r;
  const fail = (m) => { st.liveFin = null; L.msg = m; render(); toast(m); };
  const hh = String(f.h).trim() === '' ? 0 : Number(f.h), mm = String(f.m).trim() === '' ? 0 : Number(f.m);
  const min = Math.round(hh * 60 + mm);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || mm < 0 || mm > 59 || !(min >= 1 && min <= 600)) { f.msg = 'Escribe una duración entre 1 minuto y 10 horas (minutos de 0 a 59).'; return render(); }
  st.liveFin = null;
  // Id fijo de la sesión, guardado con el borrador: si la red falla y se reintenta, se sobrescribe el mismo documento y nunca hay duplicados.
  if (!L.edit && !L.sid) { L.sid = nuevoIdEntreno(); liveSave(); }
  // Al editar se sobrescribe el mismo documento (mismo id) conservando el resto de sus datos.
  const o = { ...(L.edit ? L.orig : {}), id: L.edit || L.sid, fecha: L.fecha, tipo: 'gym', nombre: L.nombre.trim().slice(0, 60), min, esf: L.edit ? L.orig.esf || 2 : 2, ejercicios: ejs };
  o.kcal = E.estimateKcal(o, currentKg());
  if (L.plan && !L.edit) o.ses = { rid: L.plan.rid || null, d: L.plan.d }; // (88) qué sesión de la rutina era: decide la siguiente
  if (L.edit) AI_CAMPOS.forEach((k) => delete o[k]); // si cambian las series, el análisis guardado ya no vale
  toast('Guardando…');
  liveGuardando = true;
  try {
    const resto = L.edit ? st.workouts.filter((w) => w.id !== L.edit) : st.workouts;
    const before = E.records(resto), after = E.records([...resto, o]);
    const logrosAntes = datosRango(resto, st.profile, currentKg(), rutinaOf()).logros;
    await api.saveWorkout(st.user.uid, o);
    st.workouts = await api.listWorkouts(st.user.uid);
    // Logros: los recién conseguidos se guardan en el perfil (no se pierden) y el primero sale en un aviso con «Compartir».
    try {
      const logros = datosRango(st.workouts, st.profile, currentKg(), rutinaOf()).logros, guardar = logrosPorGuardar(logros, st.profile.logros);
      if (guardar.length) {
        const m = { ...(st.profile.logros || {}), ...Object.fromEntries(guardar.map((l) => [l.id, todayISO()])) };
        st.profile.logros = m; Promise.resolve(api.saveProfile(st.user.uid, { logros: m })).catch(() => {});
      }
      const nuevos = nuevosLogros(logrosAntes, logros); if (nuevos.length) st.logroPop = nuevos[nuevos.length - 1];
    } catch (e) { console.warn('[logros]', e); }
    const editado = !!L.edit;
    // Pro: volumen total movido (peso × reps de todas las series; ×2 en unilateral y en dos mancuernas, igual que el contador en vivo)
    const volTotal = Math.round(E.volumenDe(o)); // los bloques de cardio no suman volumen
    const record = E.beatsRecord(before, after);
    const prs = editado ? [] : E.detectarNuevosPR(o, resto); // (79) `resto` = historial anterior a guardar
    st.ultimosPR = prs;
    st.live = null; st.liveMin = false; liveSave();
    st.tab = 'entreno'; lsSet('cadencia-tab', 'entreno');
    if (editado) st.wkHist = true; else { st.wkTab = 'semana'; lsSet('cadencia-wktab', 'semana'); }
    st.wkDia = o.fecha; st.wkSem = E.mondayOf(o.fecha) < E.mondayOf(todayISO()) ? E.mondayOf(o.fecha) : null; // si se registró en una semana anterior, se muestra esa
    if (esPro() && !editado) st.resumen = { id: o.id, nombre: o.nombre, vol: volTotal, sets: nSets, min, record };
    // «Compartir Entreno» se abre solo SIN Pro. Con Pro manda «Entreno guardado» (st.resumen): desde ahí se comparte, mejor con la nota del Coach AI ya pedida.
    if (!editado && nSets > 0 && !st.resumen) st.compartir = { id: o.id, i: 0, fondo: 'oscuro', menu: false, ...(prs.length ? { modo: 'pr', prs: tarjetasPR(prs), pr: 0 } : {}) }; // con récord nuevo, abre en «Récord (PR)»
    if (!editado) { const rn = ejerciciosNuevos(L, ejs); if (rn) st.rutNuevos = { ...rn, busy: false, msg: '' }; } // va ANTES que «Compartir» (primero de la cadena de hojas): ejercicios añadidos hoy → ¿a la rutina?
    if (!editado && nSets > 0) AV.contar('ent');
    if (!editado && nSets > 0 && postEntToca()) st.postEnt = postEntNuevo();
    else if (!editado && AV.tocaKofi(st, api)) st.aviso = 'kofi'; // nunca los dos en el mismo entreno; va al final de la cadena de hojas
    // «Tu opinión» (cuestionario de la beta) o Ko-fi: el último de la cadena de hojas, tras «Tu rutina», Compartir y el resumen Pro
    render(); window.scrollTo(0, 0);
    toast(editado ? 'Entreno actualizado' : record || prs.length ? '¡Nuevo récord personal!' : nSets ? `Entrenamiento guardado · ${nSets} ${nSets === 1 ? 'serie' : 'series'}` : 'Entrenamiento guardado');
  } catch (e) { fail(`No se ha podido guardar: ${errorText(e)}`); }
  finally { liveGuardando = false; }
}

/* ---------- registro de bici, cardio y otros ---------- */
function resolveTipo(date, tipo) {
  if (['bici', 'gym', 'cardio', 'otro'].includes(tipo)) return tipo;
  const dp = dayPlan(date || todayISO()), r = rutinaOf();
  return dp ? WK_DE[dp.t] : r ? WK_DE[r.tipos[0]] : 'gym';
}
function newWk(date, t) {
  const f = date || todayISO(), dp = dayPlan(f), same = dp && WK_DE[dp.t] === t;
  return { fecha: f, tipo: t, nombre: same ? dp.nombre || '' : '', min: same && dp.min ? String(dp.min) : '', ses: same ? planRef() : null, km: '', elev: '', pulso: '', esf: 2, msg: '', saving: false };
}
// Con tipo (botón «Empezar» de la sesión de hoy) abre directamente; sin tipo pregunta qué vas a registrar.
function openRegistro(date, tipo) {
  if (!tipo) { st.regPick = { date: date || todayISO() }; return render(); }
  const t = resolveTipo(date, tipo);
  st.regPick = null;
  if (t === 'gym') return empezarFuerza(date || todayISO());
  st.wk = newWk(date, t); render(); window.scrollTo(0, 0);
}
function regSheetHTML() {
  const d = st.regPick.date, dp = dayPlan(d), hoy = d === todayISO();
  const fuerzaPlan = dp && dp.t === 'fuerza' ? dp : null;
  const cuando = hoy ? 'hoy' : fmtDate(d, { weekday: 'long', day: 'numeric', month: 'short' });
  const opt = (tipo, ico, t, sub) => `<button type="button" class="regopt" data-act="reg-pick" data-v="${tipo}">${ico}<span><b>${esc(t)}</b>${sub ? `<small class="muted">${esc(sub)}</small>` : ''}</span></button>`;
  const fuerzaT = st.live ? 'Fuerza (continuar el entreno en curso)' : fuerzaPlan ? `Fuerza (rutina de ${hoy ? 'hoy' : 'ese día'})` : 'Fuerza';
  const fuerzaS = st.live ? st.live.nombre : fuerzaPlan ? `${fuerzaPlan.nombre} · ${sesDuracion(fuerzaPlan)}` : 'Entreno en directo con series y kilos';
  const plan = dp && dp.t !== 'fuerza' ? `Tu rutina tenía ${dp.nombre || E.TIPOS[WK_DE[dp.t]] || 'sesión'} ${hoy ? 'hoy' : 'ese día'}.` : '';
  return `<div class="sheet-back" data-act="reg-close"></div>
    <div class="sheet short" role="dialog" aria-modal="true" aria-label="Qué vas a registrar">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><button type="button" class="iconbtn" data-act="reg-close" aria-label="Cerrar">${I.back}</button><h2>¿Qué registras ${esc(cuando)}?</h2><span style="width:36px"></span></div>
      <div class="sheet-list regopts">
        ${opt('gym', I.dumb, fuerzaT, fuerzaS)}
        ${CICLISMO ? opt('bici', I.bike, 'Bici', dp && dp.t === 'bici' ? dp.nombre : 'Salida, rodillo o bici de spinning') : ''}
        ${opt('cardio', I.heart, 'Cardio / Otro', 'Correr, nadar, pádel, caminar…')}
        ${plan ? `<p class="small muted">${esc(plan)}</p>` : ''}
      </div>
    </div>`;
}
function wkKcal() {
  const w = st.wk;
  return E.estimateKcal({ tipo: w.tipo, min: num(w.min), km: num(w.km), esf: w.esf }, currentKg());
}

function viewWkForm() {
  const w = st.wk, t = w.tipo;
  const kc = wkKcal();
  const ph = { bici: 'Ej. Salida por Artxanda', cardio: 'Ej. Carrera suave', otro: 'Ej. Pádel' }[t];
  return `<form class="screen" data-form="wk" novalidate>
    <div class="ob-top"><button type="button" class="ob-back" data-act="wk-cancel" aria-label="Volver">${I.back}</button><h1 class="form-title">${w.id ? 'Editar entreno' : 'Registrar entreno'}</h1></div>
    <div class="form-grid" style="padding-top:20px;flex:1;align-content:start">
      ${w.id ? `<p class="small muted">${esc(E.TIPOS[t] || 'Entreno')}</p>` : `<div class="seg" role="group" aria-label="Tipo de entreno">
        ${[['gym', 'Fuerza'], ...(CICLISMO ? [['bici', 'Bici']] : []), ['cardio', 'Cardio'], ['otro', 'Otro']].map(([v, l]) => `<button type="button" data-act="wk-tipo" data-v="${v}" aria-pressed="${t === v}">${l}</button>`).join('')}
      </div>`}
      <div class="two">
        <label class="field"><span>Fecha</span><input class="input" type="date" data-wk="fecha" value="${esc(w.fecha)}" max="${todayISO()}"></label>
        <label class="field"><span>Duración (min)</span><input class="input" data-wk="min" inputmode="numeric" value="${esc(w.min)}" placeholder="60"></label>
      </div>
      <label class="field"><span>Nombre <span class="muted">(opcional)</span></span><input class="input" data-wk="nombre" maxlength="60" value="${esc(w.nombre)}" placeholder="${ph}"></label>
      ${t === 'bici' ? `<div class="two">
          <label class="field"><span>Distancia (km)</span><input class="input" data-wk="km" inputmode="decimal" value="${esc(w.km)}" placeholder="45"></label>
          <label class="field"><span>Desnivel (m)</span><input class="input" data-wk="elev" inputmode="numeric" value="${esc(w.elev)}" placeholder="600"></label>
        </div>
        <label class="field"><span>Pulso medio <span class="muted">(opcional)</span></span><input class="input" data-wk="pulso" inputmode="numeric" value="${esc(w.pulso)}" placeholder="140"></label>
        ${M.wkBiciHTML(w)}` : ''}
      ${t === 'cardio' ? `<label class="field"><span>Distancia (km) <span class="muted">(opcional)</span></span><input class="input" data-wk="km" inputmode="decimal" value="${esc(w.km)}" placeholder="6"></label>` : ''}
      <div class="field"><span>Esfuerzo</span>
        <div class="seg" role="group" aria-label="Esfuerzo">${[[1, 'Suave'], [2, 'Medio'], [3, 'Duro']].map(([v, l]) => `<button type="button" data-act="wk-esf" data-v="${v}" aria-pressed="${w.esf === v}">${l}</button>`).join('')}</div></div>
      <p class="small muted">Calorías estimadas: <b id="wk-kcal">${kc ? '≈ ' + nf(kc) + ' kcal' : '–'}</b></p>
      ${w.msg ? `<div class="msg" role="alert">${esc(w.msg)}</div>` : ''}
    </div>
    <div class="ob-foot"><button class="btn block" type="submit" ${w.saving ? 'disabled' : ''}>${w.saving ? '<span class="spinner"></span>' : w.id ? 'Guardar cambios' : 'Guardar entreno'}</button></div>
  </form>`;
}

async function wkSave() {
  const w = st.wk;
  if (!w || w.saving) return; // doble toque
  const fail = (m) => { w.msg = m; render(); };
  const min = num(w.min);
  if (!(min >= 5 && min <= 1440)) return fail('Escribe la duración en minutos, entre 5 y 1440.');
  if (!w.fecha || w.fecha > todayISO()) return fail('Elige una fecha de hoy o anterior.');
  if (!w.id && !w.nid) w.nid = nuevoIdEntreno(); // mismo id en cada reintento
  const o = { ...(w.orig || {}), id: w.id || w.nid, fecha: w.fecha, tipo: w.tipo, min: Math.round(min), esf: w.esf };
  if (!w.nombre.trim()) delete o.nombre;
  if (w.nombre.trim()) o.nombre = w.nombre.trim().slice(0, 60);
  if (w.ses && !w.id) o.ses = w.ses;
  const opt = (raw, lo, hi, msg) => { if (!String(raw).trim()) return null; const v = num(raw); if (!(v >= lo && v <= hi)) throw new Error(msg); return v; };
  try {
    if (w.tipo === 'bici' || w.tipo === 'cardio') { const km = opt(w.km, 0, 500, 'La distancia tiene que estar entre 0 y 500 km.'); if (km) o.km = Math.round(km * 10) / 10; }
    if (w.tipo === 'bici') {
      const el = opt(w.elev, 0, 10000, 'El desnivel tiene que estar entre 0 y 10.000 m.');
      const pu = opt(w.pulso, 40, 230, 'El pulso tiene que estar entre 40 y 230.');
      const np = opt(w.np || '', 50, 700, 'La potencia normalizada tiene que estar entre 50 y 700 W.');
      if (el) o.elev = Math.round(el);
      if (pu) o.pulso = Math.round(pu);
      if (np) o.np = Math.round(np);
      const bs = (st.profile.garaje && st.profile.garaje.bicis) || [];
      if (bs.length) o.bici = w.bici || bs[0].id;
    }
  } catch (e) { return fail(e.message); }
  o.kcal = E.estimateKcal(o, currentKg());
  w.saving = true; w.msg = ''; render();
  try {
    const before = E.records(st.workouts), after = E.records([...st.workouts, o]);
    await api.saveWorkout(st.user.uid, o);
    st.workouts = await api.listWorkouts(st.user.uid);
    const editado = !!w.id;
    st.wk = null; st.tab = 'entreno'; if (!editado) { st.wkTab = 'semana'; lsSet('cadencia-wktab', 'semana'); } lsSet('cadencia-tab', 'entreno');
    if (st.wkBack) { st.wkHist = true; st.wkBack = false; }
    render(); window.scrollTo(0, 0);
    toast(editado ? 'Entreno actualizado' : E.beatsRecord(before, after) ? '¡Nuevo récord personal!' : 'Entreno guardado');
  } catch (e) { w.saving = false; w.msg = errorText(e); render(); }
}

/* ---------- eventos del entreno ---------- */
// Las celdas kg/reps/RIR son <input readonly>: sin foco nativo, Safari no hace auto-scroll ni zoom al tocarlas (el click sigue llegando).
root.addEventListener('mousedown', (e) => { if (e.target.closest && e.target.closest('[data-act="live-kp"]')) e.preventDefault(); });
root.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act, v = b.dataset.v;
  const w = st.wk, o = st.rw, re = st.re, L = st.lib, Lv = st.live;

  // compartir entreno (45): va el primero y antes de cualquier await (iOS exige que copiar/compartir/elegir foto salgan del gesto del toque)
  if (act === 'cp-open') return CP.abrir(v, Number(b.dataset.i) || 0);
  if (act.startsWith('cp-')) return CP.click(act, b);
  if (act === 'lg-x') { st.logroPop = null; return render(); }
  // récord personal (79): desde Récords / progresión (la mejor serie de siempre) o desde «Entreno guardado» (los recién batidos)
  if (act === 'pr-open') { const m = E.mejorMarca(st.workouts, b.dataset.n); if (m) CP.abrirPR([m]); return; }
  if (act === 'pr-share-last') return CP.abrirPR(st.ultimosPR, st.resumen && st.resumen.id);

  // Mis rutinas › Modificar (borrador de la IA)
  if (act === 'rm-open') return rmAbrir(b.dataset.rid);
  if (act.startsWith('rm-') && rmClick(act, b)) return;

  // ficha del ejercicio (foto o nombre en una rutina)
  if (act === 'ex-view') { st.exView = { n: b.dataset.n }; return render(); }
  if (act === 'ex-close') { st.exView = null; return render(); }

  // series por músculo y progresión por ejercicio (77)
  if (act === 'vol-modo') { st.volModo = v; render(); const n = root.querySelector(`[data-act="vol-modo"][data-v="${v}"]`); if (n) n.focus({ preventScroll: true }); return; }
  if (act === 'prog-open') return progAbrir(b.dataset.n);
  if (st.progEj && act === 'prog-close') { st.progEj = null; return render(); }
  if (st.progEj && act === 'prog-tab') { st.progEj.t = v === 'historial' ? 'historial' : 'resumen'; return render(); }
  if (st.progEj && act === 'prog-met') { st.progEj.m = v; st.progEj.i = null; return progRefrescar(`[data-act="prog-met"][data-v="${v}"]`); }
  if (st.progEj && act === 'prog-rango') { st.progEj.r = v; st.progEj.i = null; return progRefrescar(`[data-act="prog-rango"][data-v="${v}"]`); }
  if (st.progEj && act === 'prog-punto') return progTocar(e, b);

  // panel de ejercicios
  if (L && act.startsWith('lib-')) {
    if (act === 'lib-close') { st.lib = null; return render(); }
    if (act === 'lib-m') {
      L.m = v; const l = document.getElementById('lib-list');
      document.querySelectorAll('.lchip').forEach((c) => { const on = c.dataset.v === v; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
      if (l) { l.innerHTML = libListHTML(); l.scrollTop = 0; } return;
    }
    if (act === 'lib-fav') {
      const n = b.dataset.n, f = favs(), nf2 = f.includes(n) ? f.filter((q) => q !== n) : [...f, n], l = document.getElementById('lib-list'), top = l ? l.scrollTop : 0;
      st.profile.ejFavs = nf2; api.saveProfile(st.user.uid, { ejFavs: nf2 }).catch((e) => toast(errorText(e)));
      if (l) { l.innerHTML = libListHTML(); l.scrollTop = top; } return;
    }
    if (act === 'lib-det') { L.det = b.dataset.n; return render(); }
    if (act === 'lib-det-close') { L.det = null; return render(); }
    if (act === 'lib-det-toggle') { const n = b.dataset.n; L.sel = L.sel.includes(n) ? L.sel.filter((x) => x !== n) : [...L.sel, n]; L.det = null; return render(); }
    if (act === 'lib-crear') { if (sobreLimite('ejercicios')) return avisoLimite('ejercicios'); L.crear = { n: L.q, m: L.rec[0] || 'pecho', eq: (L.equipo && L.equipo[0]) || 'mancuernas', msg: '' }; return render(); }
    if (act === 'lib-crear-cancel') { L.crear = null; return render(); }
    if (act === 'lib-crear-save') return libCrearSave();
    if (act === 'lib-add') return L.sel.length ? libApply(L.sel) : null;
    if (act === 'lib-pick') {
      const n = b.dataset.n;
      if (L.mode === 'swap') return libApply([n]);
      L.sel = L.sel.includes(n) ? L.sel.filter((x) => x !== n) : [...L.sel, n];
      const on = L.sel.includes(n);
      const card = b.parentNode; card.classList.toggle('on', on); const ck = card.querySelector('.lc-ck'); if (on && !ck) card.insertAdjacentHTML('beforeend', `<span class="lc-ck" aria-hidden="true">${I.check}</span>`); else if (!on && ck) ck.remove();
      const btn = document.getElementById('lib-addbtn'); if (btn) { btn.disabled = !L.sel.length; btn.textContent = libFootLabel(); }
      return;
    }
  }

  // asistente
  if (act === 'rw-start') return rwStart(b.dataset.rid);
  if (act === 'rut-new') return rwStart(null, true);
  if (act === 'rut-imp') { st.rutShare = { mode: 'import', msg: '', busy: false }; return render(); }
  if (act === 'rut-share-close') { st.rutShare = null; return render(); }
  if (act === 'rut-copy') { try { await navigator.clipboard.writeText(v); toast('Código copiado'); } catch (e) { toast(`Tu código es ${v}`); } return; }
  if (act === 'rut-share') {
    const list = rutinasList(), r = list.find((x) => x.id === st.rutSel) || rutinaOf();
    st.rutShare = { mode: 'share', code: '', nombre: r.nombre }; render();
    try {
      const code = await api.shareRutina(st.user.uid, r);
      if (r.shareCode !== code) await saveRutinas(list.map((x) => (x.id === r.id ? { ...x, shareCode: code } : x)), rutinaOf() && rutinaOf().id === r.id ? { ...r, shareCode: code } : null);
      st.rutShare = { mode: 'share', code, nombre: r.nombre };
    } catch (err) { st.rutShare = null; toast(errorText(err)); }
    return render();
  }
  if (act === 'rut-imp-go') {
    const S = st.rutShare, code = ((document.getElementById('rut-code') || {}).value || '').trim().toUpperCase();
    const fail = (m) => { S.busy = false; S.msg = m; render(); };
    if (!/^[A-Z0-9]{6}$/.test(code)) return fail('El código tiene 6 letras o números.');
    S.busy = true; S.msg = ''; render();
    try {
      const src = await api.getSharedRutina(code);
      if (!src || !Array.isArray(src.dias) || !Array.isArray(src.tipos) || !src.sesiones) return fail('No hay ninguna rutina con ese código.');
      const c = clone(src); delete c.shareCode; delete c.compartida;
      c.id = nidR(); c.userId = st.user.uid; c.nombre = String(c.nombre || 'Rutina importada').slice(0, 30);
      const list = rutinasList(), data = { rutinas: [...list, c] };
      if (sobreLimite('rutinas')) { S.busy = false; st.rutShare = null; return avisoLimite('rutinas'); }
      if (!rutinaOf()) data.rutina = c;
      if (c.tipos.includes('bici') && st.profile.ciclismo !== true) data.ciclismo = true;
      await api.saveProfile(st.user.uid, data); st.profile = { ...st.profile, ...data };
      st.rutShare = null; st.rutSel = c.id; st.re = null; st.wkTab = 'rutina'; toast(`Rutina «${c.nombre}» importada`);
    } catch (err) { return fail(errorText(err)); }
    return render();
  }
  // ciclo semanal
  if (act === 'ciclo-open') {
    const list = rutinasList(), rot = rotacion(), act0 = rutinaOf();
    let ids = ROT.idsValidos(rot, list);
    if (ids.length < 2) ids = [act0 && act0.id, ...list.map((x) => x.id).filter((x) => !act0 || x !== act0.id)].filter(Boolean).slice(0, 2);
    st.ciclo = { on: !!(rot && rot.enabled && ROT.idsValidos(rot, list).length >= 2), ids, msg: '', busy: false };
    return render();
  }
  if (act === 'ciclo-close') { st.ciclo = null; return render(); }
  if (act === 'ciclo-on') { st.ciclo.on = !st.ciclo.on; st.ciclo.msg = ''; return render(); }
  if (act === 'ciclo-add') { const C = st.ciclo, list = rutinasList(); if (C.ids.length < CICLO_MAX) C.ids.push(list[C.ids.length % list.length].id); return render(); }
  if (act === 'ciclo-quitar') { st.ciclo.ids.splice(Number(v), 1); return render(); }
  if (act === 'ciclo-save') {
    const C = st.ciclo, list = rutinasList(), ids = ROT.idsValidos({ routineIds: C.ids }, list);
    if (C.on && (ids.length < 2 || new Set(ids).size < 2)) { C.msg = 'Elige al menos 2 rutinas distintas.'; return render(); }
    const prev = rotacion();
    const rotation = C.on ? { enabled: true, routineIds: ids, anchorMonday: ROT.lunesLocal() } : { enabled: false, routineIds: (prev && prev.routineIds) || ids, anchorMonday: (prev && prev.anchorMonday) || ROT.lunesLocal() };
    C.busy = true; render();
    try {
      await api.saveProfile(st.user.uid, { rotation }); st.profile = { ...st.profile, rotation };
      await aplicarRotacion();
      st.ciclo = null; toast(C.on ? `Ciclo activado. Esta semana: ${(rutinaOf() || {}).nombre || 'Semana 1'}` : 'Ciclo semanal desactivado');
    } catch (err) { C.busy = false; C.msg = errorText(err); }
    return render();
  }
  if (act === 'ciclo-swap') {
    const rot = rotacion(); if (!rot) return;
    const rotation = { ...rot, anchorMonday: ROT.sumarDias(rot.anchorMonday, -7) };
    try {
      await api.saveProfile(st.user.uid, { rotation }); st.profile = { ...st.profile, rotation };
      await aplicarRotacion();
      const c = cicloInfo(); if (c) toast(`Esta semana: ${c.routine.nombre || 'Rutina'} (semana ${c.weekIndex + 1} de ${c.totalWeeks})`);
    } catch (err) { toast(errorText(err)); }
    return render();
  }
  if (act === 'rut-sel') { st.rutSel = st.rutSel === v ? null : v; st.re = null; return render(); }
  if (act === 'rut-mod') { st.rutMod = !st.rutMod; return render(); }
  if (act === 'rut-edit') { st.rutSel = v; st.re = null; render(); const el = document.getElementById('rut-' + v); if (el) el.scrollIntoView({ block: 'start' }); return; }
  if (act === 'rut-del-ask') { st.rutDelAsk = v; return render(); }
  if (act === 'rut-del-no') { st.rutDelAsk = null; return render(); }
  if (act === 'rut-del-yes') {
    const id = st.rutDelAsk; st.rutDelAsk = null;
    try {
      const list = rutinasList(), rest = list.filter((x) => x.id !== id), act0 = rutinaOf();
      const data = { rutinas: rest };
      if (act0 && act0.id === id) data.rutina = rest[0] || null;
      if (rotacion() && (rotacion().routineIds || []).includes(id)) data.rotation = ROT.quitarDeRotacion(rotacion(), id); // fuera del ciclo; con menos de 2, ciclo apagado
      await api.saveProfile(st.user.uid, data); st.profile = { ...st.profile, ...data };
      await aplicarRotacion().catch(() => {});
      if (st.rutSel === id) st.rutSel = null;
      if (!rest.length) st.rutMod = false;
      st.re = null; toast('Rutina borrada');
    } catch (err) { toast(errorText(err)); }
    return render();
  }
  if (act === 'rut-use' || act === 'rut-dup') {
    const list = rutinasList(), r = list.find((x) => x.id === st.rutSel) || rutinaOf();
    if (act === 'rut-dup' && sobreLimite('rutinas')) return avisoLimite('rutinas');
    try {
      if (act === 'rut-use') { await saveRutinas(list, r); st.rutSel = null; toast(`Ahora usas «${r.nombre}»`); }
      else if (act === 'rut-dup') { const c = { ...clone(r), id: nidR(), nombre: `${r.nombre || 'Rutina'} (copia)`.slice(0, 30) }; delete c.shareCode; await saveRutinas([...list, c]); st.rutSel = c.id; toast('Rutina duplicada'); }
    } catch (err) { toast(errorText(err)); }
    st.re = null; return render();
  }
  if (act === 'nov-bici') { st.tab = 'entreno'; lsSet('cadencia-tab', 'entreno'); rwStart(null, true); return render(); }
  if (o && act === 'rw-back') { if (o.step === 0) { st.rw = null; st.re = null; } else { o.step--; o.msg = ''; o.anim = 'back'; } render(); return window.scrollTo(0, 0); }
  if (o && act === 'rw-main') { if (o.main !== v) { o.main = v; o.modo = ''; o.division = ''; o.eq = []; o.donde = []; } render(); return rwAuto(); }
  if (o && act === 'rw-exp') { o.exp = v; render(); return rwAuto(); }
  // Selección múltiple: no avanza sola; «Siguiente» se activa con al menos un sitio marcado.
  if (o && act === 'rw-donde') { o.donde = o.donde.includes(v) ? o.donde.filter((x) => x !== v) : [...o.donde, v]; o.eq = eqDeDonde(o.donde); return render(); }
  if (o && act === 'rw-eq') {
    if (v === 'ninguno') o.eq = o.eq.includes(v) ? [] : [v];
    else { const rest = o.eq.filter((x) => x !== 'ninguno'); o.eq = rest.includes(v) ? rest.filter((x) => x !== v) : [...rest, v]; }
    return render();
  }
  if (o && act === 'rw-n') { o.n = Number(v); if (!o.flex && o.dias.length > o.n) o.dias = o.dias.slice(0, o.n); render(); return rwAuto(); }
  if (o && act === 'rw-prio') { o.prio = v; return render(); }
  if (o && act === 'rw-min') { o.minutos = E.minutosDe(v); return render(); }
  if (o && act === 'rw-modo') { o.modo = v; render(); return rwAuto(); }
  if (o && act === 'rw-div') { o.division = v; render(); if (v !== 'deporte') rwAuto(); return; }
  if (o && act === 'rw-dep') { o.deporte = v; return render(); }
  if (o && act === 'rw-dep-otro') { o.otro = v; return render(); }

  if (re && act === 're-copy-open') { re.copy = re.copy === Number(v) ? null : Number(v); return render(); }
  if (re && act === 're-copy') {
    const r = rutinasList().find((x) => x.id === b.dataset.rid), src = r && r.sesiones[b.dataset.d];
    if (src) { re.draft.sesiones[Number(v)] = clone(src); re.dirty = true; re.copy = null; re.alt = null; re.ses = null; render(); toast('Día copiado'); }
    return;
  }
  if (re && act === 're-mix') { re.mix = !re.mix; return render(); }
  // ajustes con IA bajo la rutina propuesta
  if (re && re.src === 'rw' && act === 'rch-sug') { const c = chatDe(re); c.txt = RCH_SUG[Number(v)] || ''; c.err = ''; render(); const ta = document.querySelector('[data-rch]'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } return; }
  if (re && re.src === 'rw' && act === 'rch-send') return void rchEnviar();
  if (re && re.src === 'rw' && act === 'rch-undo') {
    const c = chatDe(re); if (!c.undo || c.busy) return;
    re.draft = c.undo.draft; re.fold = c.undo.fold; re.alt = re.ses = re.copy = null; re.dirty = true; c.undo = null; c.msg = 'Ajuste deshecho. Tu rutina vuelve a estar como antes (esto no gasta ajustes).'; c.avisos = []; c.resumen = resumenSemana(re.draft); c.err = '';
    return render();
  }
  // editor de rutina
  if (re && act.startsWith('re-')) {
    const R = re.draft, kind = goalsKind();
    const touch = () => { re.dirty = true; re.msg = ''; };
    if (act === 're-fold') { re.fold = { ...(re.fold || {}), [v]: !(re.fold && re.fold[v]) }; return render(); } // plegar/desplegar un día no cuenta como cambio
    else if (act === 're-lib-swap') { const [d, i] = v.split('.').map(Number); re.alt = null; return libOpen({ mode: 'swap', ctx: 're', d, i }); }
    else if (act === 're-lib-add') return libOpen({ mode: 'add', ctx: 're', d: Number(v) });
    else if (act === 're-del') { const [d, i] = v.split('.').map(Number); R.sesiones[d].ej.splice(i, 1); re.alt = null; touch(); }
    else if (act === 're-int-add' || act === 're-int-del') { // intervalos de la cinta: «Añadir» copia velocidad e inclinación del anterior
      const [d, i] = v.split('.').map(Number), ints = intervalosDe(R.sesiones[d].ej[i]), ant = ints[ints.length - 1] || {};
      if (act === 're-int-add' && ints.length < 20) ints.push({ tiempo: '', velocidad: ant.velocidad ?? '', inclinacion: ant.inclinacion ?? '' });
      else if (act === 're-int-del' && ints.length > 1) ints.pop();
      touch();
    }
    else if (act === 're-up' || act === 're-dn') { // intercambia con el día de entreno anterior / siguiente (sin IA)
      const orden = [...R.dias].sort((a, b) => a - b), d = Number(v), j = orden.indexOf(d) + (act === 're-up' ? -1 : 1);
      if (orden[j] == null) return;
      reMover(re, d, orden[j]); render(); toast(`Día ${j + 1 + (act === 're-up' ? 1 : -1)} y día ${j + 1} intercambiados`); return irADia(orden[j]);
    }
    else if (act === 're-rest') { // quita la sesión del día: pasa a descanso (siempre queda al menos un día de entreno)
      const d = Number(v); if (R.dias.length <= 1 || !R.sesiones[d]) return;
      const nom = R.sesiones[d].nombre || RT[R.sesiones[d].t];
      delete R.sesiones[d]; R.dias = R.dias.filter((x) => x !== d); const f = { ...(re.fold || {}) }; delete f[d]; re.fold = f;
      re.alt = re.ses = re.copy = null; re.dirty = true; render(); return toast(`«${nom}» se ha quitado de la rutina`);
    }
    else if (act === 're-ses-open') re.ses = Number(v);
    else if (act === 're-ses-close') re.ses = null;
    else if (act === 're-ses') { const s = R.sesiones[Number(v)], x = E.sesionPorId(b.dataset.id); s.ses = x.id; s.nombre = x.n; s.min = x.min; s.km = x.km || ''; E.aplicarGuia(s, { exp: R.exp, kind: goalsKind() }); re.ses = null; touch(); }
    else if (act === 're-save') {
      try { const err = await saveRutina(R, re.rid); if (err) { re.msg = err; return render(); } st.re = null; render(); toast('Rutina guardada'); } catch (err) { re.msg = errorText(err); render(); }
      return;
    }
    return render();
  }

  if (act.startsWith('plus-')) return plusClick(act, b);
  if (!Lv && act === 'live-coach-close') { st.ccOpen = false; return render(); } // Coach abierto desde «+» sin entreno en curso
  if (!Lv && act === 'live-coach-send') return void coachEnviar();

  // entrenamiento en directo
  if (Lv && act.startsWith('live-')) {
    if (act === 'live-min') { st.liveMin = true; st.kp = null; render(); return window.scrollTo(0, 0); }
    if (act === 'live-open') { st.liveMin = false; render(); return window.scrollTo(0, 0); }
    if (act === 'live-lib') return libOpen({ mode: 'add', ctx: 'live' });
    if (act === 'live-swap') { st.notaEd = st.descSel = st.lvMenu = st.kp = null; return libOpen({ mode: 'swap', ctx: 'live', i: Number(v) }); }
    if (act === 'live-del') { Lv.ex.splice(Number(v), 1); st.notaEd = st.descSel = st.lvMenu = st.kp = null; liveSave(); return render(); }
    // (82) menú ⋮, historial, tipo de serie, teclado propio y Cadencia Coach
    if (act === 'live-menu') { st.lvMenu = Number(v); st.kp = null; return render(); }
    if (act === 'live-menu-close') { st.lvMenu = null; return render(); }
    if (act === 'live-hist') { const ex = Lv.ex[Number(v)]; st.lvMenu = null; st.kp = null; if (ex) return progAbrir(ex.n); return render(); }
    if (act === 'live-tipo') { const [i, j] = v.split('.').map(Number); st.lvTipo = { i, j }; st.kp = null; return render(); }
    if (act === 'live-tipo-close') { st.lvTipo = null; return render(); }
    if (act === 'live-peso-fix') { const P = st.confPeso; st.confPeso = null; if (!P) return render(); return kpActivar(`${P.i}.${P.j}.kg`); }
    if (act === 'live-tipo-set' && st.lvTipo) {
      const T = st.lvTipo, ex = Lv.ex[T.i], q = ex && ex.s[T.j];
      if (q && (v === 'dropset' || v === 'failure') && !esPro()) { toast('Función Pro'); return; }
      if (q && Object.prototype.hasOwnProperty.call(TIPOS_SERIE, v)) { q.setType = v; q.w = v === 'warmup'; q.dropset = v === 'dropset'; if (v === 'failure') q.rir = '0'; liveSave(); }
      st.lvTipo = null; return render();
    }
    if (act === 'live-tipo-del' && st.lvTipo) {
      const T = st.lvTipo, ex = Lv.ex[T.i];
      if (ex && ex.s[T.j]) { ex.s.splice(T.j, 1); if (!ex.s.length) ex.s.push({ kg: '', reps: '', done: false, rir: '', dropset: false }); liveSave(); }
      st.lvTipo = null; return render();
    }
    if (act === 'live-kp') { const [, , k] = b.dataset.lv.split('.'); if (k === 'rir' && !esPro()) { toast('Función Pro'); return; } return kpActivar(b.dataset.lv); }
    if (act === 'live-kp-hide') { st.kp = null; return render(); }
    if (act === 'live-kp-next') { if (st.kp) kpSiguiente(); return; }
    if (act === 'live-kp-key' || act === 'live-kp-step') {
      const d = kpInfo(); if (!d) return;
      const { K, s: q } = d, el = root.querySelector(`[data-lv="${K.i}.${K.j}.${K.k}"]`);
      const val = act === 'live-kp-key' ? kpTecla(q[K.k], v, K.k, K.nuevo) : kpPaso(q[K.k], el && el.placeholder, Number(v), K.k);
      K.nuevo = false; return kpEscribir(val);
    }
    if (act === 'live-kp-rir') {
      if (!esPro()) { toast('Función Pro'); return; }
      const d = kpInfo(); if (!d) return;
      const { K, s: q } = d; q.rir = String(q.rir) === v ? '' : v; liveSave(); // volver a pulsar el mismo lo quita
      const el = root.querySelector(`[data-lv="${K.i}.${K.j}.rir"]`); if (el) el.value = q.rir;
      root.querySelectorAll('.kp-rir').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === q.rir)));
      return;
    }
    if (act === 'live-coach') {
      if (!st.cc || st.cc.start !== Lv.start) st.cc = { start: Lv.start, msgs: [], txt: '', busy: false, err: '', quedan: null, limite: 15 };
      st.ccOpen = true; st.kp = null; render();
      const t = root.querySelector('[data-cc]'); if (t && !st.cc.msgs.length) t.focus(); ccBajar(); return;
    }
    if (act === 'live-coach-close') { st.ccOpen = false; return render(); }
    if (act === 'live-coach-send') return void coachEnviar();
    if (act === 'live-set-add') {
      const ex = Lv.ex[Number(v)], last = ex.s[ex.s.length - 1] || { kg: '' };
      // Cinta: copia velocidad e inclinación del intervalo anterior (lo escrito o, si está vacío, su referencia en gris).
      const ref = ex.cm === 'cinta' ? refCardio(ex, ex.s.length - 1) : null;
      const ant = ex.cm === 'cinta' ? { velocidad: lleno(last.velocidad) ? last.velocidad : valTxt(E.cv(ref, 'velocidad')), inclinacion: lleno(last.inclinacion) ? last.inclinacion : valTxt(E.cv(ref, 'inclinacion')) } : null;
      ex.s.push(ex.cm === 'cinta' ? intervaloCinta(ant) : ex.tipo === 'cardio' ? bloqueCardio(last.int) : { kg: last.kg, reps: '', ...(ex.uni ? { kgD: last.kgD == null ? last.kg : last.kgD, repsD: '' } : {}), done: false, rir: '', dropset: false });
      liveSave(); return render();
    }
    if (act === 'live-set-del') { const ex = Lv.ex[Number(v)]; if (ex.s.length > 1) ex.s.pop(); st.kp = null; liveSave(); return render(); }
    if (act === 'live-done') {
      const [i, j] = v.split('.').map(Number), ex = Lv.ex[i], s = ex.s[j], car = ex.tipo === 'cardio';
      const on = hecha(s);
      if (!on && car && !rellenarCardio(ex, j)) { toast(ex.cm === 'aire' ? 'Escribe el tiempo o la distancia' : 'Escribe los minutos'); return; }
      if (!on && !car && !rellenarSerie(ex, j)) { toast('Escribe las repeticiones de la serie'); return; }
      st.confPeso = null;
      // Anti-dedazo: peso muy por encima del récord o de la serie anterior → confirmar antes de guardar.
      const kg = car || s.w ? 0 : kgSerie(ex, s);
      if (!on && kg && !b.dataset.ok && !Lv.edit) {
        const rec = histEj(ex).rec, antes = ex.s.slice(0, j).filter((q) => q.done && !q.w).pop() || ex.prev[idxTrabajo(ex, j)], ant = antes ? kgSerie(ex, antes) : 0;
        if (E.pesoSospechoso(kg, rec, ant)) { st.confPeso = { i, j, kg, rec: rec > 0 && kg > rec * 1.4 ? rec : 0, ant }; st.kp = null; return render(); }
      }
      marcar(s, !on); Lv.msg = '';
      if (!on && esRecord(ex, j)) toast(`¡Nuevo récord en ${ex.n}: ${kgComa(kg)} kg!`);
      // Serie de trabajo hecha: descanso del ejercicio (Off = nada; sin elegir = el de por defecto). Tras calentamiento o cardio, no.
      if (!on && !car && !s.w) { const ds = descansoDe(ex.n); if (ds !== 0) restStart(ds || 0); } else if (on && st.rest) st.rest = null;
      const y = window.scrollY; liveSave(); render(); window.scrollTo(0, y); return; // sin saltos: se queda donde estabas
    }
    if (act === 'live-nota') { st.notaEd = Number(v); st.notaBorr = null; st.descSel = null; render(); const el = root.querySelector(`[data-nota="${v}"]`); if (el) { el.focus(); const n = el.value.length; try { el.setSelectionRange(n, n); } catch (err) { /* nada */ } } return; }
    if (act === 'live-nota-ok') { const el = root.querySelector(`[data-nota="${v}"]`); if (el) notaGuardar(el); else st.notaEd = null; return render(); }
    if (act === 'live-desc') { st.descSel = st.descSel === Number(v) ? null : Number(v); return render(); }
    if (act === 'live-desc-set') {
      const ex = Lv.ex[Number(v)], sec = Number(b.dataset.s); st.descSel = null;
      if (ex && !Lv.edit && DESC_OPC.includes(sec)) { guardarMapaEj('descansoEj', E.claveEj(ex.n), sec); toast(sec ? `Descanso de ${ex.n}: ${descTxt(sec)}` : `Descanso automático desactivado en ${ex.n}`); }
      return render();
    }
    if (act === 'live-lock') { toast('Función Pro'); return; }
    if (act === 'live-warm') {
      if (!esPro()) return abrirSuscripcion();
      const ex = Lv.ex[Number(v)];
      if (ex.s.some((q) => q.w)) { toast('Este ejercicio ya tiene calentamiento'); return; }
      const kg = pesoObjetivo(ex);
      st.calentar = { i: Number(v), kg: kg ? String(kg).replace('.', ',') : '', auto: !!kg, msg: '' }; render();
      if (!kg) { const el = document.querySelector('[data-calkg]'); if (el) el.focus(); }
      return;
    }
    if (act === 'live-discos') { // calculadora de discos: peso escrito (o el de la última vez) y barra de 20 kg si el ejercicio es de barra
      const ex = Lv.ex[Number(v)]; if (!ex) return;
      const x = E.ejercicio(ex.n), kg = pesoObjetivo(ex), dobla = !ex.uni && cargaLive(ex) === 'por_lado';
      const total = Math.round((dobla ? kg * 2 : kg) * 100) / 100;
      st.discos = { i: Number(v), n: ex.n, total: total ? discKg(total) : '', barra: x && x.eq === 'barra' ? 20 : 0, nota: dobla && kg ? `${discKg(kg)} kg por lado` : '' };
      return render();
    }
    if (act === 'live-w-del') { const ex = Lv.ex[Number(v)]; ex.s = ex.s.filter((q) => !q.w); if (!ex.s.length) ex.s.push({ kg: '', reps: '', done: false, rir: '', dropset: false }); liveSave(); return render(); }
    if (act === 'live-sup') { if (!esPro()) { toast('Función Pro'); return; } const ex = Lv.ex[Number(v)]; if (Number(v) < Lv.ex.length - 1) ex.superset = !ex.superset; liveSave(); return render(); }
    if (act === 'live-carga') { // kg (total) ⇄ kg (por lado): se recuerda por ejercicio en el perfil (`cargaEj`), salvo al editar un entreno pasado
      const ex = Lv.ex[Number(v)]; if (ex.uni) return;
      ex.carga = cargaLive(ex) === 'total' ? 'por_lado' : 'total'; liveSave();
      if (!Lv.edit && st.user) {
        const m = { ...((st.profile && st.profile.cargaEj) || {}), [E.claveEj(ex.n)]: ex.carga };
        st.profile = { ...st.profile, cargaEj: m };
        Promise.resolve(api.saveProfile(st.user.uid, { cargaEj: m })).catch(() => {});
      }
      return render();
    }
    if (act === 'live-uni') { Lv.ex[Number(v)].uni = b.dataset.u === '1'; st.kp = null; liveSave(); return render(); }
    if (act === 'live-fin') { if (liveGuardando) return; st.rest = null; st.notaEd = st.descSel = st.kp = null; return liveAbrirFin(); }
    if (act === 'live-discard') {
      if (!window.confirm(Lv.edit ? '¿Salir sin guardar los cambios?' : '¿Descartar este entrenamiento? Se perderán las series apuntadas.')) return;
      st.live = null; st.liveMin = false; st.rest = null; st.notaEd = st.descSel = null; liveSave(); render(); toast(Lv.edit ? 'Edición cancelada' : 'Entrenamiento descartado'); return;
    }
  }

  // descanso
  if (act === 'rest-mas' || act === 'rest-menos') { restAjustar(act === 'rest-mas' ? 30 : -30); return; }
  if (act === 'rest-saltar') { st.rest = null; restPaint(); return; }

  // modo de entreno de fuerza
  if (act === 'c3-open') { if (v === 'rango') { st.cuerpo3d = { modo: 'rango', sel: null }; return render(); } if (!esPro()) return abrirSuscripcion(); st.cuerpo3d = { modo: v === 'sem' ? 'sem' : 'rec', sel: null }; return render(); }
  if (act === 'c3-close') { st.cuerpo3d = null; return render(); }
  if (act === 'c3-modo' && st.cuerpo3d) { st.cuerpo3d.modo = v === 'sem' ? 'sem' : 'rec'; st.cuerpo3d.sel = null; C3.elegir(null); return render(); }
  if (act === 'c3-lado') return C3.girarA(v);
  if (act === 'sum-close') { st.resumen = null; return render(); }
  if (act === 'fin-close') { st.liveFin = null; return render(); }
  if (act === 'fin-ok' && st.liveFin && st.live) return void liveFinish();
  if (act === 'lim-close') { st.limite = null; return render(); }
  if (act === 'lim-pro') return abrirSuscripcion();
  if (act === 'rec-pro') return abrirSuscripcion();
  if (act === 'cal-close') { st.calentar = null; return render(); }
  if (act === 'disc-close') { st.discos = null; return render(); }
  if (st.discos && act === 'disc-step') { const t = num(st.discos.total), n = Math.min(600, Math.max(0, Math.round(((t >= 0 ? t : 0) + Number(v)) * 100) / 100)); st.discos.total = discKg(n); const inp = document.getElementById('disc-total'); if (inp) inp.value = st.discos.total; return discosPintar(); }
  if (st.discos && act === 'disc-barra') { const b = Number(v); if (DISC_BARRAS.includes(b)) st.discos.barra = b; return discosPintar(); }
  if (st.discos && act === 'disc-disp') { const d = Number(v); if (!DISC_TODOS.includes(d)) return; const a = discDisp(), nx = a.includes(d) ? a.filter((q) => q !== d) : [...a, d]; discGuardar(DISC_TODOS.filter((q) => nx.includes(q))); return discosPintar(); }
  if (act === 'cal-n' && st.calentar) {
    const c = st.calentar, kg = num(c.kg), n = Number(v);
    if (!(kg > 0 && kg <= 600)) { c.msg = 'Escribe un peso de trabajo entre 1 y 600 kg.'; render(); const el = document.querySelector('[data-calkg]'); if (el) el.focus(); return; }
    st.calentar = null; return void aplicarCalentamiento(c.i, kg, n);
  }

  // qué registrar
  if (act === 'reg-close') { st.regPick = null; return render(); }
  if (act === 'reg-pick' && st.regPick) { const d = st.regPick.date; st.regPick = null; return openRegistro(d, v); }

  // registro
  if (act === 'wk-mover') { // abre la hoja con los días libres de esta semana
    if (!esPro()) return abrirSuscripcion();
    const inf = moverInfo(v);
    if (!inf) return;
    st.moverSel = v; return render();
  }
  if (act === 'mover-close') { st.moverSel = null; return render(); }
  if (act === 'n7-dia') { st.dia7 = v; return render(); }
  if (act === 'n7-close') { st.dia7 = null; return render(); }
  if (act === 'n7-ir') { st.dia7 = null; st.nDate = v; render(); window.scrollTo(0, 0); return; }
  if (act === 'rn-close') { if (st.rutNuevos && st.rutNuevos.busy) return; st.rutNuevos = null; return render(); } // «Solo por hoy»: no toca la rutina
  if (act === 'rn-toggle' && st.rutNuevos && !st.rutNuevos.busy) { const x = st.rutNuevos.items[Number(v)]; if (x && st.rutNuevos.items.length > 1) { x.on = !x.on; render(); } return; }
  if (act === 'rn-add') return void rutNuevosAplicar();
  if (act === 'pe-omitir') { if (st.postEnt && st.postEnt.busy) return; if (st.postEnt) postEntRegistrar('omitir'); st.postEnt = null; return render(); } // «OMITIR DE MOMENTO»: no guarda nada
  if (act === 'pe-r') { const P = st.postEnt; if (!P || P.busy) return; const [k, n] = String(v).split(':'); if (!PE_PREG.some((q) => q[0] === k)) return; const val = n === '1'; P.r[k] = P.r[k] === val ? null : val; return postEntPintar(k); } // pulsar la respuesta elegida la desmarca
  if (act === 'pe-send') return void postEntEnviar();
  if (act === 'wk-mover-a' && st.moverSel) {
    const de = st.moverSel, inf = moverInfo(de);
    if (st.salvBusy || !inf || !inf.ok || !inf.destinos.includes(v)) return;
    const lista = E.aplicarMover(E.salvLista(st.profile), de, v);
    st.salvBusy = true;
    try { await api.saveProfile(st.user.uid, { salvavidas: lista }); st.profile.salvavidas = lista; }
    catch (e) { toast(errorText(e)); return; }
    finally { st.salvBusy = false; }
    const dp = dayPlan(v), hoy = todayISO();
    st.moverSel = null; st.wkDia = v; render();
    toast(`${dp ? dp.nombre : 'Entreno'} movido ${v === hoy ? 'a hoy' : 'al ' + E.DIAS_LARGO[E.weekdayIdx(v)].toLowerCase()}`); return;
  }
  if (act === 'ai-pedir') { if (!esPro()) { st.resumen = null; return abrirSuscripcion(); } return void pedirCoach(v); }
  if (act === 'rec-toggle') { // acordeón de Récords: pliega o despliega ese grupo (el resto no se toca)
    const abierto = b.getAttribute('aria-expanded') === 'true';
    st.recOpen = { ...(st.recOpen || {}), [v]: !abierto };
    return render();
  }
  if (act === 'wk-dia') { st.wkDia = b.dataset.date; return render(); }
  if (act === 'wk-sem') { // semana anterior / siguiente (nunca más allá de la actual)
    const cm = E.mondayOf(todayISO()), nueva = E.addDays(semVista(), Number(v) * 7);
    st.wkSem = nueva >= cm ? null : nueva; st.wkDia = null; return render();
  }
  if (act === 'wktab') { st.wkTab = v; lsSet('cadencia-wktab', v); render(); }
  else if (act === 'wk-new') openRegistro(b.dataset.date, b.dataset.tipo);
  else if (act === 'wk-cancel') { st.wk = null; if (st.wkBack) { st.wkHist = true; st.wkBack = false; } render(); }
  else if (act === 'wk-hist') { st.wkHist = true; st.wkMod = false; render(); }
  else if (act === 'wk-hist-close') { st.wkHist = false; st.wkMod = false; render(); }
  else if (act === 'wk-mod') { st.wkMod = !st.wkMod; render(); }
  else if (act === 'wk-edit') {
    const x = st.workouts.find((q) => q.id === v); if (!x) return;
    if (x.tipo === 'gym' && (x.ejercicios || []).length) {
      if (st.live) { toast('Termina o descarta el entrenamiento en curso antes de editar otro'); return; }
      st.live = { uid: st.user.uid, fecha: x.fecha, start: Date.now(), edit: x.id, orig: x, modo: 'edit', nombre: x.nombre || 'Entrenamiento', foco: '', custom: true, msg: '',
        ex: x.ejercicios.map((e) => (E.exCardio(e)
          ? (E.modoCardio(e.n) === 'cinta'
            ? { n: E.canon(e.n), m: 'cardio', tipo: 'cardio', cm: 'cinta', obj: '', objReps: '', uni: false, prev: [], plan: [], superset: false,
              s: e.series.map((q) => ({ ...intervaloCinta(), ...Object.fromEntries(['tiempo', 'velocidad', 'inclinacion'].filter((k) => E.cv(q, k) != null).map((k) => [k, String(E.cv(q, k)).replace('.', ',')])), completada: true })) }
            : { n: e.n, m: 'cardio', tipo: 'cardio', cm: E.modoCardio(e.n), obj: '', objReps: '', uni: false, prev: [], superset: false,
              s: e.series.map((q) => ({ ...bloqueCardio(q.int), ...Object.fromEntries(CAMPOS_NUM.filter((k) => q[k] != null).map((k) => [k, String(q[k]).replace('.', ',')])), done: true })) })
          : { n: e.n, m: (E.ejercicio(e.n) || {}).m || '', obj: '', objReps: '', uni: !!e.uni, carga: E.cargaDe(e), prev: [], superset: e.series.some((q) => q.isSuperset), s: e.series.map((q) => ({ w: !!q.w, kg: q.kg ? String(q.kg).replace('.', ',') : '', reps: String(q.reps), ...(e.uni && !q.w ? { kgD: q.kgD != null ? (q.kgD ? String(q.kgD).replace('.', ',') : '') : (q.kg ? String(q.kg).replace('.', ',') : ''), repsD: String(q.repsD != null ? q.repsD : q.reps) } : {}), done: true, rir: q.rir != null ? String(q.rir) : '', dropset: !!q.isDropSet, ...(q.setType ? { setType: q.setType } : {}) })) })) };
      st.liveMin = false; st.wkHist = false; st.wkMod = false; liveSave(); render(); window.scrollTo(0, 0); return;
    }
    st.wk = { orig: x, id: x.id, fecha: x.fecha, tipo: x.tipo, nombre: x.nombre || '', min: String(x.min || ''), km: x.km ? String(x.km) : '', elev: x.elev ? String(x.elev) : '', pulso: x.pulso ? String(x.pulso) : '', np: x.np ? String(x.np) : '', bici: x.bici, esf: x.esf || 2, msg: '', saving: false };
    st.wkHist = false; st.wkMod = false; st.wkBack = true; render(); window.scrollTo(0, 0);
  }
  else if (act === 'wk-del-ask') { st.wkDel = v; render(); }
  else if (act === 'wk-del-no') { st.wkDel = null; render(); }
  else if (act === 'wk-del-yes') {
    const id = st.wkDel; st.wkDel = null;
    if (st.live && st.live.edit === id) { st.live = null; st.liveMin = false; liveSave(); } // se borraba desde su edición
    try { await api.deleteWorkout(st.user.uid, id); st.workouts = await api.listWorkouts(st.user.uid); if (!st.workouts.length) st.wkMod = false; render(); toast('Entreno borrado'); } catch (err) { toast(errorText(err)); }
  }
  else if (act === 'wk-tipo' && w) {
    if (w.tipo === v) return;
    if (v === 'gym') return empezarFuerza(w.fecha);
    const nw = newWk(w.fecha, v); nw.esf = w.esf; if (!nw.min) nw.min = w.min; st.wk = nw; render();
  }
  else if (act === 'wk-esf' && w) { w.esf = Number(v); render(); }

});

root.addEventListener('input', (e) => {
  const t = e.target;
  if (st.lib && t.dataset.libq != null) { st.lib.q = t.value; const l = document.getElementById('lib-list'); if (l) { l.innerHTML = libListHTML(); l.scrollTop = 0; } return; }
  if (st.lib && st.lib.crear && t.dataset.libc) { st.lib.crear[t.dataset.libc] = t.value; return; }
  if (st.rw && t.dataset.rw) { st.rw[t.dataset.rw] = t.value; const nb = document.querySelector('[data-rwnext]'); if (nb) nb.disabled = !rwCanNext(); const chs = document.querySelectorAll('[data-act=rw-dep-otro]'); chs.forEach((c) => c.classList.toggle('on', c.dataset.v === t.value)); return; }
  if (st.calentar && t.dataset.calkg != null) { st.calentar.kg = t.value; return; }
  if (st.discos && t.dataset.discTotal != null) { st.discos.total = t.value; discosPintar(); return; } // sin render: no se pierde el foco
  if (st.postEnt && t.dataset.pe) { if (!PE_PREG.some((q) => q[0] === t.dataset.pe)) return; t.value = t.value.slice(0, PE_MAX); st.postEnt.t[t.dataset.pe] = t.value; postEntBoton(); return; }
  if (st.liveFin && t.dataset.fin) { t.value = t.value.replace(/\D/g, '').slice(0, 2); st.liveFin[t.dataset.fin] = t.value; return; }
  if (st.live && t.dataset.nota != null) { st.notaBorr = t.value; return; } // borrador de la nota: sin render
  if (st.live && t.dataset.livename != null) { st.live.nombre = t.value; st.live.custom = true; liveSave(); return; }
  if (st.cc && t.dataset.cc != null) { st.cc.txt = t.value.slice(0, 500); const bb = document.querySelector('[data-act="live-coach-send"]'); if (bb) bb.disabled = st.cc.busy || st.cc.quedan === 0 || st.cc.txt.trim().length < 2; return; }
  if (st.live && t.dataset.lv) {
    const [i, j, k] = t.dataset.lv.split('.');
    if (k === 'rir') { if (!esPro()) return; t.value = t.value.replace(/[^0-5]/g, '').slice(-1); }
    const q = st.live.ex[Number(i)].s[Number(j)];
    if (k !== 'rir' && !livePlano(st.live) && hecha(q)) { t.value = q[k] == null ? '' : q[k]; return; } // serie completada: bloqueada hasta desmarcar el ✓
    q[k] = t.value; liveSave(); livePintarTotales(i);
    return;
  }
  if (st.rmod && t.dataset.rm != null) { // texto de la petición: se guarda sin repintar (no pierde el foco) y activa o desactiva «Proponer cambios»
    st.rmod.txt = t.value; st.rmod.err = '';
    const b = document.querySelector('[data-act="rm-send"]'); if (b && !st.rmod.busy && rchCuota(st.rmod).quedan !== 0) b.disabled = st.rmod.txt.trim().length < 3;
    return;
  }
  if (st.re && t.dataset.rch != null) { // texto del chat de ajustes: se guarda sin repintar (no pierde el foco) y activa/desactiva el botón de enviar
    const c = chatDe(st.re); c.txt = t.value; c.err = '';
    const b = document.querySelector('[data-act="rch-send"]'); if (b && !c.busy && rchCuota(c).quedan !== 0) b.disabled = !c.txt.trim();
    return;
  }
  if (st.re && t.dataset.re) {
    const p = t.dataset.re.split('.'), s = st.re.draft.sesiones[Number(p[0])];
    if (p[1] === 'ej' && p[3] === 'int') { const q = intervalosDe(s.ej[Number(p[2])])[Number(p[4])]; if (q) q[p[5]] = t.value; }
    else if (p[1] === 'ej') {
      const ex = s.ej[Number(p[2])]; ex[p[3]] = t.value;
      if (p[2] === '0' && (p[3] === 'series' || p[3] === 'reps')) st.re.ref = { series: ex.series, reps: ex.reps };
    } else s[p[1]] = t.value;
    st.re.dirty = true;
    const bar = document.getElementById('re-savebar'); if (bar) bar.hidden = false;
    return;
  }
  const w = st.wk;
  if (!w || !t.dataset.wk) return;
  w[t.dataset.wk] = t.value;
  const kc = document.getElementById('wk-kcal');
  if (kc) { const v = wkKcal(); kc.textContent = v ? '≈ ' + nf(v) + ' kcal' : '–'; }
});

// Nota fija (70): se guarda al salir del campo o con Intro; mientras se escribe no hay render (no se pierde el foco en el móvil).
root.addEventListener('focusout', (e) => {
  const t = e.target;
  if (!(st.live && t.dataset && t.dataset.nota != null) || st.notaEd !== Number(t.dataset.nota)) return;
  notaGuardar(t);
  // Repinta un instante después: si el dedo iba a otro botón, su clic ya habrá repintado (y el campo ya no está).
  setTimeout(() => { if (document.contains(t) && st.notaEd == null) render(); }, 250);
});
root.addEventListener('keydown', (e) => {
  const t = e.target;
  if (e.key !== 'Enter' || !(st.live && t.dataset && t.dataset.nota != null)) return;
  e.preventDefault(); notaGuardar(t); render();
});
root.addEventListener('focusin', (e) => {
  const t = e.target;
  if (t.matches && t.matches('[data-re$=".series"], [data-re$=".reps"], [data-re$=".min"], [data-lv]')) setTimeout(() => { try { t.select(); } catch (err) { /* nada */ } }, 0);
});

root.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.dataset.ciclo != null && st.ciclo) { st.ciclo.ids[Number(t.dataset.ciclo)] = t.value; st.ciclo.msg = ''; return; }
  if (t.dataset.rutname != null) {
    const list = rutinasList(), r = list.find((x) => x.id === st.rutSel) || rutinaOf(), n = t.value.trim().slice(0, 30);
    if (!n) { toast('Ponle un nombre a la rutina'); return render(); }
    const nr = { ...r, nombre: n };
    try { await saveRutinas(list.map((x) => (x.id === r.id ? nr : x)), r.id === rutinaOf().id ? nr : null); toast('Nombre guardado'); } catch (err) { toast(errorText(err)); }
    return render();
  }
  if (t.dataset.wksem != null) { // calendario del selector de semanas: salta a la semana de esa fecha
    if (!t.value || t.value > todayISO()) return;
    const m = E.mondayOf(t.value); st.wkSem = m >= E.mondayOf(todayISO()) ? null : m; st.wkDia = null; return render();
  }
  if (st.lib && t.dataset.libeqf != null) { st.lib.eqF = t.value; return render(); }
  if (st.live && t.dataset.livetitle != null) {
    const L = st.live;
    if (t.value === '__custom') { L.custom = true; L.nombre = ''; liveSave(); render(); const i = document.querySelector('[data-livename]'); if (i) i.focus(); return; }
    const op = liveOpciones().find((o) => o.nombre === t.value);
    const hecho = L.ex.some((ex) => ex.s.some(serieCuenta));
    if (op && !hecho) { liveCargarSesion(op); toast(`Cargados los ejercicios de ${op.nombre}`); }
    else { L.nombre = t.value; L.foco = op ? op.foco : ''; L.custom = false; if (hecho) toast('Nombre cambiado. Tus series se mantienen.'); }
    liveSave(); return render();
  }
  if (st.lib && t.dataset.libeq != null) { st.lib.soloEq = t.checked; const l = document.getElementById('lib-list'); if (l) l.innerHTML = libListHTML(); return; }
  if (st.lib && st.lib.crear && t.dataset.libc) { st.lib.crear[t.dataset.libc] = t.value; return; }
  // Cambiar el tipo de un día de la rutina.
  if (st.re && t.dataset.ret != null) {
    const d = Number(t.dataset.ret), R = st.re.draft;
    R.sesiones[d] = R.modo === 'propuesta' ? E.sesionPorDefecto(t.value, goalsKind(), R.otro, { split: R.split, exp: R.exp, equipo: R.equipo, sexo: st.profile && st.profile.sexo, prio: R.prio }) : E.sesionVacia(t.value, R.otro);
    st.re.dirty = true; st.re.alt = null; st.re.ses = null;
    render();
  }
});

// ── Recuperación muscular y mapa de la semana (Forma física) ──
const recColor = (p) => C3.colFatiga(100 - p);
const sexoCuerpo = () => (st.profile && st.profile.sexo === 'mujer' ? 'mujer' : 'hombre');
const datosCuerpo = () => C3.datos((st.workouts || []).filter((w) => w.tipo === 'gym' || w.tipo === 'bici'), esPro(), todayISO());
// Dibujo plano de siempre (mientras llega el modelo 3D, o si no se puede cargar) con los mismos colores.
const planoCuerpo = (cols, lado, nombre) => figura(cols, lado, nombre);
// Cuerpo de frente + espalda: al tocarlo se abre la hoja 3D.
function cuerpoHTML(modo, d, titulo) {
  const cols = C3.colores(modo, d), sexo = sexoCuerpo();
  const lado = (l, n) => C3.fig(sexo, modo, l, cols, planoCuerpo(cols, l, n), `${titulo}: ${n}`);
  return `<button type="button" class="rcv-body" data-act="c3-open" data-v="${modo}" aria-label="${esc(titulo)}: ver el cuerpo en 3D">${lado('front', 'frente')}${lado('back', 'espalda')}<span class="rcv-3d">3D</span></button>`;
}
function recuperacionHTML() {
  const pro = esPro(), d = datosCuerpo();
  const chips = E.MUSC_GRUPOS.map((g) => {
    const pct = pro ? E.recGrupo(d.rec, g) : 100;
    return `<span class="rcv-chip"><i style="background:${recColor(pct)}"></i>${g.n}<b>${pct}%</b></span>`;
  }).join('');
  const hay = pro && Object.keys(d.sem).length;
  const cuerpo = `${cuerpoHTML('rec', d, 'Recuperación muscular')}
    <div class="rcv-chips">${chips}</div>
    <div class="rcv-leg"><i style="background:#3DDC84"></i>Listo <i style="background:#FFB020"></i>Descansando <i style="background:#FF453A"></i>Fatigado</div>
    <p class="rcv-sub rcv-note">Se calcula con tus series, lo cerca que llegaste al fallo (RIR) y la carga que usaste.</p>
    <h2>Esta semana</h2><p class="rcv-sub">Mira qué músculos entrenaste</p>
    ${cuerpoHTML('sem', d, 'Entrenado esta semana')}
    <p class="rcv-sub rcv-note">${hay ? 'Cuanto más intenso el amarillo, más esfuerzo acumulado.' : 'Aún no has entrenado esta semana.'}</p>`;
  // Muro de cristal: sin Pro se ve borroso y un candado encima abre la suscripción.
  const muro = `<div class="pro-wall">
      <div class="pro-blur-overlay" aria-hidden="true" inert>${cuerpo}</div>
      <button type="button" class="pro-lock" data-act="pro-open" data-v="recuperacion" aria-label="Desbloquea tu mapa de fatiga con Pro">${I.lock}<b>Desbloquea tu mapa de fatiga con Pro</b></button>
    </div>`;
  return `<section class="rcv"><h2>Recuperación muscular</h2><p class="rcv-sub">Toca el cuerpo para verlo en 3D y girarlo</p>
    ${esPro() ? `${betaProAvisoHTML(st.profile)}${cuerpo}` : muro}</section>`;
}
function cuerpoSheetHTML() { return C3.sheetHTML(st.cuerpo3d, sexoCuerpo(), st.cuerpo3d.modo === 'rango' ? rangoCuerpo(datosRango(st.workouts, st.profile, currentKg(), rutinaOf()).R) : datosCuerpo(), todayISO()); }
// Mapa corporal por rangos (Forma física → Rango): cada grupo con el color de su rango; al tocarlo se abre el 3D.
function cuerpoRangoHTML(R) {
  const cols = coloresRango(R), sexo = sexoCuerpo();
  const lado = (l, n) => C3.fig(sexo, 'rango', l, cols, planoCuerpo(cols, l, n), `Mapa de rangos: ${n}`);
  return `<button type="button" class="rcv-body rk-body" data-act="c3-open" data-v="rango" aria-label="Mapa de rangos: girar en 3D y tocar cada músculo">${lado('front', 'frente')}${lado('back', 'espalda')}<span class="rcv-3d">3D</span></button>`;
}
  return { exViewHTML, progSheetHTML, finSheetHTML, regSheetHTML, rutinaOf, rutinasList, dayPlan, homeTraining, viewEntreno, viewRutWizard, viewLive, liveBarHTML, viewWkForm, libSheetHTML, wkSave, rwNext, openRegistro, wkHistSheetHTML, wkDelSheetHTML, rutDelSheetHTML, resumenSheetHTML, compartirSheetHTML: CP.sheetHTML, pintarCompartir: CP.pintar, limiteSheetHTML, calentarSheetHTML, discosSheetHTML, moverSheetHTML, rutNuevosSheetHTML, postEntSheetHTML, rutModSheetHTML, dia7SheetHTML, recuperacionHTML, cuerpoSheetHTML, cuerpoRangoHTML, rutShareSheetHTML, cicloSheetHTML, aplicarRotacion, plusSheetHTML, coachSheetHTML, metaSem };
}

// Tras una serie de peso corporal sin lastre: r = reps hechas, [lo, hi] = rango objetivo, rir = NaN si no se anotó.
// `primera`: el lastre solo se propone en la primera serie de trabajo. Sin desviación clara, nada.
export function sugerenciaCorporal(r, lo, hi, rir, primera = true) {
  if (primera && r >= hi && rir >= 2) return `${I.up} Añade 2,5 kg de lastre`;
  if (r < lo || rir === 0) return 'Usa banda de asistencia o busca repeticiones limpias con peso corporal';
  return '';
}
