---
description: Comprueba ES/FR, compila, anota el changelog y sube a main (GitHub Actions despliega en Firebase)
---

Publica Cadencia en https://cadenciafit.app. El despliegue lo hace GitHub Actions al hacer push a `main`; aquí no se ejecuta `firebase deploy` salvo en el paso 5. Sigue los pasos en orden y para en cuanto uno falle y no lo puedas arreglar.

1. **Auditoría bilingüe ES / FR** (solo lo que toca a los archivos modificados: `git status` y `git diff --name-only HEAD`)
   - Claves: compara `src/i18n/es.js` (export default) con `claves` de `src/i18n/fr.js`:
     ```
     node -e "Promise.all([import('./src/i18n/es.js'),import('./src/i18n/fr.js')]).then(([e,f])=>{const a=Object.keys(e.default),b=Object.keys(f.claves);console.log('Faltan en fr:',a.filter(k=>!b.includes(k)));console.log('Faltan en es:',b.filter(k=>!a.includes(k)))})"
     ```
   - Si se tocó `js/*.js` con textos en español: `node herramientas/i18n/extraer.mjs > /tmp/textos.json` y `node herramientas/i18n/construir.mjs --faltan`. Las que falten van a `herramientas/i18n/frases-fr.json` y se regenera con `node herramientas/i18n/construir.mjs`.
   - Si falta algo, tradúcelo (francés natural, mismo tono) antes de seguir.

2. **Compilación**: `npm run build`. Debe terminar sin errores; si falla, corrige el código fuente y repite.

3. **Changelog**: si los cambios son visibles para el usuario y aún no están anotados, añade una entrada breve ARRIBA del todo en `src/data/changelog.js` (versión, fecha, líneas en `es` y `fr`). Cambios internos no se anotan.

4. **Commit y push a `main`**
   - `git status`: revisa la lista y no incluyas temporales, `dist/`, secretos ni archivos ajenos al cambio (añade por nombre, no `git add -A` a ciegas).
   - Commit descriptivo en español con prefijo `feat:`, `fix:` o `chore:`.
   - `git push origin main`. Esto lanza solo:
     - `publicar-web.yml` → Firebase Hosting, si cambió `index.html`, `js/`, `css/`, `src/`, `public/`, `sw.js`, `vite.config.js`, `package*.json` o `firebase.json`.
     - `desplegar-ia.yml` → Cloud Functions + reglas de Firestore/Storage, si cambió `functions/`, `firestore.rules`, `storage.rules` o `firebase.json`.

5. **Cloud Functions**: si el commit tocó `functions/` o reglas, `desplegar-ia.yml` ya las despliega; dilo explícitamente en el resumen. Solo si ese workflow no se lanzó o falló (comprueba con `gh run list --workflow desplegar-ia.yml --limit 1`), avísame y ofrece `firebase deploy --only functions --project cadencia-11cb6`.

6. **Confirmación**: muestra el hash del commit (`git rev-parse --short HEAD`) y los runs lanzados con su enlace (`gh run list --branch main --limit 3`, o https://github.com/JeanPierreDev11/Cadencia/actions si `gh` no está disponible), indicando qué se está desplegando (Hosting / Functions / reglas) hacia https://cadenciafit.app.
