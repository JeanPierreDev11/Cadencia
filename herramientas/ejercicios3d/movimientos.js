// Movimientos completos (varios fotogramas) para animaciones: cada función recibe el cuerpo y t (0 = inicio, 1 = final)
// y deja el cuerpo posado. Las piernas y los brazos se resuelven para que pies, manos y espalda no se despeguen de su apoyo.
import * as T from 'three';
import { poseLocal } from './poser.js';
const V = (x, y, z) => new T.Vector3(x, y, z), G = 180 / Math.PI, X1 = V(1, 0, 0);
const giro = (v, g) => v.clone().applyAxisAngle(X1, g / G);
const junta = (c, k) => V(...c.J.joints[k]);
const hueso = (c, n) => junta(c, c.J.bones.find((b) => b.n === n).h);

// Ajusta los ángulos del brazo hasta que el puño queda en `meta` con el mango en la dirección X.
function alcanzar(c, base, raiz, brazo, metas, peso) {
  const K = ['elev', 'plano', 'rot', 'flex', 'pron'], LIM = { elev: [0, 110], plano: [-80, 110], rot: [-90, 90], flex: [0, 140], pron: [-90, 90] };
  const pose = () => ({ ...base, hombro: { elev: brazo.elev, plano: brazo.plano, rot: brazo.rot }, codo: { flex: brazo.flex, pron: brazo.pron } });
  const coste = () => { c.posar(poseLocal(c, pose()), raiz); const a = c.agarre('R'); return a.centro.distanceTo(metas) + peso * (1 - Math.abs(a.eje.x)); };
  let mejor = coste();
  for (let paso = 16; paso > 0.3; paso /= 2) for (let it = 0; it < 14; it++) {
    let mejora = false;
    for (const k of K) for (const s of [-1, 1]) {
      const antes = brazo[k]; brazo[k] = Math.min(LIM[k][1], Math.max(LIM[k][0], antes + s * paso));
      const n = coste(); if (n < mejor - 1e-5) { mejor = n; mejora = true; } else brazo[k] = antes;
    }
    if (!mejora) break;
  }
  c.posar(poseLocal(c, pose()), raiz);
  return mejor;
}

// Hip thrust: la espalda (bajo las escápulas) gira sobre el borde del banco, los pies quedan planos y la carga va sobre la cadera.
export function hipThrust(c, t, { agarreX = 0.34, alto = 0.40, mano = 'agarre', peso = 0.12 } = {}, mem = {}) {
  const cad = hueso(c, 'hips'), muslo = hueso(c, 'thigh.R'), tibia = hueso(c, 'shin.R'), pie = hueso(c, 'foot.R');
  const L1 = muslo.distanceTo(tibia), L2 = tibia.distanceTo(pie), rx = -(50 + 34 * t);
  const pecho = hueso(c, 'upper_chest'), espalda = V(0, pecho.y - cad.y + 0.02, pecho.z - cad.z - 0.1); // punto de la espalda que apoya
  const pivote = V(0, alto, 0);
  const cadera = (r) => pivote.clone().sub(giro(espalda, r)); // posición de la pelvis
  const art = (r) => cadera(r).add(giro(muslo.clone().sub(cad), r)); // articulación de la cadera
  const tob = V(0, pie.y - junta(c, 'toe.R').y + 0.015, art(-84).z + L1 * 0.98); // tobillo fijo: tibia casi vertical arriba
  const H = art(rx), d = Math.min(Math.hypot(tob.y - H.y, tob.z - H.z), L1 + L2 - 0.005);
  const aPie = Math.atan2(tob.z - H.z, -(tob.y - H.y)) * G; // ángulo desde «abajo» hacia delante
  const aMuslo = aPie + Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)) * G;
  const k = 180 - Math.acos((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)) * G;
  const base = { mano, cuello: { flex: 18 + 14 * t }, cadera: { flex: aMuslo + rx, abd: 9 }, rodilla: { flex: k }, tobillo: { flex: -(aMuslo - k) } };
  const raiz = { rot: [rx, 0, 0], pos: cadera(rx).sub(cad).toArray() };
  // carga: en el pliegue de la cadera, por delante de la pelvis
  const carga = H.clone().add(giro(V(0, 0.05, 0.15), rx)); carga.x = 0;
  mem.brazo ??= { elev: 25, plano: 10, rot: 0, flex: 20, pron: 0 };
  mem.error = alcanzar(c, base, raiz, mem.brazo, carga.clone().setX(agarreX), peso);
  return { carga, pivote, tob, suelo: 0 };
}

// Patada de glúteo en el suelo: cuadrupedia; una pierna sube con la rodilla flexionada hasta alinear el muslo con el tronco.
export function patadaSuelo(c, t) {
  const rx = 92, raiz = { rot: [rx, 0, 0], pos: [0, 0, 0] };
  c.posar(poseLocal(c, {
    mano: 'apoyo', hombro: { elev: rx, plano: 90 }, codo: { flex: 2, pron: 80 }, muneca: { flex: -78 }, cuello: { flex: -12 },
    cadera: { R: { flex: rx - 102 * t, abd: 3 }, L: { flex: rx, abd: 3 } },
    rodilla: { R: { flex: 90 - 6 * t }, L: { flex: 90 } }, tobillo: { R: { flex: -50 + 45 * t }, L: { flex: -60 } },
  }), raiz);
  return {};
}

// Flexiones en pica: cadera alta y piernas rectas; la cabeza baja entre las manos. Pies y palmas no se mueven del suelo.
export function flexionPica(c, t, _, mem = {}) {
  const muslo = hueso(c, 'thigh.R'), pie = hueso(c, 'foot.R'), cad = hueso(c, 'hips'), L = muslo.y - pie.y;
  const b = { ...(mem.brazo ?? { elev: 165, plano: 70, rot: 0, flex: 10, pron: 60, mu: -60 }) };
  const posar = (u) => { // u = 1: brazos estirados
    const rx = 142 + 4 * (1 - u), pierna = 24 + 18 * (1 - u);
    const H = V(0, 0.1 + L * Math.cos(pierna / G), L * Math.sin(pierna / G)); // articulación de la cadera (tobillo en z = 0)
    c.posar(poseLocal(c, { mano: 'apoyo', muneca: { flex: b.mu }, hombro: b, codo: b, cuello: { flex: 4 }, cadera: { flex: rx - pierna, abd: 4 }, rodilla: { flex: 0 }, tobillo: { flex: 40 - pierna } }),
      { rot: [rx, 0, 0], pos: H.clone().sub(giro(muslo.clone().sub(cad).setX(0), rx)).sub(cad).toArray() });
  };
  const p = (n) => c.estado.cab[n + '.R'];
  if (!mem.z) { posar(1); const h = p('upper_arm'), l = h.distanceTo(p('forearm')) + p('forearm').distanceTo(p('hand')); mem.z = h.z + Math.sqrt(Math.max(0, (l * 0.985) ** 2 - (h.y - 0.06) ** 2 - (0.28 - h.x) ** 2)); }
  const coste = () => {
    posar(t);
    return p('hand').distanceTo(V(0.28, 0.06, mem.z)) * 2 + c.junta('f_middle_tip.R', 'f_middle.03.R').distanceTo(V(0.3, 0.02, mem.z + 0.18)) + 0.1 * (1 + c.agarre('R').eje.x) + 0.1 * Math.max(0, 0.15 - p('forearm').y + p('hand').y);
  };
  const LIM = { elev: [40, 178], plano: [-30, 120], rot: [-120, 120], flex: [2, 130], pron: [-90, 90], mu: [-95, 20] };
  let mejor = coste();
  for (let paso = 20; paso > 0.3; paso /= 2) for (let it = 0; it < 25; it++) {
    let mejora = false;
    for (const k in LIM) for (const s of [-1, 1]) {
      const antes = b[k]; b[k] = Math.min(LIM[k][1], Math.max(LIM[k][0], antes + s * paso));
      const n = coste(); if (n < mejor - 1e-5) { mejor = n; mejora = true; } else b[k] = antes;
    }
    if (!mejora) break;
  }
  mem.brazo = b; mem.error = mejor; posar(t);
  return { suelo: 0 };
}

// Bird dog: cuadrupedia; se estiran a la vez el brazo derecho y la pierna izquierda.
export function birdDog(c, t) {
  const rx = 92, apoyo = { elev: rx, plano: 90 };
  c.posar(poseLocal(c, {
    mano: { R: 'abierta', L: 'apoyo' }, hombro: { R: { elev: rx + 80 * t, plano: 90 }, L: apoyo }, codo: { R: { flex: 2, pron: 80 - 40 * t }, L: { flex: 2, pron: 80 } },
    muneca: { R: { flex: -78 * (1 - t) }, L: { flex: -78 } }, cuello: { flex: -12 },
    cadera: { R: { flex: rx, abd: 3 }, L: { flex: rx - 90 * t, abd: 3 } },
    rodilla: { R: { flex: 90 }, L: { flex: 90 - 86 * t } }, tobillo: { R: { flex: -60 }, L: { flex: -60 + 50 * t } },
  }), { rot: [rx, 0, 0], pos: [0, 0, 0] });
  return {};
}
