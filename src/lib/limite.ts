import { createHmac } from 'node:crypto';
import { enSantiago } from './semana.ts';

interface Cache { get(k: string): Promise<unknown>; set(k: string, v: unknown, o?: { ttl?: number }): Promise<unknown> }
interface Topes { hora: number; dia: number; mes: number }

/**
 * Cuenta por conexión y en total. La cuenta compartida es aproximada; la propia impide que una ráfaga la pase.
 * El tope del mes cuida el almacén: pasarse del plan gratuito lo bloquea, y con él las actividades.
 */
export function crearLimite(cache: Cache, topes: Topes, secreto = '', nombre = 'correos') {
  const propia = new Map<string, number>();
  return async function permitir(ip: string, ahora = new Date()): Promise<boolean> {
    const { fecha } = enSantiago(ahora), hora = Math.floor(ahora.getTime() / 3_600_000);
    // Una casa con IPv6 tiene muchas direcciones que empiezan igual.
    const red = ip.includes(':') && !ip.includes('.') ? ip.split(':').slice(0, 4).join(':') : ip;
    const quien = createHmac('sha256', secreto).update(`${hora}|${red}`).digest('hex').slice(0, 32);
    const cuentas: [string, number, number][] = [
      [`${nombre}:hora:${hora}:${quien}`, topes.hora, 3600], [`${nombre}:dia:${fecha}`, topes.dia, 86_400], [`${nombre}:mes:${fecha.slice(0, 7)}`, topes.mes, 31 * 86_400],
    ];
    const vistas = await Promise.all(cuentas.map(([k]) => cache.get(k).then(Number, () => 0)));
    const van = cuentas.map(([k], i) => Math.max(vistas[i] || 0, propia.get(k) ?? 0));
    if (cuentas.some(([, tope], i) => van[i] >= tope)) return false;
    if (propia.size > 5000) for (const k of propia.keys()) if (k.startsWith(`${nombre}:hora:`)) propia.delete(k);
    cuentas.forEach(([k], i) => propia.set(k, van[i] + 1));
    await Promise.all(cuentas.map(([k, , ttl], i) => cache.set(k, van[i] + 1, { ttl }).catch(() => {})));
    return true;
  };
}
