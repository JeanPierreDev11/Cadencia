// Genera src/i18n/exercises_fr.js: nombre del ejercicio (español, tal como se guarda) → nombre en francés.
// Uso: node herramientas/i18n/nombres-ej.mjs && node herramientas/i18n/ejercicios-fr.mjs
// Los nombres del catálogo siguen el patrón «Movimiento + equipo + posición», con el mismo orden en francés: se traducen por frases
// (de la más larga a la más corta) y luego palabra a palabra. Los principales llevan traducción a mano (FIJOS).
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const FIJOS = {
  'Patada de hacha (axe kick)': 'Axe kick', 'Aperturas inclinadas abiertas con mancuernas': 'Écartés inclinés ouverts avec haltères',
  'Press banca': 'Développé couché', 'Press con mancuernas': 'Développé couché avec haltères', 'Press inclinado con barra': 'Développé incliné à la barre',
  'Press inclinado con mancuernas': 'Développé incliné avec haltères', 'Press declinado': 'Développé décliné', 'Press de pecho en máquina': 'Développé pectoraux à la machine',
  'Press banca en multipower': 'Développé couché à la Smith machine', 'Flexiones': 'Pompes', 'Flexiones con pies elevados': 'Pompes pieds surélevés',
  'Fondos en paralelas': 'Dips aux barres parallèles', 'Aperturas con mancuernas': 'Écartés avec haltères', 'Aperturas inclinadas con mancuernas': 'Écartés inclinés avec haltères',
  'Cruce de poleas': 'Écartés à la poulie vis-à-vis', 'Cruce de poleas bajas': 'Écartés à la poulie basse', 'Contractora (pec deck)': 'Pec deck (butterfly)',
  'Dominadas': 'Tractions', 'Dominadas supinas': 'Tractions en supination', 'Dominadas asistidas': 'Tractions assistées', 'Jalón al pecho': 'Tirage vertical poitrine',
  'Jalón agarre estrecho': 'Tirage vertical prise serrée', 'Jalón con agarre neutro': 'Tirage vertical prise neutre', 'Remo con barra': 'Rowing barre', 'Remo con mancuerna': 'Rowing haltère',
  'Remo en polea baja': 'Tirage horizontal à la poulie basse', 'Remo en máquina': 'Rowing à la machine', 'Remo T': 'Rowing T-bar', 'Remo Pendlay': 'Rowing Pendlay',
  'Remo con apoyo en el pecho': 'Rowing buste appuyé', 'Remo invertido': 'Rowing inversé', 'Press militar': 'Développé militaire', 'Press con mancuernas sentado': 'Développé épaules assis avec haltères',
  'Press Arnold': 'Développé Arnold', 'Press de hombro en máquina': 'Développé épaules à la machine', 'Press de hombro en multipower': 'Développé épaules à la Smith machine',
  'Elevaciones laterales': 'Élévations latérales', 'Elevaciones laterales en polea': 'Élévations latérales à la poulie', 'Elevaciones laterales en máquina': 'Élévations latérales à la machine',
  'Elevaciones frontales': 'Élévations frontales', 'Remo al mentón': 'Tirage menton', 'Face pull': 'Face pull', 'Pájaros con mancuernas': 'Oiseau avec haltères',
  'Contractora inversa': 'Pec deck inversé', 'Curl con barra': 'Curl barre', 'Curl con barra Z': 'Curl barre EZ', 'Curl de bíceps con mancuernas': 'Curl biceps avec haltères',
  'Curl martillo': 'Curl marteau', 'Curl inclinado con mancuernas': 'Curl incliné avec haltères', 'Curl concentrado': 'Curl concentré', 'Curl en polea': 'Curl à la poulie',
  'Curl predicador': 'Curl au pupitre', 'Curl predicador en máquina': 'Curl au pupitre à la machine', 'Extensión de tríceps en polea': 'Extension triceps à la poulie',
  'Extensión con cuerda': 'Extension triceps à la corde', 'Press francés': 'Barre au front', 'Extensión sobre la cabeza con mancuerna': 'Extension triceps au-dessus de la tête avec haltère',
  'Patada de tríceps': 'Kickback triceps', 'Press banca agarre estrecho': 'Développé couché prise serrée', 'Fondos en banco': 'Dips sur banc', 'Flexiones diamante': 'Pompes diamant',
  'Sentadilla con barra': 'Squat barre', 'Sentadilla frontal': 'Squat avant', 'Sentadilla goblet': 'Goblet squat', 'Prensa de piernas': 'Presse à cuisses', 'Hack squat': 'Hack squat',
  'Sentadilla péndulo': 'Pendulum squat', 'Sentadilla en multipower': 'Squat à la Smith machine', 'Sentadilla con peso corporal': 'Squat au poids du corps',
  'Extensión de cuádriceps': 'Leg extension', 'Sissy squat': 'Sissy squat', 'Zancadas': 'Fentes', 'Zancadas caminando': 'Fentes marchées', 'Zancada inversa': 'Fente arrière',
  'Sentadilla búlgara': 'Squat bulgare', 'Step-up al cajón': 'Step-up sur box', 'Zancadas con barra': 'Fentes à la barre', 'Zancadas con peso corporal': 'Fentes au poids du corps',
  'Peso muerto rumano': 'Soulevé de terre roumain', 'Peso muerto convencional': 'Soulevé de terre', 'Peso muerto sumo': 'Soulevé de terre sumo', 'Peso muerto con barra hexagonal': 'Soulevé de terre à la trap bar',
  'Peso muerto con mancuernas': 'Soulevé de terre avec haltères', 'Peso muerto a una pierna': 'Soulevé de terre sur une jambe', 'Buenos días': 'Good morning', 'Swing con kettlebell': 'Kettlebell swing',
  'Hiperextensiones': 'Extensions lombaires', 'Curl femoral tumbado': 'Leg curl allongé', 'Curl femoral sentado': 'Leg curl assis', 'Curl nórdico': 'Nordic curl',
  'Hip thrust': 'Hip thrust', 'Hip thrust en máquina': 'Hip thrust à la machine', 'Puente de glúteo': 'Pont fessier', 'Patada de glúteo en polea': 'Kickback fessiers à la poulie', 'Patada de glúteo': 'Kickback fessiers au sol', 'Patada de glúteo en máquina': 'Kickback fessiers à la machine',
  'Hip thrust en multipower': 'Hip thrust à la Smith machine', 'Patada de tríceps a una mano en polea': 'Kickback triceps à un bras à la poulie', 'Puente de glúteo con barra y pies en banco': 'Pont fessier à la barre, pieds sur banc', 'Vuelta al mundo de pie con mancuernas': 'Tour du monde debout avec haltères',
  'Abducción en máquina': 'Abduction à la machine', 'Aducción en máquina': 'Adduction à la machine', 'Elevación de gemelos de pie': 'Extension des mollets debout', 'Elevación de gemelos sentado': 'Extension des mollets assis',
  'Gemelos en prensa': 'Mollets à la presse', 'Gemelos con mancuernas': 'Mollets avec haltères', 'Gemelos a una pierna': 'Mollets sur une jambe', 'Plancha': 'Gainage (planche)',
  'Plancha lateral': 'Gainage latéral', 'Rueda abdominal': 'Roue abdominale', 'Elevación de piernas colgado': 'Relevé de jambes suspendu', 'Crunch abdominal': 'Crunch abdominal',
  'Crunch en polea': 'Crunch à la poulie', 'Leñador en polea': 'Bûcheron à la poulie', 'Curl de muñeca': 'Curl poignets', 'Curl inverso': 'Curl inversé',
  'Paseo del granjero': 'Farmer walk', 'Caminadora / Cinta de correr': 'Tapis de course', 'Correr al aire libre': 'Course en extérieur', 'Bicicleta estática': 'Vélo d\'appartement',
  'Elíptica': 'Elliptique', 'Remo (máquina)': 'Rameur', 'Comba': 'Corde à sauter', 'Cuerdas de batalla': 'Battle ropes', 'Dead bug': 'Dead bug', 'Bird dog': 'Bird dog',
  'Russian twist': 'Russian twist', 'Mountain climbers': 'Mountain climbers', 'Pallof press': 'Pallof press', 'Burpee': 'Burpee', 'Arrancada': 'Arraché', 'Cargada': 'Épaulé',
  'Cargada y envión': 'Épaulé-jeté', 'Cargada de potencia': 'Power clean', 'Arrancada de potencia': 'Power snatch', 'Caminar en cinta inclinada': 'Marche sur tapis incliné',
};

// Frases (se aplican de la más larga a la más corta, sin distinguir mayúsculas).
const FRASES = Object.entries({
  'press banca': 'développé couché', 'press de banca': 'développé couché', 'press inclinado': 'développé incliné', 'press declinado': 'développé décliné', 'press militar': 'développé militaire',
  'press de hombros': 'développé épaules', 'press de hombro': 'développé épaules', 'press francés': 'barre au front', 'press de pecho': 'développé pectoraux', 'press de suelo': 'floor press',
  'press de piernas': 'presse à cuisses', 'prensa de piernas': 'presse à cuisses', 'prensa': 'presse', 'press': 'développé',
  'peso muerto rumano': 'soulevé de terre roumain', 'peso muerto': 'soulevé de terre', 'piernas rígidas': 'jambes tendues', 'buenos días': 'good morning',
  'sentadilla búlgara': 'squat bulgare', 'sentadilla frontal': 'squat avant', 'sentadilla goblet': 'goblet squat', 'sentadillas': 'squats', 'sentadilla': 'squat',
  'remo al mentón': 'tirage menton', 'remo invertido': 'rowing inversé', 'remo': 'rowing', 'jalón al pecho': 'tirage vertical poitrine', 'jalones': 'tirages verticaux', 'jalón': 'tirage vertical',
  'dominadas': 'tractions', 'dominada': 'traction', 'fondos en paralelas': 'dips aux barres parallèles', 'fondos en banco': 'dips sur banc', 'fondos': 'dips',
  'flexiones de brazos': 'pompes', 'flexiones': 'pompes', 'flexión': 'flexion', 'aperturas': 'écartés', 'apertura': 'écarté', 'cruce de poleas': 'écartés à la poulie vis-à-vis',
  'contractora': 'pec deck', 'pájaros': 'oiseau', 'elevaciones laterales': 'élévations latérales', 'elevación lateral': 'élévation latérale', 'elevaciones frontales': 'élévations frontales',
  'elevación frontal': 'élévation frontale', 'elevación de gemelos': 'extension des mollets', 'elevación de gemelo': 'extension du mollet', 'elevación de piernas': 'relevé de jambes',
  'elevación de rodillas': 'relevé de genoux', 'elevación de cadera': 'élévation de bassin', 'elevación de hombros': 'élévation des épaules', 'elevación posterior': 'élévation arrière',
  'elevación de deltoides': 'élévation des deltoïdes', 'elevaciones': 'élévations', 'elevación': 'élévation',
  'curl femoral': 'leg curl', 'curl nórdico': 'nordic curl', 'curl martillo': 'curl marteau', 'curl predicador': 'curl au pupitre', 'curl concentrado': 'curl concentré', 'curl inverso': 'curl inversé',
  'curl de muñeca': 'curl poignet', 'curl de bíceps': 'curl biceps', 'curl araña': 'spider curl', 'curl de dedos': 'curl des doigts',
  'extensión de tríceps': 'extension triceps', 'extensión de cuádriceps': 'leg extension', 'extensiones': 'extensions', 'extensión': 'extension', 'patada de tríceps': 'kickback triceps',
  'patada de glúteo': 'kickback fessiers', 'patadas': 'kicks', 'patada': 'kick',
  'sobre la cabeza': 'au-dessus de la tête', 'por encima de la cabeza': 'au-dessus de la tête', 'tras nuca': 'derrière la nuque', 'por detrás': 'par derrière', 'detrás de la cabeza': 'derrière la tête',
  'zancadas caminando': 'fentes marchées', 'zancada inversa': 'fente arrière', 'zancada lateral': 'fente latérale', 'zancadas': 'fentes', 'zancada': 'fente',
  'puente de glúteo': 'pont fessier', 'puente': 'pont', 'abducción': 'abduction', 'aducción': 'adduction', 'plancha lateral': 'gainage latéral', 'plancha': 'planche',
  'rueda abdominal': 'roue abdominale', 'encogimientos': 'shrugs', 'encogimiento': 'shrug', 'paseo del granjero': 'farmer walk',
  'cargada y envión': 'épaulé-jeté', 'cargada de potencia': 'power clean', 'arrancada de potencia': 'power snatch', 'envión de potencia': 'push jerk', 'cargada': 'épaulé', 'arrancada': 'arraché', 'envión': 'jeté',
  'desde bloques': 'depuis les blocs', 'en tijera': 'en fente', 'desde colgado': 'depuis la suspension',
  'con mancuernas': 'avec haltères', 'con dos mancuernas': 'avec deux haltères', 'con una mancuerna': 'avec un haltère', 'con mancuerna': 'avec haltère', 'sobre mancuerna': 'sur haltère',
  'con barra z': 'à la barre EZ', 'barra z': 'barre EZ', 'con barra v': 'avec barre en V', 'barra v': 'barre en V', 'con barra hexagonal': 'à la trap bar', 'con barra': 'à la barre', 'barra de dominadas': 'barre de traction',
  'en polea alta': 'à la poulie haute', 'en polea baja': 'à la poulie basse', 'polea alta': 'poulie haute', 'polea baja': 'poulie basse', 'en polea': 'à la poulie', 'con polea': 'à la poulie',
  'en máquina de palanca': 'à la machine à levier', 'en máquina': 'à la machine', 'con máquina': 'à la machine', 'en multipower': 'à la Smith machine', 'multipower': 'Smith machine',
  'con bandas elásticas': 'avec élastiques', 'con banda elástica': 'avec élastique', 'bandas elásticas': 'élastiques', 'banda elástica': 'élastique', 'con bandas': 'avec élastiques', 'con banda': 'avec élastique', 'bandas': 'élastiques', 'banda': 'élastique',
  'con dos kettlebells': 'avec deux kettlebells', 'con kettlebell': 'au kettlebell', 'con peso corporal': 'au poids du corps', 'peso corporal': 'poids du corps', 'con peso': 'lesté', 'con lastre': 'avec lest',
  'sobre fitball': 'sur swiss ball', 'en fitball': 'sur swiss ball', 'con fitball': 'avec swiss ball', 'fitball': 'swiss ball', 'con correas de suspensión': 'aux sangles de suspension', 'correas de suspensión': 'sangles de suspension',
  'con balón medicinal': 'au médecine-ball', 'balón medicinal': 'médecine-ball', 'con balón': 'avec ballon', 'con cuerda': 'à la corde', 'con disco': 'avec disque', 'con toalla': 'avec serviette',
  'a una mano': 'à un bras', 'a un brazo': 'à un bras', 'a una pierna': 'sur une jambe', 'a dos manos': 'à deux mains', 'de una pierna': 'sur une jambe',
  'de pie': 'debout', 'boca abajo': 'sur le ventre', 'boca arriba': 'sur le dos', 'de rodillas': 'à genoux', 'de lado': 'sur le côté', 'de lado a lado': "d'un côté à l'autre",
  'agarre estrecho': 'prise serrée', 'agarre ancho': 'prise large', 'agarre neutro': 'prise neutre', 'agarre supino': 'prise en supination', 'agarre prono': 'prise en pronation', 'agarre inverso': 'prise inversée', 'agarre': 'prise',
  'banco inclinado': 'banc incliné', 'banco declinado': 'banc décliné', 'banco plano': 'banc plat', 'en banco': 'sur banc', 'sobre banco': 'sur banc', 'banco': 'banc',
  'en el suelo': 'au sol', 'contra la pared': 'contre le mur', 'en la pared': 'au mur', 'en pared': 'au mur', 'al cajón': 'sur box', 'sobre cajón': 'sur box', 'cajón': 'box',
  'al pecho': 'à la poitrine', 'hacia atrás': 'vers l\'arrière', 'hacia delante': 'vers l\'avant', 'hacia arriba': 'vers le haut', 'hacia abajo': 'vers le bas', 'en prono': 'en pronation', 'en supino': 'en supination',
  'rotación externa': 'rotation externe', 'rotación interna': 'rotation interne', 'flexores de cadera': 'fléchisseurs de hanche', 'cinta de correr': 'tapis de course', 'al aire libre': 'en extérieur',
  'saltos': 'sauts', 'salto': 'saut', 'con salto': 'avec saut', 'estiramiento de': 'étirement des', 'estiramiento': 'étirement', 'variante': 'variante',
  'bicicleta estática': "vélo d'appartement", 'bicicleta elíptica': 'vélo elliptique', 'barra baja': 'barre basse', 'barra alta': 'barre haute', 'cuerdas de batalla': 'battle ropes', 'trineo': 'traîneau', 'saco de arena': 'sac de sable', 'piedra atlas': 'pierre d\'Atlas',
  'en pica': 'en position pike', 'de pica': 'de la position pike', 'cruz de hierro': 'croix de fer', 'agarre abierto': 'prise ouverte', 'recorrido completo': 'amplitude complète', 'barcos pirata': 'pirate ships', 'barco pirata': 'pirate ship',
  'en rango ampliado': 'avec amplitude augmentée', 'pin press': 'pin press', 'bent press': 'bent press', 'push press': 'push press', 'rack pull': 'rack pull', 'wind sprints': 'wind sprints', 'barra en esquina': 'barre en coin',
  'remo escopeta': 'shotgun row', 'remo renegado': 'renegade row', 'con correas': 'avec sangles', 'en el sitio': 'sur place', 'salto de longitud': 'saut en longueur', 'a velocidad': 'explosif', 'con eje grueso': 'avec barre épaisse',
  'sentadilla dividida': 'split squat', 'trepa de cuerda': 'grimper de corde', 'rodillas alternas': 'genoux alternés', 'a media altura': 'à mi-hauteur', 'hacia atrás a v abierta': 'vers l\'arrière en V ouvert', 'paseo del monstruo': 'marche du monstre', 'paso del monstruo': 'marche du monstre',
  'paseo del camarero': 'marche du serveur', 'curl camarero': 'curl du serveur', 'a ritmo suave': 'à allure douce', 'bicicleta de spinning': 'vélo de spinning', 'doble salto a la comba': 'double saut à la corde', 'salto a la comba': 'saut à la corde', 'halterofilia': 'haltérophilie',
  'de pie erguido': 'debout, buste droit', 'piernas en mariposa': 'jambes en papillon', 'de mariposa': 'du papillon', 'agarres altos': 'poignées hautes', 'de derecha': 'du droit', 'de izquierda': 'du gauche', 'en cuclillas': 'accroupi',
  'en soporte': 'sur support', 'pies sujetos': 'pieds bloqués', 'sube con dos, baja con una': 'montée à deux jambes, descente à une', 'en alto': 'en l\'air', 'a la anchura de hombros': 'à largeur d\'épaules', 'dominada gorila': 'traction gorille', 'tijeras de piernas': 'ciseaux de jambes',
  'elevación de puntas': 'relevé de pointes', 'bajo ambos pies': 'sous les deux pieds', 'bajo los pies': 'sous les pieds', 'bajo los muslos': 'sous les cuisses', 'bajo el muslo': 'sous la cuisse', 'silla romana': 'chaise romaine', 'con ayuda': 'avec aide',
  'y ayuda': 'avec aide', 'de compañero': 'd\'un partenaire', 'con compañero': 'avec partenaire', 'cruce de polea': 'écarté à la poulie', 'de la esfinge': 'du sphinx', 'sin respaldo': 'sans dossier', 'con respaldo inclinado': 'avec dossier incliné',
  'cruzada a la cara': 'croisée vers le visage', 'flexiones de antebrazo': 'pompes sur les avant-bras', 'flexiones bajando a antebrazos': 'pompes avec descente sur les avant-bras', 'fondos rusos': 'dips russes', 'en torre': 'à la tour', 'piernas estiradas': 'jambes tendues', 'brazos estirados': 'bras tendus',
  'brazos extendidos': 'bras tendus', 'piernas elevadas': 'jambes surélevées', 'caminata del oso': 'marche de l\'ours', 'máquina rotatoria': 'machine rotative', 'giro descendente': 'rotation descendante', 'patada de hacha': 'axe kick', 'nado': 'nage',
  'parada de manos': 'équilibre sur les mains', 'de placas': 'à plaques', 'de discos': 'à disques', 'palmas enfrentadas': 'paumes face à face', 'en espaldera': 'à l\'espalier', 'barra curva': 'barre cambrée', 'vista de espaldas': 'vue de dos',
  'sentadilla cosaca': 'cossack squat', 'pies adelantados': 'pieds avancés', 'pies juntos': 'pieds joints', 'brazos al frente': 'bras devant', 'plancha sierra': 'planche body saw', 'manos entrelazadas': 'mains entrelacées', 'press guillotina': 'développé guillotine',
  'en el pecho': 'sur la poitrine', 'en la nuca': 'sur la nuque', 'rodillas al pecho': 'genoux à la poitrine', 'elevación alterna': 'élévation alternée', 'en círculo': 'en cercle', 'volteo de coche': 'retournement de voiture', 'en zigzag': 'en zigzag',
  'codo abierto': 'coude ouvert', 'codos abiertos': 'coudes ouverts', 'codos flexionados': 'coudes fléchis', 'codos entre bancos': 'coudes entre deux bancs', 'entre bancos': 'entre deux bancs', 'dos bancos': 'deux bancs', 'a los pies': 'aux pieds',
  'hiperextensión con lastre': 'hyperextension lestée',
  'cruce de poleas altas': 'écartés à la poulie haute vis-à-vis', 'en cruz': 'en croix', 'en y': 'en Y', 'estiramiento de dorsal': 'étirement du grand dorsal', 'estiramiento de pectoral': 'étirement du pectoral', 'estiramiento de pecho': 'étirement de la poitrine', 'estiramiento de mariposa': 'étirement papillon',
  'recto femoral': 'droit fémoral', 'círculos de rodillas': 'cercles des genoux', 'con toque de pie': 'avec touche du pied', 'toque de pie': 'touche du pied', 'flexión lateral': 'flexion latérale', 'inclinación lateral': 'inclinaison latérale', 'extensión lateral': 'extension latérale',
  'empuje lateral': 'poussée latérale', 'espalda recta': 'dos droit', 'medio abdominal': 'demi-abdominal', 'media sentadilla': 'demi-squat', 'sentadilla completa': 'squat complet', 'sentadilla zercher profunda': 'squat Zercher profond', 'agarre medio': 'prise moyenne',
  'agarre neutro estrecho': 'prise neutre serrée', 'agarre supino estrecho': 'prise en supination serrée', 'rodillas altas': 'genoux hauts', 'rodillas flexionadas': 'genoux fléchis', 'desplazamientos laterales': 'déplacements latéraux', 'cabeza abajo': 'tête en bas', 'remo al deltoides posterior': 'rowing pour deltoïde postérieur',
  'sentado al deltoides posterior': 'assis pour deltoïde postérieur', 'vueltas al mundo': 'tour du monde', 'sobre el muslo': 'sur la cuisse', 'empujando la pared': 'en poussant le mur', 'en máquina rotatoria': 'à la machine rotative', 'pallof press': 'Pallof press', 'jalón frontal': 'tirage vertical devant',
  'perro boca arriba': 'chien tête en haut', 'pecho apoyado': 'poitrine appuyée', 'la cúpula': 'le dôme', 'patada de tríceps alterna': 'kickback triceps alterné', 'aperturas inclinadas': 'écartés inclinés', 'aperturas posteriores cruzadas': 'écartés arrière croisés', 'frontal y lateral': 'frontale et latérale',
  'balanceo de mancuernas': 'balancement d\'haltères', 'pica colgado en barra': 'pike suspendu à la barre', 'pica colgado': 'pike suspendu', 'contractora inversa': 'pec deck inversé', 'abdominales bicicleta': 'abdominaux bicyclette', 'peso muerto rígido': 'soulevé de terre jambes tendues', 'estiramiento lateral': 'étirement latéral',
  'en barra': 'à la barre', 'press jm': 'développé JM', 'plancha lateral con antebrazo': 'gainage latéral avec avant-bras', 'en prensa': 'à la presse', 'en step': 'sur step', 'desde step': 'depuis un step', 'a sentado en v': 'vers assis en V',
}).sort((a, b) => b[0].length - a[0].length);

const PALABRAS = {
  de: 'de', del: 'du', con: 'avec', en: 'en', a: 'à', al: 'au', y: 'et', e: 'et', o: 'ou', sobre: 'sur', la: 'la', el: 'le', los: 'les', las: 'les', para: 'pour', desde: 'depuis', hacia: 'vers',
  por: 'par', sin: 'sans', tras: 'derrière', detrás: 'derrière', delante: 'devant', atrás: 'arrière', adelante: 'avant', arriba: 'haut', abajo: 'bas', entre: 'entre', contra: 'contre', un: 'un', una: 'une', dos: 'deux', tres: 'trois', cuatro: 'quatre',
  barra: 'barre', barras: 'barres', mancuerna: 'haltère', mancuernas: 'haltères', polea: 'poulie', poleas: 'poulies', máquina: 'machine', cuerda: 'corde', disco: 'disque', discos: 'disques', toalla: 'serviette', rodillo: 'rouleau',
  palanca: 'levier', cadenas: 'chaînes', cadena: 'chaîne', anillas: 'anneaux', saco: 'sac', neumático: 'pneu', pelota: 'balle', balón: 'ballon', plataforma: 'plateforme', escalón: 'marche', silla: 'chaise', soportes: 'supports', arnés: 'harnais', almohadilla: 'coussin', asa: 'poignée', yugo: 'joug', mazo: 'masse', hacha: 'hache',
  sentado: 'assis', sentada: 'assise', tumbado: 'allongé', tumbada: 'allongée', inclinado: 'incliné', inclinada: 'inclinée', inclinadas: 'inclinées', inclinados: 'inclinés', declinado: 'décliné', declinada: 'déclinée', declinadas: 'déclinées', declinados: 'déclinés',
  colgado: 'suspendu', colgante: 'suspendu', alterno: 'alterné', alterna: 'alternée', alternos: 'alternés', inverso: 'inversé', inversa: 'inversée', inversos: 'inversés', inversas: 'inversées', invertido: 'inversé', invertidas: 'inversées', cruzado: 'croisé', cruzada: 'croisée', cruzadas: 'croisées',
  lateral: 'latéral', laterales: 'latérales', frontal: 'frontal', frontales: 'frontaux', posterior: 'arrière', posteriores: 'arrière', supino: 'supination', supinas: 'en supination', prono: 'pronation', neutro: 'neutre',
  estrecho: 'serré', estrecha: 'serrée', estrechas: 'serrées', ancho: 'large', ancha: 'large', alto: 'haut', alta: 'haute', altas: 'hautes', bajo: 'bas', baja: 'basse', bajas: 'basses', elevado: 'surélevé', elevada: 'surélevée', elevados: 'surélevés', elevadas: 'surélevées',
  rectas: 'tendues', recta: 'tendue', recto: 'tendu', rectos: 'tendus', flexionadas: 'fléchies', flexionados: 'fléchis', flexionado: 'fléchi', extendidos: 'tendus', extendida: 'tendue', asistido: 'assisté', asistida: 'assistée', asistidas: 'assistées', asistidos: 'assistés',
  completo: 'complet', completa: 'complète', medio: 'moyen', media: 'moyenne', medias: 'demi', corto: 'court', corta: 'courte', unilateral: 'unilatéral', isométrico: 'isométrique', estática: 'statique', dinámico: 'dynamique', rápido: 'rapide', rápidos: 'rapides', rápida: 'rapide',
  vertical: 'vertical', horizontal: 'horizontal', circular: 'circulaire', diagonal: 'diagonal', diagonales: 'diagonales', externa: 'externe', interna: 'interne', interno: 'interne', externo: 'externe', abierta: 'ouverte', abiertas: 'ouvertes', cerrado: 'serré', cerrada: 'serrée', juntas: 'serrées', separadas: 'écartées', separados: 'écartés',
  oblicuo: 'oblique', oblicua: 'oblique', olímpica: 'olympique', olímpico: 'olympique', pesado: 'lourd', simple: 'simple', doble: 'double', fija: 'fixe', profunda: 'profonde', profundas: 'profondes', modificada: 'modifiée', modificadas: 'modifiées', trasera: 'arrière', trasero: 'arrière', delantera: 'avant',
  pierna: 'jambe', piernas: 'jambes', rodilla: 'genou', rodillas: 'genoux', brazo: 'bras', brazos: 'bras', mano: 'main', manos: 'mains', pie: 'pied', pies: 'pieds', muñeca: 'poignet', muñecas: 'poignets', cuello: 'cou', cabeza: 'tête', nuca: 'nuque',
  hombro: 'épaule', hombros: 'épaules', espalda: 'dos', cadera: 'hanche', tobillo: 'cheville', tobillos: 'chevilles', codo: 'coude', codos: 'coudes', dedos: 'doigts', dedo: 'doigt', tronco: 'tronc', pecho: 'poitrine', mentón: 'menton', barbilla: 'menton', talón: 'talon', talones: 'talons', palma: 'paume', palmas: 'paumes', pulgares: 'pouces', columna: 'colonne', cuerpo: 'corps', ingle: 'aine', esternón: 'sternum',
  glúteo: 'fessiers', glúteos: 'fessiers', cuádriceps: 'quadriceps', isquiotibiales: 'ischio-jambiers', femoral: 'ischio-jambiers', bíceps: 'biceps', tríceps: 'triceps', deltoides: 'deltoïdes', deltoide: 'deltoïde', pectoral: 'pectoral', dorsal: 'dorsal', aductores: 'adducteurs', abductores: 'abducteurs',
  gemelos: 'mollets', gemelo: 'mollet', antebrazos: 'avant-bras', abdominal: 'abdominal', abdominales: 'abdominaux', piriforme: 'piriforme', tibial: 'tibial', peroneos: 'péroniers', trapecio: 'trapèze', lumbar: 'lombaire', lumbares: 'lombaires',
  giro: 'rotation', giros: 'rotations', rotación: 'rotation', rotaciones: 'rotations', caminata: 'marche', caminar: 'marcher', caminando: 'en marchant', correr: 'course', carrera: 'course', marcha: 'marche', lanzamiento: 'lancer', empuje: 'poussée', empujando: 'en poussant',
  arrastre: 'traction', arrastrado: 'traîné', balanceo: 'balancement', tirón: 'tirage', transporte: 'portée', recogimiento: 'tuck', recogimientos: 'tucks', inclinación: 'inclinaison', círculos: 'cercles', círculo: 'cercle', levantamiento: 'levée', volteo: 'retournement', golpes: 'coups',
  toque: 'touche', toques: 'touches', tocando: 'en touchant', postura: 'posture', equilibrio: 'équilibre', movimiento: 'mouvement', paso: 'pas', pasos: 'pas', salida: 'départ', potencia: 'puissance', fuerza: 'force', tijera: 'ciseaux', apoyo: 'appui', apoyos: 'appuis', apoyado: 'appuyé', apoyada: 'appuyée',
  molino: 'moulin', rana: 'grenouille', araña: 'araignée', burro: 'âne', oso: 'ours', cangrejo: 'crabe', gusano: 'chenille', perro: 'chien', nadador: 'nageur', esquiador: 'skieur', patinador: 'patineur', leñador: 'bûcheron', pino: 'poirier', estrella: 'étoile', bandera: 'drapeau', humana: 'humain',
  martillo: 'marteau', predicador: 'pupitre', concentrado: 'concentré', concentrada: 'concentrée', retracción: 'rétraction', escapular: 'scapulaire', escapulares: 'scapulaires', pélvica: 'pelvienne', ruso: 'russe', turco: 'turc', francés: 'français', nórdico: 'nordique', cubano: 'cubain', hindú: 'hindou',
  crunch: 'crunch', curl: 'curl', plancha: 'planche', flexión: 'flexion', zancada: 'fente', sprint: 'sprint', sprints: 'sprints', skipping: 'skipping', thruster: 'thruster', swing: 'swing', burpee: 'burpee', squat: 'squat', pullover: 'pullover', landmine: 'landmine',
  cinta: 'tapis', bicicleta: 'vélo', elíptica: 'elliptique', escaleras: 'escaliers', comba: 'corde à sauter', aire: 'air', suelo: 'sol', pared: 'mur', lado: 'côté', paralelas: 'barres parallèles', paralelo: 'parallèle', déficit: 'déficit', tabla: 'planche', vueltas: 'tours', ochos: 'huit',
  hiperextensión: 'hyperextension', hiperextensiones: 'hyperextensions', pronación: 'pronation', supinación: 'supination', eversión: 'éversion', separación: 'écartement', apretón: 'serrage', caída: 'chute', descenso: 'descente', recepción: 'réception', progresión: 'progression', versión: 'version',
  sentado: 'assis', vista: 'vue', mejor: 'meilleur', mundo: 'monde', cuarto: 'quart', tipo: 'type', ejercicio: 'exercice', serie: 'série', repeticiones: 'répétitions', retorno: 'retour', posición: 'position', parte: 'partie', superior: 'supérieure', mayor: 'majeur', dentro: 'dedans', fuera: 'dehors',
  suspensión: 'suspension', cigüeña: 'cigogne', esquí: 'ski', balancín: 'bascule', aceleración: 'accélération', capitán: 'capitaine', ergómetro: 'ergomètre', pirámide: 'pyramide', inversión: 'inversion', rígido: 'tendu', básico: 'basique',
  profundidad: 'profondeur', lineal: 'linéaire', pinza: 'pince', carga: 'portée', barril: 'baril', escaladora: 'stepper', rueda: 'roue', estático: 'statique', estática: 'statique', mixto: 'mixte', libre: 'libre', negativo: 'négatif', vertical: 'vertical',
  deslizamientos: 'glissements', deslizamiento: 'glissement', manual: 'manuel', recto: 'droit', asistidos: 'assistés',
  pliométrica: 'pliométrique', pliométricas: 'pliométriques', estabilización: 'stabilisation', múltiples: 'multiples', vallas: 'haies', conos: 'cônes', cono: 'cône', zigzag: 'zigzag', alternas: 'alternées', abrazar: 'serrer', abrazo: 'étreinte', gateo: 'quadrupédie', cuadrupedia: 'quadrupédie', impulso: 'impulsion',
  'navaja': 'couteau', 'capullo': 'cocon', 'encogido': 'groupé', 'frontal': 'frontale', 'reloj': 'horloge', 'volante': 'volant', 'limpiaparabrisas': 'essuie-glace',
  'avanzado': 'avancé', 'pase': 'passe', 'pases': 'passes', 'antigravedad': 'antigravité', 'guillotina': 'guillotine', 'escopeta': 'shotgun', 'correas': 'sangles',
  'resistencia': 'résistance', 'velocidad': 'vitesse', 'rodando': 'en faisant rouler des', 'pájaro': 'oiseau', 'altura': 'hauteur', 'arquero': 'archer', 'movilidad': 'mobilité',
  'rodar': 'rouler', 'bici': 'vélo', 'abierto': 'ouvert', 'abiertos': 'ouverts', 'paseo': 'marche', 'complejo': 'complexe', 'erguido': 'droit',
  'mariposa': 'papillon', 'agarres': 'poignées', 'altos': 'hauts', 'cruzados': 'croisés', 'boxeo': 'boxe', 'soporte': 'support', 'simultáneo': 'simultané',
  'desplazamiento': 'déplacement', 'desplazamientos': 'déplacements', 'horizontal': 'horizontale', 'tijeras': 'ciseaux', 'bancos': 'bancs', 'ambos': 'les deux', 'puntas': 'pointes',
  'muslo': 'cuisse', 'muslos': 'cuisses', 'femenina': 'féminine', 'demo': 'démo', 'elevador': 'elevator', 'piriforme': 'piriforme', 'corredor': 'coureur',
  'plantar': 'plantaire', 'lastre': 'lest', 'palmada': 'claquement de mains', 'protracción': 'protraction', 'cúpula': 'dôme', 'coreanos': 'coréens', 'imposibles': 'impossibles',
  'gancho': 'crochet', 'maltesa': 'maltaise', 'ondulante': 'ondulant', 'trote': 'trot', 'convergente': 'convergente', 'cuerdas': 'cordes', 'bajada': 'descente',
  'contralateral': 'controlatérale', 'entrelazadas': 'entrelacées', 'peso': 'poids', 'variante': 'variante', 'estiradas': 'tendues', 'estirados': 'tendus', 'repetido': 'répété',
  'seguidas': 'enchaînées', 'nado': 'nage', 'compañero': 'partenaire', 'ayuda': 'aide',
  'derecha': 'droite', 'izquierda': 'gauche', 'antebrazo': 'avant-bras',
};

const CAP = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const L = '(?<![\\p{L}\\d])', R = '(?![\\p{L}\\d])';
const RE_FRASES = FRASES.map(([es, fr]) => [new RegExp(L + esc(es) + R, 'giu'), fr]);

export function traducir(n) {
  if (FIJOS[n]) return FIJOS[n];
  const trozos = [];
  let s = n;
  for (const [re, fr] of RE_FRASES) s = s.replace(re, () => { trozos.push(fr); return `\u0001${trozos.length - 1}\u0002`; });
  s = s.replace(/[\p{L}]+/gu, (w) => { const t = PALABRAS[w.toLowerCase()]; return t == null ? w : (w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? CAP(t) : t); });
  s = s.replace(/\u0001(\d+)\u0002/g, (_, i) => trozos[+i]);
  s = s.replace(/(?<![\p{L}])de ([aeiouéèêy])/giu, "d'$1").replace(/(?<![\p{L}])en (banc|swiss ball|bosu|box|marche|vélo|elliptique|tapis|plateforme|chaise)/gu, 'sur $1').replace(/(?<![\p{L}])en sol\b/gu, 'au sol').replace(/(?<![\p{L}])en barres parallèles/gu, 'aux barres parallèles').replace(/\bà le\b/g, 'au').replace(/\bà les\b/g, 'aux').replace(/\bde le\b/g, 'du').replace(/\bde les\b/g, 'des').replace(/\s+/g, ' ').trim();
  return CAP(s);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const nombres = JSON.parse(readFileSync(new URL('./nombres-ej.json', import.meta.url), 'utf8'));
  const mapa = Object.fromEntries(nombres.map((n) => [n, traducir(n)]));
  const sin = nombres.filter((n) => /\b(con|en|de|sobre|sentado|tumbado|mancuerna|polea|barra)\b/i.test(mapa[n]));
  writeFileSync(new URL('../../src/i18n/exercises_fr.js', import.meta.url),
    `// GENERADO por herramientas/i18n/ejercicios-fr.mjs — no lo edites a mano (cambia FIJOS/FRASES/PALABRAS y relánzalo).\n// Nombre del ejercicio tal como se guarda (español) → nombre en francés.\nexport default ${JSON.stringify(mapa)};\n`);
  console.log(nombres.length, 'nombres;', sin.length, 'con restos en español');
  console.log(sin.slice(0, 40).map((n) => `${n} → ${mapa[n]}`).join('\n'));
}
