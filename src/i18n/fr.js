// Français. Se carga bajo demanda (trozo aparte) solo cuando el idioma activo es «fr».
// claves = textos con clave (mismas claves que es.js); frases = español → francés de la interfaz; ejercicios = nombre guardado → nombre en francés.
import frases from './frases_fr.js';
import ejercicios from './exercises_fr.js';

export const claves = {
  'lang.es': 'Español',
  'lang.fr': 'Français',
  'lang.selector': 'Langue',
  'lang.nota': "Choisis la langue de l'app. Le changement s'applique tout de suite.",
  'lang.cambiado': 'Langue changée en français',
  'meta.titulo': 'Cadencia · Entraîne-toi, scanne et progresse',
  'borrar.palabra': 'SUPPRIMER',
  'lp.cuerpo.ayuda': 'Fais glisser pour faire pivoter le modèle 3D ou touche chaque groupe musculaire.',
};
export { frases, ejercicios };
