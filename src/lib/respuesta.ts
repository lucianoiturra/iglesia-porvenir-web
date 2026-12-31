import { getCache } from '@vercel/functions';
import { dejarParaLaApp } from './aviso.ts';
import { cifrarDatos, llaveCorreos } from './correo.ts';
import type { Quiere } from './enlace.ts';
import { crearLimite } from './limite.ts';

const memoria = globalThis as any;

/** Guarda lo elegido hasta que la app lo recoja. Las bajas llevan su propia cuenta: nadie se queda sin salir porque otros confirmaron mucho. */
export async function guardarRespuesta(clave: string, quiere: Quiere): Promise<'listo' | 'tope' | 'falla'> {
  const tipo = quiere === 'baja' ? 'bajas' : 'respuestas';
  const limite = (memoria[`__limite_${tipo}`] ??= crearLimite(getCache(), quiere === 'baja' ? { hora: 5, dia: 100, mes: 150 } : { hora: 5, dia: 100, mes: 200 }, process.env.BLOB_READ_WRITE_TOKEN, tipo));
  try {
    if (!(await limite(clave))) return 'tope';
    await dejarParaLaApp(cifrarDatos({ clave, quiere }, llaveCorreos()));
    return 'listo';
  } catch (e) {
    console.error('No se pudo guardar una respuesta:', (e as Error).name);
    return 'falla';
  }
}
