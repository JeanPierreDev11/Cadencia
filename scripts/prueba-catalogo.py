# Playwright (iPhone 15 Pro, modo prueba sin Firebase): biblioteca sin muñecos, buscador con sinónimos, color en modo oscuro
# y rutina, favoritos y entrenos guardados con nombres anteriores a la 2.42 (incluido un ejercicio que ya no está en la biblioteca).
# Requiere `npx vite --config .claude/vite-capturas.config.mjs` (puerto 5174) o URL=… . CAPTURAS=<carpeta> guarda pantallazos.
import datetime, json, os, sys, time
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:5174')
CHROME = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe' if os.name == 'nt' else '/usr/bin/google-chrome')
CAP = os.environ.get('CAPTURAS')
EMAIL = 'ana@prueba.es'
ren = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'herramientas', 'exercisedb', 'renombres.json'), encoding='utf8'))
VIEJO = next(k for k, v in ren.items() if v == 'Press declinado agarre estrecho en multipower')
EJ = ['Press banca', VIEJO, 'Press de suelo con cadenas', 'Press landmine', 'Flexiones en pica']  # el tercero está en ejercicios-pendientes.json
fallos, oks = [], 0
def check(nombre, cond, extra=''):
    global oks
    if cond: oks += 1
    else: fallos.append(f'{nombre} {extra}'.strip())

rut = {'id': 'r1', 'nombre': 'Pecho', 'tipos': ['fuerza'], 'dias': [0, 1, 3, 4], 'modo': 'propuesta', 'split': 'auto', 'exp': 'anio', 'equipo': None, 'eqSel': [], 'donde': ['gym'], 'flex': True, 'deporte': '',
       'sesiones': {str(i): {'t': 'fuerza', 'nombre': 'Pecho', 'foco': 'push', 'ej': [{'n': n, 'm': 'pecho', 'series': 3, 'reps': '8-12'} for n in EJ]} for i in range(7)}}
hace = lambda d: (datetime.date.today() - datetime.timedelta(days=d)).isoformat()
ent = {f'w{d}': {'id': f'w{d}', 'tipo': 'gym', 'fecha': hace(d), 'min': 55, 'titulo': 'Pecho', 'ejercicios': [{'n': n, 'carga': 'total', 'series': [{'kg': 37.5, 'reps': 9}, {'kg': 37.5, 'reps': 8}]} for n in EJ]} for d in (3, 6)}
st = {'session': EMAIL, 'users': {EMAIL: {'uid': 'u1', 'email': EMAIL, 'pass': 'x', 'profile': {
    'nombre': 'Ana', 'usuario': 'ana', 'sexo': 'mujer', 'edad': 30, 'alturaCm': 160, 'pesoKg': 64, 'pesoObjetivo': 58, 'ritmoKgSemana': 0.5, 'objetivos': ['musculo'], 'ejFavs': [VIEJO, 'Jumping jack'],
    'onboarded': True, 'onboardingCompletado': True, 'onboardingVersion': 2, 'isPro': False, 'proPlan': 'none', 'novVista': 99, 'rutina': rut, 'rutinas': [rut]},
    'pesos': {}, 'entrenos': ent}}}

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    ctx = b.new_context(**{**p.devices['iPhone 15 Pro'], 'viewport': {'width': 393, 'height': 852}})
    ctx.add_init_script(f"if (!sessionStorage.getItem('s')) {{ localStorage.setItem('cadencia-local-v1', {json.dumps(json.dumps(st))}); sessionStorage.setItem('s', '1'); }} localStorage.setItem('cadencia-theme', 'dark');")
    pg = ctx.new_page(); errores = []
    pg.on('pageerror', lambda e: errores.append(str(e)))
    def ir(ruta):
        pg.goto(URL + ruta); time.sleep(2.5); pg.add_style_tag(content='.ib{display:none!important}')
        pg.evaluate("() => ['nov-ok', 'rec-ask-no', 'av-luego'].forEach(a => { const b = document.querySelector('[data-act=\"' + a + '\"]'); if (b) b.click(); })"); time.sleep(0.6)
    def foto(n):
        if CAP: pg.screenshot(path=f'{CAP}/{n}.png')
    def sin_desborde(d): check(f'sin desborde en {d}', pg.evaluate('document.documentElement.scrollWidth <= innerWidth'))

    for r in ['/entreno', '/forma-fisica', '/rango']: ir(r); sin_desborde(r); foto('ruta' + r.replace('/', '-')); check(f'{r} con entrenos', 'Press' in pg.inner_text('body') or r != '/entreno')

    ir('/inicio')
    pg.click('.tab-plus'); time.sleep(0.6)
    pg.evaluate("() => [...document.querySelectorAll('.plus-sheet button')].find(b => b.textContent.includes('Registrar entreno')).click()"); time.sleep(1.2)
    pg.evaluate("() => { const b = [...document.querySelectorAll('button')].find(x => /D[ií]a 1/.test(x.textContent)); if (b) b.click(); }"); time.sleep(1.5)
    foto('vivo'); check('entreno en vivo', pg.query_selector('.screen.live') is not None); sin_desborde('entreno en vivo')
    check('la última vez (37,5 kg) sale con los nombres antiguos', pg.evaluate("document.querySelector('.screen.live').innerHTML.split('37,5').length") > 5)
    for n in EJ:
        sel = f'.screen.live [data-act="ex-view"][data-n="{n}"]'
        if not pg.query_selector(sel): check(f'{n}: está en el entreno', False); continue
        pg.evaluate("s => document.querySelector(s).click()", sel); time.sleep(0.9)
        src = pg.evaluate("document.querySelector('.exv-hero img')?.getAttribute('src') || ''"); foto('ficha-' + str(EJ.index(n)))
        if n == 'Press de suelo con cadenas': check(f'{n}: abre sin animación', not src and pg.query_selector('.exv-hero .anat') is not None)
        else: check(f'{n}: animación', '-360.webp' in src, src)
        if '/db/0' in src: check(f'{n}: filtro cálido', 'hue-rotate(180deg)' in pg.evaluate("getComputedStyle(document.querySelector('.exv-hero img')).filter"))
        sin_desborde(n); pg.evaluate("() => document.querySelector('.exview [data-act=ex-close]').click()"); time.sleep(0.6)

    pg.evaluate("() => document.querySelector('[data-act=live-lib]').click()"); time.sleep(1.2)
    pg.evaluate("() => document.querySelector('.lchip[data-v=todos]').click()"); time.sleep(1.5)
    n, sin = pg.evaluate("[document.querySelectorAll('.lcard').length, [...document.querySelectorAll('.lcard')].filter(c => !c.querySelector('img.exdb')).map(c => c.innerText)]")
    check('biblioteca completa sin muñecos', n > 1500 and not sin, (n, sin[:5])); print('tarjetas:', n, '· sin animación:', len(sin)); foto('biblioteca')
    q = pg.query_selector('[data-libq]')
    for t, esperado in {'lagartijas': 'Flexiones', 'estocada': 'Zancadas', 'press de banca': 'Press banca', 'pesa rusa': 'kettlebell', 'caminadora': 'Caminadora', VIEJO: ren[VIEJO]}.items():
        q.fill(t); time.sleep(1)
        l = pg.evaluate("[...document.querySelectorAll('.lcard .lc-n')].slice(0, 6).map(x => x.textContent)")
        check(f'buscar «{t}»', any(esperado in x for x in l), l); sin_desborde('buscador')
        if t == 'lagartijas': foto('buscador')
    q.fill(''); time.sleep(0.8)
    pg.evaluate("() => document.querySelector('.lchip[data-v=fav]').click()"); time.sleep(0.8)
    l = pg.evaluate("[...document.querySelectorAll('.lcard .lc-n')].map(x => x.textContent)"); check('guardados con nombre antiguo', set(l) == {ren[VIEJO], 'Jumping jack'}, l)
    check('sin errores de JavaScript', not errores, errores)
    b.close()
print(f'{oks} OK, {len(fallos)} fallos'); [print('FALLO:', f) for f in fallos]
sys.exit(1 if fallos else 0)
