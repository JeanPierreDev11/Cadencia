// Genera src/i18n/frases_fr.js a partir de herramientas/i18n/frases-fr.json ({ «texto en español»: «texto en francés» }).
// «*» = trozo variable (número, nombre…), en el mismo orden en los dos idiomas. Uso: node herramientas/i18n/construir.mjs
// Con --faltan lista los textos de la app que aún no tienen traducción (vuelve a ejecutar extraer.mjs antes).
import { readFileSync, writeFileSync } from 'node:fs';
const dic = JSON.parse(readFileSync(new URL('./frases-fr.json', import.meta.url), 'utf8'));
const malos = Object.entries(dic).filter(([es, fr]) => (es.match(/\*/g) || []).length !== (fr.match(/\*/g) || []).length);
if (malos.length) { console.error('Número de «*» distinto:\n' + malos.map(([a, b]) => `  ${a}  →  ${b}`).join('\n')); process.exit(1); }
if (process.argv.includes('--faltan')) {
  const textos = JSON.parse(readFileSync('/tmp/textos.json', 'utf8'));
  console.log(textos.filter((x) => !(x.t in dic)).map((x) => `${x.f}\t${x.t}`).join('\n'));
} else {
  writeFileSync(new URL('../../src/i18n/frases_fr.js', import.meta.url), `// GENERADO por herramientas/i18n/construir.mjs desde frases-fr.json — no lo edites a mano.\nexport default ${JSON.stringify(dic)};\n`);
  console.log(Object.keys(dic).length, 'frases');
}
