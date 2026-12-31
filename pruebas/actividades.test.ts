import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarEnvio } from '../src/lib/envio.ts';
import { aviso, agenda, cuando, delAnio, delMes, habituales, ics, mesInicial, proximas, yaPaso, type Actividad } from '../src/lib/actividades.ts';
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

test('el programa especial es opcional, y se revisa', () => {
  assert.equal(validarEnvio(envio(act({ especial: 'Bautismo de primicias\nSanta Cena' }))).actividades[0].especial, 'Bautismo de primicias\nSanta Cena');
  assert.equal('especial' in validarEnvio(envio(act())).actividades[0], false);
  for (const malo of [null, 7, 'x'.repeat(1001)]) assert.throws(() => validarEnvio(envio({ ...act(), especial: malo })));
});

test('el programa especial se anuncia bajo su culto, y no en uno cancelado', () => {
  const culto = { titulo: 'Culto Divino', fecha: '2027-01-02', hora: '09:30', serie: 1, repite: 'semanal' as const, especial: 'Bautismo de primicias\nSanta Cena' };
  const de = (a: Actividad) => semana(LUNES, HORARIOS, [a]).dias[6].eventos[0];
  assert.deepEqual([de(act(culto)).titulo, de(act(culto)).especial], ['Culto Divino', ['Bautismo de primicias', 'Santa Cena']]);
  assert.deepEqual(de(act({ ...culto, cancelada: true })).especial, []);
  assert.deepEqual(de(act({ ...culto, especial: undefined })).especial, []);
});

test('cuándo se había anunciado es opcional, y se revisa', () => {
  assert.deepEqual(validarEnvio(envio(act({ antes: ['2027-01-02 18:30', '2027-01-03'] }))).actividades[0].antes, ['2027-01-02 18:30', '2027-01-03']);
  for (const malo of [null, 'x', [], ['2027-02-30'], ['2027-01-02 25:00'], [7], ['<b>'], Array(6).fill('2027-01-02')]) assert.throws(() => validarEnvio(envio({ ...act(), antes: malo })), JSON.stringify(malo));
});

test('una reprogramada se avisa en el día anterior y en el nuevo', () => {
  const a = act({ titulo: 'Maranata Adoración', fecha: '2027-01-09', hora: '18:00', antes: ['2027-01-02 18:30'] });
  const viejo = semana(LUNES, HORARIOS, [a]).dias[6].eventos;
  assert.deepEqual(viejo.map((e) => [e.hora, e.titulo, !!e.fuera]), [['09:30', 'Culto principal y Escuela Sabática', false], ['18:30', 'Maranata Adoración', true]]);
  assert.equal(viejo[1].aviso, 'Se reprogramó: ahora es el sábado 9 de enero, 18:00.');
  const nuevo = semana(new Date('2027-01-05T12:00:00-03:00'), HORARIOS, [a]).dias[6].eventos;
  assert.deepEqual(nuevo.map((e) => [e.hora, !!e.fuera, e.aviso]), [['09:30', false, undefined], ['18:00', false, 'Nueva fecha: antes era el sábado 2 de enero, 18:30.']]);
  assert.deepEqual(agenda([a], LUNES).map((x) => [x.fecha, aviso(x)]), [['2027-01-02', viejo[1].aviso], ['2027-01-09', nuevo[1].aviso]]);
  assert.deepEqual(agenda([a], new Date('2027-01-05T12:00:00-03:00')).map((x) => x.fecha), ['2027-01-09']);
  const p = proximas([{ ...a, afiche: 'a'.repeat(24) + '.jpg' }], LUNES);
  assert.deepEqual([p.destacada?.fecha, p.otras.map((x) => x.fecha)], ['2027-01-09', ['2027-01-02']]);
});

test('si solo cambia la hora, se dice, y no vuelve a aparecer el horario habitual', () => {
  const a = act({ titulo: 'Maranata Adoración', fecha: '2027-01-02', hora: '21:00', antes: ['2027-01-02 18:30'] });
  assert.deepEqual(semana(LUNES, HORARIOS, [a]).dias[6].eventos.map((e) => [e.hora, e.aviso]), [['09:30', undefined], ['21:00', 'Cambió de hora: antes era a las 18:30.']]);
  assert.equal(agenda([a], LUNES).length, 1);
  assert.equal(aviso({ ...a, antes: ['2027-01-02'] }), 'Cambió de hora: antes era todo el día.');
  // Se movió dos veces: el primer día avisa una sola vez, y dice la fecha de ahora.
  const b = act({ fecha: '2027-01-15', fecha_fin: '2027-01-16', hora: null, todo_el_dia: true, antes: ['2027-01-02 18:30', '2027-01-02 21:00', '2027-01-09 18:00'] });
  const ahora = 'Se reprogramó: ahora es del viernes 15 al sábado 16 de enero.';
  assert.deepEqual(agenda([b], LUNES).map((x) => [x.fecha, x.hora, aviso(x)]), [['2027-01-02', '21:00', ahora], ['2027-01-09', '18:00', ahora], ['2027-01-15', null, 'Nueva fecha: antes era el sábado 9 de enero, 18:00.']]);
});

test('lo cancelado se avisa, también si antes se había reprogramado', () => {
  const a = act({ titulo: 'Maranata Adoración', fecha: '2027-01-09', hora: '18:00', cancelada: true, antes: ['2027-01-02 18:30'] });
  const e = semana(LUNES, HORARIOS, [a]).dias[6].eventos[1];
  assert.deepEqual([e.hora, e.cancelada, e.fuera, e.aviso], ['18:30', true, true, 'Se canceló.']);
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

test('próximas: todo lo de las próximas dos semanas, y destaca lo especial con afiche', () => {
  const f = 'b'.repeat(24) + '.jpg', serie = { serie: 4, repite: 'semanal' as const, titulo: 'culto', afiche: f };
  const r = proximas([
    act({ titulo: 'en quince días', fecha: '2027-01-12' }), act({ titulo: 'en catorce', fecha: '2027-01-11' }), act({ titulo: 'ayer', fecha: '2026-12-27' }),
    act({ ...serie, fecha: '2027-01-02' }), act({ ...serie, fecha: '2027-01-09' }), act({ ...serie, fecha: '2027-01-16' }),
    act({ titulo: 'a', fecha: '2027-01-03', cancelada: true, afiche: f }), act({ titulo: 'b', fecha: '2027-01-08', afiche: f }),
  ], LUNES);
  assert.equal(r.destacada?.titulo, 'b');
  assert.deepEqual(r.otras.map((x) => [x.titulo, x.fecha.slice(8)]), [['culto', '02'], ['a', '03'], ['culto', '09'], ['en catorce', '11']]);
  assert.equal(proximas([act({ ...serie, fecha: '2027-01-02' })], LUNES).destacada?.titulo, 'culto');
  assert.deepEqual(proximas([], LUNES), { destacada: null, otras: [] });
});

test('una actividad termina a su hora, también si cruza la medianoche', () => {
  const v = act({ fecha: '2026-12-27', hora: '22:00', fecha_fin: '2026-12-28', hora_fin: '02:00' });
  assert.equal(yaPaso(v, new Date('2026-12-28T01:59:00-03:00')), false);
  assert.equal(yaPaso(v, new Date('2026-12-28T02:00:00-03:00')), true);
  assert.equal(yaPaso(act({ fecha: '2026-12-28', hora: '11:30' }), LUNES), false); // sin término se supone una hora
  assert.equal(yaPaso(act({ fecha: '2026-12-28', hora: null, todo_el_dia: true }), new Date('2026-12-28T23:59:00-03:00')), false);
});

const CULTO = { serie: 9, repite: 'semanal' as const, titulo: 'Culto', hora: '09:30' };

test('el mes trae todas sus fechas, y aparte lo que ya pasó', () => {
  const L = [act({ ...CULTO, fecha: '2027-01-02' }), act({ ...CULTO, fecha: '2027-01-09', cancelada: true }), act({ ...CULTO, fecha: '2027-01-16' }), act({ ...CULTO, fecha: '2027-02-06' }),
    act({ titulo: 'Campamento', fecha: '2027-01-30', fecha_fin: '2027-02-02' })];
  const m = delMes(L, '2027-01', new Date('2027-01-05T12:00:00-03:00'));
  assert.deepEqual([m.vienen.map((x) => x.fecha.slice(5)), m.pasaron.map((x) => x.fecha.slice(5))], [['01-09', '01-16', '01-30'], ['01-02']]);
  assert.deepEqual(delMes(L, '2027-02', LUNES).vienen.map((x) => x.titulo), ['Campamento', 'Culto']);
});

test('Actividades abre en el mes que todavía tiene algo', () => {
  const L = [act({ fecha: '2026-12-20' }), act({ ...CULTO, fecha: '2027-01-02' })];
  assert.equal(mesInicial(L, LUNES), '2027-01');
  assert.equal(mesInicial([...L, act({ fecha: '2026-12-30' })], LUNES), '2026-12');
  assert.equal(mesInicial([], LUNES), '2026-12');
});

test('el año marca los días, y nombra lo que no es de siempre', () => {
  const L = [act({ ...CULTO, fecha: '2027-01-02', especial: 'Bautismo' }), act({ ...CULTO, fecha: '2027-01-09' }), act({ ...CULTO, fecha: '2027-01-16', cancelada: true }),
    act({ titulo: 'Campamento', fecha: '2027-01-30', fecha_fin: '2027-02-01' }), act({ fecha: '2026-12-30' })];
  const [enero, febrero, ...resto] = delAnio(L, '2027');
  assert.equal(resto.length, 10);
  assert.deepEqual([enero.clave, enero.nombre, enero.vacios, enero.dias.length, febrero.vacios, febrero.dias.length], ['2027-01', 'Enero', 5, 31, 1, 28]); // la semana parte el domingo
  const marcas = (m: typeof enero) => m.dias.flatMap((x, i) => (x ? [`${i + 1} ${x}`] : []));
  assert.deepEqual([marcas(enero), marcas(febrero)], [['2 especial', '9 siempre', '30 especial', '31 especial'], ['1 especial']]);
  assert.deepEqual([enero.nombradas.map((x) => x.fecha), febrero.nombradas], [['2027-01-02', '2027-01-16', '2027-01-30'], []]);
});

test('lo de siempre sale una vez, con su próxima fecha en pie', () => {
  const L = [act({ ...CULTO, fecha: '2027-01-02', cancelada: true }), act({ ...CULTO, fecha: '2027-01-16' }), act({ ...CULTO, fecha: '2027-01-09' }), act({}), act({ ...CULTO, serie: 3, fecha: '2026-12-01' })];
  assert.deepEqual(habituales(L, LUNES).map((x) => x.fecha), ['2027-01-09']);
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
  assert.match(ics(act({ especial: 'Bautismo\nSanta Cena', descripcion: 'Ven' }), 'https://x.cl', LUNES), /DESCRIPTION:Programa especial: Bautismo\\, Santa Cena\\nVen\r\n/);
  assert.match(ics(act({ cancelada: true }), 'https://x.cl', LUNES), /STATUS:CANCELLED/);
});
