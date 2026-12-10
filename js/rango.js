// Rango, simetría y logros (Forma física → Rango): datos de la persona y HTML del panel, de la vitrina y del aviso de logro.
import { esc, nf, todayISO } from './util.js';
import { getExerciseName } from '../src/i18n/index.js';
import * as E from './entreno.js';
import { calcularRango } from '../src/utils/strengthRanking.js';
import { evaluarLogros, CATEGORIAS } from '../src/utils/achievements.js';

// Rango y logros con el historial y perfil actuales. kg = peso actual; rutina = la activa (para el objetivo semanal de la racha).
export function datosRango(ws, perfil, kg, rutina) {
  const p = perfil || {}, R = calcularRango(ws, { pesoKg: kg, sexo: p.sexo });
  const racha = E.calcularRachaSemanal(ws, E.metaSemanal(p, rutina), todayISO(), { rescatadas: p.rescuedWeeks }).mejorRacha;
  return { R, logros: evaluarLogros(ws, { rango: R, racha, ya: p.logros || {} }) };
}
// Logros conseguidos que aún no están guardados en el perfil (`logros` = { id: fecha }).
export const logrosPorGuardar = (logros, ya = {}) => logros.filter((l) => l.ok && !ya[l.id]);

// Emblema: escudo hexagonal del color del rango con tantas marcas como su nivel (Apex: estrella).
export function emblemaSVG(r, px = 56) {
  const i = ['hierro', 'bronce', 'plata', 'oro', 'platino', 'diamante', 'apex'].indexOf(r.id);
  const marcas = r.id === 'apex'
    ? '<path d="M32 20l3.5 7.2 7.9 1.1-5.7 5.6 1.4 7.9L32 38.1l-7.1 3.7 1.4-7.9-5.7-5.6 7.9-1.1z" fill="#000"/>'
    : Array.from({ length: i + 1 }, (_, k) => `<path d="M22 ${42 - k * 4}l10-5 10 5" fill="none" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/>`).join('');
  return `<svg class="rk-emb" width="${px}" height="${px}" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4l24 12v24L32 60 8 40V16z" fill="${r.color}"/><path d="M32 4l24 12v24L32 60 8 40V16z" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="2"/>${marcas}</svg>`;
}
const barra = (pct, color) => `<div class="rk-bar" role="presentation"><i style="width:${Math.max(0, Math.min(100, pct))}%;${color ? `background:${color}` : ''}"></i></div>`;
const TROFEO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>';

// Qué levantar para el siguiente rango de un grupo (HTML: las partes variables van en etiquetas para que el francés encaje la frase).
const kgTxt = (kg) => nf(kg, Number.isInteger(kg) ? 0 : 1);
function metaHTML(g) {
  if (!g.mejor) return 'Registra un ejercicio de este grupo para calcular su rango.';
  if (!g.siguiente.rango) return 'Rango máximo. ¡Mantenlo!';
  const m = g.meta, sig = `<b>${esc(g.siguiente.rango.n)}</b>`, ej = `<span>${esc(getExerciseName(g.mejor.ej))}</span>`;
  if (m.corporal && !m.kg) return m.alcanzable ? `Para ${sig}: ${ej}, <span>${m.reps}</span> repeticiones con tu peso.` : `Para ${sig}: ${ej} con lastre.`;
  return `Para ${sig}: ${ej}, <span>${m.corporal ? '+' : ''}${kgTxt(m.kg)} kg${m.porLado ? ' por lado' : ''}</span> × <span>${m.reps}</span>.`;
}
const mejorHTML = (g) => (g.mejor ? `<p class="small muted">Mejor serie: <span>${esc(getExerciseName(g.mejor.ej))}</span>, <span>${g.mejor.kg ? `${kgTxt(g.mejor.kg)} kg × ${g.mejor.reps}` : `${g.mejor.reps} reps`}</span>.</p>` : '');

// Panel completo. filtro = 'todos' | 'mejorar'.
export function rangoHTML({ R, logros }, filtro = 'todos') {
  if (!R) return `<section class="card rk-vacio"><h2>Tu rango</h2><p class="small muted">Registra tu peso corporal para calcular tu rango: la fuerza se mide en relación a tu peso.</p><button type="button" class="btn" data-act="p-sub" data-v="peso">Registrar peso</button></section>`;
  const sig = R.siguiente;
  const hero = `<section class="card rk-hero">
      <div class="rk-top">${emblemaSVG(R.rango, 72)}<div><span class="rk-lab">Tu rango actual</span><b class="rk-n" style="color:${R.rango.color}">${esc(R.rango.n)}</b><span class="small muted">Nota global <b class="num">${R.global}</b> / 100</span></div></div>
      ${barra(sig.pct, R.rango.color)}
      <p class="small muted">${sig.rango ? `${sig.faltan === 1 ? 'Te falta' : 'Te faltan'} <b>${sig.faltan}</b> ${sig.faltan === 1 ? 'punto' : 'puntos'} para <b>${esc(sig.rango.n)}</b>.` : 'Has llegado al rango más alto.'}</p>
      ${R.ok ? `<button type="button" class="btn block" data-act="cp-rango">Compartir rango</button>` : '<p class="small muted">Guarda un entreno de fuerza para empezar a subir de rango.</p>'}
    </section>`;
  const sim = `<section class="card rk-sim"><div class="rk-simfila"><div><span class="rk-lab">Simetría muscular</span><b class="rk-pct num">${R.simetria} %</b></div>
      ${R.debil ? `<p class="small">Punto débil: <b>${esc(R.debil.n)}</b>. Subirlo equilibra tu físico y tu nota.</p>` : ''}</div>${barra(R.simetria)}</section>`;
  const grupos = (filtro === 'mejorar' ? R.grupos.filter((g) => g.score < R.global || g === R.debil) : R.grupos).sort((a, b) => (filtro === 'mejorar' ? a.score - b.score : 0));
  const lista = `<section class="card rk-grupos"><h2>Por grupo muscular</h2>
      <div class="seg" role="group" aria-label="Filtrar grupos">${[['todos', 'Todos'], ['mejorar', 'Por mejorar']].map(([v, l]) => `<button type="button" data-act="rk-f" data-v="${v}" aria-pressed="${filtro === v}">${l}</button>`).join('')}</div>
      ${grupos.map((g) => `<details class="rk-g"><summary><span class="rk-gn">${esc(g.n)}</span><span class="rk-gr" style="color:${g.rango.color}">${esc(g.rango.n)}</span><b class="num">${g.score}</b></summary>
        ${barra(g.score, g.rango.color)}
        <p class="small muted">${metaHTML(g)}</p>${mejorHTML(g)}</details>`).join('')}
    </section>`;
  const hechos = logros.filter((l) => l.ok).length;
  const vitrina = `<section class="card rk-logros"><h2>Logros · ${hechos} / ${logros.length}</h2>
      ${CATEGORIAS.map((c) => `<h3 class="rk-cat">${c}</h3><div class="rk-lgrid">${logros.filter((l) => l.cat === c).map((l) => l.ok
        ? `<button type="button" class="rk-lg on" data-act="cp-logro" data-v="${l.id}" aria-label="${esc(`Compartir logro: ${l.n}`)}">${TROFEO}<b>${esc(l.n)}</b><span>Conseguido · compartir</span></button>`
        : `<div class="rk-lg"><span aria-hidden="true">${TROFEO}</span><b>${esc(l.n)}</b><span>${esc(l.d)}</span>${barra(l.pct)}</div>`).join('')}</div>`).join('')}
    </section>`;
  return hero + sim + lista + vitrina;
}

// Aviso discreto de logro nuevo (encima de la barra inferior).
export const logroPopHTML = (l) => `<div class="lg-pop" role="status"><span class="lg-ico">${TROFEO}</span><div><span class="rk-lab">Logro desbloqueado</span><b>${esc(l.n)}</b></div>
  <button type="button" class="btn small" data-act="cp-logro" data-v="${l.id}">Compartir</button><button type="button" class="iconbtn" data-act="lg-x" aria-label="Cerrar">×</button></div>`;
