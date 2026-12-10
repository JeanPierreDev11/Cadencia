// node scripts/prueba-rangos.mjs — rangos, simetría y logros.
import assert from 'node:assert/strict';
import { calcularRango, rangoDe, RANGOS, e1rm } from '../src/utils/strengthRanking.js';
import { evaluarLogros, nuevosLogros, contarPR } from '../src/utils/achievements.js';

let n = 0;
const t = (nombre, fn) => { fn(); n++; console.log('ok', nombre); };
const w = (fecha, ejercicios) => ({ id: fecha, fecha, tipo: 'gym', ejercicios });
const ej = (nombre, kg, reps, extra = {}) => ({ n: nombre, carga: 'total', series: [{ kg, reps }], ...extra });

t('rangos por nota', () => {
  assert.equal(RANGOS[rangoDe(0)].id, 'hierro');
  assert.equal(RANGOS[rangoDe(44)].id, 'plata');
  assert.equal(RANGOS[rangoDe(45)].id, 'oro');
  assert.equal(RANGOS[rangoDe(100)].id, 'apex');
});

t('sin peso corporal no hay rango', () => assert.equal(calcularRango([], {}), null));

t('press banca 1×peso corporal → pecho Oro (hombre), más nota en mujer', () => {
  const ws = [w('2026-11-01', [ej('Press banca', 80 / (1 + 1 / 30), 1)])];
  const h = calcularRango(ws, { pesoKg: 80, sexo: 'hombre' }), m = calcularRango(ws, { pesoKg: 80, sexo: 'mujer' });
  const pH = h.grupos.find((g) => g.id === 'pecho'), pM = m.grupos.find((g) => g.id === 'pecho');
  assert.equal(pH.score, 56); assert.equal(pH.rango.id, 'oro');
  assert.ok(pM.score > pH.score);
  assert.equal(h.debil.id, 'espalda'); // el primero con 0
  assert.equal(h.simetria, 0); // un solo grupo de seis: nada simétrico
  assert.equal(pH.meta.reps, 5); assert.ok(pH.meta.kg > 0);
});

t('dominadas con peso corporal cuentan (calistenia)', () => {
  const r = calcularRango([w('2026-11-01', [ej('Dominadas', 0, 10)])], { pesoKg: 70 });
  const e = r.grupos.find((g) => g.id === 'espalda');
  assert.equal(e.score, Math.round(100 * e1rm(70 * 0.9, 10) / 70 / 1.7));
});

t('mismos kg en los 6 grupos: simetría entre 0 y 100', () => {
  const kg = 60, ws = [w('2026-11-01', ['Press banca', 'Remo con barra', 'Press militar', 'Curl con barra', 'Sentadilla con barra', 'Peso muerto convencional'].map((x) => ej(x, kg, 5)))];
  const r = calcularRango(ws, { pesoKg: 80 });
  assert.ok(r.simetria < 100 && r.simetria > 0); // mismos kg, distinta exigencia por grupo
  assert.equal(r.grupos.length, 6);
});

t('récords: solo cuentan al mejorar un ejercicio ya hecho', () => {
  const ws = [w('2026-11-01', [ej('Press banca', 60, 5)]), w('2026-11-05', [ej('Press banca', 62.5, 5), ej('Sentadilla con barra', 80, 5)]), w('2026-11-09', [ej('Press banca', 60, 5)])];
  assert.equal(contarPR(ws), 1);
});

t('logros: evaluación, lo guardado no se pierde y novedades', () => {
  const ws = [w('2026-11-01', [ej('Press banca', 100, 10, { series: Array(6).fill({ kg: 100, reps: 10 }) })])];
  const a = evaluarLogros([], {}), b = evaluarLogros(ws, { racha: 1 });
  const ok = (l) => l.filter((x) => x.ok).map((x) => x.id);
  assert.deepEqual(ok(b), ['primer', 'ses5t']);
  assert.deepEqual(nuevosLogros(a, b).map((x) => x.id), ['primer', 'ses5t']);
  assert.ok(evaluarLogros([], { ya: { pr1: '2026-11-01' } }).find((l) => l.id === 'pr1').ok);
  assert.equal(b.find((l) => l.id === 'ent10').pct, 10);
});

console.log(`\n${n} pruebas OK`);
