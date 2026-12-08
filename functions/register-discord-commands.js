'use strict';
// Registra el comando global /stats de Discord (una vez, o al cambiar las opciones). No se despliega: se ejecuta a mano.
//   DISCORD_APP_ID=... DISCORD_BOT_TOKEN=... node functions/register-discord-commands.js
// Los comandos globales pueden tardar hasta 1 hora en aparecer en todos los servidores.

const { DISCORD_APP_ID: appId, DISCORD_BOT_TOKEN: token } = process.env;
if (!appId || !token) {
  console.error('Faltan DISCORD_APP_ID y/o DISCORD_BOT_TOKEN');
  process.exit(1);
}

const STRING = 3;
const elegir = (...xs) => xs.map((x) => ({ name: x, value: x }));
const comandos = [{
  name: 'stats',
  description: 'Estadísticas de usuarios de Cadencia con las columnas que elijas',
  default_member_permissions: '8', // solo administradores del servidor (se puede ajustar en Integraciones)
  contexts: [0], // solo en servidores, no en MD
  options: [
    { type: STRING, name: 'campos', description: 'Columnas separadas por comas: nombre, sexo, edad, entrenos, registro, ultima_actividad, email, peso…', required: false },
    { type: STRING, name: 'filtro_sexo', description: 'Filtrar por sexo', required: false, choices: elegir('todos', 'hombre', 'mujer') },
    { type: STRING, name: 'ordenar_por', description: 'Orden de las filas (mayor primero)', required: false, choices: elegir('registro', 'entrenos', 'edad') },
    { type: STRING, name: 'formato', description: 'Tabla en el mensaje o archivo CSV', required: false, choices: elegir('tabla', 'csv') },
  ],
}];

(async () => {
  // PUT reemplaza todos los comandos globales de la aplicación por esta lista.
  const r = await fetch(`https://discord.com/api/v10/applications/${appId}/commands`, {
    method: 'PUT',
    headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(comandos),
  });
  const txt = await r.text();
  if (!r.ok) { console.error(`Error ${r.status}: ${txt}`); process.exit(1); }
  console.log(`Registrado: ${JSON.parse(txt).map((c) => `/${c.name}`).join(', ')}`);
})();
