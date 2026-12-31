import type { APIRoute } from 'astro';
import { recogerCorreos, recogerSiHay } from '@/lib/almacen';
import { recibir } from '@/lib/firma';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const cuerpo = await recibir(request, 1000);
  if (cuerpo instanceof Response) return cuerpo;
  let siHay = false;
  try { siHay = JSON.parse(cuerpo.toString('utf8'))?.si_hay === true; } catch { /* se buscan todos */ }
  const correos = siHay ? await recogerSiHay(200) : await recogerCorreos(200);
  return Response.json(correos ? { correos } : { correos: [], miro: false }, { headers: { 'cache-control': 'no-store' } });
};
