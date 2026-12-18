// Scrollytelling de la portada pública (PC y móvil, sin «reducir movimiento"). Se carga bajo demanda desde portada.js,
// así que GSAP y Lenis no entran en la app. Todo lo atado al scroll usa scrub + ease "none": bajar avanza y subir rebobina
// exactamente al mismo estado. Los estados (series, zona, chat) salen del progreso, nunca de un temporizador.
// Debajo de 1024 px la portada va en una columna y el hero entero no cabe: se fija solo el mock (y solo el chat en el Coach),
// el índice lateral de funciones se oculta y la tarjeta que no quepa bajo la cabecera se encoge para verse entera.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { I, esc } from './util.js';

gsap.registerPlugin(ScrollTrigger);
export const CONSULTA = '(prefers-reduced-motion: no-preference)';
const entre = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));

// d: { hero(k), zona(i), coach(estado), irA } lo pone portada.js. Devuelve la limpieza.
export function montar(lp, d) {
  const mm = gsap.matchMedia();
  mm.add({ pc: '(min-width: 1024px) and ' + CONSULTA, movil: '(max-width: 1023.98px) and ' + CONSULTA }, (ctx) => {
    const movil = ctx.conditions.movil;
    lp.classList.add('is-story');
    const hh = lp.querySelector('.lp-top').offsetHeight;
    lp.style.setProperty('--lp-hh', hh + 'px');
    const libre = () => window.innerHeight - hh; // alto visible bajo la cabecera fija

    // Lenis: rueda suave en PC. Nada de scroll suave dentro de hojas ni del chat; parado si hay una hoja abierta (body.noscroll).
    const lenis = new Lenis({ lerp: 0.1, prevent: (n) => !!n.closest?.('.sheet, .sheet-back, .lp-chat-log'), virtualScroll: () => !document.body.classList.contains('noscroll') });
    lenis.on('scroll', ScrollTrigger.update);
    const tic = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(tic);
    gsap.ticker.lagSmoothing(0);

    /* ---- Hero → puente → escena 1 (registro de fuerza) ---- */
    const hero = lp.querySelector('.lp-hero'), txt = hero.querySelector('.lp-hero-txt'), mock = hero.querySelector('.lp-mock');
    const k = { v: 0 };
    // fromTo + immediateRender:false en todo lo atado al scroll: el valor de partida es fijo y rebobinar vuelve exactamente a él
    // (con .to, un refresh con la línea de tiempo al final dejaba grabado el estado final como inicio).
    const fijo = movil ? { trigger: mock, start: () => 'center ' + (hh + libre() / 2) } : { trigger: hero, start: () => 'top ' + hh };
    gsap.timeline({ defaults: { ease: 'none', immediateRender: false }, scrollTrigger: { ...fijo, end: () => '+=' + libre() * 1.2, pin: true, scrub: 1, invalidateOnRefresh: true } })
      .fromTo(txt, { opacity: 1 }, { opacity: movil ? 1 : 0.15, duration: 0.25 })
      .fromTo(mock.querySelectorAll('.lp-mock-top, .lp-mock-ex, .lp-done'), { opacity: 1 }, { opacity: 0.3, duration: 0.25 }, 0)
      .fromTo(k, { v: 0 }, { v: 1, duration: 0.65, onUpdate: () => d.hero(k.v) }, 0.25)
      .to({}, { duration: 0.1 }); // respiro con las 3 series hechas

    /* ---- Funciones: escenario fijo, una tarjeta en foco y la lista de la izquierda en sombra ---- */
    const bentos = lp.querySelector('.lp-bentos'), cards = [...bentos.querySelectorAll(':scope > .lp-bento')], N = cards.length;
    const nav = document.createElement('ol');
    nav.className = 'lp-story-nav';
    nav.innerHTML = cards.map((c, i) => `<li><button type="button" data-story="${i}">${c.querySelector('.lp-kick').innerHTML}<b>${esc(c.querySelector('h3').textContent)}</b></button></li>`).join('');
    bentos.prepend(nav);
    const items = [...nav.querySelectorAll('button')];
    gsap.set(cards.slice(1), { autoAlpha: 0, y: 24 });
    // móvil: la tarjeta más alta (Nutrición IA) no cabe bajo la cabecera; se encoge lo justo para verse entera
    const encoger = () => cards.forEach((c) => gsap.set(c, { scale: movil ? Math.min(1, (libre() - 24) / c.offsetHeight) : 1, transformOrigin: '50% 50%' }));
    encoger();
    ScrollTrigger.addEventListener('refreshInit', encoger);
    gsap.set(items.slice(1), { opacity: 0.3 });
    items[0].setAttribute('aria-current', 'true');
    const scan = lp.querySelector('.lp-b-scan .lp-scan'), laser = scan.querySelector('.lp-laser'), tags = [...lp.querySelectorAll('.lp-b-scan .lp-tag')];
    const pr = lp.querySelector('.lp-b-pr');
    gsap.set(tags, { opacity: 0, y: 6 });
    gsap.set([pr.querySelector('.lp-line'), ...pr.querySelectorAll('.lp-pt'), pr.querySelector('.lp-prtag')], { opacity: 0 });
    let ult = 0;
    const tl = gsap.timeline({ defaults: { ease: 'none', immediateRender: false }, scrollTrigger: {
      trigger: bentos, start: () => 'top ' + hh, end: () => '+=' + libre() * N * 0.8, pin: true, scrub: 1, invalidateOnRefresh: true,
      onUpdate: (st) => {
        const t = st.progress * tl.duration(), act = Math.min(N - 1, Math.floor(t + 0.15));
        if (act !== ult) { ult = act; items.forEach((b, i) => b.toggleAttribute('aria-current', i === act)); }
        d.zona(Math.min(2, Math.floor(entre(t, 1.05, 1.95) * 3))); // escena 2: pecho → espalda → pierna
      },
    } });
    for (let i = 1; i < N; i++) {
      // primero sale una y luego entra la otra: dos tarjetas a media opacidad una encima de otra se leen como un borrón
      tl.fromTo(cards[i - 1], { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -24, duration: 0.15 }, i - 0.15)
        .fromTo(cards[i], { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.15 }, i)
        .fromTo(items[i - 1], { opacity: 1 }, { opacity: 0.3, duration: 0.3 }, i - 0.15)
        .fromTo(items[i], { opacity: 0.3 }, { opacity: 1, duration: 0.3 }, i - 0.15);
    }
    // Escena 3: el láser recorre la ficha; aparecen los 3 alimentos, el total y, al final, la corrección
    tl.fromTo(laser, { opacity: 0 }, { opacity: 1, duration: 0.05 }, 2.1)
      .fromTo(laser, { y: 0 }, { y: () => scan.clientHeight - 2, duration: 0.3 }, 2.1)
      .fromTo(laser, { opacity: 1 }, { opacity: 0, duration: 0.05 }, 2.4);
    tags.forEach((g, i) => tl.fromTo(g, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.06 }, 2.15 + i * 0.1));
    // Analíticas: la línea, los puntos semana a semana y el récord al final
    tl.fromTo(pr.querySelector('.lp-line'), { opacity: 0 }, { opacity: 1, duration: 0.15 }, 4.05);
    pr.querySelectorAll('.lp-pt').forEach((p, i) => tl.fromTo(p, { opacity: 0 }, { opacity: 1, duration: 0.05 }, 4.1 + i * 0.06));
    tl.fromTo(pr.querySelector('.lp-prtag'), { opacity: 0 }, { opacity: 1, duration: 0.08 }, 4.65).to({}, { duration: 0.2 }, N - 0.2);
    const stTarjetas = tl.scrollTrigger;
    const irTarjeta = (i) => lenis.scrollTo(stTarjetas.start + ((i + 0.75) / tl.duration()) * (stTarjetas.end - stTarjetas.start));
    const onNav = (e) => { const b = e.target.closest('[data-story]'); if (b) irTarjeta(+b.dataset.story); };
    nav.addEventListener('click', onNav);

    /* ---- Escena 4: Coach AI, la pregunta se escribe al bajar y se borra al subir ---- */
    const coach = lp.querySelector('.lp-coach'), chips = coach.querySelector('.lp-chat-q');
    const caja = document.createElement('div');
    caja.className = 'lp-chat-in';
    caja.setAttribute('aria-hidden', 'true');
    caja.innerHTML = `<span class="lp-chat-esc"></span><i class="lp-caret"></i><span class="lp-send">${I.up}</span>`;
    chips.before(caja);
    const linea = caja.querySelector('.lp-chat-esc'), frase = chips.querySelector('[data-v="0"]').textContent.trim(); // ya traducida en el DOM
    let estado = -1;
    const chat = coach.querySelector('.lp-chat');
    const stCoach = gsap.timeline({ scrollTrigger: {
      trigger: movil ? chat : coach, start: () => 'center ' + (hh + libre() / 2), end: () => '+=' + libre() * 1.4, pin: true, scrub: 1, invalidateOnRefresh: true,
      onUpdate: (st) => {
        const p = st.progress, n = Math.round(entre(p, 0.1, 0.45) * frase.length);
        linea.textContent = p < 0.55 ? frase.slice(0, n) : '';
        caja.classList.toggle('on', n === frase.length && p < 0.55);
        const e = p < 0.1 ? 0 : p < 0.55 ? 1 : p < 0.65 ? 2 : 3;
        if (e !== estado) { estado = e; d.coach(e); }
      },
    } }) // la columna de texto sigue al 100 % mientras se escribe y baja a 0,45 (legible) cuando llega la respuesta; duración total 1 = progreso
      .fromTo(coach.querySelector('.lp-coach-txt'), { opacity: 1 }, { opacity: movil ? 1 : 0.45, ease: 'none', duration: 0.08, immediateRender: false }, 0.65)
      .to({}, { duration: 0.27 }).scrollTrigger;

    d.irA = (el) => {
      const i = cards.indexOf(el);
      if (i >= 0) irTarjeta(i);
      else if (el === coach) lenis.scrollTo(stCoach.start - (movil ? chat.offsetTop - coach.offsetTop : 0));
      else lenis.scrollTo(el, { offset: -(hh + 16) });
    };
    // Fuentes e imágenes cambian alturas: recalcular los tramos cuando estén
    if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
    addEventListener('load', ScrollTrigger.refresh, { once: true });

    return () => {
      lenis.destroy(); gsap.ticker.remove(tic); gsap.ticker.lagSmoothing(500, 33);
      nav.removeEventListener('click', onNav); nav.remove(); caja.remove();
      lp.classList.remove('is-story'); lp.style.removeProperty('--lp-hh'); d.irA = null;
      removeEventListener('load', ScrollTrigger.refresh); ScrollTrigger.removeEventListener('refreshInit', encoger);
    };
  });
  return () => mm.revert();
}
