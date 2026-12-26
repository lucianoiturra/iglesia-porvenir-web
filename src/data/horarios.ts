/** Horarios fijos de la iglesia. Inicio, Nosotros y Contacto salen de esta lista. */
export interface Horario {
  /** 0 es domingo y 6 es sábado. */
  dia: number;
  inicio: string;
  fin?: string;
  titulo: string;
  detalle?: string;
  /** Falso cuando el inicio ya lo cuenta dentro de otra reunión. */
  enInicio?: boolean;
}

export const NOMBRES_DIA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

export const HORARIOS: Horario[] = [
  { dia: 6, inicio: '09:30', fin: '12:30', titulo: 'Culto principal y Escuela Sabática', detalle: 'Con Escuela Sabática de niños y jóvenes' },
  { dia: 6, inicio: '09:30', fin: '10:00', titulo: 'Escuela Sabática de niños y jóvenes', enInicio: false },
  { dia: 6, inicio: '18:30', fin: '20:00', titulo: 'Maranata Adoración' },
  { dia: 3, inicio: '19:30', titulo: 'Culto de oración y estudio bíblico' },
];
