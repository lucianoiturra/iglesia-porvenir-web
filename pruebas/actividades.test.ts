import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarEnvio } from '../src/lib/envio.ts';
import { cuando, ics, lineas, porMes, proximas, yaPaso, type Actividad } from '../src/lib/actividades.ts';
import { semana } from '../src/lib/semana.ts';
import { HORARIOS } from '../src/data/horarios.ts';

let n = 0;
const act = (c: Partial<Actividad> = {}): Actividad => ({
  id: ++n, titulo: 'Vigilia', fecha: '2027-01-08', hora: '20:00', fecha_fin: null, hora_fin: null, todo_el_dia: false, lugar: 'Iglesia Porvenir',
  area: 'Jóvenes', descripcion: '', enlace: '', afiche: null, cancelada: false, serie: null, repite: null, ...c,
});
const LUNES = new Date('2026-12-28T12:00:00-03:00');
const envio = (...a: unknown[]) => ({ version: 1, actividades: a });

test('acepta lo correcto y rechaza cualquier campo de más o mal formado', () => {
  assert.equal(validarEnvio(envio(act({ afiche: 'a'.repeat(24) + '.jpg', enlace: 'https://a.cl/x' }))).actividades.length, 1);
  for (const [nombre, malo] of Object.entries({
    'nota interna': { ...act(), notas: 'x' }, responsable: { ...act(), responsable: 'x' }, enlace: act({ enlace: 'javascript:alert(1)' }),
    fecha: act({ fecha: '2027-02-30' }), hora: act({ hora: '25:00' }), afiche: act({ afiche: '../x.jpg' }), id: act({ id: 0 }), titulo: act({ titulo: '' }),
    'sin hora': act({ hora: null }), largo: act({ descripcion: 'x'.repeat(5001) }), termino: act({ fecha_fin: '2027-01-01' }), repite: act({ repite: 'diaria' as never }),
  })) assert.throws(() => validarEnvio(envio(malo)), nombre);
  const a = act();
  assert.throws(() => validarEnvio(envio(a, a)), 'repetida');
  assert.throws(() => validarEnvio({ version: 2, actividades: [] }));
  assert.throws(() => validarEnvio({ version: 1, actividades: [], extra: 1 }));
  assert.throws(() => validarEnvio(null));
});

test('la semana junta lo fijo y lo del calendario', () => {
  const s = semana(LUNES, HORARIOS, [
    act({ titulo: 'Maranata especial', fecha: '2027-01-02', hora: '19:00' }),
    act({ titulo: 'Campamento', fecha: '2026-12-31', hora: '10:00', fecha_fin: '2027-01-02', hora_fin: '13:00' }),
    act({ titulo: 'Ayuno', fecha: '2026-12-29', hora: null, todo_el_dia: true }),
    act({ titulo: 'Oración', fecha: '2026-12-30', hora: '19:30', cancelada: true }),
  ]);
  const t = (i: number) => s.dias[i].eventos.map((e) => `${e.hora} ${e.titulo}${e.cancelada ? ' X' : ''}`);
  assert.deepEqual(t(2), ['Todo el día Ayuno']);
  assert.deepEqual(t(3), ['19:30 Oración X']);
  assert.deepEqual(t(4), ['10:00 Campamento']);
  assert.deepEqual(t(5), ['Continúa Campamento']);
  assert.deepEqual(t(6), ['Continúa Campamento', '09:30 Culto principal y Escuela Sabática', '19:00 Maranata especial']);
});

test('el sábado no pasa a la otra semana mientras quede algo', () => {
  const a = [act({ fecha: '2027-01-02', hora: '20:30', hora_fin: '22:00' })];
  assert.equal(semana(new Date('2027-01-02T21:00:00-03:00'), HORARIOS, a).esHoySabado, true);
  assert.equal(semana(new Date('2027-01-02T22:00:00-03:00'), HORARIOS, a).esHoySabado, false);
  a[0].cancelada = true;
  assert.equal(semana(new Date('2027-01-02T21:00:00-03:00'), HORARIOS, a).esHoySabado, false);
});

test('próximas: sin series ni pasadas, y destaca la primera con afiche que siga en pie', () => {
  const f = 'b'.repeat(24) + '.jpg';
  const r = proximas([
    act({ titulo: 'c', fecha: '2027-02-06' }), act({ titulo: 'serie', serie: 4, repite: 'semanal' }), act({ titulo: 'ayer', fecha: '2026-12-27' }),
    act({ titulo: 'a', fecha: '2027-01-03', cancelada: true, afiche: f }), act({ titulo: 'b', fecha: '2027-01-08', afiche: f }),
  ], LUNES);
  assert.equal(r.destacada?.titulo, 'b');
  assert.deepEqual(r.otras.map((x) => x.titulo), ['a', 'c']);
  assert.deepEqual(proximas([], LUNES), { destacada: null, otras: [] });
});

test('una actividad termina a su hora, también si cruza la medianoche', () => {
  const v = act({ fecha: '2026-12-27', hora: '22:00', fecha_fin: '2026-12-28', hora_fin: '02:00' });
  assert.equal(yaPaso(v, new Date('2026-12-28T01:59:00-03:00')), false);
  assert.equal(yaPaso(v, new Date('2026-12-28T02:00:00-03:00')), true);
  assert.equal(yaPaso(act({ fecha: '2026-12-28', hora: '11:30' }), LUNES), false); // sin término se supone una hora
  assert.equal(yaPaso(act({ fecha: '2026-12-28', hora: null, todo_el_dia: true }), new Date('2026-12-28T23:59:00-03:00')), false);
});

test('una serie ocupa una línea, con su próxima fecha en pie', () => {
  const s = { serie: 9, repite: 'semanal' as const, titulo: 'Oración', hora: '19:30' };
  const l = lineas([act({ ...s, fecha: '2027-01-13' }), act({ ...s, fecha: '2026-12-30', cancelada: true }), act({ ...s, fecha: '2027-01-06' }), act({ fecha: '2027-01-08' })], LUNES);
  assert.deepEqual(l.map((x) => [x.titulo, x.fecha, x.cancelada]), [['Oración', '2027-01-06', false], ['Vigilia', '2027-01-08', false]]);
  assert.deepEqual(porMes([...l, act({ fecha: '2027-02-01' })]).map((m) => [m.nombre, m.actividades.length]), [['Enero de 2027', 2], ['Febrero de 2027', 1]]);
});

test('cuándo, en palabras', () => {
  const c = (x: Partial<Actividad>) => cuando(act(x));
  assert.equal(c({}), 'Viernes 8 de enero, 20:00');
  assert.equal(c({ hora_fin: '22:00' }), 'Viernes 8 de enero, de 20:00 a 22:00');
  assert.equal(c({ hora: null, todo_el_dia: true }), 'Viernes 8 de enero, todo el día');
  assert.equal(c({ fecha_fin: '2027-01-10', hora_fin: '13:00' }), 'Del viernes 8 de enero, 20:00, al domingo 10 de enero, 13:00');
  assert.equal(c({ fecha_fin: '2027-01-10', hora: null, todo_el_dia: true }), 'Del viernes 8 al domingo 10 de enero');
  assert.equal(c({ fecha: '2027-01-29', fecha_fin: '2027-02-01', hora: null, todo_el_dia: true }), 'Del viernes 29 de enero al lunes 1 de febrero');
});

test('archivo para el calendario', () => {
  const t = ics(act({ id: 7, titulo: 'Canto, música; y más', descripcion: 'Uno\nDos \\ tres' + ' ñandú'.repeat(30), hora_fin: '22:00' }), 'https://x.cl/actividades/7', LUNES);
  assert.match(t, /\r\nDTSTART:20270108T230000Z\r\nDTEND:20270109T010000Z\r\n/);
  assert.match(t, /SUMMARY:Canto\\, música\\; y más/);
  assert.match(t.replace(/\r\n /g, ''), /DESCRIPTION:Uno\\nDos \\\\ tres ñandú/);
  assert.ok(t.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.match(ics(act({ hora: null, todo_el_dia: true }), 'https://x.cl', LUNES), /DTSTART;VALUE=DATE:20270108\r\nDTEND;VALUE=DATE:20270109/);
  assert.match(ics(act({ fecha: '2027-07-10', hora: '20:00' }), 'https://x.cl', LUNES), /DTSTART:20270711T000000Z/); // horario de invierno
  assert.match(ics(act({ cancelada: true }), 'https://x.cl', LUNES), /STATUS:CANCELLED/);
});
