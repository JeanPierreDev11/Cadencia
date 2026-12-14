// Coach AI post-entreno (Pro). Con Firebase llama a la Cloud Function «coach» (Gemini), que lee el entreno de Firestore,
// lo analiza y GUARDA el resultado en el propio documento (aiNota, aiTitulo, aiTexto [= resumen], aiParaLlegarAl10[], aiConsejos, aiDemo:false, aiFecha).
// En modo prueba (sin Firebase, api.local) devuelve un análisis de EJEMPLO (demo:true) que guarda la propia app.
// Forma de la respuesta: { nota: 8.5, titulo, resumen, paraLlegarAl10: ['…'], consejos: ['…'], demo, guardado } (`analisis` = alias antiguo de `resumen`).

const hasD = (v) => v != null && String(v).trim() !== '';
// Datos mínimos del entreno: sin uid, correo ni nombre (solo los usa el ejemplo; el servidor lee Firestore).
export function datosParaCoach(o, extra = {}) {
  return {
    nombre: o.nombre, fecha: o.fecha, min: o.min,
    ejercicios: (o.ejercicios || []).map((e) => (e.tipo === 'cardio'
      ? { n: e.n, cardio: true, series: (e.series || []).map((s) => ({ ...s })) } // bloques de cardio: min, km, kmh, inc, nivel, int
      : { n: e.n, uni: !!e.uni, ...(e.carga === 'por_lado' || e.carga === 'total' ? { carga: e.carga } : {}), // carga solo si consta (no se inventa); mismo formato que resumenEntreno del servidor (67)
        series: (e.series || []).filter((s) => !s.w).map((s) => (e.uni
          ? { izq: { kg: s.kg, reps: s.reps }, der: { kgD: hasD(s.kgD) ? s.kgD : s.kg, repsD: hasD(s.repsD) ? s.repsD : s.reps }, rir: s.rir } // unilateral: ambos lados; D vacío = igual que I (como E.ladosSerie)
          : { kg: s.kg, reps: s.reps, rir: s.rir })) })),
    ...extra,
  };
}

// Análisis de ejemplo para el modo prueba.
async function ejemploCoach(datos) {
  await new Promise((r) => setTimeout(r, 900)); // simula la espera de la IA
  const ej = ((datos && datos.ejercicios) || []).filter((e) => !e.cardio);
  const top = ej.reduce((m, e) => (!m || e.series.length > m.series.length ? e : m), null);
  const n = top ? top.n : 'Press banca';
  const nSeries = ej.reduce((t, e) => t + e.series.length, 0);
  return {
    nota: 8.5,
    titulo: 'Sesión sólida',
    resumen: `Buen trabajo hoy: has apuntado ${nSeries} series de fuerza y ${n} fue tu ejercicio con más volumen. Vas por buen camino.`,
    paraLlegarAl10: [`Con 1-2 series más de ${n} habrías llegado a un volumen de 10/10.`, 'Apuntar el RIR en los ejercicios principales te habría dado la nota completa en intensidad.'],
    consejos: ['Mantén 1-2 repeticiones en reserva en las últimas series.', 'Descansa 90-120 s entre series de los ejercicios básicos.'],
    demo: true,
  };
}

// Pide el análisis del entreno w. guardado:true → el servidor ya lo ha escrito en Firestore.
export async function analizarEntreno(api, w) {
  if (api.local) return { ...(await ejemploCoach(datosParaCoach(w))), guardado: false };
  return { ...(await api.coach(w.id)), demo: false, guardado: true };
}

// ¿Se reintenta solo? El primer reintento no mira el reloj: iOS congela la PWA en segundo plano y al volver salta `deadline-exceeded` minutos después,
// con el análisis ya guardado en el servidor (repetir la llamada lo devuelve al instante, sin gastar consulta).
export function reintentarCoach(code, intento, ms) {
  const maxRe = { 'functions/internal': 3, 'functions/aborted': 3, 'functions/unavailable': 1, 'functions/deadline-exceeded': 1 }[code] || 0;
  return intento < maxRe && (intento === 0 || ms < 150000);
}

// Diagnóstico de un fallo del Coach AI: lo imprime ENTERO en consola y devuelve un código discreto («Error 503», «Timeout»…) para el mensaje.
// Con Firebase la llamada es «callable»: el SDK ya no da el HTTP crudo, pero sí `code` (unavailable = 503…), `message` y `details`
// (el servidor mete en details.http el estado REAL de Google y en details.motivo timeout|red|vacio|json|interno).
const HTTP_DE_CODIGO = { 'invalid-argument': 400, unauthenticated: 401, 'permission-denied': 403, 'not-found': 404, 'failed-precondition': 412,
  'resource-exhausted': 429, internal: 500, unavailable: 503, 'deadline-exceeded': 504 };
export function diagnosticoCoach(e, id) {
  const code = String((e && e.code) || '').replace(/^functions\//, ''), d = (e && e.details && typeof e.details === 'object') ? e.details : {};
  const http = d.http || HTTP_DE_CODIGO[code] || null;
  console.error('[Coach AI] fallo', { entreno: id, code: (e && e.code) || null, http, mensaje: e && e.message, details: e && e.details, stack: e && e.stack });
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'Sin conexión';
  if (d.http) return `Error ${d.http}`; // estado real de Google
  if (d.motivo === 'timeout' || code === 'deadline-exceeded') return 'Timeout';
  if (d.motivo) return `Error ${d.motivo}`; // json | vacio | red | interno
  return http ? `Error ${http}` : 'Error';
}
