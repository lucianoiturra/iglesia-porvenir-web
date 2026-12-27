import type { APIRoute } from 'astro';
import { leerEnlace } from '@/lib/enlace';
import { guardarRespuesta } from '@/lib/respuesta';

export const prerender = false;
const nunca = { 'cache-control': 'no-store' };

/** El botón de baja que muestran Gmail y otros programas de correo. */
export const POST: APIRoute = async ({ params }) => {
  const clave = leerEnlace(params.enlace, process.env.PORVENIR_LLAVE_PUBLICA ?? '');
  if (!clave) return new Response('Este enlace no sirve.', { status: 404, headers: nunca });
  const r = await guardarRespuesta(clave, 'baja');
  return new Response(r === 'listo' ? 'Listo, no recibirás más correos.' : 'No se pudo. Intenta más tarde.', { status: r === 'listo' ? 200 : 503, headers: nunca });
};

/** Si alguien abre la dirección, no se hace nada: se le muestra la página con el botón. */
export const GET: APIRoute = ({ params }) => new Response(null, { status: 303, headers: { ...nunca, location: `/mi-correo/${encodeURIComponent(params.enlace ?? '')}?baja` } });
