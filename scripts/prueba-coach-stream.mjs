// Lectura de la respuesta en streaming de coachChat (js/data.js). Uso: node scripts/prueba-coach-stream.mjs
import assert from 'node:assert/strict';
import { leerStream } from '../js/data.js';

const enc = new TextEncoder();
const resp = (partes, tipo = 'text/html', status = 200) => new Response(new ReadableStream({ start(c) { for (const p of partes) c.enqueue(typeof p === 'string' ? enc.encode(p) : p); c.close(); } }), { status, headers: { 'content-type': tipo } });

// Producción (2026-12): stream SSE con content-type «text/html», también cortado a mitad de línea y de «ó».
const sse = enc.encode(': ping\n\ndata: {"message":"Sube "}\n\ndata: {"message":"a 62,5 kg, buena opción"}\n\ndata: {"result":{"respuesta":"Sube a 62,5 kg"}}\n\n');
for (const tipo of ['text/html', 'text/event-stream']) for (const n of [1, 7, sse.length]) {
  const partes = []; for (let i = 0; i < sse.length; i += n) partes.push(sse.slice(i, i + n));
  let t = ''; const r = await leerStream(resp(partes, tipo), 'coachChat', (x) => { t += x; });
  assert.equal(t, 'Sube a 62,5 kg, buena opción'); assert.deepEqual(r, { respuesta: 'Sube a 62,5 kg' });
}
// JSON normal, sin salto final.
assert.deepEqual(await leerStream(resp(['{"result":{"respuesta":"ok"}}'], 'application/json'), 'x', () => {}), { respuesta: 'ok' });
// Error del servidor: conserva código, mensaje y detalles.
await assert.rejects(leerStream(resp(['data: {"error":{"status":"RESOURCE_EXHAUSTED","message":"Límite","details":{"codigo":"chat-limite"}}}\n\n']), 'x', () => {}), (e) => e.code === 'functions/resource-exhausted' && e.message === 'Límite' && e.details.codigo === 'chat-limite');
// HTML: el error lleva los primeros 120 caracteres del cuerpo.
const html = '<!doctype html><title>Cadencia</title>' + 'x'.repeat(300);
await assert.rejects(leerStream(resp([html]), 'coachChat', () => {}), (e) => e.code === 'functions/unavailable' && e.message === `coachChat: respuesta sin «result» (HTTP 200): ${html.slice(0, 120)}`);
console.log('OK: stream de Cadencia Coach');
