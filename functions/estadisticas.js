'use strict';
// Analíticas internas agregadas (dailyDiscordReport y discordStatsEndpoint de index.js). Lógica pura, sin Firebase.
// El informe diario y el CSV de discordStatsEndpoint solo llevan cifras agregadas y los 8 primeros caracteres del uid.
// El comando /stats (discordInteractions, solo admins del servidor privado) puede pedir nombre y correo de forma explícita.

const DIA_MS = 24 * 60 * 60 * 1000;
const COLOR = 0xF2C116; // --brand-yellow
const diaMadrid = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(d);

// Acepta Timestamp de Firestore, Date, ISO o 'YYYY-MM-DD'. Devuelve Date o null.
const aFecha = (v) => {
  if (!v) return null;
  if (typeof v.toDate === 'function') return v.toDate();
  const d = new Date(v);
  return isNaN(d) ? null : d;
};
const maxFecha = (...xs) => xs.map(aFecha).filter(Boolean).reduce((a, b) => (!a || b > a ? b : a), null);
const sexoDe = (s) => (s === 'hombre' ? 'hombre' : s === 'mujer' ? 'mujer' : 'otro');

// Edad desde fechaNac (YYYY-MM-DD) o el número `edad` del perfil; misma regla que edadDe de js/calorias.js.
const edadDe = (p, hoy) => {
  const n = p.fechaNac ? new Date(`${p.fechaNac}T00:00:00`) : null;
  if (n && !isNaN(n)) return hoy.getFullYear() - n.getFullYear() - (hoy.getMonth() < n.getMonth() || (hoy.getMonth() === n.getMonth() && hoy.getDate() < n.getDate()) ? 1 : 0);
  const e = Number(p.edad);
  return e > 0 ? e : null;
};
const numOnull = (v) => (Number(v) > 0 ? Number(v) : null);

// usuarios: [{ uid, perfil (users/{uid} o null), authCreado, authActivo, email }]; entrenos: [{ uid, fecha, ejercicios }]; plan(perfil) → texto.
function calcular(usuarios, entrenos, { ahora = new Date(), plan = () => 'gratis' } = {}) {
  const porUid = new Map();
  const conteoEj = new Map();
  for (const w of entrenos) {
    const x = porUid.get(w.uid) || { n: 0, ultimo: null };
    x.n += 1;
    x.ultimo = maxFecha(x.ultimo, w.fecha);
    porUid.set(w.uid, x);
    for (const ej of w.ejercicios || []) {
      const n = String((ej && ej.n) || '').trim();
      if (n) { const k = n.toLowerCase(); const c = conteoEj.get(k) || { nombre: n, n: 0 }; c.n += 1; conteoEj.set(k, c); }
    }
  }
  const hoy = diaMadrid(ahora), hace7 = new Date(ahora - 7 * DIA_MS);
  const filas = usuarios.map(({ uid, perfil, authCreado, authActivo, email }) => {
    const p = perfil || {};
    const creado = aFecha(p.createdAt) || aFecha(p.creado) || aFecha(authCreado);
    const w = porUid.get(uid) || { n: 0, ultimo: null };
    const activo = maxFecha(p.lastActiveAt, authActivo, w.ultimo);
    return {
      uid_corto: String(uid).slice(0, 8),
      creado,
      dias_registrado: creado ? Math.max(0, Math.floor((ahora - creado) / DIA_MS)) : null,
      sexo: sexoDe(p.sexo),
      entrenos_totales: w.n,
      ultimo_entreno: w.ultimo,
      activo7: !!activo && activo >= hace7,
      idioma: p.lang === 'fr' ? 'fr' : 'es',
      plan: plan(p),
      activo,
      nombre: [p.nombre, p.apellidos].filter(Boolean).join(' ').trim() || p.usuario || '',
      email: email || p.email || '',
      edad: edadDe(p, ahora),
      peso: numOnull(p.pesoKg),
      altura: numOnull(p.alturaCm),
      objetivo: Array.isArray(p.objetivos) ? p.objetivos.join('+') : '',
    };
  });
  const total = filas.length;
  const activos = filas.filter((f) => f.activo7);
  const conDias = filas.filter((f) => f.dias_registrado != null);
  const sexo = { hombre: 0, mujer: 0, otro: 0 };
  filas.forEach((f) => { sexo[f.sexo] += 1; });
  return {
    filas,
    total,
    nuevosHoy: filas.filter((f) => f.creado && diaMadrid(f.creado) === hoy).length,
    nuevos7: filas.filter((f) => f.creado && f.creado >= hace7).length,
    activos7: activos.length,
    sexo,
    entrenosTotales: entrenos.length,
    // media de entrenos de los últimos 7 días por usuario activo en esos 7 días
    mediaEntrenosActivo: activos.length ? entrenos.filter((w) => { const f = aFecha(w.fecha); return f && f >= hace7; }).length / activos.length : 0,
    antiguedadMedia: conDias.length ? conDias.reduce((s, f) => s + f.dias_registrado, 0) / conDias.length : 0,
    topEjercicios: [...conteoEj.values()].sort((a, b) => b.n - a.n).slice(0, 3),
  };
}

const nf = (n, d = 0) => Number(n).toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d });
const pct = (n, t) => (t ? `${nf((100 * n) / t, 1)} %` : '0 %');

function mensaje(s, { ahora = new Date(), origen = 'diario' } = {}) {
  const top = s.topEjercicios.length ? s.topEjercicios.map((e, i) => `${i + 1}. ${e.nombre.slice(0, 60)} · ${nf(e.n)}`).join('\n') : 'Sin datos';
  return {
    username: 'Cadencia stats',
    allowed_mentions: { parse: [] },
    embeds: [{
      title: `Informe ${origen === 'diario' ? 'diario' : 'bajo demanda'} · ${diaMadrid(ahora)}`,
      color: COLOR,
      fields: [
        { name: '👥 Resumen', value: `Total: **${nf(s.total)}**\nNuevos hoy: **${nf(s.nuevosHoy)}**\nNuevos 7 días: **${nf(s.nuevos7)}**\nActivos 7 días: **${nf(s.activos7)}**` },
        { name: '⚧ Sexo', value: `Hombres: ${nf(s.sexo.hombre)} (${pct(s.sexo.hombre, s.total)})\nMujeres: ${nf(s.sexo.mujer)} (${pct(s.sexo.mujer, s.total)})\nOtros / Sin definir: ${nf(s.sexo.otro)} (${pct(s.sexo.otro, s.total)})` },
        { name: '🏋️ Actividad', value: `Entrenos totales: **${nf(s.entrenosTotales)}**\nEntrenos 7 días por activo: **${nf(s.mediaEntrenosActivo, 1)}**\nAntigüedad media: **${nf(s.antiguedadMedia, 0)} días**` },
        { name: '🔥 Top 3 ejercicios', value: top },
      ],
      footer: { text: 'Cadencia · analíticas internas' },
      timestamp: ahora.toISOString(),
    }],
  };
}

const COLUMNAS = ['uid_corto', 'fecha_registro', 'dias_registrado', 'sexo', 'entrenos_totales', 'ultimo_entreno', 'idioma', 'plan'];
const celda = (v) => { const t = v == null ? '' : String(v); return /[",;\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const dia = (d) => (d ? diaMadrid(d) : '');
// BOM para que Excel abra las tildes bien; CRLF por compatibilidad con Excel.
const csv = (filas) => '﻿' + [COLUMNAS.join(','), ...filas.map((f) => [f.uid_corto, dia(f.creado), f.dias_registrado, f.sexo, f.entrenos_totales, dia(f.ultimo_entreno), f.idioma, f.plan].map(celda).join(','))].join('\r\n') + '\r\n';


/* ---------- /stats con columnas a elegir (discordInteractions) ---------- */
// clave → [cabecera, valor(fila)]
const CAMPOS = {
  uid: ['uid', (f) => f.uid_corto],
  nombre: ['nombre', (f) => f.nombre],
  email: ['email', (f) => f.email],
  sexo: ['sexo', (f) => f.sexo],
  edad: ['edad', (f) => f.edad],
  entrenos: ['entrenos', (f) => f.entrenos_totales],
  registro: ['registro', (f) => dia(f.creado)],
  dias: ['dias', (f) => f.dias_registrado],
  ultima_actividad: ['ult_actividad', (f) => dia(f.activo)],
  ultimo_entreno: ['ult_entreno', (f) => dia(f.ultimo_entreno)],
  peso: ['peso_kg', (f) => f.peso],
  altura: ['altura_cm', (f) => f.altura],
  objetivo: ['objetivo', (f) => f.objetivo],
  idioma: ['idioma', (f) => f.idioma],
  plan: ['plan', (f) => f.plan],
};
const ALIAS = {
  id: 'uid', uid_corto: 'uid', name: 'nombre', nombres: 'nombre', usuario: 'nombre', user: 'nombre', correo: 'email', mail: 'email', e_mail: 'email',
  sex: 'sexo', genero: 'sexo', gender: 'sexo', age: 'edad', anos: 'edad', entrenamientos: 'entrenos', workouts: 'entrenos', entrenos_totales: 'entrenos', sesiones: 'entrenos',
  alta: 'registro', fecha_registro: 'registro', signup: 'registro', registered: 'registro', created: 'registro', creado: 'registro', antiguedad: 'dias', dias_registrado: 'dias', days: 'dias',
  ultima: 'ultima_actividad', actividad: 'ultima_actividad', last_active: 'ultima_actividad', activo: 'ultima_actividad', ultimo_acceso: 'ultima_actividad', last_seen: 'ultima_actividad',
  last_workout: 'ultimo_entreno', weight: 'peso', peso_kg: 'peso', kg: 'peso', height: 'altura', estatura: 'altura', altura_cm: 'altura', cm: 'altura',
  goal: 'objetivo', goals: 'objetivo', objetivos: 'objetivo', meta: 'objetivo', lang: 'idioma', language: 'idioma', lengua: 'idioma', suscripcion: 'plan', subscription: 'plan',
};
const CAMPOS_DEF = ['nombre', 'sexo', 'edad', 'entrenos', 'registro', 'ultima_actividad'];
const normCampo = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/[\s-]+/g, '_');
// Devuelve { campos, desconocidos } sin duplicados, en el orden pedido.
function leerCampos(texto) {
  const campos = [], desconocidos = [];
  for (const t of String(texto || '').split(/[,;]/).map(normCampo).filter(Boolean)) {
    const k = CAMPOS[t] ? t : ALIAS[t];
    if (!k) desconocidos.push(t); else if (!campos.includes(k)) campos.push(k);
  }
  return { campos: campos.length ? campos : CAMPOS_DEF, desconocidos };
}

const ORDEN = { registro: (f) => (f.creado ? +f.creado : null), entrenos: (f) => f.entrenos_totales, edad: (f) => f.edad };
const LIMITE_TABLA = 1900;
const corta = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);

// s = resultado de calcular(); opciones del comando. Devuelve { contenido, csv|null } listo para Discord.
function informeStats(s, { campos: camposTxt, filtro_sexo: filtro = 'todos', ordenar_por: orden = 'registro', formato = 'tabla' } = {}, { ahora = new Date() } = {}) {
  const { campos, desconocidos } = leerCampos(camposTxt);
  let filas = filtro === 'hombre' || filtro === 'mujer' ? s.filas.filter((f) => f.sexo === filtro) : s.filas.slice();
  const clave = ORDEN[orden] || ORDEN.registro;
  filas.sort((a, b) => { const x = clave(a), y = clave(b); return x == null ? 1 : y == null ? -1 : y - x; }); // mayor primero, vacíos al final
  const n = filas.length, sx = { hombre: 0, mujer: 0, otro: 0 };
  filas.forEach((f) => { sx[f.sexo] += 1; });
  const act = filas.filter((f) => f.activo7).length, ent = filas.reduce((t, f) => t + f.entrenos_totales, 0);
  const edades = filas.map((f) => f.edad).filter((e) => e != null);
  const resumen = [
    `**Cadencia · /stats** · ${diaMadrid(ahora)} · filtro: ${filtro === 'hombre' || filtro === 'mujer' ? filtro : 'todos'} · orden: ${ORDEN[orden] ? orden : 'registro'}`,
    `Usuarios: **${nf(n)}**${n !== s.total ? ` de ${nf(s.total)} (${pct(n, s.total)})` : ''} · Activos 7 días: **${nf(act)}** (${pct(act, n)})`,
    `Hombres: ${nf(sx.hombre)} (${pct(sx.hombre, n)}) · Mujeres: ${nf(sx.mujer)} (${pct(sx.mujer, n)}) · Otros: ${nf(sx.otro)} (${pct(sx.otro, n)})`,
    `Entrenos: **${nf(ent)}** (${nf(n ? ent / n : 0, 1)} por usuario) · Edad media: ${edades.length ? nf(edades.reduce((a, b) => a + b, 0) / edades.length, 1) : '—'}`,
    ...(desconocidos.length ? [`Campos ignorados: ${desconocidos.map((d) => `\`${corta(d, 20)}\``).join(', ')}`] : []),
  ].join('\n');
  const celdas = filas.map((f) => campos.map((k) => { const v = CAMPOS[k][1](f); return v == null ? '' : String(v); }));
  const cab = campos.map((k) => CAMPOS[k][0]);
  const csvTxt = () => '\uFEFF' + [cab, ...celdas].map((r) => r.map(celda).join(',')).join('\r\n') + '\r\n';
  if (formato !== 'csv') {
    const vis = celdas.map((r) => r.map((c) => corta(c.replace(/\s+/g, ' '), 24)));
    const ancho = cab.map((h, i) => Math.max(h.length, ...vis.map((r) => r[i].length)));
    const linea = (r) => r.map((c, i) => c.padEnd(ancho[i])).join('  ').trimEnd();
    const tabla = [linea(cab), ancho.map((a) => '-'.repeat(a)).join('  '), ...vis.map(linea)].join('\n');
    const contenido = `${resumen}\n\`\`\`text\n${tabla.replace(/```/g, "'''")}\n\`\`\``;
    if (contenido.length <= LIMITE_TABLA) return { contenido, csv: null };
    return { contenido: `${resumen}\nLa tabla no cabe en un mensaje: va en el CSV adjunto.`, csv: csvTxt() };
  }
  return { contenido: resumen, csv: csvTxt() };
}

module.exports = { calcular, mensaje, csv, COLUMNAS, informeStats, leerCampos };
