// node scripts/prueba-alimentos.mjs — comprueba la fusión USDA + Open Food Facts de functions/alimentos.js (sin red).
// Con --red además hace una búsqueda real (DEMO_KEY o USDA_API_KEY del entorno).
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const A = createRequire(import.meta.url)('../functions/alimentos.js');

assert.equal(A.aIngles('Pechuga de pollo'), 'chicken breast');
assert.equal(A.aIngles('arroz blanco'), 'rice white');
assert.equal(A.aIngles('blanc de poulet'), 'chicken breast');
assert.equal(A.deIngles('Chicken, breast, meat only, raw', 'es'), 'Pollo, pechuga, solo carne, crudo');
assert.ok(A.similitud('Arroz blanco', 'arroz BLANCO') === 1);
assert.ok(A.similitud('Pechuga de pollo en lonchas', 'pechuga pollo') < 0.75);

const usda = (fdcId, description, dataType, [k, p, c, f], extra = {}) => ({ fdcId, description, dataType, ...extra,
  foodNutrients: [[1008, k], [1003, p], [1005, c], [1004, f]].filter(([, v]) => v != null).map(([nutrientId, value]) => ({ nutrientId, value })) });
const off = (code, product_name_es, brands, [k, p, c, f], countries = ['en:spain']) => ({ code, product_name_es, brands, countries_tags: countries,
  nutriments: { 'energy-kcal_100g': k, proteins_100g: p, carbohydrates_100g: c, fat_100g: f } });

// Genérico: USDA gana y el «Arroz blanco» de OFF desaparece; el SR Legacy repetido también.
const g = A.fusionar({ q: 'arroz blanco', lang: 'es',
  usdaGen: [usda(1, 'Rice, white, long-grain, raw', 'SR Legacy', [365, 7.1, 80, 0.7]), usda(2, 'Rice, white, long-grain, raw', 'Foundation', [360, 7, 79, 0.6])],
  off: [off('111', 'Arroz blanco', 'Hacendado', [350, 7, 78, 1]), off('222', 'Arroz con leche', 'Hacendado', [120, 3, 20, 3]), off('333', 'Arroz inflado', 'X', [380, null, 80, 2])] });
assert.equal(g.marca, false);
assert.deepEqual(g.items.map((x) => x.id), ['u:2', 'o:222']);
assert.equal(g.items[0].nombre, 'Arroz, blanco, grano largo, crudo');
for (const x of g.items) assert.deepEqual(Object.keys(x), ['id', 'source', 'nombre', 'marca', 'porcion_gramos', 'calorias_100g', 'proteina_100g', 'carbohidratos_100g', 'grasas_100g', 'imagen_url', 'completitud_score']);

// Con marca: OFF primero, sin incompletos ni variantes repetidas; los países ES/FR delante.
const m = A.fusionar({ q: 'yogur danone', lang: 'es',
  usdaGen: [usda(3, 'Yogurt, plain, whole milk', 'SR Legacy', [61, 3.5, 4.7, 3.3])],
  off: [{ ...off('9', null, 'Danone', [60, 3.6, 4.6, 3.1], ['en:united-states']), product_name: 'Yogur natural' }, off('7', 'Yogur natural', 'Danone', [59, 3.5, 4.5, 3.2]), off('8', 'Yogur griego', 'Danone', [null, 3, 4, 10])] });
assert.equal(m.marca, true);
assert.deepEqual(m.items.map((x) => x.id), ['o:7', 'u:3']);
assert.equal(A.tieneMarca('leche', [{ brands: 'Hacendado' }]), false);
assert.equal(A.tieneMarca('leche hacendado', []), true);

// Pechuga de pollo: cruda y cocinada se quedan las dos (cruda primero); lo procesado y el duplicado de la misma preparación, fuera/abajo.
const pp = A.fusionar({ q: 'pechuga de pollo', lang: 'es', usdaGen: [
  usda(10, 'Chicken, breast, deli, sliced', 'SR Legacy', [100, 20, 2, 1]),
  usda(11, 'Chicken, broilers or fryers, breast, meat only, cooked, roasted', 'SR Legacy', [165, 31, 0, 3.6]),
  usda(12, 'Chicken, broilers or fryers, breast, meat only, raw', 'SR Legacy', [120, 22.5, 0, 2.6]),
  usda(13, 'Chicken, broiler or fryers, breast, meat only, raw', 'Foundation', [118, 22, 0, 2.5]),
] });
assert.equal(pp.offPrimero, false);
assert.deepEqual(pp.items.map((x) => x.id), ['u:13', 'u:11', 'u:10']);
// USDA sin el alimento exacto («salmorejo» no se traduce): OFF arriba aunque no haya marca.
const sm = A.fusionar({ q: 'salmorejo', lang: 'es', usdaGen: [usda(20, 'Soup, tomato, canned', 'SR Legacy', [30, 1, 6, 0.3])], off: [off('5', 'Salmorejo', 'Alvalle', [90, 1.5, 6, 6.5])] });
assert.equal(sm.offPrimero, true);
assert.deepEqual(sm.items.map((x) => x.id), ['o:5', 'u:20']);

console.log('prueba-alimentos: OK');

if (process.argv.includes('--red')) {
  const clave = process.env.USDA_API_KEY || 'DEMO_KEY';
  for (const q of ['pechuga de pollo', 'yogur hacendado']) {
    const r = await A.buscarTexto(q, 'es', clave);
    console.log(`\n${q} (marca=${r.marca}):`); r.items.slice(0, 8).forEach((x) => console.log(` ${x.source} ${x.nombre} · ${x.marca || '-'} · ${x.calorias_100g} kcal`));
  }
  console.log('\nEAN 8480000160195:', JSON.stringify(await A.buscarCodigo('8480000160195', 'es', clave)).slice(0, 300));
}
