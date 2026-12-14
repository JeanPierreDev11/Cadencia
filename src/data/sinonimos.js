// Otros nombres de los ejercicios en España y Latinoamérica (campo `aliases` del catálogo; solo los usa el buscador).
// Cada regla: [patrón sobre el nombre sin tildes ni mayúsculas, términos separados por «|»]. Un ejercicio recibe los de todas las reglas que cumple.
// `no` = cuándo no se aplica. Solo sinónimos del movimiento o del material: nada de ejercicios parecidos.
const REGLAS = [
  // Pecho
  [/^press banca|^press con mancuernas$/, 'press de banca|press de pecho|pecho plano|banco plano|bench press', /declinad|inclinad/],
  [/^press.*inclinad/, 'press banca inclinado|pecho superior|banco inclinado|incline press'],
  [/^press.*declinad/, 'press banca declinado|pecho inferior|banco declinado|decline press'],
  [/^press de pecho|^press banca en maquina/, 'press de banca en maquina|pecho en maquina|chest press'],
  [/^press martillo/, 'press agarre neutro|hammer press'],
  [/^aperturas/, 'aberturas|cristos|vuelos de pecho|flyes', /posterior|inversa/],
  [/^cruce de polea/, 'cruces en polea|crossover|aperturas en polea|cristos en polea'],
  [/contractora/, 'pec deck|peck deck|mariposa|butterfly|pec fly', /inversa/],
  [/flexion(es)? (plus|arana|en |con |declinad|inclinad|agarre|diamante|sobre|profund|de rodillas|arquer|a una|tras|hind|pliom|explos|clap|bajando|de pica|lastr)|^flexiones$/, 'lagartijas|planchas de brazos|fondos de suelo|push up|pushup', /cuello|lateral|plantar|del pie|antebrazo/],
  [/^pullover/, 'pull over'],
  [/fondos/, 'dips|paralelas'],
  // Espalda
  [/^dominada|^muscle up/, 'pull up|pullup|barra fija'],
  [/^dominadas? supina|^dominada.*agarre supino/, 'chin up|chinup|dominadas con palmas hacia ti'],
  [/^jalon/, 'polea al pecho|polea alta|jalon dorsal|lat pulldown|tiron vertical'],
  [/^remo/, 'row|tiron horizontal', /ergometro|menton|deltoide|maquina de remo/],
  [/^remo (en polea baja|sentado)/, 'remo gironda|remo sentado en polea|jalon a la cintura|seated row'],
  [/^remo (t\b|con barra t|.*landmine)/, 'remo en punta|t bar row|remo con barra t'],
  [/^remo con mancuerna$|remo a una mano/, 'serrucho|remo serrucho|remo unilateral'],
  [/^remo invertido/, 'remo australiano|dominada australiana|inverted row'],
  [/hiperextension|extension lumbar/, 'extension lumbar|lumbares|silla romana|extension de espalda|back extension', /inversa/],
  [/encogimientos?/, 'shrugs|trapecio|encogimiento de hombros', /pierna|abdominal|rodilla|cocoon|completo/],
  // Hombro
  [/^press militar/, 'press de hombro con barra|press vertical|overhead press'],
  [/^press (de hombro|con mancuernas sentado|arnold|sentado)/, 'press militar|press de hombros|press vertical|shoulder press'],
  [/^elevacion(es)? lateral/, 'vuelos laterales|laterales de hombro|lateral raise|aberturas laterales', /pierna|rodilla|cadera/],
  [/^elevacion(es)? frontal/, 'vuelos frontales|frontales de hombro|front raise'],
  [/^pajaro|^aperturas posterior|contractora inversa|deltoides? posterior/, 'vuelos posteriores|pajaros|deltoide posterior|hombro posterior|rear delt'],
  [/^contractora inversa/, 'reverse pec deck|mariposa inversa'],
  [/menton/, 'remo vertical|upright row|remo al cuello'],
  [/^face pull/, 'jalon a la cara|tiron a la cara|jalon facial|polea a la cara'],
  // Brazo
  [/^curl|con curl/, 'flexion de biceps|biceps', /femoral|nordico|muneca|dedo|pierna/],
  [/^curl predicador|curl.* predicador/, 'banco scott|curl scott|predicador|preacher curl'],
  [/^curl martillo/, 'hammer curl|martillos'],
  [/^curl arana/, 'spider curl'],
  [/^curl concentrado/, 'concentration curl'],
  [/^curl de muneca|^curl inverso/, 'antebrazo|munecas|wrist curl'],
  [/^press frances|^extension de triceps tumbado/, 'rompecraneos|rompe craneos|skull crusher|extension de triceps acostado'],
  [/^extension.*(triceps|cuerda)/, 'jalon de triceps|triceps en polea|push down', /mancuerna|barra z|tumbado|cabeza|nuca/],
  [/triceps.*(cabeza|nuca)|^extension sobre la cabeza/, 'copa|copa de triceps|triceps tras nuca|overhead extension'],
  [/^patada de triceps/, 'kickback|patada trasera de triceps'],
  // Pierna
  [/sentadilla/, 'squat|cuclillas', /contra la pared/],
  [/sentadilla en pared|silla en pared/, 'sentadilla isometrica|wall sit|silla'],
  [/bulgara/, 'estocada bulgara|desplante bulgaro|split squat|zancada bulgara'],
  [/^zancada|^sentadilla dividida/, 'estocada|desplante|tijera|lunge|split squat'],
  [/^prensa/, 'leg press|empuje de piernas|prensa inclinada'],
  [/hack squat/, 'jaca|sentadilla hack', /gemelo/],
  [/extension(es)? de (cuadriceps|pierna)/, 'sillon de cuadriceps|leg extension|extension de piernas|extension de rodilla|maquina de cuadriceps'],
  [/^curl (femoral|nordico)/, 'isquios|isquiotibiales|camilla|curl de piernas|flexion de piernas|leg curl|femorales'],
  [/^peso muerto/, 'deadlift|despegue|levantamiento muerto'],
  [/^peso muerto (rumano|rigido|piernas rigidas)/, 'rdl|peso muerto piernas semirrigidas|isquios'],
  [/^buenos dias/, 'good morning'],
  [/^hip thrust|^puente de gluteo/, 'empuje de cadera|elevacion de cadera|elevacion de pelvis|puente de gluteo|glute bridge'],
  [/^patada de gluteo/, 'patada trasera|kickback de gluteo|glute kickback|coz'],
  [/^abduccion/, 'abductores|apertura de piernas|separacion de piernas'],
  [/^aduccion/, 'aductores|cierre de piernas'],
  [/gemelo|soleo/, 'pantorrilla|pantorrillas|chamorros|calf raise|talones', /estiramiento/],
  [/estiramiento.*gemelo/, 'estiramiento de pantorrilla'],
  [/step-up|^subida/, 'subida al cajon|subida al banco|subir al cajon|escalon'],
  [/cajon/, 'caja|box'],
  // Abdomen
  [/^abdominal|crunch|^encogimiento completo/, 'abs|abdominales|encogimiento abdominal|sit up'],
  [/^plancha/, 'plank|tabla|isometrico abdominal'],
  [/giro ruso|russian twist/, 'giro ruso|giros rusos|russian twist|twist ruso'],
  [/elevacion(es)? de (piernas?|rodillas?)/, 'leg raise|abdominales inferiores|abdomen bajo'],
  [/mountain climber/, 'escaladores|escalador|alpinistas'],
  [/rueda abdominal/, 'ab wheel|rodillo abdominal|rueda'],
  [/lenador/, 'wood chopper|hachazo|corte de madera'],
  // Cuerpo completo, cardio
  [/granjero/, 'farmer walk|caminata del granjero|acarreo'],
  [/jumping jack/, 'saltos de tijera|polichinelas|saltos de estrella'],
  [/comba/, 'saltar la cuerda|saltar la soga|saltar la comba|jump rope'],
  [/cinta/, 'caminadora|trotadora|banda de correr|treadmill', /estiramiento/],
  [/^(correr|trote)/, 'running|carrera|trotar'],
  [/bici/, 'bicicleta|bici|cicla|spinning|ciclo', /abdominal/],
  [/eliptica/, 'escaladora eliptica|orbitrek|elliptical'],
  [/escaladora/, 'escalera|stairmaster|subir escaleras'],
  [/cargada/, 'clean|cargada de potencia'],
  [/arrancada/, 'snatch|arranque'],
  [/estiramiento/, 'stretching|elongacion|estirar'],
  // Material y agarres
  [/mancuerna/, 'pesas|mancuerna|dumbbell'],
  [/kettlebell/, 'pesa rusa|pesas rusas'],
  [/\bbanda/, 'liga|goma|elastica|banda elastica'],
  [/polea/, 'cable|poleas'],
  [/multipower/, 'maquina smith|smith|barra guiada'],
  [/barra z/, 'barra ez|barra w|barra romana'],
  [/landmine/, 'mina|barra anclada|barra t'],
  [/fitball/, 'pelota suiza|balon suizo|pelota de pilates|balon de estabilidad'],
  [/\bdisco/, 'plato|plate'],
  [/agarre estrecho/, 'agarre cerrado'],
  [/agarre supino/, 'agarre inverso|agarre invertido'],
  [/agarre prono|inverso/, 'agarre prono|agarre invertido'],
];
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function aliasesDe(x) {
  const n = norm(x.n), out = new Set();
  for (const [re, t, no] of REGLAS) if (re.test(n) && !(no && no.test(n))) for (const a of t.split('|')) if (a !== n) out.add(a);
  if (x.eq === 'mancuernas') out.add('pesas');
  if (x.id) out.add(norm(x.id)); // el nombre con el que se guardaba antes
  return [...out];
}
