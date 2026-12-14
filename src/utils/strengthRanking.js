// Rangos y simetría muscular. Solo cálculos: sin pantalla. Prueba: node scripts/prueba-rangos.mjs
// Fuerza relativa con escalado alométrico (1RM / peso^0,67): así un ligero y un pesado compiten en igualdad.
// Cada grupo tiene un levantamiento de referencia con sus marcas (kg de 1RM) para un hombre de 80 kg en cada frontera de rango;
// la nota (0-100) se interpola entre ellas. Mujeres: mismas notas con menos kilos (coeficiente por tren superior/inferior).
import { ejercicio, idEj, trabajo, ladosSerie, cargaDe, exCardio } from '../../js/entreno.js';

const PESO_REF = 80, ALOMETRIA = 0.67;
// Notas de cada frontera: 0 · Bronce 15 · Plata 30 · Oro 45 · Platino 60 · Diamante 75 · Apex 90 · techo 100
const NOTAS = [0, 15, 30, 45, 60, 75, 90, 100];
export const GRUPOS = [
  // Press banca 80 kg: 65 Plata · 95 Oro · 130 Platino · 155 Diamante · 180 Apex (entrada algo más suave hasta Oro)
  { id: 'pecho', n: 'Pecho', m: ['pecho'], ref: 'Press banca', kg: [0, 40, 65, 95, 130, 155, 180, 200], mujer: 0.6, mus: ['ch'] },
  { id: 'espalda', n: 'Espalda', m: ['espalda'], ref: 'Remo con barra', kg: [0, 36, 58, 84, 115, 138, 160, 178], mujer: 0.62, mus: ['la', 'mb', 'lb', 'tp'] },
  { id: 'hombros', n: 'Hombros', m: ['hombro'], ref: 'Press militar', kg: [0, 25, 40, 59, 80, 96, 112, 124], mujer: 0.6, mus: ['sh'] },
  { id: 'brazos', n: 'Brazos', m: ['biceps', 'triceps'], ref: 'Curl con barra', kg: [0, 20, 33, 48, 65, 78, 90, 100], mujer: 0.6, mus: ['bi', 'tr', 'fo'] },
  { id: 'cuadriceps', n: 'Cuádriceps', m: ['cuadriceps'], ref: 'Sentadilla con barra', kg: [0, 54, 84, 124, 170, 200, 235, 260], mujer: 0.72, mus: ['qu', 'ad'] },
  { id: 'femoral', n: 'Femoral/Glúteo', m: ['femoral', 'gluteo'], ref: 'Peso muerto convencional', kg: [0, 63, 98, 142, 195, 230, 270, 300], mujer: 0.72, mus: ['ha', 'gl'] },
];

export const RANGOS = [
  // pbr: acabado del metal en el maniquí 3D (r rugosidad, m metalicidad, e/ei brillo propio).
  { id: 'hierro', n: 'Hierro', min: 0, color: '#52525B', pbr: { r: 0.65, m: 0.4 } },
  { id: 'bronce', n: 'Bronce', min: 15, color: '#CD7F32', pbr: { r: 0.3, m: 0.8 } },
  { id: 'plata', n: 'Plata', min: 30, color: '#94A3B8', pbr: { r: 0.28, m: 0.85 } },
  { id: 'oro', n: 'Oro', min: 45, color: '#F2C116', pbr: { r: 0.22, m: 0.85 } },
  { id: 'platino', n: 'Platino', min: 60, color: '#F8FAFC', pbr: { r: 0.15, m: 0.9, e: '#BAE6FD', ei: 0.15 } },
  { id: 'diamante', n: 'Diamante', min: 75, color: '#38BDF8', pbr: { r: 0.2, m: 0.8, e: '#0284C7', ei: 0.25 } },
  { id: 'apex', n: 'Cadencia Apex', min: 90, color: '#FF3B30', halo: '#F2C116', pbr: { r: 0.22, m: 0.85, e: '#F2C116', ei: 0.2 } },
];
export const SIN_DATOS = { id: 'sin', n: 'Sin datos', color: '#71717A' };
export const rangoDe = (score) => { let i = 0; while (i + 1 < RANGOS.length && score >= RANGOS[i + 1].min) i++; return i; };
const DIV = ['III', 'II', 'I'], ANCHO_DIV = 5;
// Rango con división (III → II → I dentro de cada rango; Apex es único) y progreso hacia el siguiente escalón:
// pct = RP de la división (0-100, sube al acercarte al ascenso) y rp = los que faltan.
export function nivelDe(score) {
  const i = rangoDe(score), r = RANGOS[i];
  if (r.id === 'apex') return { rango: r, div: '', nombre: r.n, pct: 100, sig: null, rp: 0 };
  const d = Math.min(2, Math.floor((score - r.min) / ANCHO_DIV)), desde = r.min + d * ANCHO_DIV, hasta = desde + ANCHO_DIV;
  const pct = Math.max(0, Math.min(99, Math.floor((100 * (score - desde)) / ANCHO_DIV)));
  const sig = d < 2 ? `${r.n} ${DIV[d + 1]}` : RANGOS[i + 1].id === 'apex' ? RANGOS[i + 1].n : `${RANGOS[i + 1].n} III`;
  return { rango: r, div: DIV[d], nombre: `${r.n} ${DIV[d]}`, pct, sig, sigMin: hasta, rp: Math.max(1, 100 - pct) };
}

// Conversión de cada ejercicio a su levantamiento de referencia. Libres compuestos 1,0; máquinas y poleas 0,75 y aislamiento 0,6,
// y esos dos con techo de nota (TECHO) para que una máquina no lleve a Diamante.
const COMPUESTOS = new Set(['empuje_h', 'empuje_v', 'tiron_h', 'tiron_v', 'rodilla', 'unilateral', 'bisagra', 'gluteo', 'biceps', 'triceps']);
const FACTOR_EQ = { barra: 1, barraz: 1, multipower: 0.9, mancuernas: 1.15, kettlebell: 1.15, maquina: 0.75, polea: 0.75, otro: 0.8 };
const AJUSTE = [[/prensa/i, 0.45], [/hip thrust|puente de gl/i, 0.72], [/b[uú]lgara|zancada|split|a una pierna|step/i, 1.5], [/rumano/i, 1.1],
  [/dominad|chin/i, 0.72], [/fondos en paralelas/i, 0.78], [/flexiones/i, 0.7], [/fondos en banco/i, 0.55], [/frontal/i, 1.2]];
export const TECHO = 74;
const fraccionCuerpo = (n) => (/flexiones|fondos en banco/i.test(n) ? 0.65 : 1); // dominadas y fondos: todo el cuerpo
export const e1rm = (kg, reps) => (kg > 0 && reps >= 1 ? kg * (1 + Math.min(reps, 20) / 30) : 0); // Epley, hasta 20 reps (calistenia)

// Nota (0-100) de un 1RM equivalente en kg del levantamiento de referencia, ya escalado a 80 kg y a hombre.
function notaDe(kgRef, g) {
  const a = g.kg;
  if (kgRef >= a[a.length - 1]) return 100;
  let i = 1; while (kgRef > a[i]) i++;
  return NOTAS[i - 1] + ((NOTAS[i] - NOTAS[i - 1]) * (kgRef - a[i - 1])) / (a[i] - a[i - 1]);
}
const kgDeNota = (nota, g) => { let i = 1; while (nota > NOTAS[i]) i++; return g.kg[i - 1] + ((g.kg[i] - g.kg[i - 1]) * (nota - NOTAS[i - 1])) / (NOTAS[i] - NOTAS[i - 1]); };

// Mejor serie de cada grupo en cada entreno: [{ g, nota, fecha, ... }].
function marcas(ws, pesoKg, mujer, info) {
  const out = [];
  for (const w of ws || []) {
    if (w.tipo !== 'gym') continue;
    const mejor = {};
    for (const e of w.ejercicios || []) {
      if (exCardio(e)) continue;
      const x = info(e.n); if (!x) continue;
      const g = GRUPOS.find((q) => q.m.includes(x.m)); if (!g || x.eq === 'banda') continue;
      const corporal = x.eq === 'corporal', fc = fraccionCuerpo(idEj(x));
      const libre = !['maquina', 'polea'].includes(x.eq), compuesto = COMPUESTOS.has(x.p);
      const mult = (corporal ? 1 : FACTOR_EQ[x.eq] ?? 0.8) * (AJUSTE.find(([re]) => re.test(idEj(x))) || [0, 1])[1] * (compuesto ? 1 : 0.6);
      const escala = Math.pow(pesoKg / PESO_REF, ALOMETRIA) * (mujer ? g.mujer : 1); // kg de referencia de esta persona = kg a 80 kg × escala
      const dos = !corporal && (e.uni || cargaDe(e) === 'por_lado');
      for (const s of trabajo(e.series)) {
        const [I] = ladosSerie(s), reps = I.reps;
        const carga = corporal ? pesoKg * fc + I.kg : I.kg * (dos ? 2 : 1);
        const v = e1rm(carga, reps); if (!(v > 0)) continue;
        let nota = notaDe((v * mult) / escala, g);
        if (!libre || !compuesto) nota = Math.min(nota, TECHO);
        if (!mejor[g.id] || nota > mejor[g.id].nota) mejor[g.id] = { g, nota, fecha: w.fecha, ej: x.n, kg: I.kg, reps, mult, escala, corporal, fc, dos, mancuerna: dos && !e.uni && ['mancuernas', 'kettlebell'].includes(x.eq), techo: !libre || !compuesto };
      }
    }
    out.push(...Object.values(mejor));
  }
  return out;
}

// Qué hay que levantar con ese ejercicio para llegar a la nota `meta`: kg a 5 reps (o reps con tu peso).
function objetivo(m, meta, pesoKg) {
  if (m.techo && meta > TECHO) return { libre: true };
  const e = (kgDeNota(meta, m.g) * m.escala) / m.mult; // 1RM necesario en la carga real del ejercicio
  if (m.corporal) {
    const cuerpo = pesoKg * m.fc, lastre = e / (1 + 5 / 30) - cuerpo;
    if (lastre <= 0) { const reps = Math.max(1, Math.ceil(30 * (e / cuerpo - 1))); return { reps, kg: 0, corporal: true, alcanzable: reps <= 20 }; }
    return { reps: 5, kg: Math.ceil(lastre / 2.5) * 2.5, corporal: true, alcanzable: true };
  }
  const kg = e / (1 + 5 / 30) / (m.dos ? 2 : 1);
  return { reps: 5, kg: Math.ceil(kg / (m.dos ? 1 : 2.5)) * (m.dos ? 1 : 2.5), dos: m.dos, mancuerna: m.mancuerna, alcanzable: true };
}

// Nota de un grupo: media ponderada (3-2-1) de sus 3 mejores sesiones de los últimos 60 días, con suelo del 85 % del récord.
const VENTANA = 60, SUELO = 0.85;
function notaGrupo(ms, hoy) {
  if (!ms.length) return { nota: 0, mejor: null };
  const desde = new Date(new Date(`${hoy}T12:00:00`) - VENTANA * 864e5).toISOString().slice(0, 10);
  const todo = ms.reduce((a, b) => (b.nota > a.nota ? b : a));
  const rec = ms.filter((m) => m.fecha >= desde).sort((a, b) => b.nota - a.nota).slice(0, 3), pesos = [3, 2, 1];
  const media = rec.length ? rec.reduce((a, m, i) => a + m.nota * pesos[i], 0) / pesos.slice(0, rec.length).reduce((a, b) => a + b, 0) : 0;
  const nota = Math.max(media, SUELO * todo.nota);
  return { nota: Math.round(nota * 10) / 10, mejor: rec[0] || todo };
}

// perfil = { pesoKg, sexo }. Devuelve null si falta el peso corporal.
export function calcularRango(ws, { pesoKg, sexo } = {}, info = ejercicio, hoy = new Date().toISOString().slice(0, 10)) {
  pesoKg = Number(pesoKg);
  if (!(pesoKg > 0)) return null;
  const ms = marcas(ws, pesoKg, sexo === 'mujer', info);
  const grupos = GRUPOS.map((g) => {
    const { nota, mejor } = notaGrupo(ms.filter((m) => m.g === g), hoy);
    if (!mejor) return { id: g.id, n: g.n, mus: g.mus, score: 0, sinDatos: true, rango: SIN_DATOS, nivel: { nombre: SIN_DATOS.n, pct: 0, sig: null, rp: 0 }, mejor: null, meta: null };
    const nv = nivelDe(nota);
    return { id: g.id, n: g.n, mus: g.mus, score: nota, rango: nv.rango, nivel: nv, mejor, meta: nv.sig ? objetivo(mejor, nv.sigMin, pesoKg) : null };
  });
  // Global: media ponderada (4-3-2-1) de los 4 mejores grupos entrenados; los que no tienen datos no cuentan como 0.
  const act = grupos.filter((g) => !g.sinDatos), top = act.map((g) => g.score).sort((a, b) => b - a).slice(0, 4), pesos = [4, 3, 2, 1];
  const global = top.length ? Math.round((top.reduce((a, v, i) => a + v * pesos[i], 0) / pesos.slice(0, top.length).reduce((a, b) => a + b, 0)) * 10) / 10 : 0;
  const nv = nivelDe(global);
  // Simetría: solo con 4 grupos o más entrenados (con menos no dice nada); el punto débil, el peor de los entrenados.
  const sc = act.map((g) => g.score), media = sc.reduce((a, b) => a + b, 0) / (sc.length || 1);
  const sd = Math.sqrt(sc.reduce((a, b) => a + (b - media) ** 2, 0) / (sc.length || 1));
  const simetria = sc.length >= 4 && media > 0 ? Math.round(100 * Math.max(0, 1 - sd / media)) : null;
  const debil = act.length ? act.reduce((a, b) => (b.score < a.score ? b : a)) : null;
  return { ok: act.length > 0, global, rango: nv.rango, nivel: nv, simetria, debil, grupos };
}

// Color y acabado de cada músculo del maniquí según el rango de su grupo: { clave: [color, 1, pbr] } sobre piel carbón mate (_base).
// Grupo sin datos: queda con la piel.
export const PIEL_RANGO = ['#22242A', 0.82, 0.12];
export function coloresRango(R) {
  const o = { _base: PIEL_RANGO };
  for (const g of (R && R.grupos) || []) if (g.mejor) for (const k of g.mus) o[k] = [g.rango.color, 1, g.rango.pbr];
  return o;
}
export const grupoDeMusculo = (R, k) => ((R && R.grupos) || []).find((g) => g.mus.includes(k)) || null;
