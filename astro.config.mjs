import { defineConfig, passthroughImageService } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import vercel from '@astrojs/vercel';
import path from 'path';

export default defineConfig({
  site: 'https://iglesiaporvenir.com',
  // Las páginas que se arman al pedirlas dicen cuánto se guardan (cache-control). Sin ISR: con él, la primera
  // visita después de un rato sin gente vería la semana anterior.
  adapter: vercel(),
  // La web no transforma imágenes al vuelo: así el servidor no abre archivos de imagen.
  image: { service: passthroughImageService() },
  redirects: { '/galeria': '/proyecto#galeria' },
  // La misma regla está en src/middleware.ts, con una excepción para la baja de un clic.
  security: { checkOrigin: false },
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      preserveSymlinks: true,
      alias: {
        '@': path.resolve('./src'),
      },
    },
  },
});
