// Logros desbloqueables (Fuerza, Constancia, Volumen, Simetría). Solo cálculos; prueba: node scripts/prueba-rangos.mjs
import { volumenDe, trabajo, ladosSerie, canon, exCardio } from '../../js/entreno.js';
import { e1rm } from './strengthRanking.js';

export const CATEGORIAS = ['Fuerza', 'Constancia', 'Volumen', 'Simetría'];

// d = condición que se enseña mientras está bloqueado; val(c) = progreso hacia `meta`.
export const LOGROS = [
  { id: 'primer', cat: 'Constancia', n: 'Primer entreno', d: 'Guarda tu primer entreno de fuerza.', meta: 1, val: (c) => c.entrenos },
  { id: 'ent10', cat: 'Constancia', n: '10 entrenos', d: 'Completa 10 entrenos de fuerza.', meta: 10, val: (c) => c.entrenos },
  { id: 'ent50', cat: 'Constancia', n: '50 entrenos', d: 'Completa 50 entrenos de fuerza.', meta: 50, val: (c) => c.entrenos },
  { id: 'ent100', cat: 'Constancia', n: 'Centenario', d: 'Completa 100 entrenos de fuerza.', meta: 100, val: (c) => c.entrenos },
  { id: 'racha4', cat: 'Constancia', n: 'Racha de 4 semanas', d: 'Cumple tu objetivo semanal 4 semanas seguidas.', meta: 4, val: (c) => c.racha },
  { id: 'racha12', cat: 'Constancia', n: 'Racha de 12 semanas', d: 'Cumple tu objetivo semanal 12 semanas seguidas.', meta: 12, val: (c) => c.racha },
  { id: 'ses5t', cat: 'Volumen', n: '5 toneladas en 1 sesión', d: 'Mueve 5.000 kg en un solo entreno.', meta: 5000, val: (c) => c.maxSesion },
  { id: 'ses10t', cat: 'Volumen', n: '10 toneladas en 1 sesión', d: 'Mueve 10.000 kg en un solo entreno.', meta: 10000, val: (c) => c.maxSesion },
  { id: 'total100t', cat: 'Volumen', n: '100 toneladas', d: 'Suma 100.000 kg movidos en total.', meta: 100000, val: (c) => c.volTotal },
  { id: 'pr1', cat: 'Fuerza', n: 'Primer récord', d: 'Bate tu primer récord personal.', meta: 1, val: (c) => c.prs },
  { id: 'pr5', cat: 'Fuerza', n: '5 récords personales', d: 'Bate 5 récords personales.', meta: 5, val: (c) => c.prs },
  { id: 'pr25', cat: 'Fuerza', n: '25 récords personales', d: 'Bate 25 récords personales.', meta: 25, val: (c) => c.prs },
  { id: 'oro', cat: 'Fuerza', n: 'Rango Oro', d: 'Llega a una nota global de 45.', meta: 45, val: (c) => c.global },
  { id: 'sim70', cat: 'Simetría', n: 'Simetría 70 %', d: 'Llega al 70 % de simetría muscular.', meta: 70, val: (c) => c.simetria },
  { id: 'sim85', cat: 'Simetría', n: 'Simetría 85 %', d: 'Llega al 85 % de simetría muscular.', meta: 85, val: (c) => c.simetria },
  { id: 'equilibrio', cat: 'Simetría', n: 'Equilibrio total', d: 'Rango Plata o más en los 6 grupos musculares.', meta: 30, val: (c) => c.minGrupo },
];

// Récords batidos a lo largo del historial: cada vez que un ejercicio ya hecho supera su mejor 1RM estimado (uno por ejercicio y entreno).
export function contarPR(ws) {
  const mejor = new Map(); let n = 0;
  for (const w of [...(ws || [])].filter((x) => x.tipo === 'gym').sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))) {
    for (const e of w.ejercicios || []) {
      if (exCardio(e)) continue;
      const k = canon(e.n).toLowerCase(); if (!k) continue;
      const v = Math.max(0, ...trabajo(e.series).flatMap((s) => ladosSerie(s)).map((l) => e1rm(l.kg, l.reps)));
      if (!(v > 0)) continue;
      if (mejor.has(k) && v > mejor.get(k) + 1e-9) n++;
      if (!mejor.has(k) || v > mejor.get(k)) mejor.set(k, v);
    }
  }
  return n;
}

// rango = calcularRango(...) (o null); racha = mejor racha de semanas. ya = { id: fecha } de los guardados: lo conseguido no se pierde.
export function evaluarLogros(ws, { rango = null, racha = 0, ya = {} } = {}) {
  const gym = (ws || []).filter((w) => w.tipo === 'gym' && (w.ejercicios || []).length);
  const vols = gym.map((w) => volumenDe(w));
  const c = {
    entrenos: gym.length, racha, prs: contarPR(gym),
    maxSesion: Math.max(0, ...vols), volTotal: vols.reduce((a, b) => a + b, 0),
    global: rango ? rango.global : 0, simetria: rango && rango.ok ? rango.simetria : 0,
    minGrupo: rango ? Math.min(...rango.grupos.map((g) => g.score)) : 0,
  };
  return LOGROS.map((l) => { const v = l.val(c); const ok = v >= l.meta || !!ya[l.id]; return { ...l, valor: v, ok, pct: ok ? 100 : Math.max(0, Math.min(99, Math.floor((100 * v) / l.meta))) }; });
}

// Ids que pasan a desbloqueados entre dos evaluaciones.
export const nuevosLogros = (antes, despues) => despues.filter((l) => l.ok && !antes.find((a) => a.id === l.id && a.ok));
