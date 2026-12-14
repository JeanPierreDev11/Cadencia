# ExerciseDB (RapidAPI): ejercicios e imágenes

La biblioteca de Cadencia usa ExerciseDB (plan Pro de RapidAPI) para el **catálogo de ejercicios y sus animaciones**.
Todo se descarga **una sola vez** y se sirve desde la propia app (`public/ejercicios/db/`), así no se gastan peticiones ni ancho de banda del plan cada vez que alguien abre un ejercicio.
El mapa de fatiga muscular y «entrenado esta semana» siguen con nuestro modelo 3D propio.

## Piezas

| Archivo | Para qué |
|---|---|
| `orden.json` | Qué debe hacer el proceso: `catalogo` (lista de ejercicios), `gifs` (solo los de `emparejamiento.json`) o `todos` (todo el catálogo). Al cambiar este archivo en la rama `ejercicios-exercisedb` se lanza el proceso de GitHub; cambia `intento` para repetir la misma acción. |
| `descargar.mjs` | Hace las peticiones con la clave `RAPIDAPI_KEY` (secreto de GitHub). La clave solo va en la cabecera y nunca se escribe en ningún archivo. Salta lo que ya está descargado. |
| `procesar.py` | Convierte cada GIF (fondo blanco) en un WebP **con fondo transparente**: animado de 360 px (ficha) y un fotograma fijo de 180 px (listas). Los archivos son transparentes, pero **la app los pinta SIEMPRE sobre blanco** (`.exdb { background: #fff }`, también en modo oscuro: sobre un fondo oscuro se notaba el recorte del blanco; 17-11 (35)). Si algún día se quiere el fondo del tema, basta cambiar esa regla de CSS. |
| `catalogo.json` | Lista completa de ExerciseDB (1.394 ejercicios: id, nombre en inglés, parte del cuerpo, músculo, secundarios, equipo). |
| `nombres-es.json` | Nombre en español de cada ejercicio nuevo (id → nombre). |
| `emparejamiento.json` | Ejercicios **principales** de la app (los de la tabla `TABLA`), revisados a mano: nombre en Cadencia → id de ExerciseDB. |
| `emparejamiento-auto.json` | Resto de ejercicios que ya tenía la app y coinciden claramente con uno de ExerciseDB: nombre → id. |
| `duplicados.json` | Antiguos que son **el mismo ejercicio** que uno de ExerciseDB (revisados a mano, 17-11-2026). `principales`: siguen con su nombre y toman la imagen. `viejos`: se quitaron de `js/ejercicios.js` y su nombre queda como alias del nuevo (`VIEJOS` en `ejercicios-db.js` → `ALIAS_VIEJOS` en `entreno.js`), así el historial, las rutinas y los favoritos guardados con el nombre antiguo siguen enlazados. |
| `duplicados.json` → `compartidas` | Ejercicios sin imagen propia que muestran la de otro que se hace igual (los dos siguen en la biblioteca). Los ids `c-…` son animaciones propias (`herramientas/ejercicios3d/animar.py`). |
| `generar.mjs` | Crea `js/ejercicios-db.js` (`node herramientas/exercisedb/generar.mjs`): el mapa nombre → id y los ejercicios nuevos con grupo, equipo y músculos. **Falla** si una imagen no trabaja el músculo principal del ejercicio o no existe en disco; las excepciones revisadas a mano van en `REVISADOS`. |
| `renombres.json` | Nombre **guardado** (id, no cambia nunca) → nombre que se ve. Así se corrige un nombre sin tocar historial, rutinas, notas ni Rango. El generador falla si dos nombres chocan. |
| `ejercicios-pendientes.json` | GENERADO: ejercicios de la app **sin animación**. No salen en la biblioteca ni en las rutinas nuevas (Fase 2: entran solos en cuanto tengan un id o una animación propia en `duplicados.json` → `compartidas`). El historial que ya los usa sigue funcionando. |
| `fallos.json` | Ids que no se pudieron descargar en la última ejecución (si hay). |
| `../../.github/workflows/exercisedb.yml` | El proceso de GitHub («Descargar ejercicios de ExerciseDB»). Guarda lo descargado en la misma rama. |

## Cómo se ven en la app

- Los ejercicios con id en `IMGDB` (js/ejercicios-db.js) muestran `public/ejercicios/db/<id>-180.webp` en listas y miniaturas y `<id>-360.webp` (animado) en la ficha. Los demás no salen en la biblioteca; si ya están en un entreno o una rutina, dibujan la figura anatómica.
- Los ejercicios nuevos (`DBX`) entran en la biblioteca con su nombre en español; el buscador también entiende el nombre en inglés.
- Los nombres ya usados en entrenos y rutinas **no se cambian nunca** (el historial guarda el nombre): para ver otro, `renombres.json`.
- Sinónimos del buscador (`aliases`): reglas en `src/data/sinonimos.js`.

## Rehacer o ampliar

1. Edita `nombres-es.json` / `emparejamiento*.json` si hace falta.
2. `node herramientas/exercisedb/generar.mjs` y compila.
3. Si hay ids nuevos sin imagen: pon `{"accion": "todos", "intento": N+1}` en `orden.json`, haz commit y push a la rama `ejercicios-exercisedb`; el proceso baja solo lo que falte.

## Cifras del plan (17-11-2026)

2.300 peticiones al mes (extra: 0,001 $), 120 por minuto, 10 GB de ancho de banda al mes. El catálogo cuesta 15 peticiones; cada ejercicio, 1 (se pide solo la resolución 360 y la de 180 se saca de ella). Bajar todo (1.394) gasta ~1.400 peticiones: no repetir sin necesidad.

## Notas

- La lista de ExerciseDB ya **no trae `gifUrl`**: la imagen sale de `GET https://exercisedb.p.rapidapi.com/image?exerciseId=<id>&resolution=360` con la cabecera `x-rapidapi-key`. Una etiqueta `<img>` no puede mandar esa cabecera, por eso se descargan y se alojan aquí. El plan llega como máximo a 360 px.
- El servidor de este asistente no alcanza rapidapi.com: la descarga corre siempre en GitHub Actions.
- Las imágenes llevan caché larga (`firebase.json`) y el service worker las guarda la primera vez que se ven.
