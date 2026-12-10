// Rutas limpias (History API). Firebase Hosting reescribe cualquier ruta a /index.html (firebase.json → rewrites).
// La URL se deriva del estado en cada render() (app.js → sincronizarRuta) y, al revés, aplicarRuta() pasa la URL al estado (arranque y botón Atrás).
export const TAB_RUTA = { inicio: '/inicio', entreno: '/entreno', nutricion: '/nutricion', progreso: '/forma-fisica', bici: '/bici', perfil: '/perfil' };
export const SUB_RUTA = { rango: '/rango', amigos: '/amigos' }; // subpestañas de Forma física con ruta propia
export const PAGINAS = ['terminos', 'privacidad', 'salud-e-ia', 'soporte', 'faq']; // con o sin sesión
const AUTH = { '/login': 'login', '/register': 'register', '/recuperar': 'recuperar' };

// → { tipo: 'raiz' } | { tipo: 'auth', modo } | { tipo: 'privada', tab, sub? } | { tipo: 'pagina', id } | { tipo: '404' }
export function leer(path) {
  const p = ('/' + String(path || '/').replace(/^\/+|\/+$/g, '')).toLowerCase();
  if (p === '/' || p === '/index.html') return { tipo: 'raiz' };
  if (AUTH[p]) return { tipo: 'auth', modo: AUTH[p] };
  const tab = Object.keys(TAB_RUTA).find((k) => TAB_RUTA[k] === p);
  if (tab) return { tipo: 'privada', tab };
  const sub = Object.keys(SUB_RUTA).find((k) => SUB_RUTA[k] === p);
  if (sub) return { tipo: 'privada', tab: 'progreso', sub };
  const id = p.slice(1);
  if (PAGINAS.includes(id)) return { tipo: 'pagina', id };
  return { tipo: '404' };
}

// Destino guardado al mandar a /login desde una ruta privada (se usa una vez tras iniciar sesión).
const CLAVE = 'cadencia-destino';
export const guardarDestino = (p) => { try { sessionStorage.setItem(CLAVE, p); } catch (e) { /* nada */ } };
export const tomarDestino = () => { try { const d = sessionStorage.getItem(CLAVE); sessionStorage.removeItem(CLAVE); return d; } catch (e) { return null; } };
