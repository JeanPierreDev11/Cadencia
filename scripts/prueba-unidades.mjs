// node scripts/prueba-unidades.mjs — stepper por ingrediente (src/utils/unidades.js) y cuadre de unidades de la IA (functions/alimentos.js).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { unidadDe, unidades, conCantidad, escalar, paso } from '../src/utils/unidades.js';
const { cuadrarUnidades } = createRequire(import.meta.url)('../functions/alimentos.js');

const pan = { n: 'Pan', g: 30, k: 79, p: 0.1, c: 12.3, f: 1.1, un: 'rebanada', gu: 30 }, u = unidadDe(pan);
const dos = paso(pan, u, 1);
assert.deepEqual([dos.g, dos.k, dos.c, unidades(dos, u)], [60, 158, 24.6, 2]);
// Bajar a ½ y volver no pierde decimales; ½ es el mínimo.
const media = paso(pan, u, -1);
assert.deepEqual([media.g, unidades(media, u)], [15, 0.5]);
assert.equal(paso(media, u, -1), null);
const vuelta = paso(media, u, 1);
assert.deepEqual([vuelta.g, vuelta.k, vuelta.p], [30, 79, 0.1]);
assert.equal(escalar(escalar(pan, 1 / 3), 3).k, 79);
// Gramos a mano (45 g = 1,5 rebanadas): el siguiente toque va a la unidad entera.
const man = conCantidad(pan, 45);
assert.deepEqual([unidades(man, u), paso(man, u, 1).g, paso(man, u, -1).g], [1.5, 60, 30]);

// De dónde sale la unidad: ración escrita (escaneos antiguos), tabla, gramos; a mano, raciones.
assert.deepEqual(unidadDe({ g: 60, ud: '2 rebanadas' }), { un: 'rebanada', gu: 30 });
assert.deepEqual(unidadDe({ g: 330, ud: '1 lata' }), { un: 'lata', gu: 330 });
assert.deepEqual(unidadDe({ g: 110 }, { u: { n: 'huevo', g: 55 } }), { un: 'unidad', gu: 55 });
const arroz = { g: 154, k: 200 }, ug = unidadDe(arroz);
assert.deepEqual([ug.un, paso(arroz, ug, 1).g, paso(arroz, ug, -1).g, paso({ g: 10, k: 1 }, ug, -1), paso({ g: 5000, k: 1 }, ug, 1)], ['g', 160, 150, null, null]);
const menu = { k: 650 }, ur = unidadDe(menu), m2 = paso(menu, ur, 1);
assert.deepEqual([ur.un, m2.k, m2.q, m2.g, paso(m2, ur, -1).k], ['ración', 1300, 2, undefined, 650]);

// Servidor: el total es cantidad × gramosPorUnidad; lo incoherente se queda en gramos.
const c = cuadrarUnidades([{ gramos: 30, cantidad: 2, unidad: 'rebanada', gramosPorUnidad: 30 }, { gramos: 150, cantidad: 150, unidad: 'g', gramosPorUnidad: 1 }, { gramos: 80, cantidad: 0, unidad: 'loncha', gramosPorUnidad: 20 }]);
assert.deepEqual(c.map((x) => [x.gramos, x.unidad, x.cantidad, x.gramosPorUnidad]), [[60, 'rebanada', 2, 30], [150, 'g', 150, 1], [80, 'g', 80, 1]]);
// Ingredientes rotos de la IA: los nulos fuera; sin gramos, 100 g.
assert.deepEqual(cuadrarUnidades([null, { nombre: 'x', unidad: '' }]).map((x) => [x.gramos, x.unidad, x.cantidad]), [[100, 'g', 100]]);
console.log('prueba-unidades: OK');
