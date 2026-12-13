// Cantidades de un ingrediente por su unidad natural (detalle de comida: «−  2 rebanadas  +»). Cálculo puro. Prueba: node scripts/prueba-unidades.mjs
// Item: g (gramos; sin g = apuntado a mano, se cuenta en raciones con q), un (unidad), gu (gramos por unidad), base (valores de partida).
export const UNIDADES = ['rebanada', 'loncha', 'unidad', 'ración', 'lata', 'vaso', 'taza', 'cucharada', 'cucharadita', 'puñado', 'filete', 'rodaja', 'onza', 'cacito', 'g'];
const RACION = ['porción', 'plato', 'bol', 'cuña', 'trozo', 'pizca', 'media', 'mitad', 'culín'];
const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
const MAX = 5000; // gramos: el mismo tope que la caja de gramos

// Unidades con nombre propio tal cual; el resto de la tabla (huevo, croqueta, plátano…) se cuenta como «unidad».
const normal = (n) => (UNIDADES.includes(n) ? n : RACION.includes(n) ? 'ración' : 'unidad');
const cant = (x) => x.g || x.q || 1;

/** { un, gu } de un item: lo que dijo la IA > su ración escrita («1 lata», escaneos antiguos) > la unidad de la tabla > gramos. */
export function unidadDe(x, food) {
  if (!x.g) return { un: 'ración', gu: 1 };
  if (x.un && x.gu > 0) return { un: x.un, gu: x.gu };
  const m = String(x.ud || '').match(/^(\d+(?:[.,]\d+)?)\s+(\S+)/), n = m ? Number(m[1].replace(',', '.')) : 0;
  if (n > 0) { const w = m[2].toLowerCase(); return { un: normal(UNIDADES.includes(w) ? w : w.replace(/s$/, '')), gu: x.g / n }; }
  return food && food.u && food.u.g > 0 ? { un: normal(food.u.n), gu: food.u.g } : { un: 'g', gu: 1 };
}
/** Cuántas unidades son ahora mismo (1 decimal). */
export const unidades = (x, u) => r1(cant(x) / u.gu);

/** Item con otra cantidad (gramos o, sin gramos, raciones). Siempre se calcula desde `base`: subir y bajar no acumula redondeos. */
export function conCantidad(x, a) {
  const base = x.base || { a: cant(x), k: x.k || 0, p: x.p || 0, c: x.c || 0, f: x.f || 0 };
  const n = x.g ? Math.max(0.1, r1(a)) : Math.max(0.01, r2(a)), q = n / base.a;
  return { ...x, base, ...(x.g ? { g: n } : { q: n }), k: Math.round(base.k * q), p: r1(base.p * q), c: r1(base.c * q), f: r1(base.f * q) };
}
export const escalar = (x, q) => conCantidad(x, cant(x) * q);

/** Un toque en «+» (dir 1) o «−» (dir −1): a la siguiente unidad entera, con mínimo ½; sin unidad natural, de 10 en 10 g. null = tope. */
export function paso(x, u, dir) {
  const s = u.un === 'g' ? 10 : 1, n = unidades(x, u) / s, min = s === 10 ? 1 : 0.5;
  const sig = dir > 0 ? Math.floor(n) + 1 : Math.max(min, Math.ceil(n) - 1);
  if (dir < 0 && n <= min) return null;
  const a = sig * s * u.gu;
  return a > MAX ? null : { ...conCantidad(x, a), ...(x.g ? { un: u.un, gu: u.gu } : {}) };
}
