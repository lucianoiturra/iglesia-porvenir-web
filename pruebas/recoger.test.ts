import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { borrarCorreos, guardarCorreo, recogerCorreos, recogerSiHay } from '../src/lib/almacen.ts';

const almacen = mkdtempSync(path.join(tmpdir(), 'recoger-')), CONTEXTO = Symbol.for('@vercel/request-context');
process.env.PORVENIR_ALMACEN_LOCAL = almacen;
delete process.env.VERCEL;
const guardado = new Map<string, unknown>();
const cache = { get: async (k: string) => guardado.get(k) ?? null, set: async (k: string, v: unknown) => void guardado.set(k, v), delete: async (k: string) => void guardado.delete(k), expireTag: async () => {} };
const conCache = (c: unknown) => { (globalThis as any)[CONTEXTO] = { get: () => ({ cache: c }) }; };
conCache(cache);
after(() => { delete (globalThis as any)[CONTEXTO]; rmSync(almacen, { recursive: true, force: true }); });

test('sin nada nuevo responde que no hay, sin mirar el almacén', async () => {
  assert.equal(await recogerSiHay(200), null);
});

test('con algo nuevo lo entrega, y al borrarlo vuelve a decir que no hay', async () => {
  const uno = await guardarCorreo('a'), dos = await guardarCorreo('b');
  assert.deepEqual((await recogerSiHay(200))?.map((c) => c.nombre).sort(), [uno, dos].sort());
  await borrarCorreos([uno, dos]);
  assert.equal(await recogerSiHay(200), null);
});

test('lo que llega entre recoger y borrar no se olvida', async () => {
  const uno = await guardarCorreo('a');
  await recogerSiHay(200);
  const dos = await guardarCorreo('b');
  await borrarCorreos([uno]);
  assert.deepEqual((await recogerSiHay(200))?.map((c) => c.nombre), [dos]);
  await borrarCorreos([dos]);
});

test('si la marca falla, el correo queda guardado y se encuentra al buscar', async () => {
  const falla = async () => { throw new Error('x'); };
  conCache({ get: falla, set: falla, delete: falla, expireTag: falla });
  const uno = await guardarCorreo('a');
  assert.equal(await recogerSiHay(200), null);
  assert.deepEqual((await recogerCorreos(200)).map((c) => c.nombre), [uno]);
  await borrarCorreos([uno]);
  assert.deepEqual(readdirSync(path.join(almacen, 'local', 'correos')), []);
});
