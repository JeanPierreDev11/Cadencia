// Configuración de la app.
// Con FIREBASE_CONFIG rellena, las cuentas y los datos se guardan en la nube (Firebase).
// Si lo pones a null, la app vuelve al "modo prueba" (datos solo en el dispositivo).

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDCT3X0DK1lMji6BWtC9h2SgpXknJfCB0M",
  authDomain: "cadencia-11cb6.firebaseapp.com",
  projectId: "cadencia-11cb6",
  storageBucket: "cadencia-11cb6.firebasestorage.app",
  messagingSenderId: "1098610128516",
  appId: "1:1098610128516:web:2de3814aa3179a46d534d1"
};

// Firebase App Check (reCAPTCHA v3): clave de SITIO, pública por diseño (la clave secreta vive en la consola de Firebase).
export const APPCHECK_SITE_KEY = '6LfEHC4uAAAAAA1k8h4skLI0Atrug4UnlEgzi1oo';

export const APP_NAME = 'Cadencia';

// Interruptor del ciclismo (pestaña Bici, rutas y mapas, Taller, Strava y tipo de entreno «Bici»).
// En false todo queda oculto; el código y los datos guardados se conservan. Poner true para volver a enseñarlo.
export const CICLISMO = false;

// Interruptor del inicio de sesión con Apple (botón «Continuar con Apple» en el registro y en «Iniciar sesión»).
// En false el botón queda oculto; `loginApple()` de data.js se conserva. Poner true para volver a enseñarlo (requiere Apple activado en Firebase Auth).
export const APPLE_LOGIN = false;

// Apoyo voluntario (75): enlace externo a Ko-fi en Perfil › Soporte y en el pie de la portada. Sin recompensas ni ventajas en la app.
// Cadena vacía = no se pinta ningún acceso. Sin «https://» se añade al pintar el enlace (apoyoHref en app.js).
export const APOYO_URL = 'ko-fi.com/cadenciafit';

// Beta Abierta (97): con true, TODA persona con sesión usa gratis las funciones PRO/IA (helper canUseProFeatures de pro.js).
// No toca isPro (corona, suscripción y Stripe siguen igual). Al terminar la beta: false aquí, en functions/index.js y en firestore.rules (betaOpenAccess).
export const BETA_OPEN_ACCESS = true;

// Referidos durante la beta: con true se oculta todo lo de «gana Cadencia PRO invitando» y Perfil muestra la tarjeta «Compartir la BETA».
// El enlace sigue llevando ?ref= y el canje se registra en silencio. Día del lanzamiento: false (ver CLAUDE.md).
export const IS_PUBLIC_BETA = true;
