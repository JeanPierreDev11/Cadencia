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
  'auth.google.lento': "La fenêtre Google n'a pas répondu. Si le navigateur l'a bloquée, autorise les fenêtres pop-up pour cadenciafit.app et réessaie.",
  'lp.cuerpo.ayuda': 'Fais glisser pour faire pivoter le modèle 3D ou touche chaque groupe musculaire.',
  // (88) objetivo semanal y botón «+»
  'sem.objetivo': "Objectif hebdomadaire",
  'sem.progreso': "{n} / {meta} séances cette semaine",
  'sem.dias': "{n} jours",
  'sem.dias.uno': "{n} jour",
  'sem.menos': "Baisser l'objectif hebdomadaire",
  'sem.mas': "Augmenter l'objectif hebdomadaire",
  'sem.recordatorios': "Rappels",
  'sem.aviso': "Il te manque {n} séances pour ton objectif et il reste {d} cette semaine.",
  'sem.aviso.uno': "Il te manque 1 séance pour ton objectif et il reste {d} cette semaine.",
  'sem.siguiente.titulo': "Séance suivante",
  'sem.dia': "Jour {n}",
  'tab.progreso': "Physique",
  'plus.aria': "Enregistrer une séance ou une pesée",
  'plus.titulo': "Que veux-tu faire ?",
  'plus.registrar': "Enregistrer une séance",
  'plus.registrar.sub': "Choisis une séance de tes routines ou une séance libre",
  'plus.peso': "Enregistrer une pesée",
  'plus.peso.sub': "Note ton poids du jour",
  'plus.peso.ultimo': "Dernière pesée : {kg} kg · {fecha}",
  'plus.peso.nada': "Pas encore de pesée : ce sera la première.",
  'plus.peso.label': "Poids du jour",
  'plus.peso.menos': "Retirer 0,1 kg",
  'plus.peso.mas': "Ajouter 0,1 kg",
  'plus.peso.guardar': "Enregistrer la pesée",
  'plus.siguiente': "SUIVANTE",
  'plus.libre': "Séance libre",
  'plus.enuso': "Active",
  'plus.sinrutina': "Tu n'as pas encore de routine : lance une séance libre ou crée-en une dans Entraînement › Routines.",
  'plus.otra': "Choisir une autre séance",
  'plus.volver': "Retour",
  'plus.cerrar': "Fermer",
  // (90) notas de actualización en Perfil y corona Pro
  'notas.titulo': "Notes de mise à jour",
  'pro.aria': "Ta formule : Cadencia Pro",
};
export { frases, ejercicios };
