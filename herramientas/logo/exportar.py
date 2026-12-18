"""Exporta los PNG, el favicon.ico y el badge de Cadencia desde los SVG de public/ (los genera logo.py).

    python herramientas/logo/logo.py final
    python herramientas/logo/exportar.py

También exporta public/og-cadencia.png (1200×630) con logo-horizontal-oscuro.svg y el copy de siempre.

Regla de marca: 16 y 32 px → C lisa (logo-mark-small.svg); el resto → compás 3 + 1 (logo-mark.svg).
Renderiza con Playwright + Edge instalado (o el Chromium de Playwright) y monta el .ico con Pillow: sin dependencias nuevas.
"""
import base64, io, pathlib, re
from PIL import Image
from playwright.sync_api import sync_playwright

PUB = pathlib.Path(__file__).resolve().parents[2] / 'public'
COMPAS, LISA, MONO = 'logo-mark.svg', 'logo-mark-small.svg', 'logo-mark-mono.svg'

# destino → (svg de origen, lado en px). Todos opacos (RGB): iOS rellena de negro la transparencia.
PNG = {
    'favicon-16x16.png': (LISA, 16),
    'favicon-32x32.png': (LISA, 32),
    'favicon-96x96.png': (COMPAS, 96),
    'favicon-192x192.png': (COMPAS, 192),
    'apple-touch-icon.png': (COMPAS, 180),
    'icons/apple-touch-icon.png': (COMPAS, 180),
    'icons/icon-192.png': (COMPAS, 192),
    'icons/icon-512.png': (COMPAS, 512),
    'icons/maskable-512.png': (COMPAS, 512),  # el compás llega a 81 u del centro: dentro de la zona segura (102,4 u = 40 %)
}
ICO = [(LISA, 16), (LISA, 32), (COMPAS, 48)]

# Imagen para redes: todo en una columna centrada de 520 px, así sobrevive al recorte cuadrado central (630×630) de WhatsApp.
OG = (1200, 630)
OG_HTML = '''<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@800&display=block"></head>
<body style="margin:0;width:1200px;height:630px;background:#0E0E11;color:#F5F5F5;font-family:Archivo;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
<img src="{logo}" width="520" height="104" style="display:block" alt="">
<p style="margin:44px 0 0;font-weight:800;font-size:40px;line-height:1.12;letter-spacing:-.01em;text-transform:uppercase">Entreno, nutrición<br>y datos reales.<br>Sin ruido.</p>
<p style="margin:32px 0 0;font-weight:800;font-size:24px;color:#F2C116">cadenciafit.app</p>
</body></html>'''


def badge_svg():
    """Silueta blanca sobre transparente para el badge de Android; viewBox recortado a la figura con un poco de aire."""
    t = (PUB / MONO).read_text(encoding='utf-8').replace('#0E0E11', '#FFFFFF')
    return re.sub(r'viewBox="[^"]+"', 'viewBox="36 39 176 176"', t, count=1)


def render(page, svg_txt, lado):
    url = 'data:image/svg+xml;base64,' + base64.b64encode(svg_txt.encode('utf-8')).decode()
    page.set_viewport_size({'width': lado, 'height': lado})
    page.set_content(f'<html><body style="margin:0;background:transparent"><img src="{url}" width="{lado}" height="{lado}" style="display:block"></body></html>')
    page.wait_for_function('document.images[0].complete')
    return Image.open(io.BytesIO(page.screenshot(omit_background=True)))


def main():
    with sync_playwright() as p:
        try:
            nav = p.chromium.launch(channel='msedge')
        except Exception:
            nav = p.chromium.launch()
        page = nav.new_page(device_scale_factor=1)
        leer = lambda n: (PUB / n).read_text(encoding='utf-8')
        for destino, (origen, lado) in PNG.items():
            render(page, leer(origen), lado).convert('RGB').save(PUB / destino, optimize=True)
            print('·', destino, f'{lado}×{lado}', '←', origen)
        capas = [render(page, leer(o), l).convert('RGBA') for o, l in ICO]
        capas[-1].save(PUB / 'favicon.ico', format='ICO', sizes=[(l, l) for _, l in ICO], append_images=capas[:-1])
        print('· favicon.ico', ' + '.join(f'{l} ({o})' for o, l in ICO))
        render(page, badge_svg(), 96).convert('RGBA').save(PUB / 'icons/badge-96.png', optimize=True)
        print('· icons/badge-96.png 96×96 blanco sobre transparente ←', MONO)
        og(nav.new_page(viewport={'width': OG[0], 'height': OG[1]}, device_scale_factor=1))
        nav.close()
    comprobar()


def og(page):
    logo = 'data:image/svg+xml;base64,' + base64.b64encode((PUB / 'logo-horizontal-oscuro.svg').read_bytes()).decode()
    page.set_content(OG_HTML.replace('{logo}', logo), wait_until='networkidle')
    page.evaluate('document.fonts.ready')
    assert page.evaluate("document.fonts.check('800 40px Archivo')"), 'og: no cargó Archivo (hace falta red para Google Fonts)'
    page.wait_for_function('document.images[0].complete')
    Image.open(io.BytesIO(page.screenshot())).convert('RGB').save(PUB / 'og-cadencia.png', optimize=True)
    print('· og-cadencia.png 1200×630 ← logo-horizontal-oscuro.svg')


def comprobar():
    for destino, (_, lado) in PNG.items():
        im = Image.open(PUB / destino)
        assert im.size == (lado, lado) and im.mode == 'RGB', (destino, im.size, im.mode)
    b = Image.open(PUB / 'icons/badge-96.png')
    assert b.size == (96, 96) and b.mode == 'RGBA' and b.getpixel((0, 0))[3] == 0, 'badge: esquina no transparente'
    rgba = b.tobytes()
    assert all(rgba[i:i + 3] == b'\xff\xff\xff' for i in range(0, len(rgba), 4) if rgba[i + 3]), 'badge: hay píxeles que no son blancos'
    ico = Image.open(PUB / 'favicon.ico')
    assert sorted(ico.info['sizes']) == [(16, 16), (32, 32), (48, 48)], ico.info['sizes']
    # 16 y 32 deben ser la C lisa y 48 el compás: comparo cada capa con su render de origen
    for o, l in ICO:
        ico.size = (l, l)
        capa = ico.convert('RGB')
        ref = Image.open(PUB / ('favicon-16x16.png' if l == 16 else 'favicon-32x32.png')) if l < 48 else None
        if ref is not None:
            assert capa.tobytes() == ref.convert('RGB').tobytes(), f'favicon.ico {l}: no coincide con la C lisa'
    o = Image.open(PUB / 'og-cadencia.png')
    assert o.size == OG and o.mode == 'RGB' and o.getpixel((0, 0)) == (14, 14, 17), ('og', o.size, o.mode, o.getpixel((0, 0)))
    # recorte cuadrado central: fuera de él (franjas laterales de 285 px) solo puede haber fondo
    lados = [o.crop((0, 0, 285, 630)), o.crop((915, 0, 1200, 630))]
    assert all(l.getcolors() == [(285 * 630, (14, 14, 17))] for l in lados), 'og: hay contenido fuera del cuadrado central'
    print('comprobado: medidas, opacidad, badge transparente y capas del .ico')


if __name__ == '__main__':
    main()
