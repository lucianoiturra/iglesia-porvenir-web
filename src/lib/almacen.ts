import { get, put } from '@vercel/blob';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Actividad } from './actividades.ts';
import { validarEnvio, type Envio } from './envio.ts';

// Una dirección de prueba nunca lee ni escribe lo publicado.
const raiz = () => process.env.VERCEL_ENV ?? 'local';
// Solo para pruebas en el computador: una carpeta en vez del almacén de Vercel.
const carpeta = () => (process.env.VERCEL ? undefined : process.env.PORVENIR_ALMACEN_LOCAL);

async function guardar(nombre: string, datos: string | Buffer, tipo: string) {
  const ruta = `${raiz()}/${nombre}`, local = carpeta();
  if (local) {
    await mkdir(path.dirname(path.join(local, ruta)), { recursive: true });
    return void await writeFile(path.join(local, ruta), datos);
  }
  await put(ruta, datos, { access: 'private', allowOverwrite: true, contentType: tipo });
}

async function traer(nombre: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const ruta = `${raiz()}/${nombre}`, local = carpeta();
  if (local) return readFile(path.join(local, ruta)).then((b) => new Uint8Array(b), (e) => { if (e.code === 'ENOENT') return null; throw e; });
  // Con la copia de Vercel: esas lecturas no gastan el límite gratuito, y un cambio se ve en un minuto.
  const r = await get(ruta, { access: 'private' });
  return r?.statusCode === 200 ? new Uint8Array(await new Response(r.stream).arrayBuffer()) : null;
}

export const guardarEnvio = (e: Envio) => guardar('actividades.json', JSON.stringify(e), 'application/json');
export const guardarAfiche = (nombre: string, datos: Buffer) => guardar(`afiches/${nombre}`, datos, 'image/jpeg');
export const traerAfiche = (nombre: string) => traer(`afiches/${nombre}`);

let ultima: Actividad[] | null = null;

/** Si el almacén falla, la web sigue abriendo: con lo último que leyó, o solo con los horarios fijos. */
export async function leerActividades(respuesta: { headers: Headers }) {
  let falla = false;
  try {
    const d = await traer('actividades.json');
    ultima = d ? validarEnvio(JSON.parse(new TextDecoder().decode(d))).actividades : [];
  } catch (e) {
    console.error('No se pudieron leer las actividades:', e);
    falla = true;
  }
  // Vercel guarda la página cinco minutos; si algo falló, solo medio.
  respuesta.headers.set('cache-control', `public, max-age=0, s-maxage=${falla ? 30 : 300}`);
  return { actividades: ultima ?? [], falla: falla && !ultima };
}
