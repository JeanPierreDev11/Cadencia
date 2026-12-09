// node scripts/prueba-avisos.mjs — reglas de frecuencia del aviso de Ko-fi (js/avisos.js)
import assert from 'node:assert/strict';
import { debeKofi } from '../js/avisos.js';
const D = 864e5, alta = 1;
assert.equal(debeKofi({}, { ahora: 10 * D, alta, entrenos: 0 }), true);                    // ≥ 5 días de alta
assert.equal(debeKofi({}, { ahora: 3 * D, alta, entrenos: 0 }), false);                    // poca recurrencia
assert.equal(debeKofi({}, { ahora: 3 * D, alta, entrenos: 3 }), true);                     // ≥ 3 entrenos
assert.equal(debeKofi({ lastAnyModalShownAt: 13 * D }, { ahora: 14 * D, alta, entrenos: 9 }), false); // 48 h global («Tu opinión» también cuenta)
assert.equal(debeKofi({ lastKofiPromptAt: 10 * D }, { ahora: 20 * D, alta, entrenos: 9 }), false);    // < 21 días
assert.equal(debeKofi({ lastKofiPromptAt: 10 * D }, { ahora: 31 * D, alta, entrenos: 9 }), true);
assert.equal(debeKofi({ lastKofiPromptAt: 1 * D, kofiClickedAt: 1 * D }, { ahora: 30 * D, alta, entrenos: 9 }), false); // pulsó: 60 días
assert.equal(debeKofi({ lastKofiPromptAt: 1 * D, kofiClickedAt: 1 * D }, { ahora: 62 * D, alta, entrenos: 9 }), true);
assert.equal(debeKofi({}, { ahora: 99 * D, alta: 0, entrenos: 9 }), false);                // sin fecha de alta: nada
console.log('avisos OK');
