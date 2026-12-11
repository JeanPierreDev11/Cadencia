// Amigos (Forma física → Amigos): perfil público resumido (publicProfiles/{uid}), solicitudes, enlace ?addFriend={uid}&code={inviteCode},
// clasificación entre amigos (rango, constancia y volumen de los últimos 7 días) y cara a cara «Tú vs. amigo».
import { esc, nf, todayISO, toast, lsGet, lsSet, I } from './util.js';
import * as E from './entreno.js';
import { RANGOS, SIN_DATOS, GRUPOS } from '../src/utils/strengthRanking.js';
import { emblemaSVG } from './rango.js';

export const AMIGO_URL = 'https://cadenciafit.app/?addFriend=';
const CLAVE_INV = 'cadencia-amigo', CLAVE_COD = 'cadencia-amigo-code';
// Código del enlace de invitación (users/{uid}.inviteCode, privado): con él la amistad se crea sin aprobación; se puede regenerar o desactivar.
// Sin código válido, aceptar la invitación manda una solicitud normal.
export const CODIGO_OK = /^[A-Za-z0-9]{16,40}$/;
export function nuevoCodigo() {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', b = crypto.getRandomValues(new Uint8Array(24));
  return [...b].map((x) => abc[x % abc.length]).join(''); // 24 × log2(62) ≈ 143 bits (el sesgo del módulo es despreciable)
}
export const enlaceInvitacion = (uid, code) => AMIGO_URL + encodeURIComponent(uid) + (code ? '&code=' + code : '');
const DIV = ['III', 'II', 'I'];
export const normNombre = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export const rangoDe = (id) => RANGOS.find((r) => r.id === id) || SIN_DATOS;
export const nombreRango = (p) => (p.globalRank ? `${rangoDe(p.globalRank).n}${p.globalDivision ? ` ${p.globalDivision}` : ''}` : SIN_DATOS.n);
// Orden de liga: rango, división (III < II < I) y RP dentro de la división.
export const puntosLiga = (p) => (p.globalRank ? RANGOS.findIndex((r) => r.id === p.globalRank) * 1000 + Math.max(0, DIV.indexOf(p.globalDivision)) * 100 + (p.rpProgress || 0) : -1);

// Enlace de invitación: se guarda al abrir la app (sobrevive al registro) y se quita de la barra de direcciones.
(function capturarInvitacion() {
  try {
    const u = new URL(location.href), v = u.searchParams.get('addFriend');
    if (v == null) return;
    const c = u.searchParams.get('code');
    if (/^[A-Za-z0-9_-]{6,64}$/.test(v)) { lsSet(CLAVE_INV, v); lsSet(CLAVE_COD, c && CODIGO_OK.test(c) ? c : null); }
    u.searchParams.delete('addFriend'); u.searchParams.delete('code');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  } catch (e) { /* sin URL o sin historial */ }
})();

// Datos que se comparten (solo esto sale de users/{uid}). d = datosRango(); ws = entrenos; racha = semanas seguidas.
export function perfilPublico({ uid, perfil = {}, nombreAuth = '', fotoAuth = '', d, ws = [], racha = 0, hoy = todayISO() }) {
  const R = d && d.R, ok = !!(R && R.ok), desde = E.addDays(hoy, -6), semana = ws.filter((w) => w.fecha >= desde && w.fecha <= hoy);
  const muscleRanks = {};
  if (ok) for (const g of R.grupos) if (!g.sinDatos) muscleRanks[g.id] = { r: g.rango.id, d: g.nivel.div || '', s: Math.round(g.score) };
  const nombre = String(perfil.nombreCompleto || perfil.nombre || nombreAuth || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  return {
    uid, username: String(perfil.usuario || '').toLowerCase().slice(0, 20), displayName: nombre, nameLower: normNombre(nombre),
    photoURL: String(perfil.fotoUrl || fotoAuth || '').slice(0, 500),
    globalRank: ok ? R.rango.id : '', globalDivision: ok ? R.nivel.div || '' : '', rpProgress: ok ? R.nivel.pct : 0,
    symmetryScore: ok && R.simetria != null ? R.simetria : null, muscleRanks,
    weeklyWorkouts: semana.length, weeklyVolumeKg: perfil.hideWeights ? null : Math.round(semana.reduce((a, w) => a + E.volumenDe(w), 0)),
    currentStreak: racha, hideWeights: !!perfil.hideWeights,
  };
}

// Clasificación: filtro 'rango' | 'constancia' | 'volumen'. Devuelve copias ordenadas (los empates, por nombre).
export function ordenar(lista, filtro) {
  const k = filtro === 'constancia' ? (p) => (p.weeklyWorkouts || 0) * 1000 + (p.currentStreak || 0)
    : filtro === 'volumen' ? (p) => (p.weeklyVolumeKg == null ? -1 : p.weeklyVolumeKg) : puntosLiga;
  return [...lista].sort((a, b) => k(b) - k(a) || String(a.displayName).localeCompare(String(b.displayName)));
}
// Cara a cara por grupo: quién va por delante (nota del grupo; sin datos = 0).
export function duelo(yo, el) {
  const grupos = GRUPOS.map((g) => {
    const a = (yo.muscleRanks || {})[g.id], b = (el.muscleRanks || {})[g.id], sa = a ? a.s : 0, sb = b ? b.s : 0;
    return { id: g.id, n: g.n, a, b, gana: sa > sb ? 'a' : sb > sa ? 'b' : '' };
  });
  return { yo, el, grupos, a: grupos.filter((g) => g.gana === 'a').length, b: grupos.filter((g) => g.gana === 'b').length };
}

export function crearAmigos(ctx) {
  const { st, render } = ctx;
  const api = new Proxy({}, { get: (_, k) => ctx.api[k] });
  const A = () => (st.am = st.am || { lista: [], recibidas: [], enviadas: [], filtro: 'rango', q: '', res: null, cargado: 0 });
  const yo = () => perfilPublico({ uid: st.user.uid, perfil: st.profile || {}, nombreAuth: st.user.name, fotoAuth: st.user.photo, d: ctx.rango(), ws: st.workouts, racha: ctx.racha() });

  // Perfil público: se reescribe solo si cambia, 4 s después del último render (cubre entrenos guardados y cambios de perfil).
  let ultimo = '', timer = 0;
  async function sincronizar() {
    if (!st.user || !st.profile || st.view !== 'main') return;
    const p = yo(), k = JSON.stringify(p);
    if (k === ultimo) return;
    ultimo = k;
    try { await api.savePublicProfile(st.user.uid, p); } catch (e) { ultimo = ''; }
  }
  const programar = () => { clearTimeout(timer); timer = setTimeout(sincronizar, 4000); };

  async function cargar() {
    if (!st.user) return;
    const a = A(), me = st.user.uid;
    try {
      const [uids, req] = await Promise.all([api.listFriends(me), api.friendRequests(me)]);
      a.lista = uids.length ? await api.getPublicProfiles(uids) : [];
      a.uids = uids; a.recibidas = req.recibidas; a.enviadas = req.enviadas; a.cargado = Date.now(); a.error = '';
    } catch (e) { a.error = 'No se han podido cargar tus amigos. Revisa la conexión.'; }
    await invitacion();
    render();
  }
  // Enlace ?addFriend=: tarjeta para aceptar en un toque (si no es uno mismo ni ya es amigo).
  async function invitacion() {
    const uid = lsGet(CLAVE_INV); if (!uid) return;
    const a = A();
    if (uid === st.user.uid || (a.uids || []).includes(uid)) { lsSet(CLAVE_INV, null); lsSet(CLAVE_COD, null); return; }
    try { const [p] = await api.getPublicProfiles([uid]); if (p) st.amInv = p; else lsSet(CLAVE_INV, null); } catch (e) { /* se reintenta al volver */ }
  }

  const avatar = (p, cls = '') => `<span class="am-av ${cls}">${p.photoURL ? `<img src="${esc(p.photoURL)}" alt="" referrerpolicy="no-referrer">` : esc((p.inicial || p.displayName || p.username || '?').charAt(0).toUpperCase())}</span>`;
  const quien = (p) => `<span class="am-q"><b>${esc(p.displayName || `@${p.username}`)}</b>${p.username ? `<small>@${esc(p.username)}</small>` : ''}</span>`;
  const valor = (p, f) => (f === 'constancia' ? `<b class="num">${p.weeklyWorkouts || 0}</b> <small>${(p.weeklyWorkouts || 0) === 1 ? 'entreno' : 'entrenos'} · racha ${p.currentStreak || 0}</small>`
    : f === 'volumen' ? (p.weeklyVolumeKg == null ? '<small>Oculto</small>' : `<b class="num">${nf(p.weeklyVolumeKg)}</b> <small>kg</small>`)
    : `<b style="color:${rangoDe(p.globalRank).color}">${esc(nombreRango(p))}</b>`);
  const estado = (uid) => { const a = A(); return (a.uids || []).includes(uid) ? 'amigo' : a.recibidas.some((r) => r.from === uid) ? 'recibida' : a.enviadas.some((r) => r.to === uid) ? 'enviada' : ''; };
  const resultados = () => {
    const a = A();
    if (!a.q || a.q.length < 2) return '';
    if (a.res == null) return '<p class="small muted">Buscando…</p>';
    const r = a.res.filter((p) => p.uid !== st.user.uid);
    if (!r.length) return '<p class="small muted">Nadie con ese nombre o @usuario.</p>';
    return r.map((p) => { const e = estado(p.uid);
      const b = e === 'amigo' ? '<span class="small muted">Amigos</span>' : e === 'enviada' ? '<span class="small muted">Enviada</span>'
        : e === 'recibida' ? `<button type="button" class="btn small" data-act="am-ok" data-v="${esc(p.uid)}">Aceptar</button>` : `<button type="button" class="btn small" data-act="am-add" data-v="${esc(p.uid)}">Añadir</button>`;
      return `<div class="am-fila">${avatar(p)}${quien(p)}${b}</div>`; }).join('');
  };

  function viewHTML() {
    const a = A(); if (!a.cargado && !a.cargando) { a.cargando = true; cargar().finally(() => { a.cargando = false; }); }
    const pub = yo(), me = { ...pub, displayName: 'Tú', inicial: pub.displayName || pub.username, esYo: true }, f = a.filtro, todos = ordenar([me, ...a.lista], f);
    const podio = todos.slice(0, 3), orden = [podio[1], podio[0], podio[2]].filter(Boolean);
    const fila = (p, i) => `<button type="button" class="am-fila am-rk${p.esYo ? ' yo' : ''}"${p.esYo ? ' disabled' : ` data-act="am-vs" data-v="${esc(p.uid)}"`}><span class="am-pos num">${i + 1}</span>${avatar(p)}${quien(p)}<span class="am-val">${valor(p, f)}</span></button>`;
    const inv = `<section class="card am-inv"><h2>Entrena con tus colegas</h2><p class="small muted">Compara tu rango, tu constancia y tu volumen de la semana con tus amigos.</p>
      <button type="button" class="btn block" data-act="am-invitar">${I.share}<span>Invitar colega</span></button>
      ${(st.profile || {}).inviteCode ? '<div class="am-enlace"><button type="button" class="btn quiet" data-act="am-enlace-nuevo">Nuevo enlace</button><button type="button" class="btn quiet" data-act="am-enlace-off">Desactivar enlace</button></div>' : ''}</section>`;
    const busca = `<section class="card am-busca"><label class="field"><span>Buscar amigos</span><input class="input" type="search" data-am-q value="${esc(a.q)}" placeholder="@usuario o nombre" autocomplete="off" autocapitalize="none" enterkeyhint="search"></label>
      <div id="am-res" class="am-res">${resultados()}</div></section>`;
    const rec = a.recibidas.length ? `<section class="card am-sol"><h2>Solicitudes · ${a.recibidas.length}</h2>${a.recibidas.map((r) => `<div class="am-fila">${avatar({ photoURL: r.fromPhoto, displayName: r.fromName, username: r.fromUsername })}${quien({ displayName: r.fromName, username: r.fromUsername })}
      <span class="am-btns"><button type="button" class="btn small" data-act="am-ok" data-v="${esc(r.from)}">Aceptar</button><button type="button" class="iconbtn" data-act="am-no" data-v="${esc(r.from)}" aria-label="Rechazar">${I.close}</button></span></div>`).join('')}</section>` : '';
    const rk = `<section class="card am-rank"><h2>Clasificación</h2>
      <div class="seg" role="group" aria-label="Ordenar por">${[['rango', 'Rango'], ['constancia', 'Constancia'], ['volumen', 'Volumen']].map(([v, l]) => `<button type="button" data-act="am-f" data-v="${v}" aria-pressed="${f === v}">${l}</button>`).join('')}</div>
      <p class="small muted">${f === 'rango' ? 'Por liga y división actual.' : f === 'constancia' ? 'Entrenos de los últimos 7 días y racha activa.' : 'Kilos movidos en los últimos 7 días.'}</p>
      ${a.lista.length ? `<div class="am-podio">${orden.map((p) => { const i = todos.indexOf(p); return `<button type="button" class="am-pd p${i + 1}${p.esYo ? ' yo' : ''}"${p.esYo ? ' disabled' : ` data-act="am-vs" data-v="${esc(p.uid)}"`}>${avatar(p, 'big')}<b class="am-pdn">${esc(p.displayName)}</b><span class="am-val">${valor(p, f)}</span><span class="am-pdb num">${i + 1}</span></button>`; }).join('')}</div>` : ''}
      <div class="am-lista">${todos.map(fila).join('')}</div>
      ${a.lista.length ? '<p class="small muted">Toca a un amigo para ver el cara a cara.</p>' : '<p class="small muted">Aún no tienes amigos en Cadencia. Invita a tu compañero de gimnasio o búscalo arriba.</p>'}
    </section>`;
    const env = a.enviadas.length ? `<section class="card am-env"><h2>Enviadas</h2>${a.enviadas.map((r) => `<div class="am-fila"><span class="am-q"><b>${esc(r.toName || 'Solicitud pendiente')}</b><small>Pendiente</small></span><button type="button" class="btn ghost small" data-act="am-cancel" data-v="${esc(r.to)}">Cancelar</button></div>`).join('')}</section>` : '';
    const priv = `<section class="card"><button type="button" class="cp-tgl am-priv" role="switch" aria-checked="${!!(st.profile || {}).hideWeights}" data-act="am-ocultar"><span>Ocultar mis kilos a mis amigos</span><span class="switch" aria-checked="${!!(st.profile || {}).hideWeights}" aria-hidden="true"><i></i></span></button></section>`;
    return (a.error ? `<p class="small muted">${a.error}</p>` : '') + rec + rk + inv + busca + env + priv;
  }

  // Hoja del cara a cara y tarjeta de la invitación por enlace.
  const lado = (p, cls) => `<div class="vs-lado ${cls}">${emblemaSVG(rangoDe(p.globalRank), 56)}<span class="vs-nom">${cls === 'a' ? 'Tú' : esc(p.displayName || `@${p.username}`)}</span><b style="color:${rangoDe(p.globalRank).color}">${esc(nombreRango(p))}</b></div>`;
  const cifra = (x, y, n, fmt = (v) => nf(v), nada = '—') => { const g = x != null && y != null ? (x > y ? 'a' : y > x ? 'b' : '') : ''; return `<div class="vs-cifra"><b class="num${g === 'a' ? ' g' : ''}">${x == null ? nada : fmt(x)}</b><span>${n}</span><b class="num${g === 'b' ? ' g' : ''}">${y == null ? nada : fmt(y)}</b></div>`; };
  const chip = (m) => (m ? `<i style="background:${rangoDe(m.r).color}"></i>${esc(`${rangoDe(m.r).n}${m.d ? ` ${m.d}` : ''}`)}` : '<i></i>Sin datos');
  function vsHTML() {
    const el = A().lista.find((p) => p.uid === st.amVs); if (!el) return '';
    const D = duelo(yo(), el), borrar = st.amBorrar === el.uid;
    return `<div class="sheet-back" data-act="am-vs-x"></div>
    <div class="sheet am-vs" role="dialog" aria-modal="true" aria-label="Cara a cara">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:44px"></span><h2>Cara a cara</h2><button type="button" class="iconbtn" data-act="am-vs-x" aria-label="Cerrar">${I.close}</button></div>
      <div class="sheet-list">
        <div class="vs-top">${lado(D.yo, 'a')}<span class="vs-x">VS</span>${lado(el, 'b')}</div>
        <div class="vs-marc"><b class="num">${D.a}</b><span>grupos por delante</span><b class="num">${D.b}</b></div>
        ${cifra(D.yo.symmetryScore, el.symmetryScore, 'Simetría', (v) => `${v} %`)}
        ${cifra(D.yo.weeklyWorkouts, el.weeklyWorkouts, 'Entrenos (7 días)')}
        ${cifra(D.yo.currentStreak, el.currentStreak, 'Racha (semanas)')}
        ${cifra(D.yo.weeklyVolumeKg, el.weeklyVolumeKg, 'Volumen (kg, 7 días)', undefined, 'Oculto')}
        <span class="rk-lab">Músculo a músculo</span>
        ${D.grupos.map((g) => `<div class="vs-g ${g.gana}"><span class="vs-chip a">${chip(g.a)}</span><b>${esc(g.n)}</b><span class="vs-chip b">${chip(g.b)}</span></div>`).join('')}
        <button type="button" class="btn ghost small am-quitar" data-act="am-quitar" data-v="${esc(el.uid)}">${borrar ? 'Pulsa otra vez para quitarlo de amigos' : 'Quitar de amigos'}</button>
      </div>
      <div class="sheet-foot"><button type="button" class="btn block" data-act="cp-duelo" data-v="${esc(el.uid)}">${I.share}<span>Compartir duelo</span></button></div>
    </div>`;
  }
  function invHTML() {
    const p = st.amInv;
    return `<div class="sheet-back" data-act="am-inv-x"></div>
    <div class="sheet short am-invs" role="dialog" aria-modal="true" aria-label="Invitación de amistad">
      <div class="sheet-grab"></div>
      <div class="sheet-head"><span style="width:44px"></span><h2>Invitación</h2><button type="button" class="iconbtn" data-act="am-inv-x" aria-label="Cerrar">${I.close}</button></div>
      <div class="am-invc">${avatar(p, 'big')}<b>${esc(p.displayName || `@${p.username}`)}</b>${p.username ? `<small class="muted">@${esc(p.username)}</small>` : ''}
        <p class="small muted">Te invita a ser su compañero de entreno en Cadencia: veréis vuestra clasificación y el cara a cara.</p></div>
      <div class="sheet-foot"><button type="button" class="btn block" data-act="am-inv-ok">Aceptar amistad</button><button type="button" class="btn ghost block" data-act="am-inv-x">Ahora no</button></div>
    </div>`;
  }
  const sheet = () => (st.amInv ? invHTML() : st.amVs ? vsHTML() : '');

  // Datos del sticker del duelo (compartir.js).
  const dueloDatos = (uid) => { const el = A().lista.find((p) => p.uid === uid); return el ? duelo({ ...yo(), displayName: (st.profile || {}).usuario ? `@${st.profile.usuario}` : 'Tú' }, el) : null; };

  async function invitar() {
    let code = (st.profile || {}).inviteCode;
    if (!code) { code = nuevoCodigo(); st.profile.inviteCode = code; ctx.saveProfile({ inviteCode: code }); render(); } // ya salen «Nuevo enlace» y «Desactivar enlace»
    sincronizar(); // sin esperar: navigator.share debe salir del gesto del toque
    const url = enlaceInvitacion(st.user.uid, code), text = 'Entrena conmigo en Cadencia y compara tu rango con el mío.';
    try { if (navigator.share) { await navigator.share({ title: 'Cadencia', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Enlace copiado'); } catch (e) { toast(url); }
  }
  async function hacerAmigo(uid, msg = '¡Ya sois amigos!') {
    try { await api.addFriend(st.user.uid, uid); toast(msg); } catch (e) { toast(ctx.errorText(e)); }
    await cargar();
  }

  // Acciones am-* (devuelve true si la ha atendido) y cp-duelo lo abre compartir.js con dueloDatos.
  async function click(act, v) {
    const a = A();
    switch (act) {
      case 'am-f': a.filtro = v; render(); return true;
      case 'am-vs': st.amVs = v; st.amBorrar = null; render(); return true;
      case 'am-vs-x': st.amVs = null; render(); return true;
      case 'am-invitar': await invitar(); return true;
      case 'am-add': {
        const p = (a.res || []).find((x) => x.uid === v); if (!p) return true;
        try { await api.sendFriendRequest(yo(), p); toast('Solicitud enviada'); } catch (e) { toast(ctx.errorText(e)); }
        await cargar(); return true;
      }
      case 'am-ok': await hacerAmigo(v); return true;
      case 'am-no': case 'am-cancel': {
        try { await api.deleteFriendRequest(act === 'am-no' ? v : st.user.uid, act === 'am-no' ? st.user.uid : v); } catch (e) { toast(ctx.errorText(e)); }
        await cargar(); return true;
      }
      case 'am-quitar':
        if (st.amBorrar !== v) { st.amBorrar = v; render(); return true; }
        try { await api.removeFriend(st.user.uid, v); toast('Amigo quitado'); } catch (e) { toast(ctx.errorText(e)); }
        st.amVs = null; st.amBorrar = null; await cargar(); return true;
      case 'am-ocultar': { const on = !(st.profile || {}).hideWeights; st.profile.hideWeights = on; ctx.saveProfile({ hideWeights: on }); render(); return true; }
      case 'am-inv-x': st.amInv = null; lsSet(CLAVE_INV, null); lsSet(CLAVE_COD, null); render(); return true;
      case 'am-inv-ok': {
        const p = st.amInv, code = lsGet(CLAVE_COD); st.amInv = null; lsSet(CLAVE_INV, null); lsSet(CLAVE_COD, null);
        try { await api.addFriend(st.user.uid, p.uid, code); toast('¡Ya sois amigos!'); } catch (e) {
          // código caducado, desactivado o enlace antiguo sin código: queda como solicitud pendiente
          if (e && e.code === 'permission-denied') { try { await api.sendFriendRequest(yo(), p); toast('Solicitud enviada'); } catch (e2) { toast(ctx.errorText(e2)); } } else toast(ctx.errorText(e));
        }
        await cargar(); return true;
      }
      case 'am-enlace-nuevo': { const code = nuevoCodigo(); st.profile.inviteCode = code; ctx.saveProfile({ inviteCode: code }); toast('Nuevo enlace creado: el anterior ya no sirve'); render(); return true; }
      case 'am-enlace-off': st.profile.inviteCode = null; ctx.saveProfile({ inviteCode: null }); toast('Enlace de invitación desactivado'); render(); return true;
      default: return false;
    }
  }
  // Buscador: espera 350 ms tras la última tecla y pinta solo la lista (sin render: no se pierde el foco).
  let tq = 0;
  function input(t) {
    if (t.dataset.amQ == null) return false;
    const a = A(), q = t.value.trim().replace(/^@/, ''); a.q = t.value; a.res = null;
    const caja = () => document.getElementById('am-res');
    clearTimeout(tq);
    if (caja()) caja().innerHTML = resultados();
    if (q.length < 2) return true;
    tq = setTimeout(async () => {
      try { a.res = await api.searchProfiles(normNombre(q)); } catch (e) { a.res = []; }
      if (a.q === t.value && caja()) caja().innerHTML = resultados();
    }, 350);
    return true;
  }
  const pendientes = () => A().recibidas.length;

  return { viewHTML, sheet, click, input, cargar, programar, pendientes, dueloDatos };
}
