import type { APIRoute } from 'astro';
import { traerAfiche } from '@/lib/almacen';
import { NOMBRE_AFICHE } from '@/lib/envio';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const datos = NOMBRE_AFICHE.test(params.nombre ?? '') ? await traerAfiche(params.nombre!) : null;
  if (!datos) return new Response('No está ese afiche.', { status: 404, headers: { 'cache-control': 'public, s-maxage=60' } });
  // El nombre depende del contenido: si el afiche cambia, cambia el nombre.
  return new Response(datos, { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable' } });
};
