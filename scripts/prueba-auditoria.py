# Playwright (iPhone 15 Pro, modo prueba sin Firebase): rutas con y sin sesión, hoja de compartir, Rango ↔ Amigos,
# Escape y foco en las hojas, zonas táctiles del entreno en vivo. Sale con código 1 si algo falla.
# Requiere el servidor sin Firebase: `npx vite --config .claude/vite-capturas.config.mjs` (puerto 5174) o FIREBASE_CONFIG = null.
# Navegador: el Chrome instalado (CHROME=ruta para otro).
import json, os, sys, time, datetime as dt
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:5174')
CHROME = os.environ.get('CHROME', r'C:\Program Files\Google\Chrome\Application\chrome.exe' if os.name == 'nt' else '/usr/bin/google-chrome')
EMAIL = 'ana@prueba.es'
CODIGO_BEA = 'Bea0123456789abcdefXYZW'  # 23 caracteres, vale para CODIGO_OK
HOY = dt.date.today()

fallos, oks = [], 0
def check(nombre, cond, extra=''):
    global oks
    if cond: oks += 1
    else: fallos.append(f'{nombre} {extra}'.strip())

def seed():
    ws = {f'w{k}': {'id': f'w{k}', 'fecha': (HOY - dt.timedelta(days=k * 3 + 1)).isoformat(), 'tipo': 'gym', 'nombre': 'Torso', 'min': 55,
                    'ejercicios': [{'n': 'Press banca', 'carga': 'total', 'series': [{'kg': 60 + k * 2.5, 'reps': 8}, {'kg': 60 + k * 2.5, 'reps': 7}]}]}
          for k in range(5)}
    rut = {'id': 'r1', 'nombre': 'Mi rutina', 'tipos': ['fuerza'], 'dias': list(range(7)), 'modo': 'propuesta', 'split': 'auto', 'exp': 'anio', 'equipo': None,
           'eqSel': [], 'donde': ['gym'], 'flex': False, 'deporte': '',
           'sesiones': {str(i): {'t': 'fuerza', 'nombre': 'Torso', 'foco': 'push', 'ej': [{'n': 'Press banca', 'm': 'pecho', 'series': 3, 'reps': '8-12'}, {'n': 'Dominadas', 'm': 'espalda', 'series': 3, 'reps': '6-10'}]} for i in range(7)}}
    st = {'session': EMAIL, 'users': {EMAIL: {'uid': 'u1', 'email': EMAIL, 'pass': 'x', 'profile': {
        'nombre': 'Ana', 'usuario': 'ana', 'sexo': 'mujer', 'edad': 30, 'alturaCm': 165, 'pesoKg': 62, 'objetivos': ['musculo'],
        'onboarded': True, 'onboardingCompletado': True, 'onboardingVersion': 2, 'isPro': False, 'proPlan': 'none', 'novVista': 99,
        'rutina': rut, 'rutinas': [rut]}, 'pesos': {}, 'entrenos': ws},
        # Bea (beaUid0001) invita con su enlace: código privado en su perfil y ficha pública para la tarjeta de invitación
        'bea@prueba.es': {'uid': 'beaUid0001', 'email': 'bea@prueba.es', 'pass': 'x', 'profile': {'nombre': 'Bea', 'usuario': 'bea', 'inviteCode': CODIGO_BEA}, 'pesos': {}, 'entrenos': {}}},
        'pub': {'beaUid0001': {'uid': 'beaUid0001', 'username': 'bea', 'displayName': 'Bea', 'nameLower': 'bea', 'photoURL': '', 'globalRank': '', 'globalDivision': '', 'rpProgress': 0,
                       'symmetryScore': None, 'muscleRanks': {}, 'weeklyWorkouts': 0, 'weeklyVolumeKg': 0, 'currentStreak': 0, 'hideWeights': False}}}
    return (f"if (!sessionStorage.getItem('s')) {{ localStorage.setItem('cadencia-local-v1', {json.dumps(json.dumps(st))}); sessionStorage.setItem('s', '1'); }}"
            " localStorage.setItem('cadencia-theme', 'dark');")

def nueva(b, p, errores, con_sesion):
    ctx = b.new_context(**p.devices['iPhone 15 Pro'])
    if con_sesion: ctx.add_init_script(seed())
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errores.append(str(e)))
    pg.on('console', lambda m: errores.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    return ctx, pg

def sin_desborde(pg, donde):
    sw, iw = pg.evaluate('[document.documentElement.scrollWidth, innerWidth]')
    check(f'sin desborde horizontal en {donde}', sw <= iw, f'{sw} > {iw}')

def ir(pg, ruta, espera=2.0):
    pg.goto(URL + ruta); time.sleep(espera)
    pg.add_style_tag(content='.ib{display:none!important}')  # aviso de instalar
    # avisos que salen solos (novedades, recordatorios, apoyo): fuera, para probar lo demás
    pg.evaluate("() => ['nov-ok', 'rec-ask-no', 'av-luego'].forEach(a => { const b = document.querySelector('[data-act=\"' + a + '\"]'); if (b) b.click(); })"); time.sleep(0.5)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME)

    # 1) Sin sesión: páginas públicas
    errores = []
    ctx, pg = nueva(b, p, errores, False)
    for ruta in ['/terminos', '/privacidad', '/salud-e-ia', '/soporte', '/faq']:
        ir(pg, ruta)
        check(f'{ruta} sin sesión se queda en su ruta', pg.evaluate('location.pathname') == ruta, pg.evaluate('location.pathname'))
        check(f'{ruta} tiene título', pg.evaluate("!!document.querySelector('h1, h2')"))
        sin_desborde(pg, ruta)
    ir(pg, '/', 2.5)
    sin_desborde(pg, 'landing')
    check('landing: cinta de funciones fija', pg.evaluate("(() => { const c = document.querySelector('.lp-cinta-in'); return !!c && getComputedStyle(c).animationName === 'none'; })()"))
    check('páginas públicas sin errores en consola', not errores, errores[:3])
    ctx.close()

    # 2) Con sesión
    errores = []
    ctx, pg = nueva(b, p, errores, True)
    for ruta in ['/login', '/register']:
        ir(pg, ruta, 2.5)
        check(f'{ruta} con sesión redirige a la app', pg.evaluate('location.pathname') not in ('/login', '/register'), pg.evaluate('location.pathname'))
    pg.evaluate("() => { const n = document.querySelector('[data-act=nov-ok]'); if (n) n.click(); }"); time.sleep(0.4)
    for _ in range(6):  # pregunta de recordatorios del primer uso
        if pg.query_selector('.sheet-back[data-act="rec-ask-no"]'):
            pg.evaluate("() => document.querySelector('.sheet-back[data-act=\"rec-ask-no\"]').click()"); time.sleep(0.8); break
        time.sleep(0.4)

    for ruta in ['/inicio', '/entreno', '/nutricion', '/forma-fisica', '/rango', '/amigos', '/perfil']:
        ir(pg, ruta, 1.8)
        sin_desborde(pg, ruta)

    ir(pg, '/inicio', 1.8)
    corona = pg.evaluate("""(() => { const e = document.querySelector('.pro-corona'); if (!e) return null; const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const t = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && (h === e || e.contains(h)); };
        let ancho = 0, alto = 0; for (let x = cx - 40; x <= cx + 40; x++) if (t(x, cy)) ancho++; for (let y = cy - 40; y <= cy + 40; y++) if (t(cx, y)) alto++; return ancho >= 44 && alto >= 44 ? true : [ancho, alto]; })()""")
    check('zona táctil de 44 px en la corona', corona is True, corona)
    vp = pg.evaluate("document.querySelector('meta[name=viewport]').content")
    check('zoom bloqueado (maximum-scale=1, user-scalable=no)', 'user-scalable=no' in vp and 'maximum-scale=1' in vp, vp)
    check('touch-action: manipulation en botones e inputs', pg.evaluate("[...document.querySelectorAll('button, input')].slice(0, 30).every(e => getComputedStyle(e).touchAction === 'manipulation' || getComputedStyle(e).touchAction === 'none' || getComputedStyle(e).touchAction.includes('pan'))"))
    check('gesturestart cancelado (pellizco)', pg.evaluate("(() => { const ev = new Event('gesturestart', { cancelable: true }); document.dispatchEvent(ev); return ev.defaultPrevented; })()"))
    # Sin congelamiento: abrir y cerrar varias hojas seguidas; un toque justo tras pulsar cerrar responde en < 50 ms
    lat = pg.evaluate("""async () => {
      const espera = (ms) => new Promise(r => setTimeout(r, ms)), res = [];
      for (let i = 0; i < 3; i++) {
        document.querySelector('.tab-plus').click(); await espera(350);
        const back = document.querySelector('.sheet-back'); if (!back) return 'sin hoja';
        const t0 = performance.now(); back.click(); await espera(20);
        document.querySelector('.tab-plus').click();               // toque inmediato mientras baja
        res.push(performance.now() - t0 - 20);
        await espera(30);
        if (!document.querySelector('.plus-sheet:not(.sheet-closing)')) return 'el toque se perdió';
        const b2 = document.querySelector('.sheet-back'); b2.click(); await espera(350);
      }
      return Math.max(...res);
    }""")
    check('cerrar hoja + tocar enseguida responde < 50 ms (3 veces)', isinstance(lat, (int, float)) and lat < 50, lat)
    pg.go_back(); time.sleep(0.6); pg.go_forward(); time.sleep(0.6)
    t = pg.evaluate("(async () => { const t0 = performance.now(); document.querySelector('.tab-plus').click(); await new Promise(r => requestAnimationFrame(r)); return [performance.now() - t0, !!document.querySelector('.plus-sheet')]; })()")
    check('tras Atrás/Adelante la hoja abre al instante', t[1] and t[0] < 50, t)
    pg.keyboard.press('Escape'); time.sleep(0.5)
    check('Leaflet y Cropper no se cargan al entrar', pg.evaluate("!document.querySelector('link[href*=leaflet], link[href*=cropper], script[src*=leaflet], script[src*=cropper]')"))
    etiquetas = pg.evaluate("[...document.querySelectorAll('.tabbar nav button > span:not(.tab-plus-c)')].map(s => [s.textContent.trim(), parseFloat(getComputedStyle(s).fontSize), s.scrollWidth <= s.clientWidth + 0.5])")
    check('etiquetas de la barra de 10,5 px o más', all(t[1] >= 10.5 for t in etiquetas), etiquetas)
    check('etiquetas de la barra sin cortarse', all(t[2] for t in etiquetas), etiquetas)
    controles = pg.evaluate("[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=hidden]), select, textarea')].filter(e => e.getClientRects().length).map(e => parseFloat(getComputedStyle(e).fontSize)).filter(f => f < 16)")
    check('campos de Inicio con letra de 16 px (sin zoom en iOS)', not controles, controles)

    # Hoja del + : foco dentro y Escape la cierra
    ir(pg, '/inicio', 1.8)
    pg.click('.tab-plus'); time.sleep(0.6)
    check('la hoja del + recibe el foco', pg.evaluate("!!document.activeElement.closest('.sheet')"))
    pg.keyboard.press('Escape'); time.sleep(0.6)
    check('Escape cierra la hoja del +', pg.query_selector('.plus-sheet') is None)
    check('el foco vuelve al botón +', pg.evaluate("document.activeElement && document.activeElement.classList.contains('tab-plus')"))

    # Carrusel de compartir entreno: bolitas, selector Texto y botón Compartir; sin flechas
    ir(pg, '/entreno', 1.8)
    pg.evaluate("() => document.querySelector('[data-act=wk-hist]').click()"); time.sleep(1.0)  # historial de entrenos
    pg.evaluate("() => document.querySelector('[data-act=cp-open]').click()"); time.sleep(1.0)
    check('se abre la hoja de compartir', pg.query_selector('.cp-sheet') is not None)
    check('bolitas de paginación', len(pg.query_selector_all('.cp-dots .cp-dot')) > 1)
    check('selector TEXTO', pg.evaluate("[...document.querySelectorAll('.cp-opts .cp-lab')].some(e => e.textContent.trim().toLowerCase() === 'texto')"))
    check('botón COMPARTIR', pg.query_selector('[data-act=cp-compartir]') is not None)
    check('sin flechas en el carrusel', pg.evaluate("!document.querySelector('.cp-sheet [data-act*=prev], .cp-sheet [data-act*=next], .cp-sheet .cp-arrow')"))
    sin_desborde(pg, 'compartir')
    pg.keyboard.press('Escape'); time.sleep(0.6)
    check('Escape cierra compartir', pg.query_selector('.cp-sheet') is None)

    # Rango (guía de ligas) ↔ Amigos
    antes = len(errores)
    ir(pg, '/rango', 2.0)
    btn = pg.query_selector('[data-act=rk-guia]')
    if btn:
        btn.click(); time.sleep(0.6)
        check('se abre la guía «Ligas y reglas»', pg.query_selector('.rk-guia') is not None)
        pg.keyboard.press('Escape'); time.sleep(0.6)
        check('Escape cierra la guía', pg.query_selector('.rk-guia') is None)
    check('Rango muestra contenido', pg.evaluate("document.querySelector('main') && document.querySelector('main').innerText.length > 50"))
    ir(pg, '/amigos', 2.0)
    check('/amigos se queda en su ruta', pg.evaluate('location.pathname') == '/amigos', pg.evaluate('location.pathname'))
    ir(pg, '/rango', 1.5)
    check('Rango ↔ Amigos sin errores en consola', len(errores) == antes, errores[antes:antes + 3])

    # 44 px en los iconbtn: flechas de día (Nutrición) y cerrar ✕ (guía de Rango)
    medir = """sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const t = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && (h === e || e.contains(h)); };
        let an = 0, al = 0; for (let x = cx - 40; x <= cx + 40; x++) if (t(x, cy)) an++; for (let y = cy - 40; y <= cy + 40; y++) if (t(cx, y)) al++; return an >= 44 && al >= 44 ? true : [an, al]; }"""
    ir(pg, '/nutricion', 1.8)
    for etiqueta in ['Día anterior', 'Día siguiente']:
        r = pg.evaluate(medir, f'.iconbtn[aria-label="{etiqueta}"]')
        check(f'zona táctil de 44 px en «{etiqueta}»', r is True, r)
    ir(pg, '/rango', 1.8)
    pg.evaluate("() => { const b = document.querySelector('[data-act=rk-guia]'); if (b) b.click(); }"); time.sleep(0.6)
    r = pg.evaluate(medir, '.rk-guia .sheet-head .iconbtn')
    check('zona táctil de 44 px en cerrar ✕', r is True, r)

    # Inicio → tarjeta Peso → deslizar a la derecha (Forma física → Nutrición → Entreno → Inicio) → tocar enseguida
    cdp = pg.context.new_cdp_session(pg)
    def deslizar(x0, x1, y=430):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y}]})
        for i in range(1, 7):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * i / 6, 'y': y + i}]})
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    ruta = lambda: pg.evaluate('location.pathname')
    ir(pg, '/inicio', 1.8)
    largo = pg.evaluate('history.length')
    pg.evaluate("() => document.querySelector('[data-act=p-peso]').click()"); time.sleep(0.6)
    check('tarjeta Peso abre /forma-fisica', ruta() == '/forma-fisica', ruta())
    vistas = []
    for x0 in (14, 100, 100):  # el primero empieza en el borde, como el gesto de «volver» de Safari
        deslizar(x0, x0 + 160); time.sleep(0.45); vistas.append(ruta())
    check('deslizar → derecha: Nutrición, Entreno, Inicio', vistas == ['/nutricion', '/entreno', '/inicio'], vistas)
    check('cambiar de pestaña no apila historial (replaceState)', pg.evaluate('history.length') == largo, [largo, pg.evaluate('history.length')])
    deslizar(300, 140); time.sleep(0.45)
    check('deslizar ← izquierda: Inicio → Entreno', ruta() == '/entreno', ruta())
    deslizar(100, 260); time.sleep(0.45)
    t = pg.evaluate("(async () => { const pe = getComputedStyle(document.body).pointerEvents, ov = getComputedStyle(document.body).overflowY; const t0 = performance.now(); document.querySelector('.tab-plus').click(); await new Promise(r => requestAnimationFrame(r)); return [performance.now() - t0, !!document.querySelector('.plus-sheet'), pe, ov]; })()")
    check('tras deslizar, el siguiente toque responde al instante', t[1] and t[0] < 50 and t[2] == 'auto' and t[3] != 'hidden', t)
    pg.keyboard.press('Escape'); time.sleep(0.5)
    box = pg.evaluate("(() => { const r = document.querySelector('.tabbar nav button[data-act=tab]').getBoundingClientRect(); return [r.left + 8, r.top + r.height / 2]; })()")
    if box[0] < 28:
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': box[0], 'y': box[1]}]})
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); time.sleep(0.5)
        check('un toque en el borde izquierdo sigue funcionando (pestaña Inicio)', ruta() == '/inicio', ruta())

    # Invitación con código: uno equivocado manda solicitud; el bueno crea la amistad sin aprobación
    leer = "() => JSON.parse(localStorage.getItem('cadencia-local-v1'))"
    def aceptar(code):
        pg.goto(URL + f'/?addFriend=beaUid0001&code={code}'); time.sleep(1.5); ir(pg, '/amigos', 2.0)
        ok = pg.query_selector('[data-act=am-inv-ok]')
        if ok: ok.click(); time.sleep(1.2)
        return ok is not None
    check('tarjeta de invitación (código equivocado)', aceptar('Mal0123456789abcdefXYZW'))
    d = pg.evaluate(leer)
    check('código equivocado: solicitud pendiente y sin amistad', 'u1_beaUid0001' in (d.get('freq') or {}) and not (d.get('friends') or {}), [list((d.get('freq') or {}).keys()), list((d.get('friends') or {}).keys())])
    check('el enlace limpia ?code= de la barra', 'code=' not in pg.evaluate('location.href'))
    check('tarjeta de invitación (código bueno)', aceptar(CODIGO_BEA))
    d = pg.evaluate(leer)
    check('código bueno: amistad creada', 'beaUid0001_u1' in (d.get('friends') or {}), list((d.get('friends') or {}).keys()))
    # Mi enlace: «Invitar colega» crea el código; luego se puede regenerar y desactivar
    pg.evaluate("() => { navigator.share = undefined; }")
    pg.evaluate("() => document.querySelector('[data-act=am-invitar]').click()"); time.sleep(0.8)
    c1 = pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('cadencia-local-v1')); return s.users['ana@prueba.es'].profile.inviteCode; }")
    check('«Invitar colega» crea un código', bool(c1) and len(c1) == 24, c1)
    pg.evaluate("() => document.querySelector('[data-act=am-enlace-nuevo]').click()"); time.sleep(0.8)
    c2 = pg.evaluate("() => JSON.parse(localStorage.getItem('cadencia-local-v1')).users['ana@prueba.es'].profile.inviteCode")
    check('«Nuevo enlace» cambia el código', bool(c2) and c2 != c1)
    pg.evaluate("() => document.querySelector('[data-act=am-enlace-off]').click()"); time.sleep(0.8)
    c3 = pg.evaluate("() => JSON.parse(localStorage.getItem('cadencia-local-v1')).users['ana@prueba.es'].profile.inviteCode")
    check('«Desactivar enlace» lo anula', not c3, c3)
    check('sin botones de enlace tras desactivarlo', pg.query_selector('[data-act=am-enlace-off]') is None)

    # Entreno en vivo: zonas táctiles de 44 px (el ::before amplía el botón; se mide con elementFromPoint en el borde)
    ir(pg, '/inicio', 1.8)
    pg.click('.tab-plus'); time.sleep(0.6)
    pg.evaluate("() => [...document.querySelectorAll('.plus-sheet button')].find(b => b.textContent.includes('Registrar entreno') || b.textContent.includes('Enregistrer')).click()"); time.sleep(1.2)
    pg.evaluate("() => { const b = [...document.querySelectorAll('button')].find(x => /D[ií]a 1/.test(x.textContent)); if (b) b.click(); }"); time.sleep(1.5)
    check('sin aviso de instalar en el entreno en vivo', pg.evaluate("(() => { document.querySelectorAll('style').forEach(t => { if (t.textContent.includes('.ib{display:none')) t.remove(); }); const ib = document.querySelector('.ib'); return !ib || getComputedStyle(ib).display === 'none'; })()"))
    zona = pg.evaluate("""() => ['.screen.live .lset .lv-sn', '.screen.live .lset .chk', '.screen.live .rir-in', '.lrow-h .kg-pill'].map(sel => {
        const e = document.querySelector(sel); if (!e) return [sel, null];
        const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const toca = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === e || e.contains(t)); };
        let ancho = 0, alto = 0; for (let x = cx - 40; x <= cx + 40; x++) if (toca(x, cy)) ancho++; for (let y = cy - 40; y <= cy + 40; y++) if (toca(cx, y)) alto++;
        return [sel, ancho >= 44 && alto >= 44 ? true : [ancho, alto]];
      })""")
    for sel, ok in zona:
        check(f'zona táctil de 44 px en {sel}', ok is True, ok)
    sin_desborde(pg, 'entreno en vivo')

    # Teclado de series + Atrás (Android): Atrás cierra el teclado y la app sigue abierta; el historial queda como estaba
    largo = pg.evaluate('history.length'); ruta0 = pg.evaluate('location.pathname')
    pg.evaluate("() => document.querySelector('[data-lv=\"1.0.reps\"]').click()"); time.sleep(0.5)
    pg.evaluate("() => document.querySelector('[data-lv=\"1.0.kg\"]').click()"); time.sleep(0.4)  # cambiar de campo no apila más
    check('teclado abierto deja una sola entrada en el historial', pg.query_selector('#kp') is not None and pg.evaluate('history.length') == largo + 1, [largo, pg.evaluate('history.length')])
    pg.go_back(); time.sleep(0.6)
    check('Atrás cierra el teclado sin salir de la app', pg.query_selector('#kp') is None and pg.query_selector('.screen.live') is not None and pg.evaluate('location.pathname') == ruta0, pg.evaluate('location.pathname'))
    t = pg.evaluate("(async () => { const t0 = performance.now(); document.querySelector('[data-lv=\"1.0.reps\"]').click(); await new Promise(r => requestAnimationFrame(r)); return [performance.now() - t0, !!document.getElementById('kp')]; })()")
    check('tras Atrás el siguiente toque responde al instante', t[1] and t[0] < 50, t)
    time.sleep(0.4)
    pg.evaluate("() => document.querySelector('[data-act=live-kp-key][data-v=\"3\"]').click()"); time.sleep(0.2)
    pg.evaluate("() => document.querySelector('[data-act=live-kp-hide]').click()"); time.sleep(0.6)
    check('cerrar el teclado con su botón limpia el historial', pg.query_selector('#kp') is None and pg.evaluate('history.length') == largo + 1 and not (pg.evaluate('history.state') or {}).get('cadenciaKeyboard'), [pg.evaluate('history.length'), pg.evaluate('history.state')])
    pg.go_back(); time.sleep(0.4); pg.go_forward(); time.sleep(0.4)  # ese hueco del historial no rompe nada
    check('la app sigue en el entreno tras Atrás/Adelante', pg.query_selector('.screen.live') is not None)
    # Dominadas a 0 kg con 3 reps (objetivo 6-10): nada de «Baja el peso»
    pg.evaluate("() => document.querySelector('[data-act=live-done][data-v=\"1.0\"]').click()"); time.sleep(0.6)
    texto = pg.evaluate("[...document.querySelectorAll('.lsug')].map(e => e.textContent.trim())")
    casos = pg.evaluate("""async () => { const { sugerenciaCorporal: f } = await import('/js/entreno-ui.js');
      return [f(3, 6, 10, NaN), f(8, 6, 10, 0), f(8, 6, 10, 2), f(10, 6, 10, 1), f(11, 6, 10, NaN), f(10, 6, 10, 2)]; }""")
    esperado = ['banda de asistencia', 'banda de asistencia', '+1 rep', '+1 rep', '+1 rep', '2,5 kg de lastre']
    check('peso corporal: asistencia / +1 rep / lastre solo con RIR ≥ 2 en el tope', all(e in c for e, c in zip(esperado, casos)), casos)
    check('dominadas a 0 kg: sin «Baja el peso», sugiere asistencia', texto and not any('Baja el peso' in x for x in texto) and any('banda de asistencia' in x for x in texto), texto)
    pg.evaluate("() => document.querySelector('[data-act=live-min], .screen.live [aria-label=Minimizar]') && document.querySelector('.screen.live [aria-label=Minimizar]').click()"); time.sleep(0.8)


    check('app con sesión sin errores en consola', not errores, errores[:3])
    ctx.close()
    b.close()

print(f'{oks} bien, {len(fallos)} fallos')
for f in fallos: print(' -', f)
sys.exit(1 if fallos else 0)
