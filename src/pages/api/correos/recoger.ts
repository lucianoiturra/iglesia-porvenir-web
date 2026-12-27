import type { APIRoute } from 'astro';
import { recogerCorreos } from '@/lib/almacen';
import { recibir } from '@/lib/firma';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const cuerpo = await recibir(request, 1000);
  if (cuerpo instanceof Response) return cuerpo;
  return Response.json({ correos: await recogerCorreos(200) }, { headers: { 'cache-control': 'no-store' } });
};
