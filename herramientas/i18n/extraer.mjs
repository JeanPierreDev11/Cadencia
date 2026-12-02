// Extrae los textos visibles en español de js/*.js (literales y plantillas) para el diccionario francés.
// Uso: node herramientas/i18n/extraer.mjs > /tmp/textos.json   (cada `${…}` pasa a «*»; las etiquetas HTML separan trozos)
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { parseAst } = createRequire(import.meta.url)('rollup/parseAst');
const FUERA = new Set(['ejercicios-db.js', 'ejercicios.js', 'br.js', 'config.js']);
const ents = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&middot;': '·', '&times;': '×', '&rarr;': '→', '&hellip;': '…' };
export const normTexto = (s) => s.replace(/&[a-z#0-9]+;/g, (e) => ents[e] ?? e).replace(/\s+/g, ' ').trim();
const visible = (s) => /\p{L}{2}/u.test(s) && (/[A-ZÁÉÍÓÚÑ¿¡]/.test(s) || /\s/.test(s) || /[áéíóúñü]/.test(s)) && !/^[\w.-]+\.(js|css|png|webp|glb|json|svg)$/.test(s) && !/^(https?:|\/|#|data-|--)/.test(s) && !/[{};]\s*$/.test(s) && (!/^[a-z0-9_-]+(\s[a-z0-9_-]+)*$/.test(s.replace(/\*/g, '')) || (!/[_-]/.test(s) && /(^|\s)(de|sin|con|el|la|los|las|por|para|en|que|del|al|un|una|y|o|tu|tus|a)(\s|$)/.test(s))) && !/^[a-z]+[A-Z0-9]\w*$/.test(s) && !/^[a-z_]+:/.test(s) && s.length < 1500 && !/^[A-Z0-9_]+$/.test(s) && !/^\[/.test(s) && !/^[\w*]+\/[\w*]/.test(s) && !/(^|\s)[a-z]+=\*/.test(s);
const ATRS = (raw) => [...raw.matchAll(/(?:placeholder|aria-label|title|alt)="([^"]*)"/g)].map((m) => m[1].replace(/\u0001/g, '*'));
const trozos = (raw) => [...ATRS(raw).map(normTexto).filter(visible), ...raw.split(/<[^>]*>|\u0001(?=\u0001)/).flatMap((t) => t.split(/\n\s*\n/)).map(normTexto).map((t) => t.replace(/\u0001/g, '*').replace(/^[\s·,:|*]+(?=\p{L}|¿|¡)/u, (m) => m.includes('*') ? m.trimStart() : '').trim()).filter((t) => t && visible(t))];
const out = new Map();
const dir = new URL('../../js/', import.meta.url);
const NOMBRES_EJ = new Set(JSON.parse(readFileSync(new URL('./nombres-ej.json', import.meta.url), 'utf8')));
const archivos = [...readdirSync(dir).filter((f) => f.endsWith('.js') && !FUERA.has(f)).map((f) => new URL(f, dir)), new URL('../../functions/index.js', import.meta.url)];
for (const url of archivos) {
  const f = url.pathname.split('/').pop(), srv = f === 'index.js';
  const src = readFileSync(url, 'utf8');
  const ast = parseAst(src, { allowReturnOutsideFunction: true });
  const add = (raw) => { if (srv && raw.length > 220) return; for (const t of trozos(raw)) { if (NOMBRES_EJ.has(t)) continue; const o = out.get(t) || { n: 0, f: new Set() }; o.n++; o.f.add(f); out.set(t, o); } };
  const walk = (n, padre) => {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'ImportDeclaration' || n.type === 'ExportAllDeclaration') return;
    if (n.type === 'Literal' && typeof n.value === 'string' && !(padre && padre.type === 'Property' && padre.key === n)) add(n.value);
    if (n.type === 'TemplateLiteral') add(n.quasis.map((q) => q.value.cooked ?? q.value.raw).join('\u0001'));
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach((x) => walk(x, n)); else if (v && typeof v === 'object' && k !== 'loc') walk(v, n); }
  };
  walk(ast);
}
console.log(JSON.stringify([...out].map(([t, o]) => ({ t, n: o.n, f: [...o.f].join(',') })).sort((a, b) => a.f.localeCompare(b.f) || b.n - a.n), null, 0));
