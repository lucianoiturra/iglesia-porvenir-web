import { constants, createPublicKey, publicEncrypt } from 'node:crypto';

// Sin comillas, espacios ni & ? < >: nadie los usa de verdad y sirven para esconder otras cosas.
const CORREO = /^[\p{L}\p{N}.!#$%'*+/=^_`{|}~-]+@(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}(?:[\p{L}\p{N}-]*[\p{L}\p{N}])$/u;

/** El correo limpio, o null si no lo parece. */
export function leerCorreo(x: unknown): string | null {
  if (typeof x !== 'string' || x.length > 300) return null;
  const c = x.trim().toLowerCase();
  // 254 es el máximo de un correo, y lo que cabe en un cifrado junto con la fecha.
  return Buffer.byteLength(c) <= 254 && CORREO.test(c) ? c : null;
}

/** Solo la app puede abrirlo: la llave privada nunca llega a la web. */
export function cifrarDatos(que: Record<string, string>, llave: string, ahora = new Date()): string {
  const key = createPublicKey({ key: Buffer.from(llave, 'base64'), format: 'der', type: 'spki' });
  const datos = Buffer.from(JSON.stringify({ ...que, en: ahora.toISOString() }));
  return publicEncrypt({ key, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, datos).toString('base64');
}

export const cifrar = (correo: string, llave: string, ahora = new Date()) => cifrarDatos({ correo }, llave, ahora);

export const llaveCorreos = () => process.env.PORVENIR_LLAVE_CORREOS ?? '';
