import { createHash, createPublicKey, verify } from 'node:crypto';

const VALE = 300;

interface Pedido { metodo: string; ruta: string; momento: string | null; firma: string | null; cuerpo: Buffer }

/** Solo la app tiene la llave que firma. Aquí está la pública (base64), que no es secreta. */
export function firmaValida(p: Pedido, llave: string, ahora = Date.now() / 1000): boolean {
  if (!llave || !p.firma || !p.momento || !/^\d{10}$/.test(p.momento) || Math.abs(ahora - Number(p.momento)) > VALE) return false;
  try {
    const texto = [p.metodo, p.ruta, p.momento, createHash('sha256').update(p.cuerpo).digest('hex')].join('\n');
    return verify(null, Buffer.from(texto), createPublicKey({ key: Buffer.from(llave, 'base64'), format: 'der', type: 'spki' }), Buffer.from(p.firma, 'base64'));
  } catch {
    return false;
  }
}

/** Lee el cuerpo y devuelve la respuesta de error, o los datos si la firma vale. */
export async function recibir(request: Request, maximo: number): Promise<Buffer | Response> {
  const error = (estado: number, texto: string) => Response.json({ error: texto }, { status: estado });
  if (Number(request.headers.get('content-length') ?? 0) > maximo) return error(413, 'El envío es demasiado grande.');
  const cuerpo = Buffer.from(await request.arrayBuffer());
  if (cuerpo.length > maximo) return error(413, 'El envío es demasiado grande.');
  const vale = firmaValida({
    metodo: request.method, ruta: new URL(request.url).pathname, momento: request.headers.get('x-porvenir-momento'),
    firma: request.headers.get('x-porvenir-firma'), cuerpo,
  }, process.env.PORVENIR_LLAVE_PUBLICA ?? '');
  return vale ? cuerpo : error(401, 'La firma no vale.');
}
