# Playwright (iPhone 15 Pro, modo prueba sin Firebase): récord con copa, confirmación de peso anormal, consejos solo cuando hacen
# falta (nunca en la última serie, apagables en Perfil) y referencia sin +2,5 kg salvo cuando el historial dice que toca subir.
# Requiere `npx vite --config .claude/vite-capturas.config.mjs` (puerto 5174). Sale con código 1 si algo falla.
import json, os, sys, time, datetime as dt
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:5174')
CHROME = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe' if os.name == 'nt' else '/usr/bin/google-chrome')
EMAIL, HOY = 'ana@prueba.es', dt.date.today()
fallos, oks = [], 0
def check(nombre, cond, extra=''):
    global oks
    if cond: oks += 1
    else: fallos.append(f'{nombre} {extra}'.strip())

def seed():
    # Press banca: récord 70 kg, última sesión 60 × 8 / 60 × 7 (no toca subir). Curl: 3 sesiones a 30 × 12 (toca subir).
    ws = {f'w{k}': {'id': f'w{k}', 'fecha': (HOY - dt.timedelta(days=k * 3 + 1)).isoformat(), 'tipo': 'gym', 'nombre': 'Torso', 'min': 55,
                    'ejercicios': [{'n': 'Press banca', 'carga': 'total', 'series': [{'kg': 60 + k * 2.5, 'reps': 8}, {'kg': 60 + k * 2.5, 'reps': 7}]},
                                   {'n': 'Curl con barra', 'carga': 'total', 'series': [{'kg': 30, 'reps': 12}] * 3}]} for k in range(5)}
    ej = [{'n': 'Press banca', 'm': 'pecho', 'series': 3, 'reps': '8-12'}, {'n': 'Dominadas', 'm': 'espalda', 'series': 3, 'reps': '6-10'},
          {'n': 'Curl con barra', 'm': 'biceps', 'series': 3, 'reps': '8-12'}]
    rut = {'id': 'r1', 'nombre': 'Mi rutina', 'tipos': ['fuerza'], 'dias': list(range(7)), 'modo': 'propuesta', 'split': 'auto', 'exp': 'anio', 'equipo': None,
           'eqSel': [], 'donde': ['gym'], 'flex': False, 'deporte': '', 'sesiones': {str(i): {'t': 'fuerza', 'nombre': 'Torso', 'foco': 'push', 'ej': ej} for i in range(7)}}
    st = {'session': EMAIL, 'users': {EMAIL: {'uid': 'u1', 'email': EMAIL, 'pass': 'x', 'profile': {
        'nombre': 'Ana', 'usuario': 'ana', 'sexo': 'mujer', 'edad': 30, 'alturaCm': 165, 'pesoKg': 62, 'objetivos': ['musculo'],
        'onboarded': True, 'onboardingCompletado': True, 'onboardingVersion': 2, 'isPro': False, 'proPlan': 'none', 'novVista': 999,
        'rutina': rut, 'rutinas': [rut]}, 'pesos': {}, 'entrenos': ws}}}
    return (f"if (!sessionStorage.getItem('s')) {{ localStorage.setItem('cadencia-local-v1', {json.dumps(json.dumps(st))}); sessionStorage.setItem('s', '1'); }}"
            " localStorage.setItem('cadencia-theme', 'dark');")

clic = lambda pg, sel: pg.evaluate(f"() => document.querySelector({json.dumps(sel)}).click()")
def teclea(pg, lv, txt):
    clic(pg, f'[data-lv="{lv}"]'); time.sleep(0.3)
    for c in txt: clic(pg, f'[data-act=live-kp-key][data-v="{c}"]'); time.sleep(0.05)
def avisos(pg):
    pg.add_style_tag(content='.ib{display:none!important}')
    pg.evaluate("() => ['nov-ok', 'rec-ask-no', 'av-luego'].forEach(a => { const b = document.querySelector('[data-act=\"' + a + '\"]'); if (b) b.click(); })"); time.sleep(0.4)
sug = lambda pg, i, j: pg.evaluate(f"""() => {{ const f = document.querySelector('[data-act=live-done][data-v="{i}.{j}"]').closest('.lset');
    let n = f.nextElementSibling; while (n && !n.classList.contains('lset')) {{ if (n.classList.contains('lsug')) return n.textContent.trim(); n = n.nextElementSibling; }} return ''; }}""")

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)
    ctx = b.new_context(**{**p.devices['iPhone 15 Pro'], 'viewport': {'width': 393, 'height': 852}}); ctx.add_init_script(seed())
    pg = ctx.new_page(); errores = []
    pg.on('pageerror', lambda e: errores.append(str(e)))
    check('viewport iPhone 393×852', pg.viewport_size == {'width': 393, 'height': 852}, pg.viewport_size)
    pg.goto(URL + '/inicio'); time.sleep(2); avisos(pg)
    pg.click('.tab-plus'); time.sleep(0.6)
    pg.evaluate("() => [...document.querySelectorAll('.plus-sheet button')].find(b => b.textContent.includes('Registrar entreno')).click()"); time.sleep(1.2)
    pg.evaluate("() => { const b = [...document.querySelectorAll('button')].find(x => /D[ií]a 1/.test(x.textContent)); if (b) b.click(); }"); time.sleep(1.5)
    avisos(pg)
    ph = lambda lv: pg.evaluate(f"() => {{ const e = document.querySelector('[data-lv=\"{lv}\"]'); return [e.placeholder, e.classList.contains('ph-sug')]; }}")
    # 4) Referencia real (60 × 8), sin +2,5; curl listo para subir → amarillo con 32,5, pero no en la última serie
    check('press banca: referencia = última sesión (60), sin amarillo', ph('0.0.kg') == ['60', False], ph('0.0.kg'))
    check('curl: listo para subir → 32,5 en amarillo', ph('2.0.kg') == ['32,5', True], ph('2.0.kg'))
    check('curl: la última serie no se resalta', ph('2.2.kg')[1] is False, ph('2.2.kg'))
    # 2) 200 kg frente a un récord de 70 → confirmación; Corregir vuelve al campo sin guardar
    teclea(pg, '0.0.kg', '200'); teclea(pg, '0.0.reps', '8'); clic(pg, '[data-act=live-kp-hide]'); time.sleep(0.4)
    clic(pg, '[data-act=live-done][data-v="0.0"]'); time.sleep(0.6)
    txt = pg.evaluate("() => (document.querySelector('[role=alertdialog][aria-label=\"Confirmar peso\"]') || {}).textContent || ''")
    check('200 kg pide confirmación con el récord anterior', 'Has puesto 200 kg' in txt and '70 kg' in txt and 'Confirmar 200 kg' in txt, txt[:120])
    pg.screenshot(path=os.path.join(os.environ.get('CAPTURAS', '.'), 'records-confirmar.png'))
    clic(pg, '.sheet [data-act=live-peso-fix].btn'); time.sleep(0.6)
    check('Corregir: serie sin marcar y teclado en el peso', pg.evaluate("() => document.querySelector('[data-act=live-done][data-v=\"0.0\"]').getAttribute('aria-pressed')") == 'false'
          and pg.query_selector('#kp') is not None and pg.query_selector('[data-lv="0.0.kg"].kp-on') is not None)
    # 1) 75 kg (> 70) → copa y aviso
    teclea(pg, '0.0.kg', '75'); clic(pg, '[data-act=live-kp-hide]'); time.sleep(0.4)
    clic(pg, '[data-act=live-done][data-v="0.0"]'); time.sleep(0.3)
    toast = pg.evaluate("() => document.getElementById('toast').textContent")
    check('aviso de nuevo récord', 'Nuevo récord en Press banca: 75 kg' in toast, toast)
    check('copa en el número de serie', pg.query_selector('.lv-sn.sn-pr svg') is not None)
    check('sin confirmación para 75 kg', pg.query_selector('[aria-label="Confirmar peso"]') is None)
    pg.evaluate("() => { const r = document.getElementById('restbar'); if (r) r.scrollIntoView(); document.querySelector('.lv-sn.sn-pr').scrollIntoView({ block: 'center' }); }"); time.sleep(0.3)
    pg.screenshot(path=os.path.join(os.environ.get('CAPTURAS', '.'), 'records-copa.png'))
    # 3) Última serie: nada de consejos aunque haya margen; serie intermedia corriente: nada
    teclea(pg, '0.1.kg', '75'); teclea(pg, '0.1.reps', '9'); clic(pg, '[data-act=live-kp-hide]'); time.sleep(0.3); clic(pg, '[data-act=live-done][data-v="0.1"]'); time.sleep(0.3)
    check('serie intermedia normal: sin consejo', sug(pg, 0, 1) == '', sug(pg, 0, 1))
    teclea(pg, '0.2.kg', '75'); teclea(pg, '0.2.reps', '15'); clic(pg, '[data-act=live-kp-hide]'); time.sleep(0.3); clic(pg, '[data-act=live-done][data-v="0.2"]'); time.sleep(0.3)
    check('última serie: sin «Sube peso»', sug(pg, 0, 2) == '', sug(pg, 0, 2))
    # Dominadas a 3 reps (mínimo 6): sí hay consejo en la primera serie
    teclea(pg, '1.0.reps', '3'); clic(pg, '[data-act=live-kp-hide]'); time.sleep(0.3); clic(pg, '[data-act=live-done][data-v="1.0"]'); time.sleep(0.4)
    check('desviación clara: consejo', 'banda de asistencia' in sug(pg, 1, 0), sug(pg, 1, 0))
    sw, iw = pg.evaluate('[document.documentElement.scrollWidth, innerWidth]'); check('sin desborde horizontal', sw <= iw, [sw, iw])
    # Interruptor en Perfil → Preferencias
    clic(pg, '.screen.live [aria-label=Minimizar]'); time.sleep(0.8)
    clic(pg, '.hd-av[data-act=tab]'); time.sleep(0.8)
    clic(pg, '[data-act=pf-open][data-v=prefs]'); time.sleep(0.6)
    sw0 = pg.evaluate("() => document.querySelector('[data-act=cfg-recs]').getAttribute('aria-checked')")
    caja = pg.evaluate("() => { const r = document.querySelector('[data-act=cfg-recs]').getBoundingClientRect(); return [r.width, r.height]; }")
    clic(pg, '[data-act=cfg-recs]'); time.sleep(0.5)
    sw1 = pg.evaluate("() => document.querySelector('[data-act=cfg-recs]').getAttribute('aria-checked')")
    guardado = pg.evaluate("() => JSON.parse(localStorage.getItem('cadencia-local-v1')).users['ana@prueba.es'].profile.recsCarga")
    check('toggle activado por defecto y se apaga', sw0 == 'true' and sw1 == 'false' and guardado is False, [sw0, sw1, guardado])
    pg.screenshot(path=os.path.join(os.environ.get('CAPTURAS', '.'), 'records-toggle.png'))
    pg.goto(URL + '/entreno'); time.sleep(1.8); avisos(pg)  # al recargar, el entreno en curso vuelve a abrirse
    if not pg.query_selector('.screen.live'): clic(pg, '[data-act=live-open]'); time.sleep(1)
    check('con el toggle apagado: sin consejo', pg.query_selector('.screen.live') is not None and sug(pg, 1, 0) == '' and ph('2.0.kg')[1] is False, [sug(pg, 1, 0) if pg.query_selector('.screen.live') else 'sin entreno'])
    check('sin errores en consola', not errores, errores[:3])
    b.close()

print(f'{oks} bien, {len(fallos)} fallos')
for f in fallos: print('  ✗', f)
sys.exit(1 if fallos else 0)
