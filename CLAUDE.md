# Cadencia (cadenciafit.app)

PWA de entrenamiento, nutrición y forma física. JavaScript vanilla (ES modules) compilado con Vite, Firebase (Auth, Firestore, Storage, Hosting, Cloud Functions). Proyecto Firebase: `cadencia-11cb6`.

## Estructura

| Ruta | Qué es |
|------|--------|
| `index.html` | Entrada única de la app. |
| `js/rutas.js` | Rutas limpias: privadas (`/inicio`, `/entreno`, `/nutricion`, `/forma-fisica`, `/rango`, `/amigos`, `/perfil`), auth (`/login`, `/register`, `/recuperar`; con sesión redirigen a la app), públicas `PAGINAS` (`/terminos`, `/privacidad`, `/salud-e-ia`, `/soporte`, `/faq`) y 404. Los rewrites SPA están en `firebase.json`. |
| `js/ui.js` | Hojas inferiores (`.sheet` + `.sheet-back` hermano con `data-act` de cierre): animación de entrada/cierre (0,28 s), arrastrar para cerrar, Escape, foco al abrir y vuelta al botón que la abrió. Toda hoja nueva debe seguir ese patrón (no añadir manejadores de Escape sueltos). |
| `js/cdn.js` | `cargarLib('leaflet' \| 'cropper')`: carga bajo demanda (con SRI) de las librerías de CDN. Nada de `<script>`/`<link>` de terceros en `index.html`. |
| `js/` | Toda la app: `app.js` (arranque, Perfil, notas de actualización), `secciones.js` (pantallas), `entreno.js` / `entreno-ui.js` (entreno en vivo, teclado, discos), `pro.js` (PRO y beta), `config.js` (Firebase, `BETA_OPEN_ACCESS`), `cuerpo.js` + `vendor/cuerpo3d.js` (maniquí 3D Three.js), `coach.js` (Coach AI), `strava*.js`, `push.js`, `onboarding.js`… |
| `css/app.css` | Todos los estilos (variables en `:root`). |
| `src/i18n/` | `es.js` (claves base), `fr.js` (`claves` = mismas claves en francés), `frases_fr.js` (GENERADO: frase española → francesa), `exercises_fr.js`, `index.js` (`I18N.t`, cambio de idioma). |
| `src/data/changelog.js` | Notas de actualización que se ven al final de Perfil (es + fr). |
| `src/utils/` | Cálculos puros de Rango y Logros: `strengthRanking.js` (1RM estimado / peso corporal por grupo, nota 0-100, 7 rangos, % de simetría) y `achievements.js` (16 logros). Panel y aviso en `js/rango.js` (Forma física → Rango; logros conseguidos en `users/{uid}.logros`). Prueba: `node scripts/prueba-rangos.mjs`. `unidades.js`: cantidad por unidad natural de cada ingrediente (stepper «− / +» del detalle de comida; `un`, `gu`, `base` en el item). Pruebas: `node scripts/prueba-unidades.mjs` y `python scripts/prueba-ingredientes.py`. |
| `js/amigos.js` | Amigos (Forma física → Amigos): `publicProfiles/{uid}` (se reescribe solo si cambia, 4 s tras un render), `friendRequests/{de_para}`, `friends/{uidMenor_uidMayor}`, enlace `?addFriend={uid}&code={inviteCode}` (código privado en `users/{uid}.inviteCode`, regenerable/desactivable; las reglas crean la amistad solo si el `code` del documento coincide; si no, la app manda solicitud), clasificación y cara a cara (sticker `duelo` en `compartir.js`). Prueba: `node scripts/prueba-amigos.mjs`. |
| `functions/index.js` | Cloud Functions v2 (Node 22): `coach`, `coachChat`, `ajustarRutina` (Gemini), `ia` (foto del plato / Taller, Claude), Stripe (`portalStripe`, `stripeWebhook`), `strava`, `recordatorios` (programada), analíticas en Discord (`dailyDiscordReport`, `discordStatsEndpoint`), códigos (`miCodigo`, `canjearCodigo`), buscador de alimentos (`searchUnifiedFoods`, lógica en `functions/alimentos.js`). Módulos puros aparte: `estadisticas.js`, `discord.js`, `alimentos.js`. |
| `firestore.rules`, `storage.rules` | Reglas de seguridad. |
| `public/` | Se copia tal cual a `dist/` (manifest, iconos, modelos 3D `.glb`, imágenes de ejercicios). |
| `js/ejercicios-db.js` | GENERADO (`node herramientas/exercisedb/generar.mjs`): ejercicio → imagen. El generador falla si la imagen no trabaja el músculo principal. Los que comparten imagen van en `compartidas` de `duplicados.json`; ids `c-…` = animaciones propias (`herramientas/ejercicios3d/animar.py`). **El nombre con el que se guarda un ejercicio es su id y no se cambia nunca**: para cambiar el que se ve, `renombres.json` (el item lleva `id` = nombre guardado y `n` = visible; en cálculos usa `idEj(x)`, no `x.n`). Solo se ven los que tienen animación; el resto va a `ejercicios-pendientes.json` (generado) y `ejercicio()` los sigue resolviendo para el historial. Sinónimos del buscador (`aliases`): `src/data/sinonimos.js`. Tras tocar nombres: `node herramientas/i18n/nombres-ej.mjs && node herramientas/i18n/ejercicios-fr.mjs`. Pruebas: `node scripts/prueba-catalogo.mjs` y `python scripts/prueba-catalogo.py`. |
| `js/calorias.js` | Calorías objetivo: Mifflin-St Jeor × actividad; déficit del ritmo elegido con tope del 20 % del gasto; nunca por debajo del TMB ni de 1.400 kcal si entrena. Pruebas: `node scripts/prueba-checkin.mjs` y `python scripts/prueba-gluteo-calorias.py`. |
| `herramientas/` | Scripts de generación (i18n, ejercicios 3D, ExerciseDB, OG). No van en la app. |
| `scripts/` | Pruebas sueltas (`node scripts/prueba-*.mjs`, `python scripts/prueba-*.py`). |
| `.github/workflows/` | `publicar-web.yml` (Hosting en cada push a `main` que toque la web), `desplegar-ia.yml` (functions + reglas). |

Comandos: `npm run dev` (localhost:5173), `npm run build` (`dist/` minificado con esbuild, sin ofuscación; genera `sw.js`), `npm run deploy`. Firebase llega desde el CDN de gstatic (import dinámico en `js/data.js`) y Three.js en su propio chunk (`js/vendor/cuerpo3d.js`).

## Despliegue

`git push origin main` despliega solo mediante GitHub Actions (no hace falta `firebase deploy`):
- `publicar-web.yml` → compila y publica en Firebase Hosting (https://cadenciafit.app) si cambió la web (`index.html`, `js/`, `css/`, `src/`, `public/`, `package*.json`, `vite.config.js`, `firebase.json`).
- `desplegar-ia.yml` → Cloud Functions + reglas de Firestore/Storage si cambió `functions/`, `firestore.rules`, `storage.rules` o `firebase.json`.

### IA de la foto del plato (Gemini, doble modelo)

`ia` modo `plato` usa Gemini (secreto `GEMINI_API_KEY`); el Taller sigue con Claude.
- Escaneo: `NUTRITION_FAST_MODEL` (por defecto `gemini-3.5-flash-lite`). Si devuelve `es_complejo: true`, se repite con `NUTRITION_PRO_MODEL` (por defecto `gemini-3.5-flash`; nada de modelos Pro, por coste); si este falla, vale el rápido.
- Cada alimento trae `cantidad`, `unidad` (`rebanada|loncha|unidad|g`) y `gramosPorUnidad`; el servidor fija `gramos` = cantidad × gramosPorUnidad (`cuadrarUnidades` en `functions/alimentos.js`).
- «Solucionar problema» (llega `correccion`): directo a `NUTRITION_PRO_MODEL`.
- Si un modelo da 404/429/5xx/timeout se pasa al siguiente de `FALLBACK_MODELS` (`flash-lite` → `flash`, ambos con nivel gratuito). La app manda la foto a 1024 px de lado mayor, JPEG 0,8. Tope: `LIMITE_USUARIO` (10 consultas de IA por persona y día, fotos + correcciones + Taller).

Cambiar los IDs sin tocar código: crear `functions/.env` (Firebase lo lee al desplegar) y hacer push:
```
NUTRITION_FAST_MODEL=gemini-3.5-flash-lite
NUTRITION_PRO_MODEL=gemini-3.5-flash
```
(o `functions/.env.cadencia-11cb6` solo para este proyecto). No editar la variable en la consola de Google Cloud: el siguiente despliegue la pisa. Lista de IDs vigentes: ai.google.dev/gemini-api/docs/models.

### Buscador unificado de alimentos (USDA + Open Food Facts)

`searchUnifiedFoods` (callable, con sesión) recibe `{ q }` o `{ ean }` y devuelve `items` con un esquema único (`id`, `source: usda|off`, `nombre`, `marca`, `porcion_gramos`, `calorias_100g`, `proteina_100g`, `carbohidratos_100g`, `grasas_100g`, `imagen_url`, `completitud_score`). Lógica en `functions/alimentos.js` (prueba: `node scripts/prueba-alimentos.mjs`, `--red` para una búsqueda real).
- Texto: USDA `Foundation`/`SR Legacy` (consulta traducida ES/FR → EN con el diccionario `DICC`; al revés traduce las descripciones de USDA) y Open Food Facts (`cgi/search.pl`, la búsqueda v2 no admite texto libre; `page_size=20`, timeout 4 s, `User-Agent: CadenciaFit/1.0 (social@cadenciafit.app)`) en paralelo con `Promise.allSettled`. USDA `Branded` solo si hay menos de 6 resultados. Solo fichas con kcal + 3 macros.
- Sin filtro de país en la URL: los productos con país ES/FR en `countries_tags` (`en:spain`, `es`, `fr`…) o con `product_name_es`/`_fr` suben al ordenar.
- OFF arriba si la consulta nombra una marca (lista `MARCAS` o marcas que devuelve OFF) o si ninguna descripción de USDA contiene todas las palabras traducidas; si no, USDA arriba y se quitan los genéricos de OFF (tokens > 75 %, plural = singular).
- USDA se ordena así: el alimento base de la consulta primero, lo procesado (fiambre, empanado, deli…) abajo, crudo antes que cocinado. Crudo y cocinado son fichas distintas y nunca se fusionan; solo se quitan duplicados de la misma preparación.
- EAN: Open Food Facts y, si no está, USDA `Branded` por GTIN.
- Caché: memoria (10 min) + Firestore `foodCache/{hash}` (7 días, solo servidor; la clave lleva versión `v2`). Si una fuente falla (`parcial`), no se guarda en Firestore y en memoria dura 1 min. Los fallos salen en los registros como `[alimentos]`. OFF limita la búsqueda por texto (~10 por minuto por IP) y entonces responde 503 o HTML.
- La app lo usa en la hoja «Añadir alimento» (también desde «+ Añadir más» del detalle de comida) y en el código de barras. La tabla local `js/alimentos.js` sigue saliendo primero.

Clave de USDA en Secret Manager (pídela gratis en https://fdc.nal.usda.gov/api-key-signup). Es obligatorio que el secreto exista (si falta, falla el despliegue de todas las functions); si su valor está vacío se usa `DEMO_KEY` (~30 peticiones/hora):
```
firebase functions:secrets:set USDA_API_KEY --project cadencia-11cb6
```

### Analíticas internas en Discord

`functions/estadisticas.js` (cálculo puro, prueba: `node scripts/prueba-estadisticas.mjs`) + en `functions/index.js`:
- `dailyDiscordReport`: cada día a las 21:00 (Europe/Madrid) envía al webhook un embed con totales, nuevos, activos 7 días, sexo, entrenos, antigüedad media y top 3 ejercicios. Lee Firebase Auth (`listUsers`: alta y última actividad de cuentas antiguas), `users` y todos los `entrenos`.
- `discordStatsEndpoint` (HTTPS): con `x-admin-key: <ADMIN_STATS_KEY>` (o `?key=`) envía el informe al instante; con `?format=csv` descarga `uid_corto, fecha_registro, dias_registrado, sexo, entrenos_totales, ultimo_entreno, idioma, plan`.
- `discordInteractions` (Interactions Endpoint de Discord, `/stats`): URL https://europe-west1-cadencia-11cb6.cloudfunctions.net/discordInteractions (ponerla en Developer Portal → General Information → Interactions Endpoint URL). Verifica Ed25519 con el secreto `DISCORD_PUBLIC_KEY`, responde `type 5` y guarda un documento temporal en `discordJobs`; `discordStatsJob` (trigger) calcula con `STATS.informeStats` y edita `@original` (tabla ```text``` o `cadencia-stats.csv` si `formato:csv` o > 1900 caracteres). Opciones: `campos` (alias es/en: nombre, sexo, edad, entrenos, registro, ultima_actividad, email, peso, altura, objetivo, idioma, plan, uid, dias, ultimo_entreno), `filtro_sexo`, `ordenar_por`, `formato`. Registrar el comando: `DISCORD_APP_ID=… DISCORD_BOT_TOKEN=… node functions/register-discord-commands.js` (solo administradores del servidor: puede mostrar nombre y correo).
- La app guarda en `users/{uid}` `lastActiveAt` (día `YYYY-MM-DD`, una vez al día) y `createdAt` si falta.

Secretos (crear ANTES del push: si falta uno, falla el despliegue de todas las functions):
```
firebase functions:secrets:set DISCORD_STATS_WEBHOOK_URL --project cadencia-11cb6   # URL del webhook del canal privado
firebase functions:secrets:set ADMIN_STATS_KEY --project cadencia-11cb6             # token largo aleatorio
firebase functions:secrets:set DISCORD_PUBLIC_KEY --project cadencia-11cb6          # Public Key de la aplicación de Discord
firebase functions:secrets:set DISCORD_WEBHOOK_URL --project cadencia-11cb6         # webhook del canal de nuevos registros (nuevoUsuarioDiscord)
```
- `erroresDiscord` (trigger en `errores/{id}`) avisa «🔴 Error en Cadencia» en el canal del feedback (`DISCORD_FEEDBACK_WEBHOOK_URL`). Llegan de la app (`error` y `unhandledrejection` en `js/app.js`, solo con sesión, cada mensaje una vez por sesión y máx. 10) y del servidor (`registrarError` en los fallos de `ia`, `coach` y `coachChat`). El mismo mensaje avisa una vez al día (`erroresDia/{hash}` cuenta las repeticiones) y como mucho 50 avisos distintos al día.
- `nuevoUsuarioDiscord` (trigger `onDocumentCreated` en `users/{uid}`, una vez por usuario: el documento nace en su primer inicio de sesión) envía a `DISCORD_WEBHOOK_URL` un embed «🟢 Nuevo registro en Cadencia» con nombre/alias (o el de Google), método (Google/Email, de Firebase Auth), idioma, `#N` (`count()` de `users`) y fecha en Europe/Madrid. Si Discord falla solo deja un aviso `[altas]` en los registros.
Uso: `curl -H "x-admin-key: $KEY" https://europe-west1-cadencia-11cb6.cloudfunctions.net/discordStatsEndpoint` (añade `?format=csv -o usuarios.csv` para el CSV).

El comando `/deploy` (`.claude/commands/deploy.md`) hace la auditoría ES/FR, `npm run build`, changelog, commit y push. Seguimiento en https://github.com/JeanPierreDev11/Cadencia/actions.

## Internacionalización ES / FR

Dos capas, ambas obligatorias:
1. **Textos con clave**: `I18N.t('clave')` → añade la clave en `src/i18n/es.js` **y** en `claves` de `src/i18n/fr.js`.
2. **Textos escritos en español dentro de `js/*.js`**: se traducen con el diccionario `herramientas/i18n/frases-fr.json` («*» = trozo variable). Tras añadir la traducción: `node herramientas/i18n/construir.mjs` (regenera `frases_fr.js`; no editarlo a mano). Para ver los que faltan: `node herramientas/i18n/extraer.mjs > /tmp/textos.json` y `node herramientas/i18n/construir.mjs --faltan`.

## Diseño visual

Estética industrial oscura, sin sombras y esquinas casi rectas.
- Fondo `#000000` (`--bg`).
- Tarjetas `#0E0E11` (`--lp-card`), borde `rgba(255,255,255,.08)`.
- Acento único `--brand-yellow` (`#F2C116`; `--accent` apunta a él), texto sobre acento `#000000`. En CSS siempre `var(--brand-yellow)`, nunca el hex (en JS/canvas, `#F2C116`). Radios: `--r-sm` 2px, `--r-md` 4px.
- Entreno en vivo (`.screen.live`, `.lv`): siempre oscuro, también en modo claro (variables `--lv-*`).
- Fuente `Archivo` (`--f`). Usa las variables CSS existentes, no colores sueltos.

## Reglas de negocio

- **Barra inferior simétrica 2 + [+] + 2**: `Inicio`, `Entreno`, botón central `+`, `Nutrición`, `Forma Física`.
- **Cabecera**: avatar circular de Perfil arriba a la izquierda (Perfil se abre a pantalla completa y oculta la barra inferior); corona interactiva arriba a la derecha (para todos: sin PRO muestra «Gratis vs PRO» y el selector de tarifas).
- **Botón `+`**: tres opciones.
  - `Registrar entreno` → entra directo al modo acompañamiento en vivo. No existe modo «Simple registro».
  - `Registrar pesaje` → abre el modal completo `AÑADIR REGISTRO`.
  - `Añadir comida` → foto con IA, galería o buscador.
- **Rutinas flexibles**: objetivo semanal `weeklyGoalDays` (se cambia en Perfil → Preferencias), sin días fijos de calendario.
- **Racha**: cuenta semanas cumplidas. **4 días perdonados al mes** (`streakForgivenessRemaining`) para reavivar la llama.
- **Beta abierta**: `BETA_OPEN_ACCESS = true` en tres sitios que deben ir a la par: `js/config.js`, `functions/index.js` y `firestore.rules` (`betaOpenAccess()`). El acceso se comprueba con `canUseProFeatures(user)` (`js/pro.js`), nunca con `isPro` directamente. `isPro` sigue siendo el dato real de Firestore (corona, suscripción, Stripe) y no se toca. Cada función PRO/IA muestra la etiqueta de futura función PRO gratuita por tiempo limitado (`betaProAvisoHTML`).
- **Referidos en beta** (`IS_PUBLIC_BETA = true` en `js/config.js`): se oculta todo lo de «gana Cadencia PRO invitando» (contador, hitos, «Tengo un código», aviso de 7 días en la bienvenida, toast del canje) y Perfil → «Invita a un compañero de entreno» abre la tarjeta «Compartir la BETA» (`navigator.share` o copia el enlace). El enlace sigue llevando `?ref=CÓDIGO` y el canje automático se hace en silencio, así que el servidor sigue contando quién invitó a quién. **Día del lanzamiento**: poner `IS_PUBLIC_BETA = false` en `js/config.js` (vuelven la hoja de hitos, los códigos y los avisos de PRO; no hace falta tocar functions ni reglas), añadir entrada al changelog y `git push origin main`.
- **Doble progresión** (`rangoReps`, `consejoCarga`, `listoParaSubir` en `js/entreno.js`; `sugerencia`/`sugSerie` en `js/entreno-ui.js`): «Baja el peso» solo por debajo del mínimo, con RIR ≤ 1 o sin anotar, y sin igualar la serie anterior; «Sube peso» solo en la primera serie con holgura clara (+2 reps sobre el tope o RIR ≥ 2). Nunca en la última serie, y nada si `users/{uid}.recsCarga === false` (Perfil → Preferencias). La referencia (placeholder) es la última sesión tal cual; solo si `listoParaSubir` (últimas 5 sesiones) lo dice pasa a amarillo con el peso siguiente (+2,5 kg; +1,25 con barra «por lado»). Al marcar ✓: copa en el número si bate el peso récord (`pesoRecord`) y confirmación si `pesoSospechoso` (> +40 % del récord o > 2× la serie anterior). Sin rango: 6-12 (compuestos) u 8-15 (aislamiento). Pruebas: `node scripts/prueba-progresion.mjs` y `python scripts/prueba-progresion.py`.
- **Ergonomía de sala** (`js/entreno-ui.js`):
  - Teclado numérico propio con `-2.5 / +2.5`.
  - Selector rápido de tipo de serie: `W` (calentamiento), `D` (drop), `F` (fallo), normal.
  - Calculadora de discos con memoria persistente (`localStorage` `cadencia-discos`); todos los discos descartados por defecto; solo visible en ejercicios con discos.
  - Maniquí 3D: al cerrarlo, liberar WebGL (`dispose` de geometrías, materiales, texturas y renderer + `forceContextLoss`). Todo visor 3D nuevo debe hacer lo mismo.

## Regla obligatoria de testing: Mobile-First / Simulación iPhone

El público principal usa el **móvil, sobre todo iPhone (Safari iOS y PWA instalada)**. Ningún cambio visible se da por terminado sin verificarlo en un iPhone simulado.
- **Siempre** que se verifique una vista, componente, modal, transición o flujo (navegador headless, Playwright, DevTools o el navegador integrado), se emula primero un **iPhone moderno (iPhone 14 Pro / 15 Pro)**: `393x852` px, `deviceScaleFactor: 3`, `isMobile: true`, `hasTouch: true` y User-Agent de Safari iOS. Escritorio solo como comprobación extra.
  - Playwright: `p.devices['iPhone 15 Pro']`. Modo prueba sin Firebase (datos en `localStorage`): `npx vite --config .claude/vite-capturas.config.mjs` (puerto 5174). Prueba general: `python scripts/prueba-auditoria.py` (rutas con y sin sesión, hojas, compartir, Rango ↔ Amigos, zonas de 44 px).
  - Navegador integrado: `resize_window` con `width: 393, height: 852` (el preset `mobile` es 375x812) y recargar.
- En esa simulación comprobar **siempre**:
  - Sin desbordamiento horizontal (`document.documentElement.scrollWidth <= innerWidth`, nada de `overflow-x`).
  - Botones y zonas táctiles de al menos **44x44 px** (los `.iconbtn` ya crecen solos con `::before`; para otro botón pequeño, un `::before` absoluto con `inset` negativo, sin `overflow: hidden` en el botón).
  - Inputs con `font-size >= 16px` (con menos, iOS amplía al enfocar). El zoom está bloqueado como en una app nativa (2.34): `user-scalable=no` en el viewport, `touch-action: manipulation` y `gesturestart` cancelado en `js/app.js`.
  - Dentro de la app las rutas se cambian con `replaceState` (sin historial apilado, el «deslizar para volver» de Safari no se dispara); deslizar ±50 px cambia de pestaña (`js/swipe.js`), y en Safari (no en la PWA) el `touchstart` en los 28 px del borde izquierdo se cancela y el toque se reenvía a mano.
  - Teclado de series y botón Atrás de Android: al abrirse `#kp` deja una entrada `{ cadenciaKeyboard: true }` en el historial (`sincTeclado()` en `render()` de `js/app.js`); Atrás la consume y cierra el teclado; si se cierra con su botón, `history.back()` con el `popstate` ignorado.
  - Al cerrar una hoja la pantalla no se bloquea: un toque durante la animación de cierre termina el cierre al momento y sigue su curso (`js/ui.js`).
  - Lo de arriba y lo de abajo usa `var(--safe-t)` / `var(--safe-b)` (`env(safe-area-inset-*)`): cabeceras bajo la Dynamic Island, hojas, pies de modal y botones fijos por encima de la barra Home y de la barra inferior. Al sobrescribir un `padding` de `.screen`/`.main`, sumar el `--safe-*` (Chromium no simula `env()`: revisarlo en el código).
  - Animaciones de interfaz solo con `transform`/`opacity` y ≤ 300 ms; con `prefers-reduced-motion: reduce` se cortan (regla global en `css/app.css`).

## Documentación y Contexto (`contexto/`)

- `contexto/` guarda los documentos históricos de diseño, identidad de marca (`brand-ui.md`), especificaciones y notas de evolución del proyecto.
- Es solo documentación de referencia: **no** se incluye en compilaciones ni es código fuente activo (el código real vive en `js/`, `src/` y `functions/`).
- Consúltala solo para verificar decisiones de marca, copy o reglas de negocio históricas, o cuando el usuario pida revisar algún documento de esa carpeta.

## Reglas obligatorias para cualquier cambio

1. **Todo texto visible nuevo va en `es` y `fr`** (ver Internacionalización). Nada de textos solo en español.
2. **Todo cambio visible se registra en `src/data/changelog.js`**: entrada nueva ARRIBA del todo, con versión, fecha y líneas en `es` y `fr`. Solo cambios que note el usuario.
3. Datos que se envían a Gemini/Claude: nunca nombre, usuario, correo ni uid.
