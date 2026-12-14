// Catálogo de ejercicios: cero sin animación, ids antiguos intactos, buscador con sinónimos y entrenos guardados que siguen cargando.
// Uso: node scripts/prueba-catalogo.mjs   (compara con la versión 2.41 del repositorio: commit c345da1)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import * as E from '../js/entreno.js';
import { IMGDB, EXTRA, RENOMBRES, VIEJOS } from '../js/ejercicios.js';
import FR from '../src/i18n/exercises_fr.js';
import { calcularRango } from '../src/utils/strengthRanking.js';

const RAIZ = new URL('../', import.meta.url), json = (f) => JSON.parse(readFileSync(new URL(f, RAIZ), 'utf8'));
const visibles = E.todosEjercicios();
const it = (t, f) => { f(); console.log('ok', t); };

it(`${visibles.length} ejercicios visibles, todos con su WebP en disco`, () => {
  const sin = visibles.filter((x) => !E.imgDb(x) || [180, 360].some((r) => !existsSync(new URL(`public${E.imgDb(x, r)}`, RAIZ))));
  assert.deepEqual(sin.map((x) => x.n), []);
});
it('el 100 % de las animaciones del catálogo se usa', () => {
  const usados = new Set(visibles.map((x) => IMGDB[E.idEj(x)]));
  assert.deepEqual(json('herramientas/exercisedb/catalogo.json').filter((e) => !usados.has(e.id)).map((e) => `${e.id} ${e.name}`), []);
});
it('los que no tienen animación están en pendientes y no se ven, pero se siguen encontrando', () => {
  const pen = json('herramientas/exercisedb/ejercicios-pendientes.json').map((x) => x.nombre), ver = new Set(visibles.map(E.idEj));
  assert.ok(pen.length > 100);
  for (const n of pen) { assert.ok(!ver.has(n), n); assert.equal(E.canon(n), n); }
});
it('nombres: únicos, sin restos técnicos y con francés y sinónimos', () => {
  assert.equal(new Set(visibles.map((x) => E.normTxt(x.n))).size, visibles.length);
  assert.deepEqual(visibles.filter((x) => /variante|versi[oó]n \d|\bspider curl|sit-?up|agarre cerrado|banda elástica/i.test(x.n)).map((x) => x.n), []);
  assert.deepEqual(visibles.filter((x) => !FR[x.n] || !Array.isArray(x.aliases)).map((x) => x.n), []);
});

// Todo nombre que se pudo guardar con la 2.41 lleva al mismo ejercicio, con la misma clave de perfil, la misma forma de cargar y su animación.
const antes = await import('data:text/javascript;base64,' + execFileSync('git', ['show', 'c345da1:js/ejercicios-db.js'], { cwd: RAIZ, maxBuffer: 1e8 }).toString('base64'));
const guardados = [...new Set([...E.BIBLIOTECA.map((x) => x.n), ...EXTRA.map((x) => x[0]), ...antes.DBX.map((x) => x[0]), ...Object.keys(antes.VIEJOS)])];
it(`${guardados.length} nombres de la 2.41 siguen enlazados (clave, animación)`, () => {
  const clave = (n) => E.normTxt(n).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  for (const n of guardados) {
    const x = E.ejercicio(n); assert.ok(x, `se perdió «${n}»`);
    assert.equal(E.claveEj(n), clave(antes.VIEJOS[n] || n), `cambia la clave de «${n}»`);
    if (antes.IMGDB[n]) assert.ok(E.imgDb(x), `«${n}» pierde su animación`);
  }
  for (const [v, n] of Object.entries(RENOMBRES)) { assert.equal(E.canon(v), n); assert.equal(E.canon(n), n); assert.equal(E.claveEj(v), E.claveEj(n)); assert.equal(E.cargaDefecto(v), E.cargaDefecto(n)); assert.equal(E.puedeUnilateral(v), E.puedeUnilateral(n)); }
  for (const n of Object.keys(VIEJOS)) assert.ok(E.ejercicio(n));
});
it('entreno antiguo: última vez, Rango y músculos iguales con el nombre viejo y el nuevo', () => {
  const [v, n] = Object.entries(RENOMBRES).find(([k]) => E.ejercicio(k).m === 'pecho' && E.ejercicio(k).eq === 'mancuernas');
  const w = (nom) => [{ id: '1', tipo: 'gym', fecha: '2026-12-10', min: 50, ejercicios: [{ n: nom, series: [{ kg: 30, reps: 8 }] }, { n: 'Press de suelo con cadenas', series: [{ kg: 60, reps: 5 }] }] }];
  assert.deepEqual(E.lastSets(w(v), n), E.lastSets(w(n), v)); assert.ok(E.lastSets(w(v), n));
  const r = (nom) => JSON.stringify(calcularRango(w(nom), { pesoKg: 80, sexo: 'hombre' }, undefined, '2026-12-14'));
  assert.equal(r(v), r(n)); assert.deepEqual(E.seriesPorMusculo(w(v)[0]), E.seriesPorMusculo(w(n)[0]));
});
it('alternativas: ni el propio ejercicio con su nombre viejo ni pendientes', () => {
  const v = Object.keys(RENOMBRES)[0], l = E.alternativas({ n: v }, [], null, true);
  assert.ok(l.length && !l.includes(E.canon(v))); assert.ok(l.every((n) => E.imgDb(E.ejercicio(n))));
});
it('buscador: nombres en español y sinónimos de España y Latinoamérica', () => {
  const casos = { 'press de banca': 'Press banca', lagartijas: 'Flexiones', 'push ups': 'Flexiones', estocada: 'Zancadas', desplante: 'Zancadas', 'estocada búlgara': 'Sentadilla búlgara', 'polea al pecho': 'Jalón al pecho', 'lat pulldown': 'Jalón al pecho', 'barra fija': 'Dominadas', 'pull up': 'Dominadas', rompecráneos: 'Press francés', despegue: 'Peso muerto convencional', deadlift: 'Peso muerto convencional', jaca: 'Hack squat', 'sillón de cuádriceps': 'Extensión de cuádriceps', camilla: 'Curl femoral tumbado', pantorrillas: 'Elevación de gemelos de pie', caminadora: 'Caminadora / Cinta de correr', trotadora: 'Caminadora / Cinta de correr', mariposa: 'Contractora (pec deck)', 'vuelos laterales': 'Elevaciones laterales', 'banco scott': 'Curl predicador', 'empuje de cadera': 'Hip thrust', 'jalón a la cara': 'Face pull', 'saltar la cuerda': 'Salto a la comba', escaladores: 'Mountain climbers', dips: 'Fondos en paralelas', 'remo vertical': 'Remo al mentón', 'pesa rusa': 'Swing con kettlebell', 'press banca agarre cerrado': 'Press banca agarre estrecho' };
  for (const [q, n] of Object.entries(casos)) {
    const r = E.buscarEjercicios(visibles, q).map((x) => x.n), i = r.indexOf(n);
    assert.ok(i >= 0 && i < 12, `«${q}» → ${i < 0 ? 'no sale' : 'puesto ' + (i + 1)} «${n}» (${r.slice(0, 3)})`);
  }
  for (const x of visibles) assert.ok(E.buscarEjercicios(visibles, x.n)[0].n === x.n, `«${x.n}» no sale el primero con su propio nombre`);
  for (const [v, n] of Object.entries(RENOMBRES)) assert.ok(E.buscarEjercicios(visibles, v).some((x) => x.n === n), `el nombre antiguo «${v}» ya no encuentra «${n}»`);
});
it('rutinas generadas: solo ejercicios con animación', () => {
  const base = { dias: [1, 2, 4, 5], split: 'auto', exp: 'meses', minutos: 60, tipos: ['fuerza'] };
  let n = 0;
  for (const eq of [null, ['corporal'], ['corporal', 'banda'], ['mancuernas', 'corporal'], ['kettlebell'], Object.keys(E.EQUIPOS)]) for (const exp of ['nuevo', 'anios']) for (const kind of ['musculo', 'perder']) {
    const r = E.proponerRutina({ ...base, exp, equipo: eq }, [kind]);
    for (const s of Object.values(r.sesiones)) for (const e of s.ej || []) { n++; assert.ok(E.imgDb(E.ejercicio(e.n)), e.n); }
  }
  assert.ok(n > 100, `solo ${n} ejercicios`);
});
console.log('Catálogo correcto.');
