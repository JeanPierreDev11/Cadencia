// node scripts/prueba-estadisticas.mjs — comprueba functions/estadisticas.js (cálculo, embed y CSV).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../functions/estadisticas.js');

const ahora = new Date('2026-12-08T20:00:00Z');
const usuarios = [
  { uid: 'aaaaaaaaXXXX', perfil: { sexo: 'hombre', lang: 'fr', creado: '2026-12-08T09:00:00Z' }, authCreado: '2026-01-01' },
  { uid: 'bbbbbbbbYYYY', perfil: { sexo: 'mujer', lastActiveAt: '2026-12-05' }, authCreado: '2026-12-03T10:00:00Z' },
  { uid: 'ccccccccZZZZ', perfil: null, authCreado: '2025-12-08T20:00:00Z', authActivo: '2026-10-01' },
];
const entrenos = [
  { uid: 'aaaaaaaaXXXX', fecha: '2026-12-07', ejercicios: [{ n: 'Press banca' }, { n: 'Sentadilla' }] },
  { uid: 'aaaaaaaaXXXX', fecha: '2026-11-01', ejercicios: [{ n: 'press banca' }] },
  { uid: 'bbbbbbbbYYYY', fecha: '2026-12-06', ejercicios: [{ n: 'Peso muerto, "convencional"' }] },
];
const s = S.calcular(usuarios, entrenos, { ahora, plan: () => 'beta' });
assert.equal(s.total, 3);
assert.equal(s.nuevosHoy, 1);
assert.equal(s.nuevos7, 2);
assert.equal(s.activos7, 2);
assert.deepEqual(s.sexo, { hombre: 1, mujer: 1, otro: 1 });
assert.equal(s.entrenosTotales, 3);
assert.equal(s.mediaEntrenosActivo, 1);
assert.equal(s.topEjercicios[0].n, 2);
const c = S.csv(s.filas).split('\r\n');
assert.equal(c[0], '\uFEFF' + S.COLUMNAS.join(','));
assert.equal(c[1], 'aaaaaaaa,2026-12-08,0,hombre,2,2026-12-07,fr,beta');
assert.equal(c[3], 'cccccccc,2025-12-08,365,otro,0,,es,beta');
assert.ok(!JSON.stringify(S.mensaje(s, { ahora })).includes('XXXX'));
console.log('estadisticas OK');
