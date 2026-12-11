// Prueba de la clasificación y el cara a cara de Amigos: node scripts/prueba-amigos.mjs
import assert from 'node:assert/strict';
const { ordenar, duelo, puntosLiga, nombreRango, nuevoCodigo, CODIGO_OK, enlaceInvitacion } = await import('../js/amigos.js');

const p = (displayName, o) => ({ displayName, globalRank: '', globalDivision: '', rpProgress: 0, weeklyWorkouts: 0, currentStreak: 0, weeklyVolumeKg: 0, muscleRanks: {}, ...o });
const ana = p('Ana', { globalRank: 'oro', globalDivision: 'III', rpProgress: 10, weeklyWorkouts: 3, currentStreak: 1, weeklyVolumeKg: null });
const bea = p('Bea', { globalRank: 'plata', globalDivision: 'I', rpProgress: 90, weeklyWorkouts: 3, currentStreak: 4, weeklyVolumeKg: 9000 });
const cris = p('Cris', { globalRank: 'oro', globalDivision: 'II', rpProgress: 0, weeklyWorkouts: 5, weeklyVolumeKg: 12000 });
const nadie = p('Dani');

assert.deepEqual(ordenar([ana, bea, cris, nadie], 'rango').map((x) => x.displayName), ['Cris', 'Ana', 'Bea', 'Dani']);
assert.deepEqual(ordenar([ana, bea, cris, nadie], 'constancia').map((x) => x.displayName), ['Cris', 'Bea', 'Ana', 'Dani']);
assert.deepEqual(ordenar([ana, bea, cris, nadie], 'volumen').map((x) => x.displayName), ['Cris', 'Bea', 'Dani', 'Ana']); // oculto al final
assert.ok(puntosLiga(p('A', { globalRank: 'apex' })) > puntosLiga(p('D', { globalRank: 'diamante', globalDivision: 'I', rpProgress: 99 })));
assert.equal(nombreRango(cris), 'Oro II');
assert.equal(nombreRango(nadie), 'Sin datos');

const D = duelo({ muscleRanks: { pecho: { r: 'oro', d: 'I', s: 55 }, brazos: { r: 'plata', d: 'II', s: 35 } } }, { muscleRanks: { pecho: { r: 'oro', d: 'III', s: 46 }, espalda: { r: 'bronce', d: 'I', s: 25 } } });
assert.equal(D.grupos.length, 6);
assert.deepEqual([D.a, D.b], [2, 1]);
assert.equal(D.grupos.find((g) => g.id === 'hombros').gana, '');
// Código del enlace de invitación: aleatorio, 24 caracteres alfanuméricos, distinto cada vez, y va en el enlace.
const c1 = nuevoCodigo(), c2 = nuevoCodigo();
assert.ok(CODIGO_OK.test(c1) && c1.length === 24 && c1 !== c2);
assert.equal(enlaceInvitacion('u1', c1), `https://cadenciafit.app/?addFriend=u1&code=${c1}`);
assert.equal(enlaceInvitacion('u1', null), 'https://cadenciafit.app/?addFriend=u1');
console.log('prueba-amigos: OK');
