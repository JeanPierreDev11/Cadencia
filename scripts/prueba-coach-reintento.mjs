// Cuándo reintenta sola la app el análisis del Coach AI. Uso: node scripts/prueba-coach-reintento.mjs
import assert from 'node:assert/strict';
import { reintentarCoach as r } from '../js/coach.js';
assert.equal(r('functions/deadline-exceeded', 0, 657000), true); // 2026-12-14: iPhone bloqueado 11 min, análisis ya guardado
assert.equal(r('functions/deadline-exceeded', 1, 1000), false);
assert.equal(r('functions/aborted', 2, 60000), true);
assert.equal(r('functions/aborted', 2, 150000), false);
assert.equal(r('functions/internal', 3, 1000), false);
assert.equal(r('functions/resource-exhausted', 0, 0), false);
assert.equal(r(undefined, 0, 0), false);
console.log('OK: reintento del Coach AI');
