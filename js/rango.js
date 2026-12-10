// Rango, simetría y logros (Forma física → Rango): datos de la persona y HTML del panel, del mapa corporal, de la vitrina y del aviso de logro.
import { esc, nf, todayISO, I } from './util.js';
import { getExerciseName } from '../src/i18n/index.js';
import * as E from './entreno.js';
import { calcularRango, coloresRango, grupoDeMusculo, RANGOS } from '../src/utils/strengthRanking.js';
import { evaluarLogros, CATEGORIAS } from '../src/utils/achievements.js';

// Rango y logros con el historial y perfil actuales. kg = peso actual; rutina = la activa (para el objetivo semanal de la racha).
export function datosRango(ws, perfil, kg, rutina) {
  const p = perfil || {}, R = calcularRango(ws, { pesoKg: kg, sexo: p.sexo }, undefined, todayISO());
  const racha = E.calcularRachaSemanal(ws, E.metaSemanal(p, rutina), todayISO(), { rescatadas: p.rescuedWeeks }).mejorRacha;
  return { R, logros: evaluarLogros(ws, { rango: R, racha, ya: p.logros || {} }) };
}
// Logros conseguidos que aún no están guardados en el perfil (`logros` = { id: fecha }).
export const logrosPorGuardar = (logros, ya = {}) => logros.filter((l) => l.ok && !ya[l.id]);

// Emblema: escudo hexagonal del color del rango con tantas marcas como su nivel (Apex: carmesí con halo dorado y estrella).
export function emblemaSVG(r, px = 56) {
  const i = RANGOS.findIndex((x) => x.id === r.id), hex = 'M32 4l24 12v24L32 60 8 40V16z';
  const marcas = r.id === 'apex'
    ? '<path d="M32 20l3.5 7.2 7.9 1.1-5.7 5.6 1.4 7.9L32 38.1l-7.1 3.7 1.4-7.9-5.7-5.6 7.9-1.1z" fill="#F2C116"/>'
    : Array.from({ length: i + 1 }, (_, k) => `<path d="M22 ${42 - k * 4}l10-5 10 5" fill="none" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/>`).join('');
  return `<svg class="rk-emb" width="${px}" height="${px}" viewBox="0 0 64 64" aria-hidden="true"><path d="${hex}" fill="${r.color}"/><path d="${hex}" fill="none" stroke="${r.halo || 'rgba(0,0,0,.35)'}" stroke-width="${r.halo ? 3.5 : 2}"/>${marcas}</svg>`;
}
const barra = (pct, color) => `<div class="rk-bar" role="presentation"><i style="width:${Math.max(0, Math.min(100, pct))}%;${color ? `background:${color}` : ''}"></i></div>`;
const TROFEO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>';
const kgTxt = (kg) => { const r = Math.round(kg * 10) / 10; return nf(r, Number.isInteger(r) ? 0 : 1); };
// Progreso de división: «X RP para Oro II» o «¡Ascenso inminente!» pasado el 85 %.
const rpHTML = (nv) => (!nv.sig ? 'Has llegado al rango más alto.' : nv.pct >= 85 ? `<b>¡Ascenso inminente!</b> <span>${nv.rp} RP</span> para <b>${esc(nv.sig)}</b>.` : `<span>${nv.rp} RP</span> para <b>${esc(nv.sig)}</b>.`);

// Qué levantar para la siguiente división (HTML: lo variable va en etiquetas para que el francés encaje la frase).
function metaHTML(g) {
  if (!g.mejor) return 'Registra un ejercicio de este grupo para calcular su rango.';
  if (!g.nivel.sig) return 'Rango máximo. ¡Mantenlo!';
  const m = g.meta, sig = `<b>${esc(g.nivel.sig)}</b>`, ej = `<span>${esc(getExerciseName(g.mejor.ej))}</span>`;
  if (m.libre) return `Para ${sig}: pasa a un ejercicio libre (barra, mancuernas o peso corporal).`;
  if (m.corporal && !m.kg) return m.alcanzable ? `Para ${sig}: ${ej}, <span>${m.reps}</span> repeticiones con tu peso.` : `Para ${sig}: ${ej} con lastre.`;
  const kg = m.corporal ? `+${kgTxt(m.kg)} kg` : m.mancuerna ? `${kgTxt(m.kg)} kg por mancuerna` : m.dos ? `${kgTxt(m.kg)} kg por lado` : `${kgTxt(m.kg)} kg`;
  return `Para ${sig}: ${ej}, <span>${kg}</span> × <span>${m.reps}</span>.`;
}
const serieTxt = (m) => (m.kg ? `${kgTxt(m.kg)} kg${m.mancuerna ? ' por mancuerna' : m.dos ? ' por lado' : ''} × ${m.reps}` : `${m.reps} reps`);
const mejorHTML = (g, cls = 'small muted') => (g.mejor ? `<p class="${cls}">Ejercicio estrella: <span>${esc(getExerciseName(g.mejor.ej))}</span>, <span>${serieTxt(g.mejor)}</span>.</p>` : '');
const leyendaHTML = () => `<div class="rcv-leg rk-leg">${RANGOS.map((r) => `<span><i style="background:${r.color}${r.halo ? `;box-shadow:0 0 0 2px ${r.halo}` : ''}"></i>${esc(r.n)}</span>`).join('')}</div>`;

// Datos del visor 3D en modo «rango»: colores por músculo, ficha del músculo tocado y leyenda.
export function rangoCuerpo(R) {
  return {
    cols: coloresRango(R), leyenda: leyendaHTML(),
    html: (k) => {
      if (!k) return '<p class="c3-hint">Toca un músculo para ver su rango.</p>';
      const g = grupoDeMusculo(R, k);
      if (!g) return `<p class="c3-nom"><b>${esc(E.MUSC_DET[k] || k)}</b></p><p class="c3-det">No cuenta para el rango (solo los 6 grupos principales).</p>`;
      return `<p class="c3-nom"><b>${esc(g.n)}</b><span><i style="background:${g.rango.color}"></i>${esc(g.nivel.nombre)}</span></p>${g.sinDatos ? '' : `<p class="c3-det">${rpHTML(g.nivel)}</p>`}${mejorHTML(g, 'c3-det')}<p class="c3-det">${metaHTML(g)}</p>`;
    },
  };
}

// Panel completo. filtro = 'todos' | 'mejorar'; cuerpo = HTML del mapa corporal (frente y espalda) o ''.
export function rangoHTML({ R, logros }, filtro = 'todos', cuerpo = '') {
  if (!R) return `<section class="card rk-vacio"><h2>Tu rango</h2><p class="small muted">Registra tu peso corporal para calcular tu rango: la fuerza se mide en relación a tu peso.</p><button type="button" class="btn" data-act="p-sub" data-v="peso">Registrar peso</button></section>`;
  const nv = R.nivel;
  const hero = `<section class="card rk-hero">
      <div class="rk-top">${emblemaSVG(R.rango, 72)}<div class="rk-info"><span class="rk-labfila"><span class="rk-lab">Tu rango actual</span><button type="button" class="rk-guia-btn" data-act="rk-guia" data-v="${R.rango.id}">Ligas y reglas</button></span><b class="rk-n" style="color:${R.rango.color}">${esc(nv.nombre)}</b><span class="small muted rk-rp"><b class="num">${nv.pct} RP</b> en <span>${esc(nv.nombre)}</span></span></div></div>
      ${barra(nv.pct, 'var(--brand-yellow)')}
      <p class="small muted">${rpHTML(nv)}</p>
      ${R.ok ? `<button type="button" class="btn block" data-act="cp-rango">Compartir rango</button>` : '<p class="small muted">Guarda un entreno de fuerza para empezar a subir de rango.</p>'}
      <p class="small muted">Cuentan tus mejores marcas de los últimos 60 días (nunca menos del 85 % de tu récord).</p>
    </section>`;
  const mapa = cuerpo ? `<section class="card rk-mapa"><h2>Mapa de rangos</h2>${cuerpo}${leyendaHTML()}<button type="button" class="btn ghost block" data-act="c3-open" data-v="rango">Girar en 3D y tocar cada músculo</button></section>` : '';
  const sim = R.simetria == null
    ? `<section class="card rk-sim"><span class="rk-lab">Simetría muscular</span><p class="small muted">Entrena al menos 4 grupos musculares para calcular tu simetría.</p></section>`
    : `<section class="card rk-sim"><div class="rk-simfila"><div><span class="rk-lab">Simetría muscular</span><b class="rk-pct num">${R.simetria} %</b></div>
      ${R.debil ? `<p class="small">Punto débil: <b>${esc(R.debil.n)}</b>. Subirlo equilibra tu físico y tu rango.</p>` : ''}</div>${barra(R.simetria)}</section>`;
  const grupos = (filtro === 'mejorar' ? R.grupos.filter((g) => g.score < R.global || g === R.debil) : R.grupos).sort((a, b) => (filtro === 'mejorar' ? a.score - b.score : 0));
  const lista = `<section class="card rk-grupos"><h2>Por grupo muscular</h2>
      <div class="seg" role="group" aria-label="Filtrar grupos">${[['todos', 'Todos'], ['mejorar', 'Por mejorar']].map(([v, l]) => `<button type="button" data-act="rk-f" data-v="${v}" aria-pressed="${filtro === v}">${l}</button>`).join('')}</div>
      ${grupos.map((g) => `<details class="rk-g"><summary><span class="rk-gn">${esc(g.n)}</span><span class="rk-gr" style="color:${g.rango.color}">${esc(g.nivel.nombre)}</span><b class="num">${g.sinDatos ? '' : `${g.nivel.pct} RP`}</b></summary>
        ${g.sinDatos ? '' : `${barra(g.nivel.pct, 'var(--brand-yellow)')}<p class="small muted">${rpHTML(g.nivel)}</p>`}
        <p class="small muted">${metaHTML(g)}</p>${mejorHTML(g)}</details>`).join('')}
    </section>`;
  const hechos = logros.filter((l) => l.ok).length;
  const vitrina = `<section class="card rk-logros"><h2>Logros · ${hechos} / ${logros.length}</h2>
      ${CATEGORIAS.map((c) => `<h3 class="rk-cat">${c}</h3><div class="rk-lgrid">${logros.filter((l) => l.cat === c).map((l) => l.ok
        ? `<button type="button" class="rk-lg on" data-act="cp-logro" data-v="${l.id}" aria-label="${esc(`Compartir logro: ${l.n}`)}">${TROFEO}<b>${esc(l.n)}</b><span>Conseguido · compartir</span></button>`
        : `<div class="rk-lg"><span aria-hidden="true">${TROFEO}</span><b>${esc(l.n)}</b><span>${esc(l.d)}</span>${barra(l.pct)}</div>`).join('')}</div>`).join('')}
    </section>`;
  return hero + mapa + sim + lista + vitrina;
}

// Guía «Ligas y reglas»: los 7 rangos (con «Tu liga» en el actual) y cómo se sube. actual = id del rango de la persona.
const PERFIL_RANGO = {
  hierro: 'Primeros pasos y adaptación técnica.',
  bronce: 'Constancia base y dominio de los movimientos principales.',
  plata: 'Nivel intermedio sólido de gimnasio.',
  oro: 'Fuerza destacada y buen equilibrio muscular.',
  platino: 'Nivel avanzado: entre los más fuertes de tu gimnasio.',
  diamante: 'Nivel competitivo amateur (Top 3-5 %).',
  apex: 'Élite absoluta (Top 1 %).',
};
const REGLAS = [
  ['Fuerza relativa justa', 'Tus levantamientos se comparan con tu propio peso corporal: es justo tanto si pesas 60 kg como 95 kg.'],
  ['Básicos frente a máquinas', 'Los ejercicios libres multiarticulares puntúan más que las máquinas y poleas.'],
  ['Sin castigo por descansar', 'Cuentan tus mejores marcas de los últimos 60 días y nunca bajas del 85 % de tu récord.'],
  ['Simetría muscular', 'Mide el equilibrio entre tus grupos activos: pecho, espalda, hombros, brazos, cuádriceps y cadena posterior.'],
];
export const guiaRangoHTML = (actual) => `<div class="sheet-back" data-act="rk-guia-x"></div>
  <div class="sheet rk-guia" role="dialog" aria-modal="true" aria-label="Ligas y reglas">
    <div class="sheet-grab"></div>
    <div class="sheet-head"><span style="width:44px"></span><h2>Ligas y reglas</h2><button type="button" class="iconbtn" data-act="rk-guia-x" aria-label="Cerrar">${I.close}</button></div>
    <div class="sheet-list">
      <span class="rk-lab">Los 7 rangos</span>
      ${RANGOS.map((r) => `<div class="rk-liga${r.id === actual ? ' on' : ''}">${emblemaSVG(r, 44)}<div><b style="color:${r.color}">${esc(r.n)}</b>${r.id === actual ? '<span class="rk-tu">Tu liga</span>' : ''}<span class="rk-div">${r.id === 'apex' ? 'División única' : 'III → II → I'}</span><p>${PERFIL_RANGO[r.id]}</p></div></div>`).join('')}
      <span class="rk-lab rk-lab2">Cómo subes de rango</span>
      ${REGLAS.map(([t, d], i) => `<div class="rk-regla"><b class="num">${i + 1}</b><div><b>${t}</b><p>${d}</p></div></div>`).join('')}
    </div>
    <div class="sheet-foot"><button type="button" class="btn block ghost" data-act="rk-guia-x">Entendido</button></div>
  </div>`;

// Aviso discreto de logro nuevo (encima de la barra inferior).
export const logroPopHTML = (l) => `<div class="lg-pop" role="status"><span class="lg-ico">${TROFEO}</span><div><span class="rk-lab">Logro desbloqueado</span><b>${esc(l.n)}</b></div>
  <button type="button" class="btn small" data-act="cp-logro" data-v="${l.id}">Compartir</button><button type="button" class="iconbtn" data-act="lg-x" aria-label="Cerrar">×</button></div>`;
