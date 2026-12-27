import type { APIRoute } from 'astro';
import { guardarEnvio } from '@/lib/almacen';
import { validarEnvio } from '@/lib/envio';
import { recibir } from '@/lib/firma';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const cuerpo = await recibir(request, 4_000_000);
  if (cuerpo instanceof Response) return cuerpo;
  let envio;
  try {
    envio = validarEnvio(JSON.parse(cuerpo.toString('utf8')));
  } catch (e) {
    return Response.json({ error: e instanceof SyntaxError ? 'El envío no se puede leer.' : (e as Error).message }, { status: 400 });
  }
  await guardarEnvio(envio);
  return Response.json({ recibidas: envio.actividades.length });
};
