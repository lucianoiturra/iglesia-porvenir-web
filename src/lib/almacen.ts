import { del, get, list, put } from '@vercel/blob';
import { dangerouslyDeleteByTag, getCache } from '@vercel/functions';
import { randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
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

const MARCA = 'actividades';
const reciente = () => `actividades-${raiz()}`;

/** Guarda lo que llega y borra las páginas que Vercel tenía listas, para que el cambio se vea al momento. */
export async function guardarEnvio(e: Envio) {
  const texto = JSON.stringify(e);
  await guardar('actividades.json', texto, 'application/json');
  try {
    // El almacén tarda hasta un minuto en mostrar lo nuevo: mientras, las páginas leen esta copia.
    if (!carpeta()) await getCache().set(reciente(), texto, { ttl: 180 });
  } catch (error) {
    console.error('No se pudo dejar la copia reciente:', error);
  }
  try {
    await dangerouslyDeleteByTag(MARCA);
  } catch (error) {
    console.error('No se pudieron borrar las páginas guardadas:', error); // se renuevan solas en cinco minutos
  }
}

async function leerEnvio() {
  const copia = carpeta() ? null : await getCache().get(reciente()).catch(() => null);
  if (typeof copia === 'string') return copia;
  const d = await traer('actividades.json');
  return d && new TextDecoder().decode(d);
}

export const guardarAfiche = (nombre: string, datos: Buffer) => guardar(`afiches/${nombre}`, datos, 'image/jpeg');
export const traerAfiche = (nombre: string) => traer(`afiches/${nombre}`);

// Correos ya cifrados, uno por archivo, hasta que la app los recoge.
export const NOMBRE_CORREO = /^[0-9a-f]{32}$/;
// El último que llegó. Preguntar por esta marca no gasta el límite gratuito del almacén; mirar el almacén, sí.
const marcaCorreos = () => `correos-hay-${raiz()}`;

export async function guardarCorreo(dato: string) {
  const nombre = randomBytes(16).toString('hex');
  await guardar(`correos/${nombre}`, dato, 'text/plain');
  try {
    await getCache().set(marcaCorreos(), nombre, { ttl: 86_400 });
  } catch (e) {
    console.error('No se pudo marcar que hay correos:', (e as Error).name); // la app igual los busca cada dos horas
  }
  return nombre;
}

/** Los que haya, o null si no ha llegado nada nuevo: en ese caso no mira el almacén. */
export async function recogerSiHay(maximo: number) {
  return (await getCache().get(marcaCorreos()).catch(() => null)) ? recogerCorreos(maximo) : null;
}

export async function recogerCorreos(maximo: number) {
  const prefijo = `${raiz()}/correos/`, local = carpeta();
  const nombres = local
    ? await readdir(path.join(local, prefijo)).catch((e) => { if (e.code === 'ENOENT') return []; throw e; })
    : (await list({ prefix: prefijo, limit: maximo })).blobs.map((b) => b.pathname.slice(prefijo.length));
  const correos: { nombre: string; dato: string }[] = [];
  const validos = nombres.filter((n) => NOMBRE_CORREO.test(n)).slice(0, maximo);
  for (let i = 0; i < validos.length; i += 20) {
    correos.push(...(await Promise.all(validos.slice(i, i + 20).map(async (nombre) => {
      const d = await traer(`correos/${nombre}`);
      return d ? [{ nombre, dato: new TextDecoder().decode(d) }] : [];
    }))).flat());
  }
  return correos;
}

export async function borrarCorreos(nombres: string[]) {
  const rutas = nombres.map((n) => `${raiz()}/correos/${n}`), local = carpeta();
  if (local) await Promise.all(rutas.map((r) => rm(path.join(local, r), { force: true })));
  else if (rutas.length) await del(rutas);
  try {
    // Si entretanto llegó otro, la marca es de ese y se deja.
    if (nombres.includes((await getCache().get(marcaCorreos())) as string)) await getCache().delete(marcaCorreos());
  } catch (e) {
    console.error('No se pudo quitar la marca de correos:', (e as Error).name);
  }
}

let ultima: Actividad[] | null = null;

/** Si el almacén falla, la web sigue abriendo: con lo último que leyó, o solo con los horarios fijos. */
export async function leerActividades(respuesta: { headers: Headers }) {
  let falla = false;
  try {
    const d = await leerEnvio();
    ultima = d ? validarEnvio(JSON.parse(d)).actividades : [];
  } catch (e) {
    console.error('No se pudieron leer las actividades:', e);
    falla = true;
  }
  // Vercel guarda la página cinco minutos, o hasta que llegue un cambio; si algo falló, solo medio.
  respuesta.headers.set('vercel-cache-tag', MARCA);
  respuesta.headers.set('cache-control', `public, max-age=0, s-maxage=${falla ? 30 : 300}`);
  return { actividades: ultima ?? [], falla: falla && !ultima };
}
