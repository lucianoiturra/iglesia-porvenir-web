import { waitUntil } from '@vercel/functions';
import { guardarCorreo } from './almacen.ts';

/** Avisa sin apurar ni hacer fallar a nadie: si no resulta, la app lo recoge en su próxima revisión. */
async function avisar(nombre: string, dato: string, espera: number) {
  const app = process.env.PORVENIR_APP;
  if (!app) return;
  try {
    const r = await fetch(new URL('/api/correos/llego', app), {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(espera),
      headers: { 'content-type': 'application/json', 'x-crm': '1' }, body: JSON.stringify({ nombre, dato }),
    });
    if (!r.ok) console.error('La app no recibió el aviso de un correo:', r.status);
  } catch (e) {
    console.error('No se pudo avisar a la app de un correo:', (e as Error).name);
  }
}

/** Guarda lo cifrado y le avisa a la app, que envía el mensaje al momento. La página responde sin esperar el aviso. */
export async function dejarParaLaApp(dato: string, espera = 10_000) {
  const nombre = await guardarCorreo(dato);
  const aviso = avisar(nombre, dato, espera);
  waitUntil(aviso);
  return { aviso };
}
