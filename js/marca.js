// GENERADO por herramientas/logo/logo.py: no editar a mano.
// Compás 3 + 1 (todo lo que no sea 16–32 px) y C lisa (16–32 px), en la rejilla de 256.
export const COMPAS = 'M187.33 179.33A74 74 0 0 1 87.86 184.04L113.54 158.36A38 38 0 0 0 161.87 153.87ZM77.96 174.14A74 74 0 0 1 77.96 79.86L103.64 105.54A38 38 0 0 0 103.64 148.46ZM87.86 69.96A74 74 0 0 1 187.33 74.67L161.87 100.13A38 38 0 0 0 113.54 95.64Z';
export const LISA = 'M235.33 96A112 112 0 1 0 235.33 160H183.43A64 64 0 1 1 183.43 96Z';
export const AMARILLO = '#F2C116';
export const NEGRO = '#0E0E11';
// Isotipo con baldosa (como el icono de la app).
export const isotipoSVG = (cls = '', d = COMPAS) => `<svg class="${cls}" viewBox="0 0 256 256" aria-hidden="true"><rect width="256" height="256" fill="${AMARILLO}"/><path fill="${NEGRO}" d="${d}"/></svg>`;
// Solo la figura, en currentColor. viewBox cuadrado centrado en el eje del anillo (135, 127): gira sobre su centro.
export const marcaSVG = (cls = '') => `<svg class="${cls}" viewBox="55 47 160 160" fill="currentColor" aria-hidden="true"><path d="${COMPAS}"/></svg>`;
// C lisa en currentColor (16–32 px), recortada a su círculo.
export const lisaSVG = (cls = '') => `<svg class="${cls}" viewBox="16 16 224 224" fill="currentColor" aria-hidden="true"><path d="${LISA}"/></svg>`;
