import { defineMiddleware } from 'astro:middleware';

/**
 * Un formulario solo se acepta desde esta misma web. Astro trae esta regla, pero sin excepciones, y la baja de un clic
 * la envía el programa de correo, sin decir desde dónde. Ahí basta el enlace firmado.
 */
export const onRequest = defineMiddleware(({ request, url, isPrerendered }, next) => {
  if (!isPrerendered && !['GET', 'HEAD', 'OPTIONS'].includes(request.method) && !url.pathname.startsWith('/api/baja/')) {
    const tipo = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    const formulario = !tipo || ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'].includes(tipo);
    if (formulario && request.headers.get('origin') !== url.origin) return new Response('Este formulario no viene de esta web.', { status: 403 });
  }
  return next();
});
