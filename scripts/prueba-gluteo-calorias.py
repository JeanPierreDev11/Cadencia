# Playwright (iPhone 15 Pro, 393×852, táctil, modo prueba sin Firebase): visuales de glúteo y objetivo de calorías.
# Requiere `npx vite --config .claude/vite-capturas.config.mjs` (puerto 5174) o URL=… . CAPTURAS=<carpeta> guarda pantallazos.
import json, os, re, sys, time
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:5174')
CHROME = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe' if os.name == 'nt' else '/usr/bin/google-chrome')
CAP = os.environ.get('CAPTURAS')
EMAIL = 'ana@prueba.es'
ESPERADO = {'Hip thrust': 'c-hip-thrust-barra', 'Hip thrust en máquina': 'c-hip-thrust-maquina', 'Hip thrust en multipower': 'c-hip-thrust-multipower',
            'Patada de glúteo en polea': '0228', 'Patada de glúteo en máquina': '2286', 'Patada de glúteo': 'c-patada-gluteo-suelo', 'Press militar': '1457'}
fallos, oks = [], 0
def check(nombre, cond, extra=''):
    global oks
    if cond: oks += 1
    else: fallos.append(f'{nombre} {extra}'.strip())

rut = {'id': 'r1', 'nombre': 'Glúteo', 'tipos': ['fuerza'], 'dias': [0, 1, 3, 4], 'modo': 'propuesta', 'split': 'auto', 'exp': 'anio', 'equipo': None, 'eqSel': [], 'donde': ['gym'], 'flex': True, 'deporte': '',
       'sesiones': {str(i): {'t': 'fuerza', 'nombre': 'Glúteo', 'foco': 'pierna', 'ej': [{'n': n, 'm': 'gluteo', 'series': 3, 'reps': '10-12'} for n in ESPERADO]} for i in range(7)}}
st = {'session': EMAIL, 'users': {EMAIL: {'uid': 'u1', 'email': EMAIL, 'pass': 'x', 'profile': {
    'nombre': 'Ana', 'usuario': 'ana', 'sexo': 'mujer', 'edad': 30, 'alturaCm': 160, 'pesoKg': 64, 'pesoObjetivo': 58, 'ritmoKgSemana': 0.5, 'objetivos': ['perder'],
    'onboarded': True, 'onboardingCompletado': True, 'onboardingVersion': 2, 'isPro': False, 'proPlan': 'none', 'novVista': 99, 'rutina': rut, 'rutinas': [rut]},
    'pesos': {}, 'entrenos': {}}}}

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

    ir('/nutricion'); sin_desborde('Nutrición')
    pg.evaluate("() => { const d = document.querySelector('details.plan'); d.open = true; d.scrollIntoView(); }"); time.sleep(0.5)
    txt = pg.inner_text('.nd'); plan = pg.inner_text('details.plan'); foto('nutricion')
    g = [int(x.replace('.', '')) for x in re.findall(r'\d[\d.]*', txt.split('Objetivo =')[1])][:2]
    check('objetivo 1.550–1.700 kcal', 1550 <= g[0] - g[1] <= 1700, g); print('gasto, déficit, objetivo:', g, g[0] - g[1]); print(plan)

    ir('/inicio')
    pg.click('.tab-plus'); time.sleep(0.6)
    pg.evaluate("() => [...document.querySelectorAll('.plus-sheet button')].find(b => b.textContent.includes('Registrar entreno')).click()"); time.sleep(1.2)
    pg.evaluate("() => { const b = [...document.querySelectorAll('button')].find(x => /D[ií]a 1/.test(x.textContent)); if (b) b.click(); }"); time.sleep(1.5)
    foto('vivo'); check('entreno en vivo', pg.query_selector('.screen.live') is not None); sin_desborde('entreno en vivo')
    for n, i in ESPERADO.items():
        sel = f'.screen.live [data-act="ex-view"][data-n="{n}"]'
        if not pg.query_selector(sel): check(f'{n}: está en el entreno', False); continue
        mini = pg.evaluate("s => document.querySelector(s + ' img')?.getAttribute('src') || ''", sel)
        pg.evaluate("s => document.querySelector(s).click()", sel); time.sleep(0.9)
        src, ok = pg.evaluate("(async () => { const m = document.querySelector('.exv-hero img'); if (!m) return ['', false]; await m.decode().catch(() => {}); return [m.getAttribute('src'), m.naturalWidth >= 360]; })()")
        check(f'{n}: ficha', f'/{i}-360' in src and ok, src); check(f'{n}: miniatura', f'/{i}-180' in mini, mini)
        if i.startswith('c-'): check(f'{n}: sin invertir', pg.evaluate("getComputedStyle(document.querySelector('.exv-hero img')).filter") == 'none')
        check(f'{n}: sin muñeco en la imagen', pg.query_selector('.exv-hero .anat') is None); sin_desborde(n); foto(i)
        pg.evaluate("() => document.querySelector('.exview [data-act=ex-close]').click()"); time.sleep(0.6)
    pg.evaluate("() => document.querySelector('[data-act=live-swap], [data-act=live-add]').click()"); time.sleep(1.2)
    q = pg.query_selector('.sheet input[type=search], .sheet input[name=q], #lq')
    if q:
        q.fill('gluteo'); time.sleep(1.2); foto('biblioteca'); sin_desborde('biblioteca')
    check('buscador de la biblioteca', q is not None)
    check('sin errores de JavaScript', not errores, errores)
    b.close()
print(f'{oks} OK, {len(fallos)} fallos'); [print('FALLO:', f) for f in fallos]
sys.exit(1 if fallos else 0)
