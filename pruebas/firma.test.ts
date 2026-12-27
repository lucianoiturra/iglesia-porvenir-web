import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { firmaValida } from '../src/lib/firma.ts';

const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const PUBLICA = publicKey.export({ format: 'der', type: 'spki' }).toString('base64');
const AHORA = 1_800_000_000;
const firmar = (m: string, r: string, t: number, c: string) =>
  sign(null, Buffer.from([m, r, t, createHash('sha256').update(c).digest('hex')].join('\n')), privateKey).toString('base64');
const revisar = (o: { m?: string; r?: string; t?: string | null; f?: string | null; c?: string; llave?: string; ahora?: number }) =>
  firmaValida({ metodo: o.m ?? 'POST', ruta: o.r ?? '/api/publicar', momento: o.t === undefined ? String(AHORA) : o.t, firma: o.f === undefined ? firmar('POST', '/api/publicar', AHORA, 'hola') : o.f,
    cuerpo: Buffer.from(o.c ?? 'hola') }, o.llave ?? PUBLICA, o.ahora ?? AHORA);

test('solo vale la firma de la app, para ese pedido y por cinco minutos', () => {
  assert.equal(revisar({}), true);
  assert.equal(revisar({ ahora: AHORA + 299 }), true);
  for (const [k, o] of Object.entries({
    cuerpo: { c: 'otro' }, ruta: { r: '/api/afiche/x' }, metodo: { m: 'PUT' }, vencida: { ahora: AHORA + 301 }, futura: { ahora: AHORA - 301 }, 'sin firma': { f: null },
    'sin momento': { t: null }, basura: { f: '%%%' }, 'momento cambiado': { t: String(AHORA + 1) }, 'momento raro': { t: 'NaN' }, 'sin llave': { llave: '' }, 'llave mala': { llave: 'abc' },
  })) assert.equal(revisar(o), false, k);
});
