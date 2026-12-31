import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { dejarParaLaApp } from '../src/lib/aviso.ts';

const almacen = mkdtempSync(path.join(tmpdir(), 'aviso-'));
process.env.PORVENIR_ALMACEN_LOCAL = almacen;
delete process.env.VERCEL;
const llegaron: any[] = [];
let responder = 204;
const app = createServer((q, r) => {
  let t = '';
  q.on('data', (x) => (t += x)).on('end', () => {
    llegaron.push({ ruta: q.url, metodo: q.method, crm: q.headers['x-crm'], ...JSON.parse(t) });
    if (responder) r.writeHead(responder).end(); // sin respuesta: la app no contesta
  });
});
await new Promise<void>((listo) => app.listen(0, '127.0.0.1', listo));
const url = `http://127.0.0.1:${(app.address() as any).port}`;
after(() => { app.closeAllConnections(); app.close(); });
const guardados = () => readdirSync(path.join(almacen, 'local', 'correos'));

test('guarda el correo y le avisa a la app con lo mismo que guardó', async () => {
  process.env.PORVENIR_APP = url;
  const { aviso } = await dejarParaLaApp('cifrado');
  await aviso;
  const [nombre] = guardados();
  assert.equal(readFileSync(path.join(almacen, 'local', 'correos', nombre), 'utf8'), 'cifrado');
  assert.deepEqual(llegaron, [{ ruta: '/api/correos/llego', metodo: 'POST', crm: '1', nombre, dato: 'cifrado' }]);
});

test('si la app no responde, el correo queda guardado y la persona no espera', async () => {
  for (const [r, a] of [[500, url], [0, url], [204, 'http://127.0.0.1:1'], [204, 'no es una dirección']] as const) {
    responder = r;
    process.env.PORVENIR_APP = a;
    const antes = guardados().length, t = Date.now();
    const { aviso } = await dejarParaLaApp('otro', 300);
    assert.ok(Date.now() - t < 200);
    assert.equal(guardados().length, antes + 1);
    await aviso; // no falla
  }
});

test('sin la dirección de la app, solo guarda', async () => {
  delete process.env.PORVENIR_APP;
  const n = llegaron.length;
  await (await dejarParaLaApp('solo')).aviso;
  assert.equal(llegaron.length, n);
});
