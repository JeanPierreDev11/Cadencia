// Portada pública de cadenciafit.app (visitante SIN sesión, en el navegador). Rediseño (81) sobre la portada de (74).
// Solo se pinta desde OB.bienvenidaHTML cuando no es la PWA instalada; con sesión, enter() entra directo en la app y esto no aparece.
// Las demos son locales (datos de ejemplo, sin red ni Firebase) y viven en el DOM: no tocan `st` ni llaman a render().
// Los botones que sí van a la app usan data-act (ob-empezar, auth-ingresar, legal-open, apoyo-open) y los atiende app.js como siempre.
import { esc, nf, I } from './util.js';
import { legalLinksHTML, redesHTML } from './legal.js';
import { selectorHTML, t } from '../src/i18n/index.js';

// Lockup oficial (la portada siempre es oscura): mismo archivo que se publica en public/.
const LOCKUP = (alto) => `<img class="lp-logo" src="/logo-horizontal-oscuro.svg" alt="Cadencia" width="${Math.round(alto * 1318 / 264)}" height="${alto}">`;
const NAV = [['lp-funciones', 'Funciones'], ['lp-cuerpo', 'Cuerpo 3D'], ['lp-nutri', 'Nutrición IA'], ['lp-coach', 'Coach AI'], ['lp-como', 'Cómo funciona']];
const CINTA = ['Carga por lado (kg/lado)', 'Repes unilaterales I/D', 'Maniquí 3D de fatiga', 'Códigos de barras gratis', 'Macros con foto', 'Ciclo semanal A/B automático', 'Coach AI con datos reales'];

/* ---------- demo del hero: una serie de verdad ---------- */
const HERO = { kg: 30, reps: 8, rir: 1, series: 3, base: 6240, descanso: 90 };
const volSerie = HERO.kg * 2 * HERO.reps; // por lado: kg × 2 × reps (misma regla que E.volumenSerie)
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const R_ANILLO = 44, C_ANILLO = 2 * Math.PI * R_ANILLO;

const heroMockHTML = () => `<div class="lp-mock" data-lp-hero aria-label="Demostración: entreno en vivo">
    <div class="lp-mock-top"><span class="lp-dot" aria-hidden="true"></span><span>Entreno en vivo · Push A</span><span class="lp-mock-min">42 min</span></div>
    <div class="lp-mock-ex">
      <div><b>Press inclinado con mancuernas</b><small>Carga por lado · sesión anterior 27,5 kg/lado × 8</small></div>
    </div>
    <div class="lp-sets" role="list">
      <div class="lp-set lp-set-h" aria-hidden="true"><span>Serie</span><span>kg/lado</span><span>Reps</span><span>RIR</span><span></span></div>
      ${Array.from({ length: HERO.series }, (_, i) => `<div class="lp-set" role="listitem" data-set="${i}"><span class="lp-set-n">${i + 1}</span><span>${HERO.kg}</span><span>${HERO.reps}</span><span>${HERO.rir}</span><span class="lp-set-ok" aria-hidden="true">${I.check}</span></div>`).join('')}
    </div>
    <button type="button" class="lp-done" data-lp="serie"><span data-lp-txt>Completar serie 1 · ${HERO.kg} kg/lado × ${HERO.reps} · RIR ${HERO.rir}</span></button>
    <div class="lp-mock-foot">
      <div class="lp-ring" aria-live="polite">
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="lp-ring-bg" cx="50" cy="50" r="${R_ANILLO}"/><circle class="lp-ring-fg" cx="50" cy="50" r="${R_ANILLO}" stroke-dasharray="${C_ANILLO.toFixed(1)}" stroke-dashoffset="${C_ANILLO.toFixed(1)}"/></svg>
        <div class="lp-ring-t"><b data-lp-reloj>${mmss(HERO.descanso)}</b><small data-lp-reloj-l>Descanso</small></div>
      </div>
      <div class="lp-tons"><small>Tonelaje de la sesión</small><b><span data-lp-ton>${nf(HERO.base)}</span> kg</b><small class="lp-tons-d" data-lp-ton-d>Cada serie suma ${nf(volSerie)} kg (${HERO.kg} × 2 × ${HERO.reps})</small>
        <button type="button" class="lp-skip" data-lp="saltar" hidden>Saltar descanso</button></div>
    </div>
  </div>`;

/* ---------- tarjeta 1: registro ---------- */
const regHTML = () => `<article class="lp-bento lp-b-reg lp-rv">
    <span class="lp-kick">${I.plates} Registro en sala</span>
    <h3>Registra cada serie al segundo</h3>
    <div class="lp-seg" role="group" aria-label="Tipo de carga">
      <button type="button" data-lp="modo" data-v="bi" aria-pressed="true">Bilateral</button>
      <button type="button" data-lp="modo" data-v="uni" aria-pressed="false">Por lado (I/D)</button>
    </div>
    <div class="lp-reg" data-lp-reg></div>
    <div class="lp-rir" role="group" aria-label="RIR">${[0, 1, 2, 3].map((r) => `<button type="button" data-lp="rir" data-v="${r}" aria-pressed="${r === 1}">RIR ${r}</button>`).join('')}</div>
    <p class="lp-ref-ant">Sesión anterior: <b>27,5 kg/lado × 8 · RIR 2</b> <span data-lp-delta>+2,5 kg/lado</span></p>
  </article>`;
const regFilas = (modo, rir) => (modo === 'bi'
  ? `<div class="lp-reg-row"><span>Ambos lados</span><b>30 kg/lado</b><b>× 8</b><em>RIR ${rir}</em></div>`
  : `<div class="lp-reg-row"><span>Izquierda</span><b>14 kg</b><b>× 10</b><em>RIR ${rir}</em></div><div class="lp-reg-row"><span>Derecha</span><b>14 kg</b><b>× 9</b><em>RIR ${rir}</em></div>`);
const regPie = (modo) => (modo === 'bi' ? 'Press inclinado · 30 kg/lado · volumen 480 kg' : 'Remo a una mano · volumen 266 kg (I + D)');

/* ---------- tarjeta 2: maniquí ---------- */
// m = músculos del modelo 3D (claves de CLAVES en js/vendor/cuerpo3d.js); col = color en el modelo (mismo tono que .lp-ze.<cls>).
const ZONAS = {
  pecho: { t: 'Pecho', estado: '94 % recuperado', cls: 'ok', col: '#22C55E', series: 12, nota: 'Listo para cargar hoy.', m: ['ch'] },
  espalda: { t: 'Espalda', estado: '62 % recuperado', cls: 'mid', col: '#F2C116', series: 14, nota: 'En recuperación activa.', m: ['la', 'mb', 'tp', 'lb'] },
  pierna: { t: 'Pierna', estado: '28 % recuperado', cls: 'bad', col: '#EF4444', series: 16, nota: 'Fatiga alta · Descansa 24–48 h.', m: ['qu', 'ha', 'gl', 'ca', 'ad', 'abd'] },
};
const cuerpoSVG = () => `<svg class="lp-body" viewBox="0 0 200 360" role="img" aria-label="Maniquí: pulsa una zona">
    <g class="lp-mz-base"><ellipse cx="100" cy="32" rx="17" ry="21"/><rect x="92" y="50" width="16" height="14" rx="3"/>
      <path d="M62 70Q100 60 138 70L146 92Q150 150 132 186L128 200H72L68 186Q50 150 54 92Z"/>
      <path d="M54 74Q40 80 38 110L34 160Q30 190 28 205L40 207Q46 170 50 150L58 110Z"/><path d="M146 74Q160 80 162 110L166 160Q170 190 172 205L160 207Q154 170 150 150L142 110Z"/>
      <path d="M70 196H130L134 222H66Z"/><path d="M78 304L96 304L94 350H82Z"/><path d="M122 304L104 304L106 350H118Z"/></g>
    <g class="lp-mz" data-z="espalda" data-lp="zona"><path d="M60 98Q66 120 70 150L78 172Q62 160 56 130Q55 110 60 98Z"/><path d="M140 98Q134 120 130 150L122 172Q138 160 144 130Q145 110 140 98Z"/></g>
    <g class="lp-mz" data-z="pecho" data-lp="zona"><path d="M70 84Q100 76 99 86L99 118Q84 124 70 114Q64 100 70 84Z"/><path d="M130 84Q100 76 101 86L101 118Q116 124 130 114Q136 100 130 84Z"/></g>
    <g class="lp-mz" data-z="pierna" data-lp="zona"><path d="M66 224L98 224L96 300Q88 306 78 300Q66 262 66 224Z"/><path d="M134 224L102 224L104 300Q112 306 122 300Q134 262 134 224Z"/></g>
  </svg>`;
const cuerpoHTML = () => `<article class="lp-bento lp-b-body lp-rv" id="lp-cuerpo">
    <span class="lp-kick">${I.body} Maniquí 3D de fatiga</span>
    <h3>Mira qué músculo está listo</h3>
    <div class="lp-body-in">
      <div class="lp-3d" data-lp-3d>${cuerpoSVG()}</div>
      <div class="lp-zinfo">
        <div class="lp-chips" role="group" aria-label="Zona">${Object.entries(ZONAS).map(([k, z]) => `<button type="button" data-lp="zona" data-z="${k}" aria-pressed="${k === 'pecho'}">${z.t}</button>`).join('')}</div>
        <div class="lp-zdato" data-lp-zona aria-live="polite"></div>
      </div>
    </div>
    <p class="lp-foot-n">${t('lp.cuerpo.ayuda')}</p>
  </article>`;
const zonaDatoHTML = (k) => { const z = ZONAS[k]; return `<span class="lp-zt">${z.t}</span><b class="lp-ze ${z.cls}">${z.estado}</b><span class="lp-zs"><b>${z.series}</b> series esta semana</span><small>${z.nota}</small>`; };

/* ---------- tarjeta 3: escáner ---------- */
// Plato de ejemplo con valores reales por gramaje (suma P 42 · C 55 · G 18 = 550 kcal). La corrección cambia el pollo por 100 g de
// jamón de pavo (P 20 · C 1 · G 2): P 26 · C 56 · G 16.
const PLATO = [['Pechuga de pollo (cocinada)', 115, 'P 36 · C 0 · G 4'], ['Arroz blanco (cocido)', 170, 'P 4 · C 48 · G 1'], ['Aguacate', 85, 'P 2 · C 7 · G 13']];
const escanerHTML = () => `<article class="lp-bento lp-b-scan lp-rv" id="lp-nutri">
    <span class="lp-kick">${I.barcode} Nutrición IA</span>
    <h3>Foto del plato, macros al momento</h3>
    <div class="lp-scan" data-lp-scan>
      <div class="lp-sc-top"><span>Plato escaneado</span><b>550 kcal</b></div>
      <ul class="lp-sc-list">${PLATO.map(([n, g, m], i) => `<li class="lp-tag" style="--i:${i}"><span>${n}</span><small>${g} g</small><b>${m}</b></li>`).join('')}</ul>
      <div class="lp-tag lp-sc-tot" style="--i:3"><span>Total</span><b>P 42 g · C 55 g · G 18 g</b></div>
      <i class="lp-laser" aria-hidden="true"></i>
    </div>
    <div class="lp-tag lp-sc-corr" style="--i:4">
      <p><span>Corrige con texto:</span> <q>son 100 g de jamón de pavo</q></p>
      <p class="lp-sc-cambio"><s>Pechuga de pollo (cocinada)</s> → <b>Jamón de pavo</b> <small>100 g</small></p>
      <p class="lp-sc-nuevo"><span>Recalculado</span> <b>P 26 g · C 56 g · G 16 g</b></p>
    </div>
    <span class="lp-free">${I.barcode} Escáner de códigos de barras 100 % gratis</span>
  </article>`;

/* ---------- tarjeta 4: ciclo semanal ---------- */
const CICLO = [
  { t: 'Semana 1/2', n: 'Push · Pull · Legs', dias: [['L', 'Push'], ['M', 'Pull'], ['X', 'Legs'], ['J', '—'], ['V', 'Push'], ['S', 'Pull']] },
  { t: 'Semana 2/2', n: 'Arnold Split', dias: [['L', 'Pecho/Espalda'], ['M', 'Hombro/Brazo'], ['X', 'Pierna'], ['J', '—'], ['V', 'Pecho/Espalda'], ['S', 'Hombro/Brazo']] },
];
const cicloHTML = () => `<article class="lp-bento lp-b-ciclo lp-rv">
    <span class="lp-kick">${I.swap} Ciclo semanal</span>
    <h3>Alterna rutinas sin pensar</h3>
    <button type="button" class="lp-ciclo-btn" data-lp="ciclo" aria-live="polite"><span data-lp-ciclo-t>Semana 1/2</span> ${I.swap} <span class="lp-muted">Semana 2/2</span></button>
    <ol class="lp-dias" data-lp-dias></ol>
    <div class="lp-swap">
      <span data-lp-maq>Prensa de piernas</span>
      <button type="button" data-lp="maq">Máquina ocupada · cambiar</button>
    </div>
  </article>`;
const diasHTML = (c) => CICLO[c].dias.map(([d, s]) => `<li class="${s === '—' ? 'off' : ''}"><b>${d}</b><span>${s === '—' ? 'Descanso' : s}</span></li>`).join('');
const MAQ = ['Prensa de piernas', 'Sentadilla hack', 'Sentadilla búlgara con mancuernas'];

/* ---------- tarjeta 5: progresión y PR ---------- */
const SERIE = [80, 82.5, 82.5, 85, 87.5, 87.5, 90, 92.5];
const px = (i) => 24 + i * 40, py = (v) => 136 - ((v - 76) / 20) * 116;
const graficaHTML = () => {
  const pts = SERIE.map((v, i) => `${px(i)},${py(v).toFixed(1)}`).join(' ');
  const ult = SERIE.length - 1;
  return `<article class="lp-bento lp-b-pr lp-rv">
    <span class="lp-kick">${I.trend} Analíticas y récords</span>
    <h3>Tu progresión, sin hojas de cálculo</h3>
    <div class="lp-chart" data-lp-chart>
      <svg viewBox="0 0 320 160" role="img" aria-label="1RM estimado de press banca: de 80 a 92,5 kg en 8 semanas">
        ${[80, 85, 90, 95].map((v) => `<line x1="20" x2="312" y1="${py(v).toFixed(1)}" y2="${py(v).toFixed(1)}" class="lp-grid-l"/><text x="0" y="${(py(v) + 4).toFixed(1)}" class="lp-ax">${v}</text>`).join('')}
        <polyline points="${pts}" class="lp-line" pathLength="1"/>
        ${SERIE.map((v, i) => `<circle cx="${px(i)}" cy="${py(v).toFixed(1)}" r="${i === ult ? 5 : 3}" class="lp-pt${i === ult ? ' pr' : ''}" style="--d:${i}"/>`).join('')}
      </svg>
      <span class="lp-prtag" style="left:${((px(ult) / 320) * 100).toFixed(1)}%;top:${((py(SERIE[ult]) / 160) * 100).toFixed(1)}%">NEW PR · 92,5 kg</span>
    </div>
    <p class="lp-foot-n">1RM estimado · press banca · 8 semanas · <b>+12,5 kg</b></p>
  </article>`;
};

/* ---------- Coach AI (simulación) ---------- */
const COACH = [
  { q: 'Analiza mi sesión de hoy', fuente: 'Coach AI · análisis del entreno (Pro)',
    a: () => `<p>Buena sesión de empuje: subiste carga y llevaste casi todo cerca del fallo.</p>
      <div class="lp-cards"><div><b>8,5</b><small>Nota /10</small></div><div><b>6720 kg</b><small>Tonelaje</small></div><div><b>9/14</b><small>Series a RIR 0–1</small></div></div>
      <ul class="lp-ul"><li>Press inclinado: <b>+2,5 kg/lado</b> respecto a la sesión anterior.</li><li>Para el 10: una serie más de elevaciones laterales, hoy tenían RIR 3.</li></ul>` },
  { q: 'Cámbiame press barra por mancuernas', fuente: 'Ajuste de rutina con IA · revisas antes de guardar',
    a: () => `<p>Propuesta para tu día de Push. Nada cambia hasta que la aceptes.</p>
      <div class="lp-diff"><div class="out"><small>Quitar</small><b>Press banca con barra</b><span>4 × 6–8</span></div><div class="in"><small>Añadir</small><b>Press banca con mancuernas</b><span>4 × 8–10 · kg por lado</span></div></div>
      <div class="lp-fake-btns"><span class="lp-fb-y">Aceptar cambio</span><span class="lp-fb-g">Descartar</span></div>` },
  { q: '¿Cuántas proteínas me faltan hoy?', fuente: 'Panel de Nutrición · cálculo con tus registros',
    a: () => `<p>Te faltan <b>38 g de proteína</b> para tu objetivo de 160 g.</p>
      ${[['Proteína', 122, 160], ['Carbohidratos', 180, 260], ['Grasa', 51, 70]].map(([n, v, o]) => `<div class="lp-mbar"><span>${n}</span><i><em style="width:${Math.round((v / o) * 100)}%"></em></i><b>${v}/${o} g</b></div>`).join('')}
      <p class="lp-muted">Un yogur proteico y 100 g de jamón de pavo lo cubren.</p>` },
];
const coachHTML = () => `<section class="lp-sec lp-coach" id="lp-coach" aria-labelledby="lp-coach-h">
    <div class="lp-coach-txt lp-rv">
      <span class="lp-kick">${I.brain} Coach AI</span>
      <h2 class="lp-h2" id="lp-coach-h">Pregunta. Te responde con tus números.</h2>
      <p class="lp-txt">El Coach AI lee tu entreno real: cargas, series, RIR y sesión anterior. Sin frases de póster.</p>
      <p class="lp-note">Simulación con datos de ejemplo. Cada respuesta indica qué parte de Cadencia la da.</p>
    </div>
    <div class="lp-chat lp-rv" data-lp-chat>
      <div class="lp-chat-top">${I.brain}<b>Coach AI</b><span class="lp-muted">Demo</span></div>
      <div class="lp-chat-log" data-lp-log aria-live="polite"><p class="lp-chat-empty">Elige una pregunta.</p></div>
      <div class="lp-chat-q">${COACH.map((c, i) => `<button type="button" data-lp="coach" data-v="${i}">${esc(c.q)}</button>`).join('')}</div>
    </div>
  </section>`;

/* ---------- cómo funciona + FAQ ---------- */
const PASOS = [
  ['Responde 11 preguntas', 'Nivel, material, días y objetivo. Calculamos tus calorías y una fecha estimada para tu meta.'],
  ['Entrena y registra', 'Tu rutina aparece cada día. Apuntas kg, reps y RIR en segundos; el descanso arranca solo.'],
  ['Ajusta con datos', 'Récords, volumen, fatiga y análisis del Coach AI para decidir la siguiente sesión.'],
];
const INSTALAR = [
  ['iPhone', 'Abre cadenciafit.app en Safari › Compartir › Añadir a pantalla de inicio.'],
  ['Android', 'Abre cadenciafit.app en Chrome › menú › Instalar aplicación.'],
  ['Ordenador', 'Úsala en el navegador o instálala desde el icono de la barra de direcciones.'],
];
const FAQ = [
  ['¿Cuánto cuesta?', 'Nada durante la beta abierta. No hay pagos ni se piden datos de tarjeta.'],
  ['¿Qué es gratis y qué es PRO?', 'Gratis: registro completo, hasta 3 rutinas y 3 ejercicios propios, escáner de códigos de barras sin límite, 1 análisis de plato con foto al día, 3 ajustes de rutina con IA al día, hidratación y check-in semanal. PRO: Coach AI, mapa de fatiga completo, RIR y drop sets en vivo, 10 ajustes de rutina al día, rutinas sin límite y más análisis de platos. Hoy PRO no se vende: puedes probarlo 7 días con la invitación de un amigo o apuntarte a la lista prioritaria desde tu perfil.'],
  ['¿Tengo que descargar algo de una tienda?', 'No. Cadencia es una web que se instala como app (PWA) en iPhone, Android y ordenador. Se actualiza sola.'],
  ['¿Puedo traer mi historial?', 'Sí. Importa entrenos en CSV desde Hevy, Strong o Cadencia, y exporta los tuyos cuando quieras (CSV o copia completa en JSON).'],
  ['¿Qué datos usa la IA?', 'Solo lo que le pides analizar: el entreno, la foto del plato o el cambio de rutina. Sin tu correo ni tu nombre. El detalle está en la Política de privacidad.'],
  ['¿Sustituye a un entrenador o a un médico?', 'No. Cadencia te da datos y sugerencias; ante una lesión o un problema de salud, consulta a un profesional.'],
];

export function portadaHTML(hayAvance, opts = {}) {
  const cta = hayAvance ? 'Seguir donde lo dejé' : 'Empezar gratis';
  const cinta = CINTA.map((t) => `<span><i aria-hidden="true"></i>${t}</span>`).join(''); // cinta fija (2.33): rombo delante de cada función
  return `<div class="lp">
    <header class="lp-top"><div class="lp-in lp-bar">
      <span class="lp-brand">${LOCKUP(24)}</span>
      <button type="button" class="lp-menu" data-lp="menu" aria-expanded="false" aria-controls="lp-nav" aria-label="Menú"><i></i><i></i><i></i></button>
      <nav class="lp-nav" id="lp-nav" aria-label="Secciones">${NAV.map(([id, t]) => `<a href="#${id}" data-lp="ir" data-v="${id}">${t}</a>`).join('')}</nav>
      <div class="lp-top-btns">
        ${selectorHTML('lp-lang')}
        <button type="button" class="lp-login" data-act="auth-ingresar">Iniciar sesión</button>
        <button type="button" class="lp-btn lp-btn-sm" data-act="ob-empezar">${hayAvance ? 'Seguir' : 'Empezar gratis'}</button>
      </div>
    </div></header>
    <main>
      <section class="lp-in lp-hero" aria-labelledby="lp-h1">
        <div class="lp-hero-txt">
          <span class="lp-badge">Beta abierta · Gratis</span>
          ${opts.refAviso || ''}
          <h1 class="lp-h1" id="lp-h1">Entrena, escanea y progresa. Sin ruido.</h1>
          <p class="lp-sub">Registro de fuerza al segundo, maniquí 3D de fatiga, nutrición con IA y escáner gratis, y un Coach AI que lee tus datos reales.</p>
          <div class="lp-cta">
            <button type="button" class="lp-btn" data-act="ob-empezar">${cta}</button>
            <p class="lp-nota">Sin anuncios · iPhone, Android y ordenador</p>
          </div>
        </div>
        ${heroMockHTML()}
      </section>
      <div class="lp-cinta" aria-label="${esc(CINTA.join(' · '))}"><div class="lp-cinta-in" aria-hidden="true">${cinta}</div></div>
      <section class="lp-in lp-sec" id="lp-funciones" aria-labelledby="lp-f">
        <h2 class="lp-h2 lp-rv" id="lp-f">Todo lo que haces en el gimnasio, en una app</h2>
        <div class="lp-bentos">${regHTML()}${cuerpoHTML()}${escanerHTML()}${cicloHTML()}${graficaHTML()}</div>
      </section>
      <div class="lp-in">${coachHTML()}</div>
      <section class="lp-in lp-sec" id="lp-como" aria-labelledby="lp-c">
        <h2 class="lp-h2 lp-rv" id="lp-c">Cómo funciona</h2>
        <ol class="lp-pasos">${PASOS.map(([t, d], i) => `<li class="lp-rv"><span class="lp-paso-n">0${i + 1}</span><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol>
        <div class="lp-pwa lp-rv">
          <h3>Sin tienda, sin esperas, sin anuncios</h3>
          <ul>${INSTALAR.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ul>
        </div>
      </section>
      <section class="lp-in lp-sec" aria-labelledby="lp-q">
        <h2 class="lp-h2 lp-rv" id="lp-q">Preguntas frecuentes</h2>
        <div class="lp-faq">${FAQ.map(([q, a]) => `<details class="lp-rv"><summary>${q}<span aria-hidden="true">${I.plus}</span></summary><p>${a}</p></details>`).join('')}</div>
      </section>
      <section class="lp-in lp-end" aria-labelledby="lp-e">
        <h2 class="lp-h2" id="lp-e">Tu plan, en unos minutos</h2>
        <p class="lp-txt">Responde 11 preguntas y empieza a registrar hoy. Gratis durante la beta.</p>
        <div class="lp-end-btns">
          <button type="button" class="lp-btn" data-act="ob-empezar">${hayAvance ? 'Seguir donde lo dejé' : 'Crear mi plan gratis'}</button>
          <button type="button" class="link lp-in-link" data-act="auth-ingresar">¿Ya tienes cuenta? Iniciar sesión</button>
        </div>
      </section>
    </main>
    <footer class="lp-foot"><div class="lp-in lp-foot-in">
      <span class="lp-brand sm">${LOCKUP(20)}</span>
      <span class="lp-meta">${opts.apoyo || ''}</span>
      ${redesHTML('lp-redes')}
      ${legalLinksHTML('lp-legal')}
    </div></footer>
  </div>`;
}

/* ================================================================== */
/* Interacción: se engancha tras cada render(). Limpia lo anterior.   */
/* ================================================================== */
let limpiar = null, entro = false;
export function enganchar(root) {
  if (limpiar) { limpiar(); limpiar = null; }
  const lp = root.querySelector('.lp');
  if (!lp) return;
  lp.classList.add('js-on');
  // Entrada del hero solo la primera vez (no al repintar por una hoja o el idioma) y cuando se va la pantalla de arranque (.boot.fin, index.html):
  // antes quedaría tapada por ella.
  if (!entro) {
    entro = true;
    const boot = document.querySelector('.boot'), entra = () => { const l = root.querySelector('.lp'); if (l) l.classList.add('lp-entra'); };
    if (!boot || boot.classList.contains('fin')) entra();
    else new MutationObserver((_, o) => { if (boot.classList.contains('fin')) { o.disconnect(); entra(); } }).observe(boot, { attributes: true, attributeFilter: ['class'] });
  }
  const q = (s) => lp.querySelector(s);
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timers = new Set();
  const espera = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };

  // Aparición al hacer scroll (y gráfica / escáner cuando entran en pantalla)
  // Una sola vez por bloque. Al mostrar uno se muestran también los anteriores: un salto por ancla o recargar a media página no deja nada oculto.
  const rvs = [...lp.querySelectorAll('.lp-rv')];
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => {
    const nuevos = es.filter((e) => e.isIntersecting || e.boundingClientRect.bottom < 0).map((e) => e.target);
    if (!nuevos.length) return;
    let n = 0;
    rvs.slice(0, Math.max(...nuevos.map((el) => rvs.indexOf(el))) + 1).forEach((el) => {
      if (el.classList.contains('is-in')) return;
      el.style.setProperty('--lp-d', (nuevos.includes(el) ? Math.min(n++, 4) * 70 : 0) + 'ms');
      el.classList.add('is-in'); io.unobserve(el);
    });
  }, { rootMargin: '0px 0px -10% 0px' }) : null;
  rvs.forEach((el) => (io ? io.observe(el) : el.classList.add('is-in')));

  // Hero: series, descanso y tonelaje
  const H = { hechas: 0, resto: 0, tic: null };
  const anillo = q('.lp-ring-fg'), reloj = q('[data-lp-reloj]'), relojL = q('[data-lp-reloj-l]'), saltar = q('[data-lp="saltar"]');
  const pintarReloj = () => {
    reloj.textContent = mmss(H.resto || (H.tic ? 0 : HERO.descanso));
    anillo.style.strokeDashoffset = String(C_ANILLO * (1 - (H.resto / HERO.descanso)));
    relojL.textContent = H.resto ? 'Descanso' : H.hechas ? 'A por la siguiente' : 'Descanso';
    saltar.hidden = !H.resto;
  };
  const pararReloj = () => { if (H.tic) clearInterval(H.tic); H.tic = null; H.resto = 0; pintarReloj(); };
  const arrancarReloj = () => {
    if (H.tic) clearInterval(H.tic);
    H.resto = HERO.descanso; pintarReloj();
    H.tic = setInterval(() => { H.resto = Math.max(0, H.resto - 1); pintarReloj(); if (!H.resto) { clearInterval(H.tic); H.tic = null; } }, 1000);
  };
  const pintarHero = () => {
    lp.querySelectorAll('.lp-set[data-set]').forEach((r) => r.classList.toggle('is-done', +r.dataset.set < H.hechas));
    const ton = q('[data-lp-ton]');
    ton.textContent = nf(HERO.base + H.hechas * volSerie);
    q('[data-lp-txt]').textContent = H.hechas >= HERO.series ? 'Ejercicio completado · repetir demo' : `Completar serie ${H.hechas + 1} · ${HERO.kg} kg/lado × ${HERO.reps} · RIR ${HERO.rir}`;
  };

  // Tarjetas
  const R = { modo: 'bi', rir: 1 };
  const pintarReg = () => {
    q('[data-lp-reg]').innerHTML = regFilas(R.modo, R.rir) + `<small class="lp-reg-pie">${regPie(R.modo)}</small>`;
    lp.querySelectorAll('[data-lp="modo"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === R.modo)));
    lp.querySelectorAll('[data-lp="rir"]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.v === R.rir)));
    q('[data-lp-delta]').textContent = R.modo === 'bi' ? '+2,5 kg/lado' : '+1 rep';
  };
  let zona = 'pecho';
  const pintarZona = () => {
    q('[data-lp-zona]').innerHTML = zonaDatoHTML(zona);
    lp.querySelectorAll('[data-lp="zona"]').forEach((el) => {
      const on = el.dataset.z === zona;
      if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', String(on));
      else { el.classList.toggle('on', on); el.setAttribute('data-st', ZONAS[el.dataset.z].cls); }
    });
    if (v3) { v3.elegir(null); v3.actualizar(cols3()); }
  };
  // Maniquí 3D: three.js y el modelo se piden solo cuando la tarjeta se acerca a la pantalla (no frenan la carga de la portada).
  // Hasta entonces, o si WebGL falla, se queda el SVG. Fuera de pantalla se pausa el dibujo.
  const caja3 = q('[data-lp-3d]');
  let v3 = null, pedido = false, fuera = false, vivo3 = true;
  const cols3 = () => Object.fromEntries(Object.entries(ZONAS).flatMap(([k, z]) => z.m.map((m) => [m, [z.col, k === zona ? 0.95 : 0.4]])));
  const deMusculo = (m) => Object.keys(ZONAS).find((k) => ZONAS[k].m.includes(m));
  const montar3 = () => import('./vendor/cuerpo3d.js')
    .then((M) => M.visor(caja3, 'hombre', cols3(), { touch: 'pan-y', onElegir: (m) => { const k = m && deMusculo(m); if (k) { zona = k; pintarZona(); } } }))
    .then((v) => {
      if (!vivo3) return v.destruir();
      v3 = v; v.pausa(fuera); v.actualizar(cols3());
      caja3.classList.add('is-3d'); caja3.setAttribute('role', 'img'); caja3.setAttribute('aria-label', 'Maniquí 3D de fatiga: arrastra para girar');
    })
    .catch(() => { /* sin WebGL o sin red: se queda el SVG */ });
  const io3 = caja3 && 'IntersectionObserver' in window ? new IntersectionObserver(([e]) => {
    fuera = !e.isIntersecting;
    if (!fuera && !pedido) { pedido = true; montar3(); }
    if (v3) v3.pausa(fuera);
  }, { rootMargin: '200px 0px' }) : null;
  if (io3) io3.observe(caja3);
  let ciclo = 0, maq = 0;
  const pintarCiclo = () => {
    q('[data-lp-ciclo-t]').textContent = CICLO[ciclo].t + ' · ' + CICLO[ciclo].n;
    q('.lp-ciclo-btn .lp-muted').textContent = CICLO[1 - ciclo].t;
    const ol = q('[data-lp-dias]');
    ol.innerHTML = diasHTML(ciclo);
    ol.classList.remove('flip'); void ol.offsetWidth; ol.classList.add('flip');
    q('[data-lp-maq]').textContent = MAQ[maq];
  };

  // Coach
  let ocupado = false;
  const log = q('[data-lp-log]');
  const msgYo = (c) => `<div class="lp-msg yo">${esc(c.q)}</div>`;
  const PENSANDO = '<div class="lp-msg ia cargando"><span class="lp-typing" aria-label="Analizando"><i></i><i></i><i></i></span></div>';
  const respuesta = (c) => `<small class="lp-src">${esc(c.fuente)}</small>${c.a()}`;
  const marcarPregunta = (i) => lp.querySelectorAll('[data-lp="coach"]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.v === i)));
  const preguntar = (i) => {
    if (ocupado) return;
    const c = COACH[i]; ocupado = true;
    marcarPregunta(i);
    lp.querySelectorAll('[data-lp="coach"]').forEach((b) => { b.disabled = true; });
    const vacio = log.querySelector('.lp-chat-empty'); if (vacio) vacio.remove();
    while (log.children.length > 4) log.firstElementChild.remove();
    log.insertAdjacentHTML('beforeend', msgYo(c) + PENSANDO);
    log.scrollTop = log.scrollHeight;
    espera(() => {
      const m = log.querySelector('.lp-msg.cargando');
      if (m) { m.classList.remove('cargando'); m.innerHTML = respuesta(c); }
      log.scrollTop = log.scrollHeight;
      ocupado = false;
      lp.querySelectorAll('[data-lp="coach"]').forEach((b) => { b.disabled = false; });
    }, quieto ? 150 : 1100);
  };

  const onClick = (e) => {
    const b = e.target.closest('[data-lp]');
    if (!b || !lp.contains(b)) return;
    const a = b.dataset.lp, v = b.dataset.v;
    if (a === 'menu') { const on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); return; }
    if (a === 'ir') { const m = lp.querySelector('.lp-menu'); m.setAttribute('aria-expanded', 'false'); e.preventDefault(); const s = document.getElementById(v); if (s && historia.irA) historia.irA(s); else if (s) s.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' }); }
    else if (a === 'serie') { if (H.hechas >= HERO.series) { H.hechas = 0; pararReloj(); } else { H.hechas++; if (H.hechas < HERO.series) arrancarReloj(); else pararReloj(); } pintarHero(); }
    else if (a === 'saltar') pararReloj();
    else if (a === 'modo') { R.modo = v; pintarReg(); }
    else if (a === 'rir') { R.rir = +v; pintarReg(); }
    else if (a === 'zona') { zona = b.dataset.z; pintarZona(); if (v3) v3.girarA(zona === 'espalda' ? 'back' : 'front'); }
    else if (a === 'ciclo') { ciclo = 1 - ciclo; pintarCiclo(); }
    else if (a === 'maq') { maq = (maq + 1) % MAQ.length; pintarCiclo(); }
    else if (a === 'coach') preguntar(+v);
  };
  lp.addEventListener('click', onClick);
  pintarHero(); pintarReloj(); pintarReg(); pintarZona(); pintarCiclo();

  // Scrollytelling (solo escritorio y sin «reducir movimiento»): GSAP y Lenis se piden aquí, no entran en la app ni en el móvil.
  // Los estados los marca el progreso del scroll; estas funciones solo pintan.
  const historia = {
    irA: null,
    // El tonelaje salta con cada ✓ (6240 → 6720 → 7200 → 7680): pintarHero() lo calcula con las series hechas.
    hero: (k) => {
      const n = Math.min(HERO.series, Math.floor(k * HERO.series + 1e-6));
      if (n !== H.hechas) { H.hechas = n; pintarHero(); }
    },
    zona: (i) => {
      const k = Object.keys(ZONAS)[i];
      if (k === zona) return;
      zona = k; pintarZona(); if (v3) v3.girarA(k === 'espalda' ? 'back' : 'front');
    },
    // 0 vacío · 1 escribiendo la pregunta · 2 enviada, pensando · 3 respuesta
    coach: (e) => {
      marcarPregunta(e ? 0 : -1);
      log.innerHTML = e < 2 ? '<p class="lp-chat-empty">Elige una pregunta.</p>' : msgYo(COACH[0]) + (e === 2 ? PENSANDO : `<div class="lp-msg ia">${respuesta(COACH[0])}</div>`);
    },
  };
  let soltarHistoria = null;
  if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    import('./portada-scroll.js').then((M) => { if (vivo3) soltarHistoria = M.montar(lp, historia); }).catch(() => { /* sin el módulo: portada sin scrollytelling */ });
  }

  limpiar = () => { if (soltarHistoria) soltarHistoria(); lp.removeEventListener('click', onClick); if (io) io.disconnect(); vivo3 = false; if (io3) io3.disconnect(); if (v3) v3.destruir(); if (H.tic) clearInterval(H.tic); timers.forEach(clearTimeout); };
}
