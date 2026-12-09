// Avisos periódicos no intrusivos: «Actualiza tu perfil de entreno» (cada 14 días) y apoyo en Ko-fi (cada 21 días, 60 si ya pulsó).
// Fechas en ms. Se guardan en localStorage (`cadencia-avisos`) y en el perfil (`avisos`); al leer se queda la más reciente de cada una.
const K = 'cadencia-avisos', DIA = 864e5;
export const CLAVES = ['lastSurveyPromptAt', 'lastSurveyCompletedAt', 'lastKofiPromptAt', 'kofiClickedAt', 'lastAnyModalShownAt'];

export function leer(perfil) {
  let local = {};
  try { local = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { /* vacío */ }
  const remoto = (perfil && perfil.avisos) || {}, f = {};
  CLAVES.forEach((k) => { const v = Math.max(+local[k] || 0, +remoto[k] || 0); if (v) f[k] = v; });
  return f;
}
export function guardarLocal(f) { try { localStorage.setItem(K, JSON.stringify(f)); } catch (e) { /* sin almacenamiento */ } }

// Puro: qué aviso toca ahora ('checkin' | 'kofi' | null). `alta` = ms del registro; `entrenos` = nº de entrenos guardados.
export function cual(f, { ahora, alta, entrenos }) {
  if (!alta || ahora - (f.lastAnyModalShownAt || 0) < 2 * DIA) return null; // anti-spam global: 48 h entre cualquiera de los dos
  if (ahora - Math.max(alta, f.lastSurveyPromptAt || 0, f.lastSurveyCompletedAt || 0) >= 14 * DIA) return 'checkin';
  const recurrente = entrenos >= 3 || ahora - alta >= 5 * DIA;
  if (recurrente && (!f.lastKofiPromptAt || ahora - f.lastKofiPromptAt >= 21 * DIA) && (!f.kofiClickedAt || ahora - f.kofiClickedAt >= 60 * DIA)) return 'kofi';
  return null;
}

export function checkinHTML() {
  return `<div class="sheet-back" data-act="av-igual"></div>
    <div class="sheet short paywall aviso-sheet" role="dialog" aria-modal="true" aria-label="Actualiza tu perfil de entreno">
      <div class="sheet-grab"></div>
      <div class="sheet-list pw">
        <h3>Actualiza tu perfil de entreno</h3>
        <p>¿Ha cambiado tu peso, objetivo o días de entreno? Mantenerlo al día mejora tus cálculos.</p>
        <button type="button" class="btn block" data-act="av-revisar">Revisar cuestionario</button>
        <button type="button" class="btn ghost block" data-act="av-igual">Todo sigue igual (recordar en 14 días)</button>
      </div>
    </div>`;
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
