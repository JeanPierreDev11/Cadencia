# Playwright (iPhone 15 Pro, modo prueba sin Firebase, puerto 5174): consejo de peso en el entreno en vivo (doble progresión), en español y francés.
import json, os, sys, time
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:5174')
CHROME = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe' if os.name == 'nt' else '/usr/bin/google-chrome')
EMAIL = 'ana@prueba.es'
EJ = 'Press de pecho en máquina'
rut = {'id': 'r1', 'nombre': 'Mi rutina', 'tipos': ['fuerza'], 'dias': list(range(7)), 'modo': 'propuesta', 'split': 'auto', 'exp': 'nuevo', 'equipo': None, 'eqSel': [], 'donde': ['gym'], 'flex': False, 'deporte': '',
       'sesiones': {str(i): {'t': 'fuerza', 'nombre': 'Torso', 'foco': 'push', 'ej': [{'n': EJ, 'm': 'pecho', 'series': 5, 'reps': '10-12'}]} for i in range(7)}}
datos = {'session': EMAIL, 'users': {EMAIL: {'uid': 'u1', 'email': EMAIL, 'pass': 'x', 'profile': {
    'nombre': 'Ana', 'usuario': 'ana', 'sexo': 'mujer', 'edad': 30, 'alturaCm': 165, 'pesoKg': 62, 'objetivos': ['musculo'], 'onboarded': True, 'onboardingCompletado': True,
    'onboardingVersion': 2, 'isPro': False, 'proPlan': 'none', 'novVista': 99, 'rutina': rut, 'rutinas': [rut]}, 'pesos': {}, 'entrenos': {}}}}
fallos = []
def check(n, c, extra=''):
    print('ok' if c else 'FALLO', n, extra)
    if not c: fallos.append(n)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    ctx = b.new_context(**{**p.devices['iPhone 15 Pro'], 'viewport': {'width': 393, 'height': 852}})
    ctx.add_init_script(f"if (!sessionStorage.getItem('s')) {{ localStorage.setItem('cadencia-local-v1', {json.dumps(json.dumps(datos))}); sessionStorage.setItem('s', '1'); }}")
    pg = ctx.new_page(); errores = []
    pg.on('pageerror', lambda e: errores.append(str(e)))
    pg.goto(URL + '/inicio'); time.sleep(2)
    pg.add_style_tag(content='.ib{display:none!important}')
    avisos = lambda: (pg.evaluate("() => ['nov-ok', 'rec-ask-no', 'av-luego'].forEach(a => { const b = document.querySelector('[data-act=\"' + a + '\"]'); if (b) b.click(); })"), time.sleep(.5))
    for _ in range(5): avisos(); time.sleep(.7)  # salen uno tras otro y con retraso
    pg.click('.tab-plus')
    pg.locator('.plus-sheet button', has_text='Registrar entreno').click()
    pg.locator('button', has_text='Día 1').first.click(); pg.wait_for_selector('[data-lv="0.0.kg"]')

    def tecla(v): pg.tap(f'[data-act=live-kp-key][data-v="{v}"]'); time.sleep(.08)
    def serie(j, kg, reps, rir=None):
        for k, v in (('kg', kg), ('reps', reps)):
            pg.evaluate(f"() => document.querySelector('[data-lv=\"0.{j}.{k}\"]').click()"); time.sleep(.3)
            for c in str(v): tecla(c)
        if rir is not None: pg.tap(f'[data-act=live-kp-rir][data-v="{rir}"]'); time.sleep(.15)
        pg.tap('[data-act=live-kp-hide]'); time.sleep(.4)
        pg.evaluate(f"() => document.querySelector('[data-act=live-done][data-v=\"0.{j}\"]').click()"); time.sleep(.5)
        return [x.strip() for x in pg.locator('.lsug').all_inner_texts()][-1]
    t = [serie(0, 90, 12), serie(1, 95, 9), serie(2, 95, 10), serie(3, 95, 5, 0), serie(4, 95, 12, 0)]
    check('90 × 12 → sube', t[0] == 'Sube peso (+2,5 kg)', t[0])
    check('95 × 9 (objetivo 10-12) → mantén', t[1] == 'Mantén 95 kg · busca +1 rep', t[1])
    check('95 × 10 → buena progresión', t[2] == '¡Buena progresión! Mantén 95 kg', t[2])
    check('95 × 5 a RIR 0 → baja', t[3] == 'Baja el peso', t[3])
    check('95 × 12 a RIR 0 → repite', t[4] == 'Mantén 95 kg · repite dejando 1 rep de margen', t[4])
    check('sin desborde horizontal', pg.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    pg.locator('.lsug').nth(2).scroll_into_view_if_needed(); pg.screenshot(path=os.environ.get('CAPTURA', os.path.join(os.environ.get('TEMP', '/tmp'), 'progresion.png')))
    pg.evaluate("async () => { const m = await import('/src/i18n/index.js'); await m.setLanguage('fr'); }"); time.sleep(1)
    fr = [x.strip() for x in pg.locator('.lsug').all_inner_texts()]
    check('francés', len(fr) == 5 and fr[0].startswith('Augmente la charge (+2,5') and fr[1].startswith('Garde 95 kg') and fr[2].startswith('Belle progression') and fr[3] == 'Baisse la charge', fr)
    check('sin desborde en francés', pg.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    check('sin errores', not errores, errores[:2])
    b.close()
sys.exit(1 if fallos else 0)
