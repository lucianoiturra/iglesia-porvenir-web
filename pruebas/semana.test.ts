import { test } from 'node:test';
import assert from 'node:assert/strict';
import { semana } from '../src/lib/semana.ts';
import { HORARIOS } from '../src/data/horarios.ts';

const en = (iso: string) => semana(new Date(iso), HORARIOS);
const dias = (s: ReturnType<typeof semana>) => s.dias.map((d) => d.numero);

test('un lunes muestra la semana de domingo a sábado', () => {
  const s = en('2026-12-28T12:00:00-03:00');
  assert.deepEqual(dias(s), [27, 28, 29, 30, 31, 1, 2]);
  assert.equal(s.esHoySabado, false);
  assert.equal(s.dias[6].titulo, 'Sábado 2 de enero');
  assert.deepEqual(s.dias.map((d) => d.esHoy), [false, true, false, false, false, false, false]);
  assert.deepEqual(s.dias.map((d) => d.pasado), [true, false, false, false, false, false, false]);
  assert.deepEqual(s.dias[3].eventos.map((e) => e.inicio), ['19:30']);
  assert.deepEqual(s.dias[6].eventos.map((e) => e.inicio), ['09:30', '18:30']);
});

test('el sábado sigue hasta que termina lo último, y después pasa a la otra semana', () => {
  assert.equal(en('2027-01-02T19:59:00-03:00').esHoySabado, true);
  const s = en('2027-01-02T20:00:00-03:00');
  assert.equal(s.esHoySabado, false);
  assert.deepEqual(dias(s), [3, 4, 5, 6, 7, 8, 9]);
  assert.ok(s.dias.every((d) => !d.esHoy && !d.pasado));
});

test('usa la hora de Santiago aunque en el servidor ya sea otro día', () => {
  // Domingo 27, 02:30 en UTC: en Santiago todavía es sábado 26, 23:30.
  assert.deepEqual(dias(en('2026-12-27T02:30:00Z')), [27, 28, 29, 30, 31, 1, 2]);
  // Viernes en Santiago, sábado en UTC.
  assert.equal(en('2027-01-02T01:00:00Z').esHoySabado, false);
  // En invierno Santiago está cuatro horas detrás de UTC.
  assert.equal(en('2027-07-03T03:30:00Z').esHoySabado, false);
  assert.equal(en('2027-07-03T04:30:00Z').esHoySabado, true);
});

test('los horarios están bien formados', () => {
  for (const h of HORARIOS) {
    assert.match(h.inicio, /^([01]\d|2[0-3]):[0-5]\d$/);
    if (h.fin) assert.ok(h.fin > h.inicio);
    assert.ok(h.dia >= 0 && h.dia <= 6);
  }
});
