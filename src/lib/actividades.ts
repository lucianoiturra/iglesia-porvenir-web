import { enSantiago, enPalabras, fechaUTC, NOMBRES_MES } from './semana.ts';

export interface Actividad {
  id: number;
  titulo: string;
  fecha: string;
  hora: string | null;
  fecha_fin: string | null;
  hora_fin: string | null;
  todo_el_dia: boolean;
  lugar: string;
  area: string;
  descripcion: string;
  enlace: string;
  afiche: string | null;
  cancelada: boolean;
  serie: number | null;
  repite: 'semanal' | 'quincenal' | 'mensual' | null;
  /** Lo que esa fecha trae de distinto, un renglón por cosa. Solo viene si hay algo. */
  especial?: string;
  /** Cuándo se había anunciado antes de reprogramarla: "2027-01-02 18:30", o solo la fecha si era todo el día. */
  antes?: string[];
  /** No llega de la app: marca el día anterior de una reprogramada, y dice cuándo es ahora. */
  ahora?: string;
}

export const programa = (a: Actividad) => (a.cancelada ? [] : (a.especial ?? '').split('\n').filter(Boolean));
/** Lo que se anuncia por sí solo: lo que no se repite y las fechas con un programa especial. */
const suelta = (a: Actividad) => a.serie === null || programa(a).length > 0;

const minuscula = (s: string) => s[0].toLowerCase() + s.slice(1);

/** Los días en que ya no será, para que quien llegue por la fecha anterior se entere. Uno por día. */
export function reprogramadas(todas: Actividad[]) {
  return todas.flatMap((a) => {
    const dias = new Map((a.antes ?? []).map((m) => [m.slice(0, 10), m.slice(11) || null] as const));
    dias.delete(a.fecha);
    return [...dias].map(([fecha, hora]): Actividad => ({
      ...a, fecha, hora, fecha_fin: null, hora_fin: null, todo_el_dia: !hora, afiche: null, serie: null, repite: null, especial: undefined, antes: undefined, ahora: cuando(a),
    }));
  });
}

/** Lo que hay que saber antes de ir: se canceló, se movió o cambió de hora. */
export function aviso(a: Actividad) {
  if (a.cancelada) return 'Se canceló.';
  if (a.ahora) return `Se reprogramó: ahora es ${a.ahora.startsWith('Del') ? '' : 'el '}${minuscula(a.ahora)}.`;
  const era = a.antes?.at(-1);
  if (!era) return undefined;
  const hora = era.slice(11);
  if (era.startsWith(a.fecha)) return `Cambió de hora: antes era ${hora ? `a las ${hora}` : 'todo el día'}.`;
  return `Nueva fecha: antes era el ${minuscula(enPalabras(era.slice(0, 10)))}${hora && `, ${hora}`}.`;
}

export const REPITE = { semanal: 'todas las semanas', quincenal: 'cada dos semanas', mensual: 'una vez al mes' };

/** Término comparable como texto. Sin hora de término se supone una hora. */
export function termino(a: Actividad) {
  const fin = a.fecha_fin ?? a.fecha;
  if (a.todo_el_dia || (a.fecha_fin && !a.hora_fin)) return `${fin} 24:00`;
  if (a.hora_fin) return `${fin} ${a.hora_fin}`;
  const [h, m] = a.hora!.split(':');
  return `${fin} ${String(+h + 1).padStart(2, '0')}:${m}`;
}

export function yaPaso(a: Actividad, ahora: Date) {
  const { fecha, hora } = enSantiago(ahora);
  return termino(a) <= `${fecha} ${hora}`;
}

const porFecha = (a: Actividad, b: Actividad) => `${a.fecha} ${a.hora ?? ''}`.localeCompare(`${b.fecha} ${b.hora ?? ''}`) || a.id - b.id;

const masDias = (fecha: string, n: number) => new Date(fechaUTC(fecha).getTime() + n * 86_400_000).toISOString().slice(0, 10);

/** Todo lo que viene, fecha por fecha, con los avisos de lo que se reprogramó. */
export const agenda = (todas: Actividad[], ahora: Date) => [...todas, ...reprogramadas(todas)].filter((a) => !yaPaso(a, ahora)).sort(porFecha);

/** Lo de las próximas dos semanas. Destaca lo primero que tenga afiche, y antes lo especial que lo de siempre. */
export function proximas(todas: Actividad[], ahora: Date, dias = 14) {
  const hasta = masDias(enSantiago(ahora).fecha, dias);
  const vienen = agenda(todas, ahora).filter((a) => a.fecha <= hasta);
  const conAfiche = vienen.filter((a) => a.afiche && !a.cancelada);
  const destacada = conAfiche.find(suelta) ?? conAfiche[0] ?? null;
  return { destacada, otras: vienen.filter((a) => a !== destacada) };
}

const tocaMes = (a: Actividad, mes: string) => a.fecha.slice(0, 7) <= mes && mes <= (a.fecha_fin ?? a.fecha).slice(0, 7);

/** Un mes entero ("2027-01"): lo que viene y, aparte, lo que ya pasó. */
export function delMes(todas: Actividad[], mes: string, ahora: Date) {
  return {
    vienen: agenda(todas, ahora).filter((a) => tocaMes(a, mes)),
    pasaron: todas.filter((a) => yaPaso(a, ahora) && tocaMes(a, mes)).sort(porFecha),
  };
}

/** El mes de hoy, o el de lo próximo si a este ya no le queda nada. */
export function mesInicial(todas: Actividad[], ahora: Date) {
  const hoy = enSantiago(ahora).fecha.slice(0, 7);
  const proxima = agenda(todas, ahora)[0]?.fecha.slice(0, 7) ?? hoy;
  return proxima > hoy ? proxima : hoy;
}

export function nombreMes(mes: string) {
  const n = NOMBRES_MES[+mes.slice(5) - 1];
  return n[0].toUpperCase() + n.slice(1);
}

/** Los doce meses, con cada día marcado según lo que tenga, y lo que no es de siempre por su nombre. */
export function delAnio(todas: Actividad[], anio: string) {
  return NOMBRES_MES.map((_, i) => {
    const clave = `${anio}-${String(i + 1).padStart(2, '0')}`;
    const suyas = todas.filter((a) => tocaMes(a, clave)).sort(porFecha);
    const dias = Array.from({ length: new Date(Date.UTC(+anio, i + 1, 0)).getUTCDate() }, (_, d) => {
      const fecha = `${clave}-${String(d + 1).padStart(2, '0')}`;
      const hay = suyas.filter((a) => !a.cancelada && a.fecha <= fecha && fecha <= (a.fecha_fin ?? a.fecha));
      return hay.some(suelta) ? 'especial' : hay.length ? 'siempre' : '';
    });
    return { clave, nombre: nombreMes(clave), vacios: fechaUTC(`${clave}-01`).getUTCDay(), dias, nombradas: suyas.filter((a) => a.fecha.startsWith(clave) && (suelta(a) || a.cancelada)) };
  });
}

/** Lo que se repite, una vez cada cosa: su próxima fecha que siga en pie. */
export function habituales(todas: Actividad[], ahora: Date) {
  const vistas = new Map<number, Actividad>();
  for (const a of agenda(todas, ahora)) if (a.serie !== null && !a.cancelada && !vistas.has(a.serie)) vistas.set(a.serie, a);
  return [...vistas.values()];
}

export function cuando(a: Actividad) {
  const dia = enPalabras(a.fecha);
  if (!a.fecha_fin) return a.todo_el_dia ? `${dia}, todo el día` : a.hora_fin ? `${dia}, de ${a.hora} a ${a.hora_fin}` : `${dia}, ${a.hora}`;
  const [desde, hasta] = [dia, enPalabras(a.fecha_fin)].map((x) => x[0].toLowerCase() + x.slice(1));
  if (!a.todo_el_dia) return `Del ${desde}, ${a.hora}, al ${hasta}${a.hora_fin ? `, ${a.hora_fin}` : ''}`;
  return `Del ${a.fecha.slice(0, 7) === a.fecha_fin.slice(0, 7) ? desde.replace(/ de .*/, '') : desde} al ${hasta}`;
}

/** La hora de Santiago como instante. Se prueba el desfase dos veces por si ese día cambia la hora. */
function instante(fecha: string, hora: string) {
  const local = Date.parse(`${fecha}T${hora}:00Z`);
  let t = local;
  for (let i = 0; i < 2; i++) {
    const s = enSantiago(new Date(t));
    t += local - Date.parse(`${s.fecha}T${s.hora}:00Z`);
  }
  return new Date(t);
}

const sello = (d: Date) => d.toISOString().replace(/[-:]|\.\d+/g, '');
const texto = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n|\r/g, '\\n');

/** Ninguna línea puede pasar de 75 bytes: las largas siguen en la de abajo, con un espacio. */
function doblar(linea: string) {
  let salida = '', largo = 0;
  for (const c of linea) {
    const b = Buffer.byteLength(c);
    if (largo + b > 75) { salida += '\r\n '; largo = 1; }
    salida += c;
    largo += b;
  }
  return salida;
}

export function ics(a: Actividad, url: string, ahora: Date) {
  const detalle = [programa(a).length && `Programa especial: ${programa(a).join(', ')}`, a.descripcion].filter(Boolean).join('\n');
  const siguiente = (f: string) => new Date(fechaUTC(f).getTime() + 86_400_000).toISOString().slice(0, 10).replaceAll('-', '');
  const inicio = a.todo_el_dia ? null : instante(a.fecha, a.hora!);
  const fin = !inicio ? null : a.hora_fin ? instante(a.fecha_fin ?? a.fecha, a.hora_fin)
    : a.fecha_fin ? instante(a.fecha_fin, '23:59') : new Date(inicio.getTime() + 3_600_000);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Iglesia Adventista Porvenir//Actividades//ES', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:actividad-${a.id}@iglesia-porvenir`, `DTSTAMP:${sello(ahora)}`,
    ...(inicio && fin ? [`DTSTART:${sello(inicio)}`, `DTEND:${sello(fin)}`]
      : [`DTSTART;VALUE=DATE:${a.fecha.replaceAll('-', '')}`, `DTEND;VALUE=DATE:${siguiente(a.fecha_fin ?? a.fecha)}`]),
    `SUMMARY:${texto(a.titulo)}`, ...(a.lugar ? [`LOCATION:${texto(a.lugar)}`] : []), ...(detalle ? [`DESCRIPTION:${texto(detalle)}`] : []),
    `URL:${url}`, `STATUS:${a.cancelada ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT', 'END:VCALENDAR', ''].map(doblar).join('\r\n');
}
