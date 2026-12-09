// node scripts/prueba-avisos.mjs — reglas de frecuencia de js/avisos.js
import assert from 'node:assert/strict';
import { cual } from '../js/avisos.js';
const D = 864e5, alta = 1;
assert.equal(cual({}, { ahora: 10 * D, alta, entrenos: 0 }), 'kofi');                      // ≥ 5 días de alta
assert.equal(cual({}, { ahora: 3 * D, alta, entrenos: 0 }), null);                         // poca recurrencia
assert.equal(cual({}, { ahora: 3 * D, alta, entrenos: 3 }), 'kofi');                       // ≥ 3 entrenos
assert.equal(cual({}, { ahora: 15 * D, alta, entrenos: 0 }), 'checkin');                   // 14 días: el cuestionario va antes
assert.equal(cual({ lastAnyModalShownAt: 13 * D }, { ahora: 14 * D, alta, entrenos: 9 }), null); // 48 h global
assert.equal(cual({ lastSurveyPromptAt: 14 * D, lastAnyModalShownAt: 14 * D, lastKofiPromptAt: 10 * D }, { ahora: 20 * D, alta, entrenos: 9 }), null); // Ko-fi < 21 días
assert.equal(cual({ lastSurveyPromptAt: 14 * D, lastKofiPromptAt: 10 * D }, { ahora: 28 * D, alta, entrenos: 9 }), 'checkin');
assert.equal(cual({ lastSurveyPromptAt: 27 * D, lastKofiPromptAt: 1 * D, kofiClickedAt: 1 * D }, { ahora: 30 * D, alta, entrenos: 9 }), null); // pulsó: 60 días
assert.equal(cual({ lastSurveyPromptAt: 55 * D, lastKofiPromptAt: 1 * D, kofiClickedAt: 1 * D }, { ahora: 62 * D, alta, entrenos: 9 }), 'kofi');
assert.equal(cual({}, { ahora: 99 * D, alta: 0, entrenos: 9 }), null);                     // sin fecha de alta: nada
console.log('avisos OK');
