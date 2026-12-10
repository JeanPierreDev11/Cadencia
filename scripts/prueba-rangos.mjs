// node scripts/prueba-rangos.mjs — rangos, divisiones, simetría y logros.
import assert from 'node:assert/strict';
import { calcularRango, rangoDe, nivelDe, RANGOS, coloresRango, grupoDeMusculo, TECHO } from '../src/utils/strengthRanking.js';
import { evaluarLogros, nuevosLogros, contarPR } from '../src/utils/achievements.js';

let n = 0;
const t = (nombre, fn) => { fn(); n++; console.log('ok', nombre); };
const HOY = '2026-12-10';
const w = (fecha, ejercicios) => ({ id: fecha, fecha, tipo: 'gym', ejercicios });
const ej = (nombre, kg, reps, extra = {}) => ({ n: nombre, carga: 'total', series: [{ kg, reps }], ...extra });
const uno = (kg) => kg / (1 + 1 / 30); // serie de 1 rep cuyo 1RM estimado es `kg`
const grupo = (R, id) => R.grupos.find((g) => g.id === id);
const rango = (ws, perfil = { pesoKg: 80, sexo: 'hombre' }) => calcularRango(ws, perfil, undefined, HOY);

t('rangos y divisiones por nota', () => {
  assert.equal(RANGOS[rangoDe(44.9)].id, 'plata');
  assert.equal(nivelDe(45).nombre, 'Oro III');
  assert.equal(nivelDe(52).nombre, 'Oro II');
  assert.equal(nivelDe(59).nombre, 'Oro I');
  assert.equal(nivelDe(59).sig, 'Platino III');
  assert.equal(nivelDe(87).sig, 'Cadencia Apex');
  assert.equal(nivelDe(95).nombre, 'Cadencia Apex');
  assert.equal(nivelDe(47.5).pct, 50);
  assert.equal(nivelDe(49.5).rp, 10); // al 90 % de la división faltan 10 RP
});

t('press banca, hombre de 80 kg: 65 Plata · 95 Oro · 130 Platino · 155 Diamante · 180 Apex', () => {
  for (const [kg, r] of [[65, 'plata'], [95, 'oro'], [130, 'platino'], [155, 'diamante'], [180, 'apex'], [60, 'bronce']]) {
    assert.equal(grupo(rango([w(HOY, [ej('Press banca', uno(kg), 1)])]), 'pecho').rango.id, r, `${kg} kg`);
  }
});

t('escalado alométrico: con más peso corporal hace falta más, pero menos que en proporción', () => {
  const ws = [w(HOY, [ej('Press banca', uno(100), 1)])];
  const a = grupo(rango(ws, { pesoKg: 80 }), 'pecho').score, b = grupo(rango(ws, { pesoKg: 100 }), 'pecho').score;
  assert.ok(b < a);
  assert.ok(grupo(rango([w(HOY, [ej('Press banca', uno(100 * Math.pow(100 / 80, 0.67)), 1)])], { pesoKg: 100 }), 'pecho').rango.id === 'oro');
});

t('mujer: misma nota con menos kilos', () => {
  const ws = [w(HOY, [ej('Press banca', uno(60), 1)])];
  assert.ok(grupo(rango(ws, { pesoKg: 80, sexo: 'mujer' }), 'pecho').score > grupo(rango(ws), 'pecho').score);
});

t('máquinas y aislamiento no pasan del techo (no llegan a Diamante)', () => {
  const R = rango([w(HOY, [ej('Press de pecho en máquina', 400, 5), ej('Extensión de cuádriceps', 300, 10)])]);
  assert.ok(grupo(R, 'cuadriceps').score <= TECHO);
  const m = grupo(R, 'pecho'); if (m.mejor) assert.ok(m.score <= TECHO);
});

t('mancuernas: carga total = 2 × peso por mancuerna y la meta se da por mancuerna', () => {
  const R = rango([w(HOY, [{ n: 'Press con mancuernas', carga: 'por_lado', series: [{ kg: 30, reps: 8 }] }])]);
  const p = grupo(R, 'pecho');
  assert.equal(p.mejor.mancuerna, true);
  assert.equal(p.meta.mancuerna, true);
  assert.ok(p.meta.kg < 60); // por mancuerna, no el total
});

t('dominadas con lastre cuentan el cuerpo entero', () => {
  const sin = grupo(rango([w(HOY, [ej('Dominadas', 0, 8)])]), 'espalda'), con = grupo(rango([w(HOY, [ej('Dominadas', 25, 5)])]), 'espalda');
  assert.ok(con.score > sin.score);
  assert.equal(con.rango.id, 'oro'); // +25 kg × 5 a 80 kg
});

t('últimos 60 días con suelo del 85 % del récord', () => {
  const viejo = [w('2026-06-01', [ej('Press banca', uno(130), 1)])];
  const R = grupo(rango(viejo), 'pecho');
  assert.equal(R.score, Math.round(0.85 * 60 * 10) / 10); // récord de Platino de hace meses: queda al 85 %
  const reciente = grupo(rango([...viejo, w(HOY, [ej('Press banca', uno(130), 1)])]), 'pecho');
  assert.equal(reciente.rango.id, 'platino');
});

t('simetría, punto débil y colores del maniquí', () => {
  const R = rango([w(HOY, [ej('Press banca', uno(100), 1)])]);
  assert.equal(R.simetria, null); // con menos de 4 grupos entrenados no hay simetría
  assert.equal(R.debil.id, 'pecho');
  assert.equal(grupo(R, 'espalda').sinDatos, true);
  assert.equal(R.rango.id, 'oro'); // los grupos sin datos no cuentan como 0
  const c = coloresRango(R);
  assert.equal(c.ch[0], '#F2C116'); // Oro
  assert.equal(c.la, undefined); // sin datos: piel del maniquí
  assert.equal(c._base[0], '#22242A');
  assert.equal(grupoDeMusculo(R, 'gl').id, 'femoral');
});

t('global: media ponderada de los 4 mejores grupos entrenados', () => {
  const R = rango([w(HOY, [ej('Press banca', uno(130), 1), ej('Remo con barra', uno(84), 1), ej('Press militar', uno(59), 1), ej('Curl con barra', uno(48), 1), ej('Sentadilla con barra', uno(54), 1)])]);
  assert.equal(R.global, Math.round(((60 * 4 + 45 * 3 + 45 * 2 + 45) / 10) * 10) / 10); // la sentadilla floja (Bronce) no entra
  assert.ok(R.simetria > 0);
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
});

console.log(`\n${n} pruebas OK`);
