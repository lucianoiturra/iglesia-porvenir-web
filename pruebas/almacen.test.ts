import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { guardarEnvio } from '../src/lib/almacen.ts';

const CONTEXTO = Symbol.for('@vercel/request-context');
let carpeta: string;
before(async () => { process.env.PORVENIR_ALMACEN_LOCAL = carpeta = await mkdtemp(path.join(tmpdir(), 'porvenir-')); });
after(async () => { delete (globalThis as any)[CONTEXTO]; await rm(carpeta, { recursive: true, force: true }); });
const conPurga = (f: (t: unknown) => Promise<void>) => { (globalThis as any)[CONTEXTO] = { get: () => ({ purge: { dangerouslyDeleteByTag: f } }) }; };
const leer = () => readFile(path.join(carpeta, 'local/actividades.json'), 'utf8');

test('al recibir un cambio borra las páginas guardadas, después de guardarlo', async () => {
  const visto: unknown[] = [];
  conPurga(async (t) => { visto.push(t, await leer()); });
  await guardarEnvio({ version: 1, actividades: [] });
  assert.deepEqual(visto, ['actividades', '{"version":1,"actividades":[]}']);
});

test('si no se pueden borrar, el cambio queda guardado igual', async () => {
  conPurga(async () => { throw new Error('no disponible'); });
  await guardarEnvio({ version: 1, actividades: [] });
  assert.match(await leer(), /version/);
});
