import { createPublicKey, verify } from 'node:crypto';

/** La clave de un enlace enviado por la app, o null si nadie de la iglesia lo firmó. No dice de quién es. */
export function leerEnlace(x: string | undefined, llave: string): string | null {
  const m = /^([0-9a-f]{32})\.([\w-]{86})$/.exec(x ?? '');
  if (!m || !llave) return null;
  try {
    const key = createPublicKey({ key: Buffer.from(llave, 'base64'), format: 'der', type: 'spki' });
    return verify(null, Buffer.from(`porvenir-enlace\n${m[1]}`), key, Buffer.from(m[2], 'base64url')) ? m[1] : null;
  } catch {
    return null;
  }
}

export const QUIERE = ['semana', 'mes', 'baja'] as const;
export type Quiere = (typeof QUIERE)[number];
export const leerQuiere = (x: unknown): Quiere | null => QUIERE.find((q) => q === x) ?? null;
