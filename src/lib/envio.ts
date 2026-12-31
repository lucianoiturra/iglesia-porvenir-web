import type { Actividad } from './actividades.ts';

/** Lo que la app envía. Se revisa todo de nuevo: un campo de más podría ser algo interno. */
export interface Envio { version: 1; actividades: Actividad[] }

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const esFecha = (x: unknown): x is string => typeof x === 'string' && /^20\d\d-\d\d-\d\d$/.test(x)
  && !Number.isNaN(Date.parse(`${x}T00:00:00Z`)) && new Date(`${x}T00:00:00Z`).toISOString().startsWith(x);
const esTexto = (max: number, min = 0) => (x: unknown) => typeof x === 'string' && x.length >= min && x.length <= max;
const esId = (x: unknown) => Number.isSafeInteger(x) && (x as number) > 0 && (x as number) < 1e9;
const esEnlace = (x: unknown) => {
  if (x === '') return true;
  if (typeof x !== 'string' || x.length > 2000 || /\s/.test(x)) return false;
  try { return ['http:', 'https:'].includes(new URL(x).protocol); } catch { return false; }
};
const o = (f: (x: unknown) => boolean) => (x: unknown) => x === null || f(x);
const esHora = (x: unknown) => typeof x === 'string' && HORA.test(x);
const siNo = (x: unknown) => typeof x === 'boolean';

export const NOMBRE_AFICHE = /^[0-9a-f]{24}\.jpg$/;
const CAMPOS: Record<keyof Omit<Actividad, 'especial' | 'antes' | 'ahora'>, (x: unknown) => boolean> = {
  id: esId, titulo: esTexto(300, 1), fecha: esFecha, hora: o(esHora), fecha_fin: o(esFecha), hora_fin: o(esHora), todo_el_dia: siNo,
  lugar: esTexto(500), area: esTexto(200), descripcion: esTexto(5000), enlace: esEnlace,
  afiche: o((x) => typeof x === 'string' && NOMBRE_AFICHE.test(x)), cancelada: siNo, serie: o(esId),
  repite: o((x) => ['semanal', 'quincenal', 'mensual'].includes(x as string)),
};

/** Opcionales: la app solo los manda si hay algo. */
const OPCIONALES: Record<string, (x: unknown) => boolean> = {
  especial: esTexto(1000, 1),
  antes: (x) => Array.isArray(x) && x.length > 0 && x.length <= 5 && x.every((m) => typeof m === 'string' && esFecha(m.slice(0, 10)) && (m.length === 10 || (m[10] === ' ' && esHora(m.slice(11))))),
};

const justo = (x: unknown, claves: string[]): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x) && Object.keys(x).sort().join() === [...claves].sort().join();

export function validarEnvio(d: unknown): Envio {
  if (!justo(d, ['version', 'actividades']) || d.version !== 1 || !Array.isArray(d.actividades) || d.actividades.length > 3000) throw new Error('El envío no tiene la forma esperada.');
  const ids = new Set<number>();
  for (const a of d.actividades) {
    const trae = Object.keys(OPCIONALES).filter((k) => typeof a === 'object' && a !== null && k in a);
    if (!justo(a, [...Object.keys(CAMPOS), ...trae])) throw new Error('Una actividad trae campos de más o de menos.');
    for (const [k, vale] of Object.entries(CAMPOS)) if (!vale(a[k])) throw new Error(`Una actividad tiene mal el campo ${k}.`);
    for (const k of trae) if (!OPCIONALES[k](a[k])) throw new Error(`Una actividad tiene mal el campo ${k}.`);
    const x = a as unknown as Actividad;
    if (!x.todo_el_dia && !x.hora) throw new Error('Una actividad no tiene hora.');
    if (x.fecha_fin && x.fecha_fin <= x.fecha) throw new Error('Una actividad termina antes de empezar.');
    if (ids.has(x.id)) throw new Error('Hay una actividad repetida.');
    ids.add(x.id);
  }
  return d as unknown as Envio;
}
