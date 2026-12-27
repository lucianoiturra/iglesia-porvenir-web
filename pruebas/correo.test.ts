import { test } from 'node:test';
import assert from 'node:assert/strict';
import { constants, generateKeyPairSync, privateDecrypt, sign } from 'node:crypto';
import { cifrar, leerCorreo } from '../src/lib/correo.ts';
import { leerEnlace } from '../src/lib/enlace.ts';
import { crearLimite } from '../src/lib/limite.ts';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 3072 });
const PUBLICA = publicKey.export({ format: 'der', type: 'spki' }).toString('base64');

test('acepta correos normales y los deja en minúsculas', () => {
  assert.equal(leerCorreo('  Ana.Perez+iglesia@Ejemplo.CL '), 'ana.perez+iglesia@ejemplo.cl');
  for (const malo of ['', 'ana', 'ana@', '@x.cl', 'ana@x', 'a b@x.cl', 'ana@x..cl', 'ana@x.cl, beto@x.cl', '<ana@x.cl>', 'ana@x.cl\nbcc: b@x.cl', `${'a'.repeat(250)}@x.cl`, null, 7]) {
    assert.equal(leerCorreo(malo), null, String(malo));
  }
});

test('solo la llave privada abre el correo, y dos iguales no se parecen', () => {
  const abrir = (d: string) => JSON.parse(privateDecrypt({ key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(d, 'base64')).toString());
  const ahora = new Date('2027-01-02T15:00:00Z'), a = cifrar('ana@x.cl', PUBLICA, ahora), b = cifrar('ana@x.cl', PUBLICA, ahora);
  assert.deepEqual(abrir(a), { correo: 'ana@x.cl', en: '2027-01-02T15:00:00.000Z' });
  assert.notEqual(a, b);
  assert.equal(abrir(cifrar(`${'ñ'.repeat(64)}@${'x'.repeat(120)}.cl`, PUBLICA, ahora)).correo.length, 188);
});

test('los topes: por conexión, por día y por mes', async () => {
  const guardado = new Map<string, unknown>();
  const cache = { get: async (k: string) => guardado.get(k) ?? null, set: async (k: string, v: unknown) => void guardado.set(k, v) };
  const permitir = crearLimite(cache, { hora: 2, dia: 3, mes: 4 });
  const t = new Date('2027-01-02T15:00:00Z'), manana = new Date('2027-01-03T15:00:00Z'), pasado = new Date('2027-01-04T15:00:00Z');
  assert.deepEqual([await permitir('1.1.1.1', t), await permitir('1.1.1.1', t), await permitir('1.1.1.1', t)], [true, true, false]);
  assert.deepEqual([await permitir('2.2.2.2', t), await permitir('3.3.3.3', t)], [true, false]);
  assert.deepEqual([await permitir('1.1.1.1', manana), await permitir('1.1.1.1', pasado)], [true, false]);
  assert.ok(![...guardado.keys()].some((k) => k.includes('1.1.1.1')), 'no guarda la dirección de nadie');
  const rota = crearLimite({ get: async () => { throw new Error('x'); }, set: async () => { throw new Error('x'); } }, { hora: 1, dia: 1, mes: 1 });
  assert.deepEqual([await rota('a', t), await rota('a', t)], [true, false], 'si la memoria compartida falla, cuenta en la propia');
});

test('un enlace vale solo si lo firmó la app', () => {
  const ed = generateKeyPairSync('ed25519'), otra = generateKeyPairSync('ed25519');
  const publica = (k: typeof ed) => k.publicKey.export({ format: 'der', type: 'spki' }).toString('base64');
  const clave = 'ab'.repeat(16), firma = (texto: string) => sign(null, Buffer.from(texto), ed.privateKey).toString('base64url');
  const bueno = `${clave}.${firma(`porvenir-enlace\n${clave}`)}`;
  assert.equal(leerEnlace(bueno, publica(ed)), clave);
  for (const malo of [undefined, '', clave, bueno.slice(0, -1), bueno.replace('ab', 'cd'), `${clave}.${firma(clave)}`, bueno + 'A']) assert.equal(leerEnlace(malo, publica(ed)), null, String(malo));
  assert.equal(leerEnlace(bueno, publica(otra)), null);
  assert.equal(leerEnlace(bueno, ''), null);
});
