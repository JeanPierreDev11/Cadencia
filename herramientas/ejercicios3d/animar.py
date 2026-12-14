"""Anima los ejercicios con «movimiento» (ejercicios/c-*.json) y los deja en public/ejercicios/db/<id>-360.webp (animado) y -180.webp (fijo).
Uso: python herramientas/ejercicios3d/animar.py [id …]     Necesita `npm ci`, playwright, Chrome y Pillow."""
import base64, functools, http.server, io, pathlib, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright

AQUI = pathlib.Path(__file__).resolve().parent
RAIZ = AQUI.parent.parent
DB = RAIZ / 'public' / 'ejercicios' / 'db'
MODELO = 'hombre-1'


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(RAIZ)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
ids = sys.argv[1:] or sorted(f.stem for f in (AQUI / 'ejercicios').glob('c-*.json'))
with sync_playwright() as p:
    nav = p.chromium.launch(channel='chrome', args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    for i in ids:
        pg = nav.new_page(viewport={'width': 720, 'height': 720})
        pg.on('pageerror', lambda e: print('ERROR', i, e))
        for _ in range(3):  # la primera página con el navegador en frío puede devolver el mismo fotograma varias veces
            pg.goto(f'http://127.0.0.1:{srv.server_port}/herramientas/ejercicios3d/render.html?ej={i}&m={MODELO}&w=720&h=720&ss=1&fmt=png')
            pg.wait_for_function('document.title==="ok"', timeout=300000)
            out = pg.evaluate('window.__out')
            fr = [Image.open(io.BytesIO(base64.b64decode(out[k].split(',')[1]))).convert('RGB').resize((360, 360), Image.LANCZOS) for k in sorted(out, key=int)]
            if len({f.tobytes() for f in fr}) == len(fr): break
        else: sys.exit(f'{i}: fotogramas repetidos')
        ida = fr + fr[-2:0:-1]  # sube y vuelve; pausa arriba y abajo
        ms = [400 if k == 0 else 600 if k == len(fr) - 1 else 110 for k in range(len(ida))]
        ida[0].save(DB / f'{i}-360.webp', save_all=True, append_images=ida[1:], duration=ms, loop=0, quality=80, method=6)
        fr[-1].resize((180, 180), Image.LANCZOS).save(DB / f'{i}-180.webp', quality=85, method=6)
        print('ok', i, round((DB / f'{i}-360.webp').stat().st_size / 1024), 'KB')
        pg.close()
    nav.close()
