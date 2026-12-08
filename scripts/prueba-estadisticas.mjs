// node scripts/prueba-estadisticas.mjs — comprueba functions/estadisticas.js (cálculo, embed y CSV).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../functions/estadisticas.js');

const ahora = new Date('2026-12-08T20:00:00Z');
const usuarios = [
  { uid: 'aaaaaaaaXXXX', perfil: { sexo: 'hombre', lang: 'fr', creado: '2026-12-08T09:00:00Z', nombre: 'Ana', apellidos: 'Pérez', fechaNac: '1990-12-09', pesoKg: 70, objetivos: ['perder', 'musculo'] }, authCreado: '2026-01-01', email: 'a@x.es' },
  { uid: 'bbbbbbbbYYYY', perfil: { sexo: 'mujer', lastActiveAt: '2026-12-05', edad: 41 }, authCreado: '2026-12-03T10:00:00Z' },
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

// /stats con columnas a elegir
assert.deepEqual(S.leerCampos('Sexo, AGE, correo, Última actividad, peso, xx').campos, ['sexo', 'edad', 'email', 'ultima_actividad', 'peso']);
assert.deepEqual(S.leerCampos('').campos, ['nombre', 'sexo', 'edad', 'entrenos', 'registro', 'ultima_actividad']);
let r = S.informeStats(s, { campos: 'nombre, edad, email, objetivo, xx', ordenar_por: 'edad' }, { ahora });
assert.equal(r.csv, null);
assert.match(r.contenido, /Usuarios: \*\*3\*\*/);
assert.match(r.contenido, /Campos ignorados: `xx`/);
const filasTabla = r.contenido.split('```text\n')[1].split('\n');
assert.match(filasTabla[0], /^nombre\s+edad\s+email\s+objetivo$/);
assert.match(filasTabla[2], /^\s+41/); // orden por edad: 41 antes que 35 (cumple mañana)
assert.match(filasTabla[3], /^Ana Pérez\s+35\s+a@x\.es\s+perder\+musculo$/);
r = S.informeStats(s, { campos: 'sexo,entrenos', filtro_sexo: 'mujer', formato: 'csv' }, { ahora });
assert.match(r.contenido, /Usuarios: \*\*1\*\* de 3/);
assert.equal(r.csv, '﻿sexo,entrenos\r\nmujer,1\r\n');
const muchos = { ...s, filas: Array.from({ length: 200 }, () => s.filas[0]) };
r = S.informeStats(muchos, {}, { ahora });
assert.ok(r.csv && r.contenido.length < 1900); // tabla demasiado larga → CSV
console.log('estadisticas OK');
