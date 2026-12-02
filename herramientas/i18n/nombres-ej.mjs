// Lista de todos los nombres de ejercicio (catálogo + alias antiguos) → herramientas/i18n/nombres-ej.json
import { writeFileSync } from 'node:fs';
import * as E from '../../js/entreno.js';
import { IMGDB, VIEJOS } from '../../js/ejercicios.js';
const s = new Set([...E.todosEjercicios().map((x) => x.n), ...Object.keys(IMGDB), ...Object.keys(VIEJOS || {})]);
writeFileSync(new URL('./nombres-ej.json', import.meta.url), JSON.stringify([...s].sort((a, b) => a.localeCompare(b, 'es'))));
console.log(s.size);
