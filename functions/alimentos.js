'use strict';
// Buscador unificado de alimentos (searchUnifiedFoods de index.js): USDA FoodData Central + Open Food Facts en un solo esquema.
// Lógica pura (normalizar, fusionar, deduplicar) + las dos consultas HTTP. Prueba: node scripts/prueba-alimentos.mjs
// Prioridad: código de barras → OFF (respaldo USDA Branded); consulta genérica → USDA Foundation/SR Legacy gana y se quitan
// los duplicados genéricos de OFF; consulta con marca → OFF primero (solo fichas completas, sin variantes repetidas).

const USDA_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const OFF_URL = 'https://world.openfoodfacts.org';
const UA = 'Cadencia/1.0 (https://cadenciafit.app)'; // OFF pide identificar la app; sin datos personales
const MAX = 30;

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
const VACIAS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'sin', 'y', 'en', 'al', 'a', 'du', 'des', 'le', 'les', 'et', 'au', 'aux', 'avec', 'sans', 'd', 'l', 'of', 'and', 'with', 'or', 'in']);
const tokens = (s) => norm(s).split(' ').filter((t) => t && !VACIAS.has(t));
// Similitud de Jaccard entre los tokens de dos nombres (0..1).
function similitud(a, b) {
  const A = new Set(tokens(a)), B = new Set(tokens(b));
  if (!A.size || !B.size) return 0;
  let n = 0; A.forEach((t) => { if (B.has(t)) n += 1; });
  return n / (A.size + B.size - n);
}

// [es, fr, en]: traduce la consulta a inglés para USDA y, al revés, las palabras de la descripción de USDA al idioma de la app.
// shortcut: diccionario palabra a palabra de ~110 términos; si las búsquedas genéricas fallan a menudo, ampliarlo o traducir con IA.
const DICC = [
  ['pechuga de pollo', 'blanc de poulet', 'chicken breast'], ['pollo', 'poulet', 'chicken'], ['pechuga', 'blanc', 'breast'], ['muslo', 'cuisse', 'thigh'], ['pavo', 'dinde', 'turkey'], ['ternera', 'boeuf', 'beef'],
  ['vaca', 'vache', 'beef'], ['cerdo', 'porc', 'pork'], ['cordero', 'agneau', 'lamb'], ['jamon', 'jambon', 'ham'], ['tocino', 'lard', 'bacon'],
  ['salmon', 'saumon', 'salmon'], ['atun', 'thon', 'tuna'], ['merluza', 'merlu', 'hake'], ['bacalao', 'cabillaud', 'cod'], ['gamba', 'crevette', 'shrimp'],
  ['gambas', 'crevettes', 'shrimp'], ['sardina', 'sardine', 'sardine'], ['huevo', 'oeuf', 'egg'], ['huevos', 'oeufs', 'egg'], ['clara', 'blanc d oeuf', 'egg white'],
  ['yema', 'jaune', 'yolk'], ['leche', 'lait', 'milk'], ['yogur', 'yaourt', 'yogurt'], ['queso', 'fromage', 'cheese'], ['mantequilla', 'beurre', 'butter'],
  ['nata', 'creme', 'cream'], ['arroz', 'riz', 'rice'], ['pasta', 'pates', 'pasta'], ['macarrones', 'macaroni', 'macaroni'], ['espaguetis', 'spaghetti', 'spaghetti'],
  ['pan', 'pain', 'bread'], ['avena', 'avoine', 'oats'], ['harina', 'farine', 'flour'], ['patata', 'pomme de terre', 'potato'], ['patatas', 'pommes de terre', 'potato'],
  ['boniato', 'patate douce', 'sweet potato'], ['lenteja', 'lentille', 'lentils'], ['lentejas', 'lentilles', 'lentils'], ['garbanzo', 'pois chiche', 'chickpeas'], ['garbanzos', 'pois chiches', 'chickpeas'],
  ['alubia', 'haricot', 'beans'], ['alubias', 'haricots', 'beans'], ['judias', 'haricots verts', 'green beans'], ['guisante', 'petit pois', 'peas'], ['soja', 'soja', 'soy'],
  ['tofu', 'tofu', 'tofu'], ['platano', 'banane', 'banana'], ['manzana', 'pomme', 'apple'], ['naranja', 'orange', 'orange'], ['pera', 'poire', 'pear'],
  ['fresa', 'fraise', 'strawberry'], ['fresas', 'fraises', 'strawberries'], ['uva', 'raisin', 'grapes'], ['pina', 'ananas', 'pineapple'], ['melocoton', 'peche', 'peach'],
  ['sandia', 'pasteque', 'watermelon'], ['melon', 'melon', 'melon'], ['kiwi', 'kiwi', 'kiwi'], ['limon', 'citron', 'lemon'], ['aguacate', 'avocat', 'avocado'],
  ['tomate', 'tomate', 'tomato'], ['lechuga', 'laitue', 'lettuce'], ['cebolla', 'oignon', 'onion'], ['ajo', 'ail', 'garlic'], ['zanahoria', 'carotte', 'carrot'],
  ['pimiento', 'poivron', 'pepper'], ['pepino', 'concombre', 'cucumber'], ['calabacin', 'courgette', 'zucchini'], ['berenjena', 'aubergine', 'eggplant'], ['brocoli', 'brocoli', 'broccoli'],
  ['espinaca', 'epinard', 'spinach'], ['espinacas', 'epinards', 'spinach'], ['champinon', 'champignon', 'mushroom'], ['champinones', 'champignons', 'mushrooms'], ['coliflor', 'chou fleur', 'cauliflower'],
  ['maiz', 'mais', 'corn'], ['nuez', 'noix', 'walnuts'], ['nueces', 'noix', 'walnuts'], ['almendra', 'amande', 'almonds'], ['almendras', 'amandes', 'almonds'],
  ['cacahuete', 'cacahuete', 'peanuts'], ['cacahuetes', 'cacahuetes', 'peanuts'], ['aceite', 'huile', 'oil'], ['oliva', 'olive', 'olive'], ['azucar', 'sucre', 'sugar'],
  ['miel', 'miel', 'honey'], ['chocolate', 'chocolat', 'chocolate'], ['zumo', 'jus', 'juice'], ['cafe', 'cafe', 'coffee'], ['te', 'the', 'tea'],
  ['carne', 'viande', 'meat'], ['pescado', 'poisson', 'fish'], ['blanco', 'blanc', 'white'], ['integral', 'complet', 'whole wheat'], ['entero', 'entier', 'whole'],
  ['desnatada', 'ecreme', 'nonfat'], ['desnatado', 'ecreme', 'nonfat'], ['semidesnatada', 'demi ecreme', 'reduced fat'], ['crudo', 'cru', 'raw'], ['cruda', 'crue', 'raw'],
  ['cocido', 'cuit', 'cooked'], ['cocida', 'cuite', 'cooked'], ['hervido', 'bouilli', 'boiled'], ['asado', 'roti', 'roasted'], ['frito', 'frit', 'fried'],
  ['plancha', 'grille', 'grilled'], ['horno', 'four', 'baked'], ['congelado', 'surgele', 'frozen'], ['fresco', 'frais', 'fresh'], ['seco', 'sec', 'dried'],
  ['conserva', 'conserve', 'canned'], ['piel', 'peau', 'skin'], ['grasa', 'gras', 'fat'], ['magro', 'maigre', 'lean'], ['picada', 'hachee', 'ground'],
  ['carne picada', 'viande hachee', 'ground beef'], ['solo carne', 'viande seule', 'meat only'], ['grano largo', 'grain long', 'long grain'],
];
const A_INGLES = new Map(), DE_INGLES = { es: new Map(), fr: new Map() };
DICC.forEach(([es, fr, en]) => {
  A_INGLES.set(tokens(es).join(' '), en); A_INGLES.set(tokens(fr).join(' '), en);
  if (!DE_INGLES.es.has(en)) DE_INGLES.es.set(en, es);
  if (!DE_INGLES.fr.has(en)) DE_INGLES.fr.set(en, fr);
});
// «pechuga de pollo» → «breast chicken»: USDA busca por palabras, el orden da igual. Lo desconocido (marcas, inglés) se deja tal cual.
function aIngles(q) {
  const ws = tokens(q), out = [];
  for (let i = 0; i < ws.length; i += 1) {
    const dos = ws[i + 1] && A_INGLES.get(`${ws[i]} ${ws[i + 1]}`);
    if (dos) { out.push(dos); i += 1; } else out.push(A_INGLES.get(ws[i]) || ws[i]);
  }
  return out.join(' ');
}
// «Chicken, broiler, breast, meat only, raw» → «Pollo, broiler, pechuga, solo carne, crudo» (lo que no está en el diccionario queda en inglés).
function deIngles(desc, lang) {
  const M = DE_INGLES[lang === 'fr' ? 'fr' : 'es'];
  const tr = (parte) => { const k = norm(parte); return M.get(k) || k.split(' ').map((w) => M.get(w) || w).join(' '); };
  const s = String(desc || '').split(',').map((p) => tr(p.trim())).filter(Boolean).join(', ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const MARCAS = ['hacendado', 'mercadona', 'carrefour', 'danone', 'dia', 'lidl', 'aldi', 'alcampo', 'auchan', 'eroski', 'consum', 'leclerc', 'intermarche', 'monoprix', 'casino', 'nestle', 'pascual', 'puleva', 'central lechera', 'kaiku', 'el pozo', 'campofrio', 'bimbo', 'nocilla', 'kelloggs', 'coca cola', 'pepsi', 'milbona', 'president', 'bonne maman', 'lactalis', 'yoplait', 'activia', 'alpro', 'oikos', 'heura', 'gallo', 'barilla', 'buitoni', 'herta', 'fleury michon', 'myprotein', 'prozis'].map(norm);
// La consulta nombra una marca: de la lista o de las marcas que devuelve OFF para esa misma búsqueda.
function tieneMarca(q, offCrudos) {
  const nq = ` ${norm(q)} `;
  if (MARCAS.some((m) => nq.includes(` ${m} `))) return true;
  const qs = new Set(tokens(q));
  return (offCrudos || []).some((p) => String(p.brands || '').split(',').some((b) => { const t = tokens(b); return t.length && t.every((x) => qs.has(x)); }));
}

const n1 = (x) => Math.round(x * 10) / 10;
const val = (x) => { if (x == null || x === '') return null; const v = Number(x); return Number.isFinite(v) && v >= 0 ? v : null; };
const completitud = (r) => Math.round(([r.calorias_100g, r.proteina_100g, r.carbohidratos_100g, r.grasas_100g].filter((x) => x != null).length / 4) * 100) / 100;
const completo = (r) => r.completitud_score === 1 && r.calorias_100g <= 950 && r.nombre;

// Esquema único que recibe el frontend.
function fila(o) {
  const r = { id: o.id, source: o.source, nombre: String(o.nombre || '').trim().slice(0, 80), marca: String(o.marca || '').trim().slice(0, 40) || null,
    porcion_gramos: o.porcion > 0 && o.porcion < 1000 ? Math.round(o.porcion) : null,
    calorias_100g: o.k == null ? null : Math.round(o.k), proteina_100g: o.p == null ? null : n1(o.p),
    carbohidratos_100g: o.c == null ? null : n1(o.c), grasas_100g: o.f == null ? null : n1(o.f), imagen_url: o.img || null };
  r.completitud_score = completitud(r);
  return r;
}

const NUT = { k: [1008, 2047, 2048], kj: [1062], p: [1003], c: [1005], f: [1004] }; // ids de nutrientes de FoodData Central
function deUSDA(food, lang) {
  const ns = food.foodNutrients || [], de = (ids) => { for (const id of ids) { const n = ns.find((x) => x.nutrientId === id); if (n && val(n.value) != null) return val(n.value); } return null; };
  let k = de(NUT.k); if (k == null) { const kj = de(NUT.kj); if (kj != null) k = kj / 4.184; }
  const branded = food.dataType === 'Branded', unidad = String(food.servingSizeUnit || '').toLowerCase();
  return Object.assign(fila({ id: `u:${food.fdcId}`, source: 'usda', nombre: branded ? food.description : deIngles(food.description, lang),
    marca: branded ? food.brandName || food.brandOwner : null, porcion: ['g', 'grm', 'ml', 'mlt'].includes(unidad) ? val(food.servingSize) : null,
    k, p: de(NUT.p), c: de(NUT.c), f: de(NUT.f) }), { _tipo: food.dataType, _gtin: String(food.gtinUpc || '').replace(/^0+/, '') });
}
function deOFF(p, lang) {
  const nu = p.nutriments || {};
  let k = val(nu['energy-kcal_100g']); if (k == null) { const kj = val(nu.energy_100g); if (kj != null) k = kj / 4.184; }
  const g = (x) => { const v = val(x); return v != null && v <= 100 ? v : null; };
  const nombre = (lang === 'fr' ? p.product_name_fr : p.product_name_es) || p.product_name || p.product_name_es || p.product_name_fr;
  const paises = p.countries_tags || [];
  return Object.assign(fila({ id: `o:${p.code}`, source: 'off', nombre, marca: String(p.brands || '').split(',')[0], porcion: val(p.serving_quantity),
    k, p: g(nu.proteins_100g), c: g(nu.carbohydrates_100g), f: g(nu.fat_100g), img: p.image_front_small_url || p.image_small_url }),
    { _local: paises.includes('en:spain') || paises.includes('en:france') });
}

// Quita de `lista` lo que se parece (> 75 %) a algo ya aceptado o a `contra`. Compara nombre y nombre + marca.
function sinDuplicados(lista, contra = []) {
  const vistos = [...contra], out = [];
  lista.forEach((r) => {
    const n = r.nombre, nm = r.marca ? `${n} ${r.marca}` : n;
    if (vistos.some((v) => similitud(n, v) > 0.75 || similitud(nm, v) > 0.75)) return;
    vistos.push(nm); out.push(r);
  });
  return out;
}
const limpio = (r) => { const { _tipo, _gtin, _local, ...x } = r; return x; };

// Fusión final de una búsqueda por texto. usdaGen = Foundation + SR Legacy, usdaBrand = Branded (respaldo), off = productos crudos de OFF.
function fusionar({ q, lang, usdaGen = [], usdaBrand = [], off = [] }) {
  const gen = sinDuplicados(usdaGen.map((f) => deUSDA(f, lang)).filter(completo).sort((a, b) => (a._tipo === 'Foundation' ? 0 : 1) - (b._tipo === 'Foundation' ? 0 : 1)));
  const offF = off.map((p) => deOFF(p, lang)).filter(completo).sort((a, b) => (b._local - a._local) || (b.imagen_url ? 1 : 0) - (a.imagen_url ? 1 : 0));
  const brand = usdaBrand.map((f) => deUSDA(f, lang)).filter(completo);
  const marca = tieneMarca(q, off);
  let out;
  if (marca) {
    const offU = sinDuplicados(offF);
    out = [...offU, ...sinDuplicados(brand, offU.map((r) => `${r.nombre} ${r.marca || ''}`)), ...gen];
  } else {
    // Genérico: USDA gana. Fuera de OFF lo que es «el mismo alimento» que una ficha de USDA o que la propia consulta (p. ej. «Arroz blanco · Hacendado»).
    const contra = [...gen.map((r) => r.nombre), q];
    const offSin = offF.filter((r) => !contra.some((v) => similitud(r.nombre, v) > 0.75));
    out = [...gen, ...sinDuplicados(offSin), ...sinDuplicados(brand, offSin.map((r) => r.nombre))];
  }
  return { items: out.slice(0, MAX).map(limpio), marca };
}

async function pedir(url, opts = {}, ms = 9000) {
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { ...opts, signal: ctrl.signal, headers: { 'User-Agent': UA, ...(opts.headers || {}) } });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}
const usdaBuscar = async (query, tipos, clave, n = 25) => ((await pedir(`${USDA_URL}?api_key=${encodeURIComponent(clave)}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, dataType: tipos, pageSize: n }),
})) || {}).foods || [];
const CAMPOS_OFF = 'code,product_name,product_name_es,product_name_fr,brands,nutriments,serving_quantity,countries_tags,image_front_small_url,image_small_url';
// Texto libre: la API v2 de búsqueda no hace búsqueda de texto, así que va con search.pl (misma base de datos); ES/FR se priorizan al ordenar.
const offBuscar = async (q) => ((await pedir(`${OFF_URL}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=40&sort_by=unique_scans_n&fields=${CAMPOS_OFF}`)) || {}).products || [];
const offCodigo = async (code) => {
  for (const c of code.length === 12 ? [code, `0${code}`] : [code]) {
    const j = await pedir(`${OFF_URL}/api/v2/product/${c}.json?fields=${CAMPOS_OFF}`);
    if (j && j.product) return { ...j.product, code: j.product.code || c };
  }
  return null;
};

// Búsqueda por texto: USDA genérico y OFF en paralelo; USDA Branded solo si entre los dos hay poco. Un fallo de una fuente no tumba la otra.
async function buscarTexto(q, lang, clave) {
  const en = aIngles(q);
  const [g, o] = await Promise.allSettled([usdaBuscar(en, ['Foundation', 'SR Legacy'], clave), offBuscar(q)]);
  const usdaGen = g.status === 'fulfilled' ? g.value : [], off = o.status === 'fulfilled' ? o.value : [];
  let usdaBrand = [];
  if (usdaGen.length + off.length < 6) usdaBrand = await usdaBuscar(en, ['Branded'], clave, 15).catch(() => []);
  if (g.status === 'rejected' && o.status === 'rejected') throw new Error(`fuentes caídas: ${g.reason} / ${o.reason}`);
  return fusionar({ q, lang, usdaGen, usdaBrand, off });
}
// Código de barras: OFF primero; si no está (o le faltan datos), USDA Branded por GTIN. incompleto = OFF lo conoce pero sin kcal/macros.
async function buscarCodigo(code, lang, clave) {
  const p = await offCodigo(code).catch(() => undefined); // undefined = OFF caído
  if (p) { const r = deOFF(p, lang); if (completo(r)) return { items: [limpio(r)] }; }
  const sin0 = code.replace(/^0+/, '');
  const u = (await usdaBuscar(code, ['Branded'], clave, 5).catch(() => [])).map((f) => deUSDA(f, lang)).find((r) => r._gtin === sin0 && completo(r));
  if (u) return { items: [limpio(u)] };
  if (p === undefined) throw new Error('OFF no responde');
  return { items: [], incompleto: !!p };
}

module.exports = { norm, similitud, aIngles, deIngles, tieneMarca, deUSDA, deOFF, fusionar, buscarTexto, buscarCodigo };
