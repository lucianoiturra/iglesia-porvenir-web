import type { APIRoute } from 'astro';
import { borrarCorreos, NOMBRE_CORREO } from '@/lib/almacen';
import { recibir } from '@/lib/firma';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const cuerpo = await recibir(request, 20_000);
  if (cuerpo instanceof Response) return cuerpo;
  let nombres: unknown;
  try { nombres = JSON.parse(cuerpo.toString('utf8'))?.nombres; } catch { /* se rechaza abajo */ }
  if (!Array.isArray(nombres) || nombres.length > 200 || !nombres.every((n) => typeof n === 'string' && NOMBRE_CORREO.test(n))) {
    return Response.json({ error: 'La lista no se puede leer.' }, { status: 400 });
  }
  await borrarCorreos(nombres);
  return Response.json({ borrados: nombres.length });
};
