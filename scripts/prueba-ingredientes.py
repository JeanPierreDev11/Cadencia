# Playwright (iPhone 15 Pro, modo prueba sin Firebase): detalle de comida, «− / +» y gramos de cada ingrediente. Sale con código 1 si algo falla.
# Requiere `npx vite --config .claude/vite-capturas.config.mjs` (puerto 5174). Navegador: el Chrome instalado (CHROME=ruta para otro).
import json, os, sys, time, datetime as dt
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:5174')
CHROME = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe' if os.name == 'nt' else '/usr/bin/google-chrome')
CAP = os.environ.get('CAPTURAS', '')  # carpeta para guardar capturas
EMAIL, HOY = 'ana@prueba.es', dt.date.today().isoformat()
fallos, oks = [], 0
def check(nombre, cond, extra=''):
    global oks
    if cond: oks += 1
    else: fallos.append(f'{nombre} {extra}'.strip())

def it(i, n, g, k, p, c, f, **x): return {'id': i, 'm': 0, 't': 1765610000000, 'grp': 's1', 'ia': True, 'n': n, 'g': g, 'k': k, 'p': p, 'c': c, 'f': f, **x}
ITEMS = [it('pan', 'Pan de molde integral', 30, 72, 3, 12.3, 1.1, fid='b:pan-de-molde-integral', un='rebanada', gu=30, pn='Tostada de jamón y queso'),
         it('que', 'Queso gouda o edam en lonchas', 20, 70, 5, 0, 5.4, fid='b:queso-gouda-o-edam-en-lonchas'),  # sin unidad de la IA: sale de la tabla
         it('arr', 'Arroz blanco con un nombre muy largo para comprobar que no desborda', 150, 195, 4, 42, 0.5, un='g', gu=1),
         {k: v for k, v in it('man', 'Café de la oficina', 0, 50, 2, 5, 2).items() if k != 'g'}]
def seed(lang):
    st = {'session': EMAIL, 'users': {EMAIL: {'uid': 'u1', 'email': EMAIL, 'pass': 'x', 'profile': {
        'nombre': 'Ana', 'usuario': 'ana', 'sexo': 'mujer', 'edad': 30, 'alturaCm': 165, 'pesoKg': 62, 'objetivos': ['musculo'], 'idioma': lang, 'onboarded': True,
        'onboardingCompletado': True, 'onboardingVersion': 2, 'isPro': False, 'proPlan': 'none', 'novVista': 99}, 'pesos': {}, 'entrenos': {}, 'comidas': {HOY: {'fecha': HOY, 'items': ITEMS}}}}}
    return (f"if (!sessionStorage.getItem('s')) {{ localStorage.setItem('cadencia-local-v1', {json.dumps(json.dumps(st))}); sessionStorage.setItem('s', '1'); }}"
            f" localStorage.setItem('cadencia-theme', 'dark'); localStorage.setItem('cadencia_lang', '{lang}');")

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    def abrir(lang, ancho=393):
        ctx = b.new_context(**{**p.devices['iPhone 15 Pro'], 'viewport': {'width': ancho, 'height': 852}})
        ctx.add_init_script(seed(lang))
        pg = ctx.new_page(); errores = []
        pg.on('pageerror', lambda e: errores.append(str(e)))
        pg.goto(URL + '/nutricion'); pg.wait_for_selector('[data-act="fd-open"]', timeout=20000); time.sleep(1.5)
        pg.evaluate("() => document.querySelectorAll('[data-act=nov-ok],[data-act=pro-welcome-close]').forEach((n) => n.click())")
        pg.add_style_tag(content='.ib{display:none!important}'); time.sleep(2)
        no = pg.query_selector('button[data-act="rec-ask-no"]')
        if no: no.tap(); time.sleep(.8)
        pg.tap('[data-act="fd-open"]'); pg.wait_for_selector('.fd-ing'); time.sleep(.4)
        return ctx, pg, errores
    def tot(pg): return pg.evaluate("() => ['k', 'p', 'c', 'f'].map((c) => Number(document.querySelector(`.fd [data-fdv=${c}]`).value))")
    def fila(pg, i): return pg.evaluate("(i) => { const r = document.getElementById('fi-' + i), g = r.querySelector('[data-mg]'); return [r.querySelector('[data-fiu]').textContent, g && g.value, r.querySelector('[data-fik]').textContent]; }", i)
    def toca(pg, act, i): pg.tap(f'[data-act="{act}"][data-v="{i}"]')
    def guardado(pg, i): return pg.evaluate("([e, h, i]) => JSON.parse(localStorage.getItem('cadencia-local-v1')).users[e].comidas[h].items.find((x) => x.id === i)", [EMAIL, HOY, i])
    def ancho_ok(pg, donde):
        sw, iw, fd = pg.evaluate("() => [document.documentElement.scrollWidth, innerWidth, [...document.querySelectorAll('.fd, .fd *')].filter((e) => !e.closest('svg') && e.getBoundingClientRect().right > innerWidth + .5).length]")
        check(f'sin desborde en {donde}', (sw <= iw or iw < 393) and fd == 0,  # a 320 px la pantalla de detrás (hidratación, en francés) ya desbordaba: solo se mira el detalle
              f'{sw}/{iw}, {fd} fuera')

    ctx, pg, err = abrir('es')
    check('totales de partida', tot(pg) == [387, 14, 59, 9], str(tot(pg)))
    check('pan de partida', fila(pg, 'pan') == ['1 rebanada', '30', '72'], str(fila(pg, 'pan')))
    check('queso: unidad de la tabla', fila(pg, 'que')[0] == '1 loncha', str(fila(pg, 'que')))
    if CAP: pg.screenshot(path=f'{CAP}/ing-1.png')
    pg.evaluate("() => document.getElementById('fi-arr').scrollIntoView({ block: 'center' })"); y0 = pg.evaluate("() => document.getElementById('fi-pan').getBoundingClientRect().top")
    toca(pg, 'fd-mas', 'pan')
    check('pan +1', fila(pg, 'pan') == ['2 rebanadas', '60', '144'] and tot(pg)[0] == 459, f"{fila(pg, 'pan')} {tot(pg)}")
    toca(pg, 'fd-mas', 'que')
    check('queso +1', fila(pg, 'que') == ['2 lonchas', '40', '140'] and tot(pg) == [529, 22, 72, 16], f"{fila(pg, 'que')} {tot(pg)}")
    check('el scroll no salta', abs(pg.evaluate("() => document.getElementById('fi-pan').getBoundingClientRect().top") - y0) < 1)
    check('se guarda', guardado(pg, 'pan')['g'] == 60)
    # Gramos a mano: los totales cambian mientras se escribe; luego «+» con el teclado abierto no pierde el toque
    c = pg.locator('[data-mg="pan"]'); c.tap()
    check('gramos editables', pg.evaluate("() => { const e = document.activeElement; return e.dataset.mg === 'pan' && e.type === 'text' && e.inputMode === 'decimal' && !e.readOnly && !e.disabled && parseFloat(getComputedStyle(e).fontSize) >= 16; }"))
    check('borde activo', pg.evaluate("() => getComputedStyle(document.querySelector('#fi-pan .fd-g')).borderColor") == 'rgb(242, 193, 22)')
    c.fill('45')
    check('en vivo al escribir', fila(pg, 'pan')[0] == '1,5 rebanadas' and tot(pg)[0] == 493, f"{fila(pg, 'pan')} {tot(pg)}")
    if CAP: pg.screenshot(path=f'{CAP}/ing-2.png')
    toca(pg, 'fd-mas', 'pan')
    check('«+» con la caja enfocada', fila(pg, 'pan') == ['2 rebanadas', '60', '144'] and guardado(pg, 'pan')['g'] == 60, str(fila(pg, 'pan')))
    for _ in range(3): toca(pg, 'fd-menos', 'pan') if pg.is_enabled('[data-act="fd-menos"][data-v="pan"]') else None
    check('mínimo ½', fila(pg, 'pan')[:2] == ['0,5 rebanadas', '15'] and pg.is_disabled('[data-act="fd-menos"][data-v="pan"]'), str(fila(pg, 'pan')))
    toca(pg, 'fd-mas', 'pan'); toca(pg, 'fd-mas', 'pan')
    check('sin redondeos acumulados', guardado(pg, 'pan')['k'] == 144 and guardado(pg, 'pan')['p'] == 6)
    toca(pg, 'fd-mas', 'arr'); check('arroz de 10 en 10 g', fila(pg, 'arr')[:2] == ['±10 g', '160'], str(fila(pg, 'arr')))
    toca(pg, 'fd-mas', 'man'); check('a mano: raciones', fila(pg, 'man') == ['2 raciones', None, '100'], str(fila(pg, 'man')))
    antes = tot(pg)[0]
    r = pg.locator('[data-fdrac]'); r.fill('2'); r.blur(); time.sleep(.3)
    check('multiplicador global', fila(pg, 'pan')[:2] == ['4 rebanadas', '120'] and fila(pg, 'que')[0] == '4 lonchas' and abs(tot(pg)[0] - antes * 2) <= 2, f"{fila(pg, 'pan')} {antes} {tot(pg)}")
    t = tot(pg)[0]; toca(pg, 'fd-menos', 'que'); check('individual tras el global', tot(pg)[0] == t - 70 and fila(pg, 'pan')[0] == '4 rebanadas', str(tot(pg)))
    peq = pg.evaluate("() => [...document.querySelectorAll('.fd-step button, .fd-g, .fd-ing .iconbtn')].filter((e) => { const r = e.getBoundingClientRect(), b = getComputedStyle(e, '::before'); return Math.max(r.height, parseFloat(b.height) || 0) < 44 || Math.max(r.width, parseFloat(b.width) || 0) < 44; }).length")
    check('zonas táctiles de 44 px', peq == 0, str(peq)); ancho_ok(pg, 'es')
    toca(pg, 'fd-del-it', 'que'); time.sleep(.2); check('papelera', pg.query_selector('#fi-que') is None)
    # «Solucionar problema» con la IA simulada: las unidades viajan en la petición y lo que devuelve sale contado desde el primer segundo
    pg.evaluate('''() => { window.cadenciaIAPrueba = async (d) => { window.pedido = d; const a = (n, g, unidad, cantidad, gramosPorUnidad, racion = '') => ({ id: '', nombre: n, gramos: g, prep: '', kcal_100g: 250, proteina_100g: 10, hidratos_100g: 40, grasa_100g: 4, confianza: 'alta', racion, cantidad, unidad, gramosPorUnidad });
      return { nombre: 'Tostadas', error: '', es_complejo: false, alimentos: [a('Pan tostado', 60, 'rebanada', 2, 30), a('Refresco', 330, 'unidad', 1, 330, '1 lata'), a('Chicle', 1.5, 'unidad', 1, 1.5, '1 unidad'), { ...a('Guiso', 200), unidad: undefined }] }; }; }''')
    pg.tap('[data-act="fd-fix"]'); pg.fill('[data-fdcorr]', 'eran 2 tostadas'); pg.tap('[data-act="fd-recalc"]'); pg.wait_for_function("() => document.querySelectorAll('.fd-ing').length === 4"); time.sleep(.3)
    ped = pg.evaluate("() => window.pedido.actual.alimentos[0]"); check('la corrección manda las unidades', [ped['cantidad'], ped['unidad'], ped['gramosPorUnidad']] == [4, 'rebanada', 30], str(ped))
    ui = pg.evaluate("() => [...document.querySelectorAll('.fd-ing')].map((r) => [r.querySelector('[data-fiu]').textContent, r.querySelector('[data-mg]').value])")
    check('respuesta de la IA contada', ui == [['2 rebanadas', '60'], ['1 lata', '330'], ['1 unidad', '1,5'], ['±10 g', '200']], str(ui))
    check('sin errores', not err, str(err)); ctx.close()

    for lang, w in (('fr', 393), ('fr', 320)):
        ctx, pg, err = abrir(lang, w)
        toca(pg, 'fd-mas', 'pan'); check(f'francés {w}', fila(pg, 'pan')[0] == '2 tranches', str(fila(pg, 'pan')))
        ancho_ok(pg, f'{lang} {w}')
        if CAP: pg.evaluate("() => document.getElementById('fi-arr').scrollIntoView({ block: 'center' })"); pg.screenshot(path=f'{CAP}/ing-{lang}-{w}.png')
        check(f'sin errores {lang}', not err, str(err)); ctx.close()
    b.close()
print(f'{oks} OK, {len(fallos)} fallos'); [print(' -', f) for f in fallos]
sys.exit(1 if fallos else 0)
