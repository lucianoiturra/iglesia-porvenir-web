import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { constants, createHash, generateKeyPairSync, privateDecrypt, sign } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { enSantiago, fechaUTC } from '../src/lib/semana.ts';

const PUERTO = 4397;
const BASE = `http://localhost:${PUERTO}`;
const PAGINAS = ['/', '/actividades', '/proyecto', '/transmisiones', '/nosotros', '/contacto', '/recibir', '/tu-correo'];
const html: Record<string, string> = {};
const vacio: Record<string, string> = {};
let servidor: ChildProcess, almacen: string;

const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const rsa = generateKeyPairSync('rsa', { modulusLength: 3072 });
/** Envía como lo hace la app: firmado. */
function enviar(metodo: string, ruta: string, cuerpo: string | Buffer, tipo = 'application/json') {
  const momento = String(Math.floor(Date.now() / 1000));
  const firma = sign(null, Buffer.from([metodo, ruta, momento, createHash('sha256').update(cuerpo).digest('hex')].join('\n')), privateKey).toString('base64');
  return fetch(BASE + ruta, { method: metodo, body: cuerpo as BodyInit, headers: { 'content-type': tipo, 'x-porvenir-momento': momento, 'x-porvenir-firma': firma } });
}

const en = (dias: number) => new Date(fechaUTC(enSantiago(new Date()).fecha).getTime() + dias * 86_400_000).toISOString().slice(0, 10);
const AFICHE = 'c'.repeat(24) + '.jpg';
const act = (id: number, titulo: string, dias: number, c = {}) => ({
  id, titulo, fecha: en(dias), hora: '20:00', fecha_fin: null, hora_fin: null, todo_el_dia: false, lugar: 'Iglesia Porvenir', area: 'Jóvenes',
  descripcion: '', enlace: '', afiche: null, cancelada: false, serie: null, repite: null, ...c,
});
const ENVIO = [
  act(1, 'Vigilia <script>alert(1)</script>', 10, { afiche: AFICHE, descripcion: 'Trae </script><img src=x onerror=alert(2)> abrigo', enlace: 'https://ejemplo.cl/x' }),
  act(2, 'Paseo familiar', 11, { cancelada: true, area: 'Familia' }),
  act(3, 'Campamento de ayer', -1),
  act(4, 'Estudio de los martes', 12, { serie: 7, repite: 'semanal' }), act(5, 'Estudio de los martes', 19, { serie: 7, repite: 'semanal' }),
  act(6, 'Reunión de hoy', 0, { hora: null, todo_el_dia: true }),
  act(8, 'Culto Divino', (6 - fechaUTC(enSantiago(new Date()).fecha).getUTCDay()) || 7, { hora: '09:30', serie: 8, repite: 'semanal', especial: 'Bautismo <b>de primicias</b>\nSanta Cena' }),
  act(9, 'Concierto', 30, { hora: '19:00', antes: [`${en(3)} 18:00`] }),
];
/** La página del mes en que cae ese día. */
const mes = (dias: number) => `/actividades?mes=${en(dias).slice(0, 7)}`;
const DIA_CULTO = (6 - fechaUTC(enSantiago(new Date()).fecha).getUTCDay()) || 7;
const ANIO = `/actividades?anio=${en(DIA_CULTO).slice(0, 4)}`;

// La lista de YouTube, inventada: las pruebas no dependen del canal.
const VIDEOS = ['aaaaaaaaaa1', 'aaaaaaaaaa2', 'aaaaaaaaaa3', 'aaaaaaaaaa4', 'aaaaaaaaaa5', 'aaaaaaaaaa6'];
const CANAL = 'data:text/xml,' + encodeURIComponent(VIDEOS.map((id, i) => `<entry><yt:videoId>${id}</yt:videoId><title>Culto ${i + 1} &lt;b&gt; | 0${i + 1}/12/2026</title></entry>`).join(''));

before(async () => {
  almacen = await mkdtemp(path.join(tmpdir(), 'porvenir-'));
  servidor = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'dev', '--port', String(PUERTO)], {
    stdio: 'ignore',
    env: { ...process.env, PORVENIR_CANAL_LOCAL: CANAL, PORVENIR_ALMACEN_LOCAL: almacen, PORVENIR_LLAVE_PUBLICA: publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
      PORVENIR_LLAVE_CORREOS: rsa.publicKey.export({ format: 'der', type: 'spki' }).toString('base64') },
  });
  for (let i = 0; i < 80; i++) {
    try { await fetch(BASE + '/nosotros'); break; } catch { await new Promise((r) => setTimeout(r, 250)); }
  }
  const leer = (donde: Record<string, string>, paginas: string[]) => Promise.all(paginas.map(async (p) => {
    const r = await fetch(BASE + p);
    donde[p] = r.status === 200 ? await r.text() : `ERROR ${r.status}`;
  }));
  await leer(vacio, ['/', '/actividades']);
  await enviar('PUT', `/api/afiche/${AFICHE}`, Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200)]), 'image/jpeg');
  await enviar('POST', '/api/publicar', JSON.stringify({ version: 1, actividades: ENVIO }));
  await leer(html, [...PAGINAS, ANIO, ...new Set([-1, 3, 10, 12, 19, 30, DIA_CULTO].map(mes)), ...ENVIO.map((a) => `/actividades/${a.id}`)]);
}, { timeout: 50_000 });
after(async () => { servidor.kill(); await rm(almacen, { recursive: true, force: true }); });

const PROYECTO = ['problema', 'vision', 'salas', 'planos', 'galeria', 'presupuesto', 'donar', 'historia-avance'];

test('todas las páginas abren', () => {
  for (const [p, t] of [...Object.entries(html), ...Object.entries(vacio)]) assert.match(t, /<\/html>/, `${p}: ${t.slice(0, 40)}`);
});

test('la pestaña del navegador muestra el logo sobre las olas', async () => {
  for (const [p, h] of Object.entries(html)) assert.deepEqual(h.match(/<link rel="icon"[^>]*>/g), ['<link rel="icon" type="image/png" sizes="192x192" href="/icono.png">'], p);
  const r = await fetch(BASE + '/icono.png');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/png');
});

test('todo el proyecto está en /proyecto', () => {
  for (const id of PROYECTO) assert.match(html['/proyecto'], new RegExp(`id="${id}"`), id);
  assert.match(html['/proyecto'], /N° de cuenta/);
});

test('Nuevas Generaciones: comparar hoy con el proyecto, galería corta y copiar cada dato', () => {
  const t = html['/proyecto'];
  assert.match(t, /role="slider"[^>]*aria-label="[^"]*hoy[^"]*"/);
  assert.match(t, /Ver las 16 imágenes/);
  const galeria = t.slice(t.indexOf('id="galeria"'), t.indexOf('id="presupuesto"'));
  assert.equal(galeria.match(/<img /g)?.length, 4);
  for (const dato of ['Titular', 'RUT', 'Banco', 'N° de cuenta']) assert.match(t, new RegExp(`aria-label="Copiar ${dato}"`), dato);
});

test('el inicio trata de la semana, no de la obra', () => {
  assert.match(html['/'], /<h1[^>]*>\s*Te esperamos (hoy en Porvenir|este sábado en la Iglesia)</);
  assert.match(html['/'], /Maranata Adoración/);
  assert.match(html['/'], /href="\/proyecto"/);
  assert.doesNotMatch(html['/'], /N° de cuenta|id="(salas|donar|presupuesto|problema)"/);
});

test('la portada muestra la semana junto al título, y los siete días se encienden de a uno', () => {
  for (const t of [html['/'], vacio['/']]) {
    const portada = t.slice(t.indexOf('class="portada'), t.indexOf('id="primera-title"'));
    assert.match(portada, /<h1/);
    assert.match(portada, /Maranata Adoración/);
    // Un dibujo para el computador y otro para el celular, cada uno con sus siete días.
    assert.deepEqual([...portada.matchAll(/data-dia="(\d)"/g)].map((m) => +m[1]), [1, 2, 3, 4, 5, 6, 7, 1, 2, 3, 4, 5, 6, 7]);
    assert.doesNotMatch(portada, /feTurbulence|#070a2a/i, 'sin plomo ni textura de vidrio');
    assert.match(t, /@keyframes encender/);
    assert.match(t, /prefers-reduced-motion:\s*no-preference/);
  }
});

test('el inicio no carga YouTube hasta que alguien toca el video', () => {
  assert.doesNotMatch(html['/'], /<iframe/);
  assert.match(html['/'], /<a[^>]*href="https:\/\/www\.youtube\.com\/[^"]*"[^>]*data-video="https:\/\/www\.youtube-nocookie\.com\/embed[^"]*"/);
});

test('En vivo muestra la última transmisión y las otras cuatro, en el inicio y en su página', () => {
  for (const p of ['/', '/transmisiones']) {
    assert.deepEqual([...html[p].matchAll(/data-video="https:\/\/www\.youtube-nocookie\.com\/embed\/([\w-]{11})/g)].map((m) => m[1]), VIDEOS.slice(0, 5), p);
    assert.match(html[p], /5 de diciembre/, p);
    assert.doesNotMatch(html[p], /<iframe|>\s*Culto \d <b>/, p);
  }
});

test('la primera visita encuentra respuestas, con las horas del horario', () => {
  const t = html['/'].slice(html['/'].indexOf('id="primera-title"'), html['/'].indexOf('id="proyecto-title"'));
  for (const p of ['¿Tengo que inscribirme para asistir?', '¿Puedo ir con niños?', '¿A qué hora termina?', '¿Cómo llego?']) assert.ok(t.includes(p), p);
  assert.match(t, /Escuela Sabática los sábados a las(\s|&nbsp;)09:30/);
  assert.match(t, /termina a las(\s|&nbsp;)12:40/);
});

test('el horario del sábado es uno solo, sin la Escuela Sabática de niños aparte', () => {
  for (const p of ['/nosotros', '/contacto']) {
    assert.match(html[p], /Sábado, 09:30 a 12:40/, p);
    assert.doesNotMatch(html[p], /09:30 a 10:00/, p);
  }
});

test('Nosotros cuenta los 130 años, en orden', () => {
  const t = html['/nosotros'].slice(html['/nosotros'].indexOf('id="historia-title"'), html['/nosotros'].indexOf('id="valores-title"'));
  assert.match(t, /130 años/);
  assert.deepEqual([...t.matchAll(/<b[^>]*class="ano"[^>]*>([^<]+)</g)].map((m) => m[1]), ['1885', '1896', '1902', '1918', '1928']);
  assert.match(t, /ferias de salud, campañas solidarias y actividades juveniles/);
  assert.match(html['/proyecto'], /lleva 130 años en su barrio/);
});

test('el dinero reunido y su porcentaje van juntos', () => {
  for (const p of ['/', '/proyecto']) {
    assert.ok(html[p].includes('$31.500.000'), p);
    assert.match(html[p], /Vamos en el 64 %/, p);
  }
});

test('el Instagram es el nuevo en toda la web', () => {
  for (const p of PAGINAS) assert.doesNotMatch(html[p], /iasdporvenir\.amch/, p);
  for (const p of ['/contacto', '/tu-correo']) assert.match(html[p], /@adventistasporvenir\.amch/, p);
});

test('las páginas con actividades llevan la marca para borrarlas apenas hay un cambio', async () => {
  for (const p of ['/', '/actividades', '/actividades/1', '/actividades/999', '/actividades/1.ics']) assert.equal((await fetch(BASE + p)).headers.get('vercel-cache-tag'), 'actividades', p);
});

test('/galeria lleva a la galería dentro del proyecto', async () => {
  const r = await fetch(BASE + '/galeria', { redirect: 'manual' });
  assert.ok([301, 302, 307, 308].includes(r.status), String(r.status));
  assert.equal(r.headers.get('location'), '/proyecto#galeria');
});

test('los enlaces antiguos del inicio saben a dónde ir', () => {
  for (const id of PROYECTO.filter((x) => x !== 'galeria')) assert.match(html['/'], new RegExp(`'#${id}'|"#${id}"`), id);
});

test('un enlace que no existe responde en español y ofrece por dónde seguir', async () => {
  const r = await fetch(`${BASE}/no-existe`);
  assert.equal(r.status, 404);
  const t = await r.text();
  assert.match(t, /No encontramos esta página/);
  assert.match(t, /id="navbar"/);
  assert.match(t, /<main[\s\S]*href="\/actividades"[\s\S]*<\/main>/);
});

test('ningún enlace interno queda roto', async () => {
  for (const p of PAGINAS) for (const [, h] of html[p].matchAll(/<a\b[^>]*?href="([^"]+)"/g)) {
    if (!/^[/#]/.test(h) || h.endsWith('.ics')) continue;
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
    assert.match(imagen, /^https:\/\/iglesiaporvenir\.com\//, p);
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
    assert.equal(d.url, 'https://iglesiaporvenir.com', p);
  }
});

test('sin actividades, el inicio y Actividades muestran los horarios fijos', () => {
  assert.doesNotMatch(vacio['/'], /Próximas actividades/);
  assert.match(vacio['/'], /Maranata Adoración/);
  assert.match(vacio['/actividades'], /Maranata Adoración/);
});

test('un día de la semana muestra lo que hay en el calendario', () => {
  assert.match(html['/'].split('Próximas actividades')[0], /href="\/actividades\/6"[^>]*>Reunión de hoy</);
});

test('el inicio muestra las próximas dos semanas, también lo de siempre', () => {
  const proximas = html['/'].split('Próximas actividades')[1];
  assert.match(proximas, new RegExp(`src="/afiches/${AFICHE}"`));
  for (const id of [2, 4, 8, 9]) assert.match(proximas, new RegExp(`href="/actividades/${id}"`), String(id));
  assert.match(proximas, /Se canceló\./);
  assert.doesNotMatch(proximas, /href="\/actividades\/[35]"/);
});

test('Actividades muestra el mes completo, y se puede pasar de mes', () => {
  assert.match(html[mes(12)], /href="\/actividades\/4"/);
  assert.match(html[mes(19)], /href="\/actividades\/5"/);
  assert.match(html[mes(-1)].split('Ya pasaron')[1], /Campamento de ayer/);
  assert.match(html['/actividades'] + html[mes(30)], /href="\/actividades\?mes=\d{4}-\d\d"[^>]*aria-label="[A-Z][a-z]+ de \d{4}"/);
  assert.match(html['/actividades'], /href="\/actividades\?anio=\d{4}"/);
});

test('el año muestra sus doce meses, y cada uno lleva al suyo', () => {
  const t = html[ANIO], anio = ANIO.slice(-4);
  for (let m = 1; m <= 12; m++) assert.match(t, new RegExp(`href="/actividades\\?mes=${anio}-${String(m).padStart(2, '0')}"`), String(m));
  assert.match(t, /Bautismo &lt;b&gt;de primicias/);
  assert.match(t, /Lo de siempre/);
  assert.match(t, /todas las semanas/);
});

test('un mes o un año inventado muestra el de ahora', async () => {
  for (const q of ['mes=2027-13', 'mes=1999-01', 'mes=<script>', 'mes=9999-01', 'anio=1999', 'anio=x', 'mes=']) {
    const r = await fetch(`${BASE}/actividades?${q}`);
    assert.equal(r.status, 200, q);
    assert.match(await r.text(), new RegExp(html['/actividades'].match(/<h2[^>]*id="cuando"[^>]*>[^<]+</)![0].replace(/.*>(.*)</, '$1')), q);
  }
});

test('la página de una actividad', async () => {
  const t = html['/actividades/1'];
  assert.match(t, /Iglesia Porvenir/);
  assert.match(t, /href="https:\/\/ejemplo\.cl\/x"/);
  assert.match(t, /https:\/\/wa\.me\/\?text=/);
  assert.match(t, new RegExp(`property="og:image" content="https://iglesiaporvenir.com/afiches/${AFICHE}"`));
  assert.match(html['/actividades/3'], /ya pasó/);
  assert.doesNotMatch(html['/actividades/3'], /\.ics"/);
  assert.match(html['/actividades/2'], /se canceló/);
  assert.match(html['/actividades/2'], /wa\.me\/\?text=Cancelada%3A%20Paseo/);
  const r = await fetch(BASE + '/actividades/1.ics');
  assert.match(r.headers.get('content-type') ?? '', /^text\/calendar/);
  assert.match(await r.text(), /^BEGIN:VCALENDAR/);
  for (const x of ['99', 'abc', '99.ics', '1e0', '01']) assert.equal((await fetch(`${BASE}/actividades/${x}`)).status, 404, x);
});

test('lo escrito en una actividad nunca se ejecuta', () => {
  for (const p of ['/', '/actividades', mes(10), ANIO, '/actividades/1']) {
    // Dentro de un atributo entre comillas, un < no abre nada.
    assert.doesNotMatch(html[p].replace(/="[^"]*"/g, ''), /<script>alert|<img src=x/, p);
    for (const [, d] of html[p].matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(d);
  }
});

test('solo la app puede enviar, y un envío rechazado no cambia nada', async () => {
  const cuerpo = JSON.stringify({ version: 1, actividades: [] });
  assert.equal((await fetch(BASE + '/api/publicar', { method: 'POST', body: cuerpo, headers: { 'content-type': 'application/json' } })).status, 401);
  assert.equal((await fetch(`${BASE}/api/afiche/${AFICHE}`, { method: 'PUT', body: 'x', headers: { 'content-type': 'image/jpeg' } })).status, 401);
  assert.equal((await enviar('POST', '/api/publicar', JSON.stringify({ version: 1, actividades: [{ ...ENVIO[0], notas: 'secreto' }] }))).status, 400);
  assert.equal((await enviar('PUT', `/api/afiche/${AFICHE}`, 'x'.repeat(200), 'image/jpeg')).status, 400);
  assert.equal((await enviar('PUT', '/api/afiche/otro.jpg', 'x'.repeat(200), 'image/jpeg')).status, 400);
  assert.match(await (await fetch(BASE + '/')).text(), /Paseo familiar/);
});

test('las páginas vivas se guardan cinco minutos, y los afiches para siempre', async () => {
  for (const p of ['/', '/actividades', '/actividades/1', '/transmisiones']) assert.match((await fetch(BASE + p)).headers.get('cache-control') ?? '', /s-maxage=300/, p);
  const r = await fetch(`${BASE}/afiches/${AFICHE}`);
  assert.equal(r.headers.get('content-type'), 'image/jpeg');
  assert.match(r.headers.get('cache-control') ?? '', /immutable/);
});

const dejar = (campos: Record<string, string>, origen = BASE) => fetch(BASE + '/recibir', { method: 'POST', body: new URLSearchParams(campos), headers: { origin: origen } });
const guardados = async () => {
  const d = path.join(almacen, 'local/correos');
  return Promise.all((await readdir(d).catch(() => [])).map((f) => readFile(path.join(d, f), 'utf8')));
};
const abrir = (d: string) => JSON.parse(privateDecrypt({ key: rsa.privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(d, 'base64')).toString());

test('el campo de correo está en el inicio y en Actividades, y explica para qué', () => {
  for (const p of ['/', '/actividades', '/recibir']) {
    assert.match(html[p], /<form[^>]*method="post"[^>]*action="\/recibir"|<form[^>]*action="\/recibir"[^>]*method="post"/, p);
    assert.match(html[p], /href="\/tu-correo"/, p);
  }
  assert.match(html['/nosotros'], /href="\/tu-correo"/);
  assert.match(html['/tu-correo'], /borr/);
});

test('un correo se guarda cifrado; la app lo recoge y lo borra', async () => {
  const r = await dejar({ correo: ' Ana@Ejemplo.cl ', sitio: '' }), texto = await r.text();
  assert.equal(r.status, 200);
  assert.match(texto, /Listo/);
  assert.match(r.headers.get('cache-control') ?? '', /no-store/);
  const igual = await (await dejar({ correo: 'ana@ejemplo.cl', sitio: '' })).text();
  const cuerpo = (t: string) => t.match(/<main[\s\S]*<\/main>/)?.[0];
  assert.equal(cuerpo(igual), cuerpo(texto), 'responde lo mismo si ya estaba');
  const enDisco = await guardados();
  assert.equal(enDisco.length, 2);
  assert.ok(!enDisco.some((d) => /ana@|ejemplo/i.test(d)));

  assert.equal((await fetch(BASE + '/api/correos/recoger', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } })).status, 401);
  const { correos } = await (await enviar('POST', '/api/correos/recoger', '{}')).json();
  assert.deepEqual(correos.map((c: { dato: string }) => abrir(c.dato).correo), ['ana@ejemplo.cl', 'ana@ejemplo.cl']);
  for (const malos of [['../actividades.json'], ['x'], 'no']) assert.equal((await enviar('POST', '/api/correos/borrar', JSON.stringify({ nombres: malos }))).status, 400);
  assert.equal((await guardados()).length, 2);
  const nombres = correos.map((c: { nombre: string }) => c.nombre);
  assert.deepEqual(await (await enviar('POST', '/api/correos/borrar', JSON.stringify({ nombres }))).json(), { borrados: 2 });
  assert.equal((await guardados()).length, 0);
  assert.deepEqual(await (await enviar('POST', '/api/correos/recoger', '{}')).json(), { correos: [] });
  assert.match(await (await fetch(BASE + '/')).text(), /Paseo familiar/);
});

test('la app pregunta si hay correos: responde que no, los entrega cuando hay, y deja de haber al borrarlos', async () => {
  const hay = async () => (await enviar('POST', '/api/correos/recoger', '{"si_hay": true}')).json();
  assert.deepEqual(await hay(), { correos: [], miro: false });
  await fetch(BASE + '/recibir', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: BASE }, body: 'correo=hay%40ejemplo.cl' });
  const { correos } = await hay();
  assert.equal(correos.length, 1);
  await enviar('POST', '/api/correos/borrar', JSON.stringify({ nombres: [correos[0].nombre] }));
  assert.deepEqual(await hay(), { correos: [], miro: false });
});

test('un correo mal escrito se puede corregir, y la trampa no guarda nada', async () => {
  const r = await dejar({ correo: 'ana@"><script>alert(1)</script>', sitio: '' }), t = await r.text();
  assert.equal(r.status, 400);
  assert.match(t, /Revisa el correo/);
  assert.match(t, /<input[^>]*value="ana@&#34;|<input[^>]*value="ana@&quot;/);
  const trampa = await dejar({ correo: 'robot@ejemplo.cl', sitio: 'http://spam' });
  assert.match(await trampa.text(), /Listo/);
  assert.equal((await dejar({ correo: 'otra@ejemplo.cl', sitio: '' }, 'https://malo.cl')).status, 403);
  assert.equal((await fetch(BASE + '/recibir', { method: 'POST', body: '{', headers: { 'content-type': 'application/json', origin: BASE } })).status, 400);
  assert.equal((await guardados()).length, 0);
});

test('se cuentan las visitas, menos donde alguien deja o confirma su correo', async () => {
  const cuenta = /<script[^>]*src="\/_vercel\/insights\/script\.js"/;
  for (const p of ['/', '/actividades', '/actividades/2', '/proyecto', '/transmisiones', '/nosotros', '/contacto']) assert.match(html[p], cuenta, p);
  assert.doesNotMatch(html['/recibir'], cuenta);
  assert.doesNotMatch(await (await dejar({ correo: 'robot@ejemplo.cl', sitio: 'http://spam' })).text(), cuenta);
  assert.doesNotMatch(await (await fetch(BASE + '/no-existe')).text(), cuenta);
});

test('el programa especial del culto se ve en la semana, en la lista y en su página, y se comparte', () => {
  const texto = 'Bautismo &lt;b&gt;de primicias&lt;/b&gt;', sabado = fechaUTC(enSantiago(new Date()).fecha).getUTCDay() === 6;
  for (const p of [...(sabado ? [] : ['/']), mes(DIA_CULTO), ANIO, '/actividades/8']) {
    assert.ok(html[p].includes(texto) && html[p].includes('Santa Cena'), p);
    assert.ok(!html[p].replace(/"[^"]*"/g, '').includes('<b>de primicias</b>'), p); // entre comillas, en los datos para compartir, no es HTML
  }
  if (!sabado) assert.match(html['/'], /Este sábado:/);
  assert.match(html['/actividades/8'], /wa\.me\/\?text=[^"]*Santa%20Cena/);
});

test('una reprogramada avisa en el día anterior y en su página, y al compartirla', () => {
  assert.match(html[mes(3)], /Se reprogramó: ahora es el [a-záé]+ \d+ de [a-z]+, 19:00\./);
  assert.match(html[mes(30)], /Nueva fecha: antes era el [a-záé]+ \d+ de [a-z]+, 18:00\./);
  assert.match(html['/actividades/9'], /Nueva fecha: antes era el /);
  assert.match(html['/actividades/9'], /wa\.me\/\?text=Nueva%20fecha%3A%20Concierto/);
  assert.match(html['/actividades/2'], /Esta actividad se canceló/);
});

const enlazar = (clave: string) => `${clave}.${sign(null, Buffer.from(`porvenir-enlace\n${clave}`), privateKey).toString('base64url')}`;
const vaciar = async () => {
  const { correos } = await (await enviar('POST', '/api/correos/recoger', '{}')).json();
  await enviar('POST', '/api/correos/borrar', JSON.stringify({ nombres: correos.map((c: { nombre: string }) => c.nombre) }));
  return correos.map((c: { dato: string }) => abrir(c.dato));
};

test('confirmar: abrir el enlace no hace nada, el botón sí', async () => {
  const clave = '1'.repeat(32), url = `${BASE}/mi-correo/${enlazar(clave)}`, r = await fetch(url), t = await r.text();
  assert.equal(r.status, 200);
  assert.match(t, /Todos los correos[\s\S]*Solo uno al mes[\s\S]*Confirmar mi correo/);
  assert.match(t, /noindex/);
  assert.doesNotMatch(t, /insights/, 'el enlace es personal: no se cuenta');
  assert.match(r.headers.get('cache-control') ?? '', /no-store/);
  assert.match(await (await fetch(url + '?baja')).text(), /No recibir más correos/);
  assert.equal((await guardados()).length, 0);
  const elegir = (quiere: string, origin = BASE) => fetch(url, { method: 'POST', body: new URLSearchParams({ quiere }), headers: { origin } });
  assert.match(await (await elegir('mes')).text(), /tu correo quedó confirmado[\s\S]*un correo al mes/);
  assert.match(await (await elegir('baja')).text(), /no recibirás más correos/);
  assert.equal((await elegir('todo')).status, 400);
  assert.equal((await elegir('semana', 'https://malo.cl')).status, 403);
  const van = await vaciar();
  assert.deepEqual(van.map((x: { clave: string; quiere: string }) => [x.clave, x.quiere]).sort(), [[clave, 'baja'], [clave, 'mes']]);
  assert.ok(van.every((x: { en: string }) => /Z$/.test(x.en)));
});

test('la baja de un clic llega sin decir desde dónde', async () => {
  const clave = '2'.repeat(32), url = `${BASE}/api/baja/${enlazar(clave)}`;
  const ver = await fetch(url, { redirect: 'manual' });
  assert.equal(ver.status, 303);
  assert.equal(ver.headers.get('location'), `/mi-correo/${enlazar(clave)}?baja`);
  assert.equal((await guardados()).length, 0);
  const r = await fetch(url, { method: 'POST', body: new URLSearchParams({ 'List-Unsubscribe': 'One-Click' }) });
  assert.equal(r.status, 200);
  assert.deepEqual((await vaciar()).map((x: { quiere: string }) => x.quiere), ['baja']);
});

test('un enlace inventado no guarda nada, y uno repetido tiene tope', async () => {
  const falso = '3'.repeat(32) + '.' + 'A'.repeat(86), r = await fetch(`${BASE}/mi-correo/${falso}`);
  assert.equal(r.status, 404);
  assert.match(await r.text(), /Este enlace no sirve/);
  assert.equal((await fetch(`${BASE}/mi-correo/${falso}`, { method: 'POST', body: new URLSearchParams({ quiere: 'semana' }), headers: { origin: BASE } })).status, 404);
  assert.equal((await fetch(`${BASE}/api/baja/${falso}`, { method: 'POST' })).status, 404);
  assert.equal((await guardados()).length, 0);
  const estados = [];
  for (let i = 0; i < 6; i++) estados.push((await fetch(`${BASE}/api/baja/${enlazar('4'.repeat(32))}`, { method: 'POST' })).status);
  assert.deepEqual(estados, [200, 200, 200, 200, 200, 503]);
  await vaciar();
});
