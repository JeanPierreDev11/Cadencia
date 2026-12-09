// node scripts/prueba-avisos.mjs — frecuencia del aviso de Ko-fi (js/avisos.js)
import assert from 'node:assert/strict';
import { debeKofi, nuevoCiclo, ENTRENOS, APERTURAS } from '../js/avisos.js';
for (let i = 0; i < 2000; i++) {
  const c = nuevoCiclo();
  assert.ok(c.entMeta >= ENTRENOS[0] && c.entMeta <= ENTRENOS[1] && c.apeMeta >= APERTURAS[0] && c.apeMeta <= APERTURAS[1]);
}
assert.deepEqual([nuevoCiclo(() => 0).entMeta, nuevoCiclo(() => 0.9999).entMeta], [2, 5]);   // extremos incluidos
assert.deepEqual([nuevoCiclo(() => 0).apeMeta, nuevoCiclo(() => 0.9999).apeMeta], [6, 10]);
const c = { ent: 0, entMeta: 3, ape: 0, apeMeta: 7 };
assert.equal(debeKofi(c), false);
assert.equal(debeKofi({ ...c, ent: 3 }), true);   // meta de entrenos
assert.equal(debeKofi({ ...c, ape: 7 }), true);   // meta de entradas
assert.equal(debeKofi({ ...c, ent: 2, ape: 6 }), false);
console.log('avisos OK');
