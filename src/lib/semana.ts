import { NOMBRES_DIA, type Horario } from '../data/horarios.ts';
import { aviso, programa, reprogramadas, termino, type Actividad } from './actividades.ts';

export const NOMBRES_MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export interface Evento { hora: string; titulo: string; detalle?: string; href?: string; cancelada?: boolean; especial?: string[]; fuera?: boolean; aviso?: string }
export interface Dia {
  nombre: string;
  numero: number;
  titulo: string;
  fecha: string;
  esHoy: boolean;
  pasado: boolean;
  eventos: Evento[];
}
export interface Semana { esHoySabado: boolean; dias: Dia[] }

export function enSantiago(ahora: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Santiago', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(ahora).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

/** La fecha como medianoche UTC, para sumar días sin que el cambio de hora la mueva. */
export const fechaUTC = (f: string) => new Date(`${f}T00:00:00Z`);
const masDias = (f: Date, n: number) => new Date(f.getTime() + n * 86_400_000);

export function enPalabras(fecha: string) {
  const f = fechaUTC(fecha);
  return `${NOMBRES_DIA[f.getUTCDay()]} ${f.getUTCDate()} de ${NOMBRES_MES[f.getUTCMonth()]}`;
}

const minutos = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3);

function eventosDe(fecha: string, dia: number, horarios: Horario[], actividades: Actividad[]) {
  const delDia = [...actividades, ...reprogramadas(actividades)].filter((a) => a.fecha <= fecha && fecha <= (a.fecha_fin ?? a.fecha) && `${fecha} 00:00` < termino(a));
  const orden = new Map<Evento, string>();
  for (const a of delDia) {
    const sigue = a.fecha < fecha;
    const e: Evento = { hora: sigue ? 'Continúa' : a.hora ?? 'Todo el día', titulo: a.titulo, href: `/actividades/${a.id}`, cancelada: a.cancelada, especial: programa(a), fuera: a.cancelada || !!a.ahora, aviso: aviso(a) };
    if (!sigue && a.hora_fin && !a.fecha_fin) e.detalle = `Hasta las ${a.hora_fin}`;
    orden.set(e, sigue || !a.hora ? '' : a.hora);
  }
  // Las horas que el calendario ya ocupa, y las que ocupaba lo que se reprogramó.
  const horas = [...delDia.filter((a) => a.fecha === fecha && a.hora).map((a) => a.hora!), ...actividades.flatMap((a) => a.antes ?? []).filter((m) => m.startsWith(`${fecha} `)).map((m) => m.slice(11))];
  for (const h of horarios) {
    // Si el calendario ya tiene algo a esa hora, manda el calendario (también si está cancelado).
    if (h.dia !== dia || h.enInicio === false || horas.some((x) => Math.abs(minutos(x) - minutos(h.inicio)) <= 60)) continue;
    orden.set({ hora: h.inicio, titulo: h.titulo, detalle: h.fin ? `Hasta las ${h.fin}` : h.detalle }, h.inicio);
  }
  return [...orden].sort((a, b) => a[1].localeCompare(b[1])).map(([e]) => e);
}

/** De domingo a sábado. Cuando termina lo último del sábado, ya muestra la semana siguiente. */
export function semana(ahora: Date, horarios: Horario[], actividades: Actividad[] = []): Semana {
  const { fecha: hoyTexto, hora } = enSantiago(ahora);
  const hoy = fechaUTC(hoyTexto);
  const cierres = [
    ...horarios.filter((h) => h.dia === 6 && h.enInicio !== false).map((h) => `${hoyTexto} ${h.fin ?? '24:00'}`),
    ...actividades.filter((a) => !a.cancelada && a.fecha === hoyTexto).map(termino),
  ];
  const terminoSabado = hoy.getUTCDay() === 6 && cierres.every((c) => c <= `${hoyTexto} ${hora}`);
  const domingo = masDias(hoy, terminoSabado ? 1 : -hoy.getUTCDay());

  return {
    esHoySabado: hoy.getUTCDay() === 6 && !terminoSabado,
    dias: NOMBRES_DIA.map((nombre, i) => {
      const f = masDias(domingo, i);
      const fecha = f.toISOString().slice(0, 10);
      return {
        nombre, numero: f.getUTCDate(), titulo: enPalabras(fecha), fecha, esHoy: fecha === hoyTexto, pasado: fecha < hoyTexto,
        eventos: eventosDe(fecha, i, horarios, actividades),
      };
    }),
  };
}
