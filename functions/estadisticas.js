'use strict';
// Analíticas internas agregadas (dailyDiscordReport y discordStatsEndpoint de index.js). Lógica pura, sin Firebase.
// Nunca sale de aquí nombre, usuario, correo ni uid completo: solo cifras agregadas y, en el CSV, los 8 primeros caracteres del uid.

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

// usuarios: [{ uid, perfil (users/{uid} o null), authCreado, authActivo }]; entrenos: [{ uid, fecha, ejercicios }]; plan(perfil) → texto.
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
  const filas = usuarios.map(({ uid, perfil, authCreado, authActivo }) => {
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

module.exports = { calcular, mensaje, csv, COLUMNAS };
