import type { APIRoute } from 'astro';
import { guardarAfiche } from '@/lib/almacen';
import { NOMBRE_AFICHE } from '@/lib/envio';
import { recibir } from '@/lib/firma';

export const prerender = false;

export const PUT: APIRoute = async ({ request, params }) => {
  const cuerpo = await recibir(request, 2_000_000);
  if (cuerpo instanceof Response) return cuerpo;
  if (!NOMBRE_AFICHE.test(params.nombre ?? '') || cuerpo.length < 100 || cuerpo.readUIntBE(0, 3) !== 0xffd8ff) return Response.json({ error: 'No es un afiche.' }, { status: 400 });
  await guardarAfiche(params.nombre!, cuerpo);
  return Response.json({ recibido: params.nombre });
};
