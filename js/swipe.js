// Deslizar en horizontal cambia de pestaña (orden de la barra inferior); en Perfil, deslizar a la derecha vuelve a la pestaña anterior.
// Pulsa los mismos botones que el usuario (data-act="tab"), así reutiliza tabPrev, el fundido y el indicador.
const MIN_X = 50, RATIO = 1.6, BORDE = 28;

export function scrollHorizontal(el, hasta) {
  for (; el && el !== hasta && el.nodeType === 1; el = el.parentElement) {
    const ox = getComputedStyle(el).overflowX;
    if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth) return true;
  }
  return false;
}

// Devuelve el botón a pulsar, o null. dx > 0 = dedo de izquierda a derecha.
export function destino(root, dx) {
  const back = root.querySelector('.pf-back[data-act="tab"]');
  if (back) return dx > 0 ? back : null;
  const btns = [...root.querySelectorAll('.tabbar nav button[data-act="tab"]')];
  const i = btns.findIndex((b) => b.getAttribute('aria-current') === 'page');
  if (i < 0) return null;
  return btns[i + (dx < 0 ? 1 : -1)] || null;
}

export function iniciarSwipe(root) {
  let x0 = null, y0 = 0;
  root.addEventListener('touchstart', (e) => {
    x0 = null;
    const t = e.target;
    if (e.touches.length !== 1 || document.body.dataset.view !== 'main') return;
    if (document.body.classList.contains('noscroll') || root.querySelector('[role="dialog"], .sheet-back, #kp')) return; // modal, hoja o teclado de series abiertos
    if (t.closest('canvas, [data-no-swipe], input, textarea, select, [contenteditable="true"]') || scrollHorizontal(t, root)) return;
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
  }, { passive: true });
  root.addEventListener('touchend', (e) => {
    if (x0 == null) return;
    const p = e.changedTouches[0], dx = p.clientX - x0, dy = p.clientY - y0;
    x0 = null;
    if (Math.abs(dx) < MIN_X || Math.abs(dx) <= Math.abs(dy) * RATIO) return;
    const b = destino(root, dx);
    if (b) b.click();
  }, { passive: true });
  root.addEventListener('touchcancel', () => { x0 = null; }, { passive: true });

  // Borde izquierdo en Safari (no en la PWA instalada, que no tiene ese gesto): se cancela el touchstart para que Safari no
  // arranque su animación de «página anterior». Cancelarlo también quita el clic, así que un toque sin arrastre se reenvía a mano.
  // shortcut: en esa franja de 28 px tampoco se puede hacer scroll vertical; si molesta, bajar BORDE.
  let borde = null;
  if (!navigator.standalone) {
    root.addEventListener('touchstart', (e) => {
      borde = null;
      const p = e.touches[0];
      if (e.touches.length !== 1 || p.clientX >= BORDE || document.body.dataset.view !== 'main' || root.querySelector('[role="dialog"], .sheet-back')) return;
      e.preventDefault();
      borde = { t: e.target, x: p.clientX, y: p.clientY };
    }, { passive: false });
    root.addEventListener('touchend', (e) => {
      const b = borde; borde = null;
      const p = e.changedTouches[0];
      if (!b || Math.abs(p.clientX - b.x) > 10 || Math.abs(p.clientY - b.y) > 10) return;
      const el = b.t.closest && b.t.closest('input, textarea, select');
      if (el) el.focus(); else b.t.click();
    }, { passive: true });
    root.addEventListener('touchcancel', () => { borde = null; }, { passive: true });
  }
}
