// Aviso de apoyo en Ko-fi. Sale cada 2-5 entrenos completados o cada 6-10 entradas a la app (cifras al azar, nuevas tras cada aviso),
// lo que llegue antes. Nunca en el mismo entreno que «Tu opinión» (entreno-ui.js) ni encima de otra hoja.
// Contadores en este móvil (`cadencia-avisos`); la fecha del último aviso y del clic se copian al perfil (`avisos`).
import { APOYO_URL } from './config.js';
const K = 'cadencia-avisos';
export const ENTRENOS = [2, 5], APERTURAS = [6, 10]; // editar aquí

const azar = ([a, b], rnd = Math.random) => a + Math.floor(rnd() * (b - a + 1));
export const nuevoCiclo = (rnd) => ({ ent: 0, entMeta: azar(ENTRENOS, rnd), ape: 0, apeMeta: azar(APERTURAS, rnd) });
// Puro: ¿se ha llegado a alguna de las dos metas?
export const debeKofi = (c) => c.ent >= c.entMeta || c.ape >= c.apeMeta;

function leer() {
  let f = {};
  try { f = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { /* vacío */ }
  const c = f.ciclo;
  if (!c || !(c.entMeta >= ENTRENOS[0] && c.entMeta <= ENTRENOS[1]) || !(c.apeMeta >= APERTURAS[0] && c.apeMeta <= APERTURAS[1])) f.ciclo = nuevoCiclo();
  return f;
}
function guardar(f) { try { localStorage.setItem(K, JSON.stringify(f)); } catch (e) { /* sin almacenamiento */ } }

// Suma un entreno completado ('ent') o una entrada a la app ('ape').
export function contar(campo) { const f = leer(); f.ciclo[campo] = (f.ciclo[campo] || 0) + 1; guardar(f); }

export function marcar(st, api, cambios) {
  const f = { ...leer(), ...cambios };
  guardar(f);
  if (st.profile && st.user) {
    const avisos = { lastKofiPromptAt: f.lastKofiPromptAt || 0, kofiClickedAt: f.kofiClickedAt || 0 };
    st.profile.avisos = avisos; api.saveProfile(st.user.uid, { avisos }).catch(() => { /* queda en este móvil */ });
  }
}
// Si toca Ko-fi lo da por mostrado (empieza un ciclo nuevo) y devuelve true.
export function tocaKofi(st, api) {
  if (!String(APOYO_URL || '').trim() || !debeKofi(leer().ciclo)) return false;
  marcar(st, api, { ciclo: nuevoCiclo(), lastKofiPromptAt: Date.now() });
  return true;
}

export function kofiHTML(url, icono) {
  return `<div class="sheet-back" data-act="av-luego"></div>
    <div class="sheet short paywall aviso-sheet" role="dialog" aria-modal="true" aria-label="¿Te está gustando Cadencia?">
      <div class="sheet-grab"></div>
      <div class="sheet-list pw">
        <span class="aviso-ic" aria-hidden="true">${icono}</span>
        <h3>¿Te está gustando Cadencia?</h3>
        <p>¿Te está gustando? ¡Apóyanos para poder conseguir crecer y alcanzar nuestros objetivos!</p>
        <a class="btn block" data-act="av-kofi" href="${url}" target="_blank" rel="noopener noreferrer">Apoyar en Ko-fi ☕</a>
        <button type="button" class="btn ghost block" data-act="av-luego">Quizás más tarde</button>
      </div>
    </div>`;
}
