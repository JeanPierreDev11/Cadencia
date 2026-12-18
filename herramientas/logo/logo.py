"""Genera el sistema de logo de Cadencia (SVG geométrico puro, sin texto vivo ni filtros).

    python herramientas/logo/logo.py conceptos <carpeta>   # 3 conceptos en negro para comparar
    python herramientas/logo/logo.py final                  # public/logo-*.svg y favicon.svg (concepto elegido)
    python herramientas/logo/exportar.py                    # PNG, favicon.ico y badge a partir de esos SVG

Rejilla del símbolo: 256 × 256. Todo se calcula aquí; no editar los SVG a mano.
"""
import math, pathlib, re, sys

AMARILLO, NEGRO, BLANCO = '#F2C116', '#0E0E11', '#F5F5F5'
f = lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')


# ---------- símbolos (cx, cy = centro; todo en unidades de la rejilla) ----------

def c_anillo(cx, cy, R, r, h):
    """C circular con cortes horizontales a ±h del centro (los extremos quedan planos, como una C grotesca)."""
    assert h < r, 'el corte debe cruzar el anillo interior'
    xo, xi = math.sqrt(R * R - h * h), math.sqrt(r * r - h * h)
    return (f'M{f(cx + xo)} {f(cy - h)}A{f(R)} {f(R)} 0 1 0 {f(cx + xo)} {f(cy + h)}'
            f'H{f(cx + xi)}A{f(r)} {f(r)} 0 1 1 {f(cx + xi)} {f(cy - h)}Z'), xo


def c_radial(cx, cy, R, r, ang):
    """C circular con cortes radiales a ±ang grados (los extremos apuntan al centro)."""
    a = math.radians(ang)
    p = lambda rad, s: (cx + rad * math.cos(a), cy + s * rad * math.sin(a))
    (ox1, oy1), (ox2, oy2), (ix2, iy2), (ix1, iy1) = p(R, -1), p(R, 1), p(r, 1), p(r, -1)
    return (f'M{f(ox1)} {f(oy1)}A{f(R)} {f(R)} 0 1 0 {f(ox2)} {f(oy2)}'
            f'L{f(ix2)} {f(iy2)}A{f(r)} {f(r)} 0 1 1 {f(ix1)} {f(iy1)}Z')


def c_cuadrada(cx, cy, a, b, Ro, h):
    """C de cuadrado redondeado: exterior de semilado a y radio Ro, interior concéntrico (grosor a-b constante).
    El corte va justo donde acaba la esquina (h = a - Ro), así no queda ningún tramo recto suelto."""
    Ri = Ro - (a - b)
    assert Ri > 0 and abs(h - (a - Ro)) < 1e-9
    A = lambda R, s, x, y: f'A{f(R)} {f(R)} 0 0 {s} {f(x)} {f(y)}'
    return ''.join([
        f'M{f(cx + a)} {f(cy - h)}', A(Ro, 0, cx + a - Ro, cy - a), f'H{f(cx - a + Ro)}',
        A(Ro, 0, cx - a, cy - a + Ro), f'V{f(cy + a - Ro)}', A(Ro, 0, cx - a + Ro, cy + a),
        f'H{f(cx + a - Ro)}', A(Ro, 0, cx + a, cy + h), f'H{f(cx + b)}',
        A(Ri, 1, cx + b - Ri, cy + b), f'H{f(cx - b + Ri)}', A(Ri, 1, cx - b, cy + b - Ri),
        f'V{f(cy - b + Ri)}', A(Ri, 1, cx - b + Ri, cy - b), f'H{f(cx + b - Ri)}', A(Ri, 1, cx + b, cy - h), 'Z'])


def c_excentrica(cx, cy, R, dx, dy, r, h):
    """C con el hueco interior desplazado (dx, dy): asta gruesa detrás, fina en la boca. El peso empuja hacia delante.
    Cortes horizontales a ±h del centro exterior."""
    xo = math.sqrt(R * R - h * h)
    xit = dx + math.sqrt(r * r - (-h - dy) ** 2)
    xib = dx + math.sqrt(r * r - (h - dy) ** 2)
    return (f'M{f(cx + xo)} {f(cy - h)}A{f(R)} {f(R)} 0 1 0 {f(cx + xo)} {f(cy + h)}'
            f'H{f(cx + xib)}A{f(r)} {f(r)} 0 1 1 {f(cx + xit)} {f(cy - h)}Z')


def arco(cx, cy, R, r, a0, s0, a1, s1):
    """Tramo de anillo de a0 a a1 grados (sentido horario en pantalla). s0/s1 desplazan cada corte en paralelo
    al radio, para que las juntas tengan ancho constante en vez de abrirse en cuña."""
    def p(rad, a, s):
        t, u = math.radians(a), math.sqrt(rad * rad - s * s)
        return cx + u * math.cos(t) - s * math.sin(t), cy + u * math.sin(t) + s * math.cos(t)
    big = 1 if a1 - a0 > 180 else 0
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = p(R, a0, s0), p(R, a1, s1), p(r, a1, s1), p(r, a0, s0)
    return (f'M{f(x0)} {f(y0)}A{f(R)} {f(R)} 0 {big} 1 {f(x1)} {f(y1)}'
            f'L{f(x2)} {f(y2)}A{f(r)} {f(r)} 0 {big} 0 {f(x3)} {f(y3)}Z')


def c_compas(cx, cy, R, r, junta):
    """Compás de 4 tiempos: tres tramos de 90° (series) y la boca de 90° (el descanso)."""
    j = junta / 2
    return (arco(cx, cy, R, r, 45, 0, 135, -j) + arco(cx, cy, R, r, 135, j, 225, -j)
            + arco(cx, cy, R, r, 225, j, 315, 0))


def punto(cx, cy, r):
    return f'M{f(cx - r)} {f(cy)}A{f(r)} {f(r)} 0 1 0 {f(cx + r)} {f(cy)}A{f(r)} {f(r)} 0 1 0 {f(cx - r)} {f(cy)}Z'


# Centro óptico: la C abierta pesa a la izquierda, así que se corre 3 u a la derecha; 1 u por encima del centro.
CX, CY = 131, 127
CONCEPTOS = {
    'a-anillo': c_anillo(CX, CY, 74, 38, 28)[0],
    'b-pulso': c_radial(CX - 6, CY, 70, 36, 50) + punto(CX - 6 + 53 + 8, CY, 17),
    'c-cuadrada': c_cuadrada(CX, CY, 70, 36, 46, 24),
    # Alt 1: hueco 14 u adelante y 4 u arriba → asta 48 detrás, 30 arriba, 38 abajo; brazo superior 23, inferior 33.
    'alt1-excentrica': c_excentrica(CX - 4, CY, 74, 14, -4, 40, 30),
    # Alt 2: junta de 14 u (≈ 1/18 del lado). Centro 4 u a la derecha: los cortes a 45° acortan la boca y la C pesaba a la izquierda.
    'alt2-compas': c_compas(CX + 4, CY, 74, 38, 14),
}

# Favicon dibujado sobre la rejilla de 16 px (1 px = 16 u): C de 14 px, asta 3 px, boca de 4 px en píxeles enteros.
FAVICON = c_anillo(128, 128, 112, 64, 32)[0]
ELEGIDO = 'alt2-compas'


# ---------- palabra CADENCIA (letras construidas; H = altura de mayúscula, s = asta) ----------

def poly(pts):
    return 'M' + 'L'.join(f'{f(x)} {f(y)}' for x, y in pts) + 'Z'


def g_C(x, H, s):
    R = H / 2 * 1.03                                    # sobrepasa 1,5 % arriba y abajo (las curvas parecen más pequeñas)
    d, xo = c_anillo(x + R, H / 2, R, R - s * 1.06, 0.40 * R)   # curva un 6 % más gruesa que el asta recta
    return d, R + xo


def g_I(x, H, s):
    return poly([(x, 0), (x + s, 0), (x + s, H), (x, H)]), s


def g_E(x, H, s, W=None):
    W = W or 0.62 * H
    t = s * 0.9                                         # horizontales un 10 % más finas: se ven igual de gruesas
    m = W * 0.94
    return poly([(x, 0), (x + W, 0), (x + W, t), (x + s, t), (x + s, (H - t) / 2), (x + m, (H - t) / 2),
                 (x + m, (H + t) / 2), (x + s, (H + t) / 2), (x + s, H - t), (x + W, H - t), (x + W, H), (x, H)]), W


def g_D(x, H, s):
    t = s * 0.9
    Ro = H / 2
    W = 0.80 * H
    x1 = x + W - Ro
    ri_y = (H - 2 * t) / 2
    ri_x = Ro - s * 1.06
    return (f'M{f(x)} 0H{f(x1)}A{f(Ro)} {f(Ro)} 0 0 1 {f(x1)} {f(H)}H{f(x)}Z'
            f'M{f(x + s)} {f(t)}V{f(H - t)}H{f(x1)}A{f(ri_x)} {f(ri_y)} 0 0 0 {f(x1)} {f(t)}Z'), W


def ancho_diagonal(W, H, s_perp, p0):
    """Grosor horizontal p para que el trazo diagonal mida s_perp en perpendicular."""
    p = p0
    for _ in range(20):
        p = s_perp * math.hypot(H, W - p) / H
    return p


def g_N(x, H, s):
    W = 0.80 * H
    p = ancho_diagonal(W, H, s * 0.92, s)               # diagonal un 8 % más fina
    y1 = H * s / (W - p)
    y2 = H * (W - s - p) / (W - p)
    return poly([(x, H), (x, 0), (x + p, 0), (x + W - s, y2), (x + W - s, 0), (x + W, 0), (x + W, H),
                 (x + W - p, H), (x + s, y1), (x + s, H)]), W


def g_A(x, H, s):
    a = s * 0.55                                        # ápice plano: con punta, a 16 px se emborrona
    W = 2 * (H * math.tan(math.radians(15)) + a)        # piernas a 15° exactos de la vertical
    xl = lambda y: (W / 2 - a) * (H - y) / H            # borde exterior izquierdo
    p = ancho_diagonal(W / 2 - a, H, s * 0.95, s)       # grosor horizontal de cada pierna
    y_ap = H * (1 - (W / 2 - p) / (W / 2 - a))          # donde se juntan los bordes interiores
    cb = H * 0.62                                       # barra algo por debajo de la mitad: el hueco de arriba respira
    t = s * 0.85
    il = lambda y: x + xl(y) + p
    ir = lambda y: x + W - xl(y) - p
    exterior = poly([(x, H), (x + xl(0), 0), (x + W - xl(0), 0), (x + W, H), (x + W - p, H),
                     (ir(cb + t), cb + t), (il(cb + t), cb + t), (x + p, H)])
    contra = poly([(x + W / 2, y_ap), (ir(cb), cb), (il(cb), cb)])
    return exterior + contra, W


GLIFOS = {'C': g_C, 'A': g_A, 'D': g_D, 'E': g_E, 'N': g_N, 'I': g_I}
# Kerning por par: hueco de TINTA entre letras, en fracción de H. Recto-recto es la referencia (0,12);
# un lado redondo o abierto (boca de la C, brazos de la E) ya aporta blanco, y la diagonal de la A aún más.
HUECO = {('C', 'A'): 0.03, ('A', 'D'): 0.045, ('D', 'E'): 0.10, ('E', 'N'): 0.095,
         ('N', 'C'): 0.10, ('C', 'I'): 0.055, ('I', 'A'): 0.045}


def palabra(texto, x, y, H, s):
    """Devuelve (path, ancho de tinta). x = borde izquierdo de la primera letra, y = línea de mayúsculas."""
    ds, cur, prev = [], 0.0, None
    for ch in texto:
        if prev:
            cur += HUECO[(prev, ch)] * H
        d, w = GLIFOS[ch](cur, H, s)
        ds.append(d)
        cur += w
        prev = ch
    return f'<path fill-rule="evenodd" transform="translate({f(x)} {f(y)})" d="{"".join(ds)}"/>', cur


# ---------- archivos ----------

def svg(vb_w, vb_h, cuerpo, titulo='Cadencia'):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {f(vb_w)} {f(vb_h)}" width="{f(vb_w)}" height="{f(vb_h)}" '
            f'role="img" aria-labelledby="t"><title id="t">{titulo}</title>{cuerpo}</svg>\n')


def marca(d, fondo=AMARILLO, figura=NEGRO):
    return svg(256, 256, f'<rect width="256" height="256" fill="{fondo}"/><path fill="{figura}" d="{d}"/>')


def horizontal(d, texto_color, H=148, s=None, m=4):
    """Baldosa de 256 + CADENCIA. La altura de mayúscula es la de la C de la baldosa y su línea media pasa por el
    centro óptico de la C (CY). Hueco baldosa → texto ≈ 40 % de la baldosa, ajustado (< 1 u) para que el ancho
    sea entero. viewBox = tinta exacta + margen m igual en los cuatro lados. Solo cambia texto_color entre variantes."""
    s = s or 0.215 * H
    _, ancho = palabra('CADENCIA', 0, 0, H, s)
    gap = 0.40 * 256
    gap += math.ceil(256 + gap + ancho) - (256 + gap + ancho)
    p, _ = palabra('CADENCIA', m + 256 + gap, m + CY - H / 2, H, s)
    W, Hv = round(256 + gap + ancho + 2 * m), 256 + 2 * m
    cuerpo = (f'<rect x="{m}" y="{m}" width="256" height="256" fill="{AMARILLO}"/>'
              f'<path transform="translate({m} {m})" fill="{NEGRO}" d="{d}"/><g fill="{texto_color}">{p}</g>')
    return svg(W, Hv, cuerpo, 'Cadencia')


def escribir(ruta, txt):
    ruta = pathlib.Path(ruta)
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(txt, encoding='utf-8')
    print('·', ruta)



def inspeccion(d, dfav):
    """Hoja local para revisar el logo (no entra en el build: Vite solo compila index.html)."""
    ico = lambda n, fondo, fig, dd=d, cls='': (f'<svg class="{cls}" width="{n}" height="{n}" viewBox="0 0 256 256">'
                                              f'<rect width="256" height="256" fill="{fondo}"/><path fill="{fig}" d="{dd}"/></svg>')
    fila = lambda fondo, fig, dd=d: ''.join(
        f'<figure>{ico(n, fondo, fig, dd, "app" if n == 180 else "")}<figcaption>{n}</figcaption></figure>' for n in (180, 64, 32, 16))
    lock = lambda color, c='lock': horizontal(d, color).replace('<svg ', f'<svg class="{c}" ', 1)
    # 32 y 24 px de alto, y una barra superior de 52 px como la de la app
    tam = lambda color: (f'<div class="row" style="margin-top:14px">{lock(color, "lock h32")}{lock(color, "lock h24")}</div>'
                         f'<div class="barra" style="background:{"#fff" if color == NEGRO else "#000"}">{lock(color, "lock h24")}<i></i></div>')
    modos = [('Claro', AMARILLO, NEGRO, '#E9E9EE'), ('Oscuro', NEGRO, AMARILLO, '#000'),
             ('Tintado iOS (gris neutro)', '#1C1C1E', '#AEAEB2', '#000'), ('Monocromo Android', '#2A2B30', '#D9DCE3', '#121316')]
    tarj = ''.join(f'<div class="modo" style="background:{bg}"><div class="row">{ico(64, f_, c_, cls="app")}{ico(32, f_, c_)}'
                   f'{ico(16, f_, c_)}</div><span style="color:{"#000" if bg == "#E9E9EE" else "#aaa"}">{t}</span></div>'
                   for t, f_, c_, bg in modos)
    return f'''<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cadencia · inspección del logo</title>
<!-- GENERADO por herramientas/logo/logo.py (no editar). Hoja local; no forma parte de la app. -->
<style>
 *{{box-sizing:border-box;margin:0}} body{{background:#000;color:{BLANCO};font:15px/1.45 system-ui,sans-serif;padding:24px 16px 64px}}
 h1{{font-size:20px}} h2{{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#8a8a92;margin:28px 0 10px}}
 p{{color:#9a9aa2;font-size:13px;max-width:70ch}}
 .panel{{border-radius:4px;padding:18px 16px;margin-bottom:8px;overflow:hidden}} .row{{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-end}}
 figure{{display:flex;flex-direction:column;align-items:center;gap:6px}} figcaption{{font-size:11px;color:#8a8a92}}
 svg{{display:block}} .app{{border-radius:22.37%}} .lock{{width:100%;max-width:520px;height:auto}} .lock.sm{{max-width:200px}} .lock.h32{{width:auto;height:32px}} .lock.h24{{width:auto;height:24px}}
 .barra{{display:flex;align-items:center;justify-content:space-between;height:52px;padding:0 16px;margin:14px -16px 0}} .barra i{{width:28px;height:28px;border-radius:50%;background:#8a8a92}}
 .claro{{background:#fff}} .claro figcaption{{color:#55555c}} .oscuro{{background:#0E0E11;border:1px solid rgba(255,255,255,.08)}}
 .foto{{background:#22262b repeating-linear-gradient(115deg,#2b3036 0 14px,#1c1f24 14px 30px)}}
 .modos{{display:grid;grid-template-columns:1fr 1fr;gap:8px}} .modo{{border-radius:4px;padding:14px;display:flex;flex-direction:column;gap:10px}}
 .modo span{{font-size:12px}} .tab{{display:inline-flex;align-items:center;gap:8px;background:#e8e8ec;color:#222;border-radius:8px 8px 0 0;padding:8px 14px;font-size:13px}}
 @media (min-width:900px){{body{{max-width:1100px;margin:0 auto;padding:40px}} .modos{{grid-template-columns:repeat(4,1fr)}}}}
</style></head><body>
<h1>Cadencia · inspección del logo</h1>
<p>Archivos: public/logo-mark.svg (compás), logo-mark-small.svg (C lisa, 16–32 px), logo-mark-mono.svg, logo-mark-oscuro.svg, logo-horizontal.svg, logo-horizontal-oscuro.svg, favicon.svg y los PNG de public/ y public/icons/. Los tamaños son píxeles CSS reales; el redondeo de la baldosa es solo la máscara del sistema.</p>
<h2>Isotipo</h2>
<div class="panel claro"><div class="row">{fila(AMARILLO, NEGRO)}</div></div>
<div class="panel oscuro"><div class="row">{fila(AMARILLO, NEGRO)}</div></div>
<h2>Modos del sistema</h2><div class="modos">{tarj}</div>
<h2>Monocromo (stickers)</h2>
<div class="panel claro"><div class="row">{''.join(f'<svg width="{n}" height="{n}" viewBox="0 0 256 256"><path fill="{NEGRO}" d="{d}"/></svg>' for n in (120, 64, 32, 16))}</div></div>
<div class="panel foto"><div class="row">{''.join(f'<svg width="{n}" height="{n}" viewBox="0 0 256 256"><path fill="{BLANCO}" d="{d}"/></svg>' for n in (120, 64, 32, 16))}</div></div>
<h2>Favicon (corte pequeño)</h2>
<div class="panel claro"><span class="tab">{ico(16, AMARILLO, NEGRO, dfav)}Cadencia</span>
 <div class="row" style="margin-top:14px">{''.join(f'<figure>{ico(n, AMARILLO, NEGRO, dfav)}<figcaption>{n}</figcaption></figure>' for n in (48, 32, 16))}</div></div>
<h2>Lockup horizontal</h2>
<div class="panel claro">{lock(NEGRO)}<br>{tam(NEGRO)}</div>
<div class="panel oscuro">{lock(BLANCO)}<br>{tam(BLANCO)}</div>
</body></html>
'''


def modulo_js(d, dlisa):
    """js/marca.js: los trazos del logo para la interfaz (un solo origen; lo regenera `logo.py final`)."""
    # Centro del anillo del compás (c_compas(CX + 4, CY, 74, …)): el viewBox recortado se centra aquí para girar sobre su eje.
    ax, ay = CX + 4, CY
    return f"""// GENERADO por herramientas/logo/logo.py: no editar a mano.
// Compás 3 + 1 (todo lo que no sea 16–32 px) y C lisa (16–32 px), en la rejilla de 256.
export const COMPAS = '{d}';
export const LISA = '{dlisa}';
export const AMARILLO = '{AMARILLO}';
export const NEGRO = '{NEGRO}';
// Isotipo con baldosa (como el icono de la app).
export const isotipoSVG = (cls = '', d = COMPAS) => `<svg class="${{cls}}" viewBox="0 0 256 256" aria-hidden="true"><rect width="256" height="256" fill="${{AMARILLO}}"/><path fill="${{NEGRO}}" d="${{d}}"/></svg>`;
// Solo la figura, en currentColor. viewBox cuadrado centrado en el eje del anillo ({ax}, {ay}): gira sobre su centro.
export const marcaSVG = (cls = '') => `<svg class="${{cls}}" viewBox="{ax - 80} {ay - 80} 160 160" fill="currentColor" aria-hidden="true"><path d="${{COMPAS}}"/></svg>`;
// C lisa en currentColor (16–32 px), recortada a su círculo.
export const lisaSVG = (cls = '') => `<svg class="${{cls}}" viewBox="16 16 224 224" fill="currentColor" aria-hidden="true"><path d="${{LISA}}"/></svg>`;
"""


def splash(d):
    """Lockup oscuro aprobado, intacto, para la pantalla de arranque de index.html. Solo se separa en tres grupos
    animables: baldosa (.boot-t), compás (.boot-c, gira sobre el eje del anillo) y palabra (.boot-w, en currentColor)."""
    s = horizontal(d, 'currentColor')
    vb = re.search(r'viewBox="([^"]+)"', s).group(1)
    rect = re.search(r'<rect [^>]+/>', s).group(0)
    c = re.search(r'<path transform="translate\((\d+) \1\)" fill="[^"]+" d="([^"]+)"/>', s)
    m = int(c.group(1))
    word = re.search(r'<g fill="currentColor">(.*?)</g>', s).group(1)
    return (f'<svg class="boot-lock" viewBox="{vb}" style="--ax:{CX + 4 + m}px;--ay:{CY + m}px">'
            f'<g class="boot-w" fill="currentColor">{word}</g>'  # debajo: la baldosa la descubre al ir a su sitio
            f'<g class="boot-t">{rect}<g transform="translate({m} {m})"><path class="boot-c" fill="{NEGRO}" d="{c.group(2)}"/></g></g></svg>')


def poner_splash(index, d):
    t = index.read_text(encoding='utf-8')
    nuevo, n = re.subn(r'(<!-- marca:splash -->).*?(<!-- /marca:splash -->)', lambda mm: mm.group(1) + splash(d) + mm.group(2), t, flags=re.S)
    assert n == 1, 'index.html: faltan las marcas <!-- marca:splash --> … <!-- /marca:splash -->'
    if nuevo != t:
        index.write_text(nuevo, encoding='utf-8'); print('·', index, '(splash)')


if __name__ == '__main__':
    modo = sys.argv[1] if len(sys.argv) > 1 else 'final'
    if modo == 'conceptos':
        out = pathlib.Path(sys.argv[2])
        for k, d in CONCEPTOS.items():
            escribir(out / f'{k}.svg', svg(256, 256, f'<path d="{d}"/>'))
            escribir(out / f'{k}-lockup.svg', horizontal(d, NEGRO).replace(AMARILLO, '#FFFFFF').replace(NEGRO, '#000'))
    else:
        raiz = pathlib.Path(__file__).resolve().parents[2] / 'public'
        d = CONCEPTOS[ELEGIDO]
        escribir(raiz / 'logo-mark.svg', marca(d))
        escribir(raiz / 'logo-mark-mono.svg', svg(256, 256, f'<path fill="{NEGRO}" d="{d}"/>'))
        dfav = FAVICON
        escribir(raiz / 'logo-mark-small.svg', marca(dfav))        # C lisa: solo 16 y 32 px
        escribir(raiz / 'favicon.svg', marca(dfav))
        escribir(raiz / 'logo-mark-oscuro.svg', marca(d, NEGRO, AMARILLO))
        escribir(raiz.parent / 'js' / 'marca.js', modulo_js(d, dfav))
        poner_splash(raiz.parent / 'index.html', d)
        escribir(raiz.parent / 'logo-preview.html', inspeccion(d, dfav))

        escribir(raiz / 'logo-horizontal.svg', horizontal(d, NEGRO))
        escribir(raiz / 'logo-horizontal-oscuro.svg', horizontal(d, BLANCO))
