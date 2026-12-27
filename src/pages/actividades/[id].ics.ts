import type { APIRoute } from 'astro';
import { ics } from '@/lib/actividades';
import { leerActividades } from '@/lib/almacen';

export const prerender = false;

export const GET: APIRoute = async ({ params, site }) => {
  const headers = new Headers();
  const { actividades, falla } = await leerActividades({ headers });
  const a = actividades.find((x) => String(x.id) === params.id);
  if (!a) return new Response('No está esa actividad.', { status: falla ? 503 : 404, headers });
  headers.set('content-type', 'text/calendar; charset=utf-8');
  headers.set('content-disposition', `attachment; filename="actividad-${a.id}.ics"`);
  return new Response(ics(a, new URL(`/actividades/${a.id}`, site).href, new Date()), { headers });
};
