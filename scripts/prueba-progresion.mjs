// node scripts/prueba-progresion.mjs — doble progresión: rango por defecto, consejo tras cada serie y sugerencia para la próxima sesión.
import assert from 'node:assert/strict';
import * as E from '../js/entreno.js';

const R = (n, o) => { const r = E.rangoReps(n, o); return r && [r.lo, r.hi, r.desde]; };
assert.deepEqual(R('Press de pecho en máquina', ''), [6, 12, 6], 'compuesto sin rango');
assert.deepEqual(R('Curl con barra', ''), [8, 15, 8], 'aislamiento sin rango');
assert.deepEqual(R('Press de pecho en máquina', '10-15'), [6, 15, 10], 'rango puesto por la app: mínimo realista');
assert.deepEqual(R('Press de pecho en máquina', '10-12'), [6, 12, 10]);
assert.deepEqual(R('Press de pecho en máquina', '12-20'), [12, 20, 12], 'rango del usuario: manda');
assert.deepEqual(R('Press banca', '5-8'), [5, 8, 5]);
assert.deepEqual(R('Remo con mancuerna', '10 por brazo'), [6, 10, 10], 'un solo número');
assert.equal(R('Plancha', ''), null);
assert.equal(R('Paseo del granjero', '40 m'), null);

const rg = { lo: 6, hi: 12 }, q = (reps, kg = 95) => ({ kg, reps });
const c = (reps, rir, antes, ultima) => E.consejoCarga({ kg: 95, reps, rir }, rg, antes, ultima);
assert.equal(c(9, NaN, null, null), 'manten');
assert.equal(c(10, NaN, q(9), null), 'progreso');
assert.equal(c(10, 0, q(10), null), 'manten');
assert.equal(c(9, 0, q(12), q(8)), 'progreso', 'mejora la última sesión');
assert.equal(c(12, NaN), 'sube');
assert.equal(c(12, 1), 'sube');
assert.equal(c(13, 0), 'repite');
assert.equal(c(5, NaN), 'baja');
assert.equal(c(5, 1, q(8)), 'baja');
assert.equal(c(5, 2), 'manten', 'con margen no hay sobrecarga');
assert.equal(c(5, 0, q(5)), 'manten', 'iguala la serie anterior con el mismo peso');
assert.equal(c(5, 0, q(5, 90)), 'baja', 'la anterior era con otro peso');

const sg = (prev, obj = '8-12', n = 'Press banca', paso) => E.sugerirSerie(prev, E.rangoReps(n, obj), paso);
assert.deepEqual(sg(q(9)), { kg: 95, reps: 10 });
assert.deepEqual(sg(q(12)), { kg: 97.5, reps: 8 });
assert.deepEqual(sg({ ...q(12), rir: 0 }), { kg: 95, reps: 12 });
assert.deepEqual(sg(q(12, 20), '8-12', 'Press banca', E.pasoCarga('Press banca', 'por_lado')), { kg: 21.25, reps: 8 });
assert.equal(E.pasoCarga('Press con mancuernas', 'por_lado'), 2.5);
assert.equal(sg(null), null);
console.log('progresión: todo bien');
