// Rangos y simetría muscular: fuerza relativa (1RM estimado / peso corporal) por grupo muscular, nota de 0 a 100,
// rango global (7 niveles) y % de simetría. Solo cálculos: sin pantalla. Prueba: node scripts/prueba-rangos.mjs
import { ejercicio, trabajo, ladosSerie, cargaDe, exCardio } from '../../js/entreno.js';

// elite = 1RM / peso corporal que vale 100 puntos (hombre, levantamiento libre de referencia de cada grupo).
export const GRUPOS = [
  { id: 'pecho', n: 'Pecho', m: ['pecho'], elite: 1.8 },
  { id: 'espalda', n: 'Espalda', m: ['espalda'], elite: 1.7 },
  { id: 'hombros', n: 'Hombros', m: ['hombro'], elite: 1.15 },
  { id: 'brazos', n: 'Brazos', m: ['biceps', 'triceps'], elite: 1.0 },
  { id: 'cuadriceps', n: 'Cuádriceps', m: ['cuadriceps'], elite: 2.5 },
  { id: 'femoral', n: 'Femoral/Glúteo', m: ['femoral', 'gluteo'], elite: 2.9 },
];
// Mujeres: la misma nota con menos fuerza relativa (más diferencia en tren superior).
const MUJER = { pecho: 0.62, espalda: 0.66, hombros: 0.62, brazos: 0.62, cuadriceps: 0.75, femoral: 0.78 };

export const RANGOS = [
  { id: 'hierro', n: 'Hierro', min: 0, color: '#8A8F98' },
  { id: 'bronce', n: 'Bronce', min: 15, color: '#C27C4E' },
  { id: 'plata', n: 'Plata', min: 30, color: '#C9CED6' },
  { id: 'oro', n: 'Oro', min: 45, color: '#D9A441' },
  { id: 'platino', n: 'Platino', min: 60, color: '#7FD1C7' },
  { id: 'diamante', n: 'Diamante', min: 75, color: '#8AB4FF' },
  { id: 'apex', n: 'Cadencia Apex', min: 90, color: '#F2C116' },
];
export const rangoDe = (score) => { let i = 0; while (i + 1 < RANGOS.length && score >= RANGOS[i + 1].min) i++; return i; };

// Lo que pesa una máquina o una polea no equivale a un peso libre; la prensa y el hip thrust mueven mucho más que una sentadilla o un peso muerto.
const FACTOR_EQ = { barra: 1, barraz: 1, multipower: 0.9, mancuernas: 1.15, kettlebell: 1.15, maquina: 0.75, polea: 0.75, otro: 0.8 };
const AJUSTE = [[/prensa/i, 0.45], [/hip thrust|puente de gl/i, 0.7], [/b[uú]lgara|zancada|split|a una pierna|step/i, 1.5]];
// Peso corporal: parte del cuerpo que se levanta (dominadas y fondos ~90 %; flexiones ~65 %).
const fraccionCuerpo = (n) => (/dominad|fondos|chin|muscle/i.test(n) ? 0.9 : 0.65);

// 1RM estimado (Epley). Admite hasta 20 reps para que cuenten las series de calistenia.
export const e1rm = (kg, reps) => (kg > 0 && reps >= 1 ? kg * (1 + Math.min(reps, 20) / 30) : 0);

// Mejor 1RM relativo de cada grupo. info = resolutor de ejercicios (por defecto el de la app).
export function mejoresPorGrupo(ws, pesoKg, info = ejercicio) {
  const out = {};
  for (const w of ws || []) {
    if (w.tipo !== 'gym') continue;
    for (const e of w.ejercicios || []) {
      if (exCardio(e)) continue;
      const x = info(e.n); if (!x) continue;
      const g = GRUPOS.find((q) => q.m.includes(x.m)); if (!g || x.eq === 'banda') continue;
      const corporal = x.eq === 'corporal', fc = fraccionCuerpo(x.n);
      const mult = (corporal ? 1 : FACTOR_EQ[x.eq] ?? 0.8) * (AJUSTE.find(([re]) => re.test(x.n)) || [0, 1])[1];
      for (const s of trabajo(e.series)) {
        const [I] = ladosSerie(s), reps = I.reps;
        const carga = corporal ? pesoKg * fc + I.kg : I.kg * (e.uni || cargaDe(e) === 'por_lado' ? 2 : 1);
        const v = e1rm(carga, reps) * mult / pesoKg;
        if (v > 0 && (!out[g.id] || v > out[g.id].ratio)) out[g.id] = { ratio: v, ej: x.n, kg: I.kg, reps, fecha: w.fecha, mult, corporal, fc, porLado: !corporal && (e.uni || cargaDe(e) === 'por_lado') };
      }
    }
  }
  return out;
}

// Qué hay que levantar a 5 reps (o cuántas reps con tu peso) para llegar a `ratio` con el mismo ejercicio.
function objetivo(m, ratio, pesoKg) {
  const e = (ratio * pesoKg) / m.mult; // 1RM necesario, en la carga «real» del ejercicio
  if (m.corporal) {
    const cuerpo = pesoKg * m.fc, lastre = e / (1 + 5 / 30) - cuerpo;
    if (lastre <= 0) { const reps = Math.ceil(30 * (e / cuerpo - 1)); return { reps: Math.max(1, reps), kg: 0, corporal: true, alcanzable: reps <= 20 }; }
    return { reps: 5, kg: Math.ceil(lastre / 2.5) * 2.5, corporal: true, alcanzable: true };
  }
  const kg = e / (1 + 5 / 30) / (m.porLado ? 2 : 1);
  return { reps: 5, kg: Math.ceil(kg / 2.5) * 2.5, porLado: m.porLado, alcanzable: true };
}

const siguienteDe = (score) => {
  const i = rangoDe(score), sig = RANGOS[i + 1];
  if (!sig) return { rango: null, pct: 100, faltan: 0 };
  return { rango: sig, pct: Math.round((100 * (score - RANGOS[i].min)) / (sig.min - RANGOS[i].min)), faltan: sig.min - score };
};

// perfil = { pesoKg, sexo }. Devuelve null si falta el peso corporal.
export function calcularRango(ws, { pesoKg, sexo } = {}, info = ejercicio) {
  pesoKg = Number(pesoKg);
  if (!(pesoKg > 0)) return null;
  const mej = mejoresPorGrupo(ws, pesoKg, info), mujer = sexo === 'mujer';
  const grupos = GRUPOS.map((g) => {
    const ref = g.elite * (mujer ? MUJER[g.id] : 1), m = mej[g.id] || null;
    const score = m ? Math.min(100, Math.round((100 * m.ratio) / ref)) : 0;
    const sig = siguienteDe(score);
    return { id: g.id, n: g.n, score, rango: RANGOS[rangoDe(score)], mejor: m, siguiente: sig, meta: m && sig.rango ? objetivo(m, (sig.rango.min / 100) * ref, pesoKg) : null };
  });
  const sc = grupos.map((g) => g.score), media = sc.reduce((a, b) => a + b, 0) / sc.length;
  const global = Math.round(media);
  const sd = Math.sqrt(sc.reduce((a, b) => a + (b - media) ** 2, 0) / sc.length);
  const simetria = media > 0 ? Math.round(100 * Math.max(0, 1 - sd / media)) : 0;
  const debil = media > 0 ? grupos.reduce((a, b) => (b.score < a.score ? b : a)) : null;
  return { ok: grupos.some((g) => g.mejor), global, rango: RANGOS[rangoDe(global)], siguiente: siguienteDe(global), simetria, debil, grupos };
}
