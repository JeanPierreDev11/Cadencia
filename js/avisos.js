// Aviso periódico no intrusivo de apoyo en Ko-fi (cada 21 días, 60 si ya pulsó). El cuestionario de opinión post-entreno («Tu opinión») vive en entreno-ui.js.
// Fechas en ms. Se guardan en localStorage (`cadencia-avisos`) y en el perfil (`avisos`); al leer se queda la más reciente de cada una.
import { APOYO_URL } from './config.js';
const K = 'cadencia-avisos', DIA = 864e5;
export const CLAVES = ['lastKofiPromptAt', 'kofiClickedAt', 'lastAnyModalShownAt'];

export function leer(perfil) {
  let local = {};
  try { local = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { /* vacío */ }
  const remoto = (perfil && perfil.avisos) || {}, f = {};
  CLAVES.forEach((k) => { const v = Math.max(+local[k] || 0, +remoto[k] || 0); if (v) f[k] = v; });
  return f;
}
export function marcar(st, api, cambios) {
  const f = { ...leer(st.profile), ...cambios };
  try { localStorage.setItem(K, JSON.stringify(f)); } catch (e) { /* sin almacenamiento */ }
  if (st.profile && st.user) { st.profile.avisos = f; api.saveProfile(st.user.uid, { avisos: f }).catch(() => { /* queda en este móvil */ }); }
}

// Puro: ¿toca Ko-fi? `alta` = ms del registro; `entrenos` = nº de entrenos guardados.
export function debeKofi(f, { ahora, alta, entrenos }) {
  if (!alta || ahora - (f.lastAnyModalShownAt || 0) < 2 * DIA) return false; // anti-spam global: 48 h entre avisos
  const recurrente = entrenos >= 3 || ahora - alta >= 5 * DIA;
  return recurrente && (!f.lastKofiPromptAt || ahora - f.lastKofiPromptAt >= 21 * DIA) && (!f.kofiClickedAt || ahora - f.kofiClickedAt >= 60 * DIA);
}
// Si toca Ko-fi lo da por mostrado y devuelve true.
export function tocaKofi(st, api) {
  if (!st.profile || !String(APOYO_URL || '').trim()) return false;
  const ahora = Date.now(), alta = Date.parse(st.profile.createdAt || st.profile.fechaInicio || '') || 0;
  if (!debeKofi(leer(st.profile), { ahora, alta, entrenos: st.workouts.length })) return false;
  marcar(st, api, { lastKofiPromptAt: ahora, lastAnyModalShownAt: ahora });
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
