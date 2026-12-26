import { NOMBRES_DIA, type Horario } from '../data/horarios.ts';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export interface Dia {
  nombre: string;
  numero: number;
  titulo: string;
  fecha: string;
  esHoy: boolean;
  pasado: boolean;
  eventos: Horario[];
}
export interface Semana { esHoySabado: boolean; dias: Dia[] }

/** La fecha como medianoche UTC, para sumar días sin que el cambio de hora la mueva. */
function enSantiago(ahora: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Santiago', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
  }).formatToParts(ahora).map((x) => [x.type, x.value]));
  return { hoy: new Date(Date.UTC(+p.year, +p.month - 1, +p.day)), hora: `${p.hour}:${p.minute}` };
}

const masDias = (f: Date, n: number) => new Date(f.getTime() + n * 86_400_000);

/** De domingo a sábado. Cuando termina lo último del sábado, ya muestra la semana siguiente. */
export function semana(ahora: Date, horarios: Horario[]): Semana {
  const { hoy, hora } = enSantiago(ahora);
  const visibles = horarios.filter((h) => h.enInicio !== false).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const cierre = visibles.filter((h) => h.dia === 6).map((h) => h.fin ?? '23:59').sort().at(-1) ?? '23:59';
  const terminoSabado = hoy.getUTCDay() === 6 && hora >= cierre;
  const domingo = masDias(hoy, terminoSabado ? 1 : -hoy.getUTCDay());

  return {
    esHoySabado: hoy.getUTCDay() === 6 && !terminoSabado,
    dias: NOMBRES_DIA.map((nombre, i) => {
      const f = masDias(domingo, i);
      return {
        nombre,
        numero: f.getUTCDate(),
        titulo: `${nombre} ${f.getUTCDate()} de ${MESES[f.getUTCMonth()]}`,
        fecha: f.toISOString().slice(0, 10),
        esHoy: f.getTime() === hoy.getTime(),
        pasado: f < hoy,
        eventos: visibles.filter((h) => h.dia === i),
      };
    }),
  };
}
