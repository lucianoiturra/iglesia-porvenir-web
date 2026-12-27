import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execSync, type ChildProcess } from 'node:child_process';

const PUERTO = 4397;
const BASE = `http://localhost:${PUERTO}`;
const PAGINAS = ['/', '/proyecto', '/transmisiones', '/nosotros', '/contacto'];
const html: Record<string, string> = {};
let servidor: ChildProcess;

before(async () => {
  servidor = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'dev', '--port', String(PUERTO)], { stdio: 'ignore' });
  for (let i = 0; i < 80; i++) {
    try { await fetch(BASE + '/nosotros'); break; } catch { await new Promise((r) => setTimeout(r, 250)); }
  }
  await Promise.all(PAGINAS.map(async (p) => {
    const r = await fetch(BASE + p);
    html[p] = r.status === 200 ? await r.text() : `ERROR ${r.status}`;
  }));
}, { timeout: 50_000 });
after(() => { servidor.kill(); });

const PROYECTO = ['problema', 'vision', 'salas', 'planos', 'galeria', 'presupuesto', 'donar', 'historia-avance'];

test('todo el proyecto está en /proyecto', () => {
  for (const id of PROYECTO) assert.match(html['/proyecto'], new RegExp(`id="${id}"`), id);
  assert.match(html['/proyecto'], /N° de cuenta/);
});

test('el inicio trata de la semana, no de la obra', () => {
  assert.match(html['/'], /<h1[^>]*>\s*Te esperamos (hoy|este sábado) en Porvenir/);
  assert.match(html['/'], /Maranata Adoración/);
  assert.match(html['/'], /href="\/proyecto"/);
  assert.doesNotMatch(html['/'], /N° de cuenta|id="(salas|donar|presupuesto|problema)"/);
});

test('/galeria lleva a la galería dentro del proyecto', async () => {
  const r = await fetch(BASE + '/galeria', { redirect: 'manual' });
  assert.ok([301, 302, 307, 308].includes(r.status), String(r.status));
  assert.equal(r.headers.get('location'), '/proyecto#galeria');
});

test('los enlaces antiguos del inicio saben a dónde ir', () => {
  for (const id of PROYECTO.filter((x) => x !== 'galeria')) assert.match(html['/'], new RegExp(`'#${id}'|"#${id}"`), id);
});

test('ningún enlace interno queda roto', async () => {
  for (const p of PAGINAS) for (const [, h] of html[p].matchAll(/<a\b[^>]*?href="([^"]+)"/g)) {
    if (!/^[/#]/.test(h)) continue;
    const u = new URL(h, BASE + p);
    const destino = html[u.pathname] ?? '';
    assert.ok(destino && !destino.startsWith('ERROR'), `${p} → ${h}`);
    if (u.hash) assert.match(destino, new RegExp(`id="${u.hash.slice(1)}"`), `${p} → ${h}`);
  }
});

test('el menú y los datos para compartir hablan de la iglesia', async () => {
  for (const p of PAGINAS) {
    const nav = html[p].match(/<nav\s+id="navbar"[\s\S]*?<\/nav>\s*(?=<script|<main)/)?.[0] ?? '';
    assert.match(nav, /Nuevas Generaciones/, p);
    assert.doesNotMatch(nav, /donar/i, p);
    assert.doesNotMatch(html[p], /porvenirjovenes\.cl/, p);
    const imagen = html[p].match(/property="og:image" content="([^"]+)"/)?.[1] ?? '';
    assert.match(imagen, /^https:\/\/iglesia-porvenir-web\.vercel\.app\//, p);
    assert.equal((await fetch(BASE + new URL(imagen).pathname)).status, 200, `${p}: ${imagen}`);
  }
  assert.doesNotMatch(html['/'].split('<body')[0], /bodega|7 salas/);
});

test('la dirección es la misma en todas partes', () => {
  for (const p of PAGINAS) {
    const n = [...html[p].matchAll(/Porvenir (\d+)\b/g)].map((m) => m[1]);
    assert.ok(n.length > 0, p);
    assert.deepEqual([...new Set(n)], ['54'], p);
  }
});

test('los datos para Google se pueden leer', () => {
  for (const p of PAGINAS) {
    const d = JSON.parse(html[p].match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? '');
    assert.equal(d.address.streetAddress, 'Porvenir 54', p);
    assert.equal(d.url, 'https://iglesia-porvenir-web.vercel.app', p);
  }
});
