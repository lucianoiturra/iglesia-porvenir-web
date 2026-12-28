import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { PROYECTO } from '../src/data/salas.ts';

test('los costos publicados suman la meta', () => {
  assert.equal(PROYECTO.costos.reduce((n, c) => n + c.monto, 0), PROYECTO.metaTotal);
});

test('no se publica nada a medio llenar ni en voseo', async () => {
  const archivos = (await readdir('src', { recursive: true })).filter((f) => /\.(astro|tsx|ts)$/.test(f));
  for (const f of archivos) {
    assert.doesNotMatch(await readFile(`src/${f}`, 'utf8'), /pr[oó]ximamente|lorem ipsum|\b(Seguí|Conectate|visitá|Mirá)(?![a-záéíóúñ])/i, f);
  }
});
