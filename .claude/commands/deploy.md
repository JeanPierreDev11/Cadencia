---
description: Comprueba traducciones ES/FR, compila y despliega Cadencia en Firebase
---

Despliega Cadencia (proyecto Firebase `cadencia-11cb6`). Para en cuanto un paso falle y no lo puedas arreglar.

1. **Traducciones ES/FR**
   - Compara las claves de `src/i18n/es.js` (export default) con `claves` de `src/i18n/fr.js`:
     ```
     node -e "Promise.all([import('./src/i18n/es.js'),import('./src/i18n/fr.js')]).then(([e,f])=>{const a=Object.keys(e.default),b=Object.keys(f.claves);console.log('Faltan en fr:',a.filter(k=>!b.includes(k)));console.log('Faltan en es:',b.filter(k=>!a.includes(k)))})"
     ```
   - Frases escritas en `js/*.js`: `node herramientas/i18n/extraer.mjs > /tmp/textos.json` y luego `node herramientas/i18n/construir.mjs --faltan`. Las que falten se añaden a `herramientas/i18n/frases-fr.json` y se regenera con `node herramientas/i18n/construir.mjs`.
   - Si falta algo, tradúcelo (francés natural, mismo tono) antes de seguir.

2. **Compilar**: `npm run build`. Si falla, corrige el error en el código fuente y repite hasta que compile.

3. **Desplegar**
   - Mira `git diff --name-only` contra lo último desplegado (y los cambios sin commit) para saber si cambió `functions/`, `firestore.rules`, `storage.rules` o `firebase.json`.
   - Solo web: `firebase deploy --only hosting --project cadencia-11cb6`
   - Si cambió `functions/` o las reglas: `firebase deploy --project cadencia-11cb6`
   - Nota: GitHub Actions (`publicar-web.yml`, `desplegar-ia.yml`) ya despliega solo al hacer push a `main`. Si el usuario prefiere ese camino, basta con push.

4. **Resumen corto**: qué se desplegó (hosting / functions / reglas), traducciones añadidas, errores corregidos y la URL https://cadenciafit.app.
