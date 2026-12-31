import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { transmisiones } from '../src/lib/video.ts';

const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; });
const responder = (f: (url: string) => Response) => { globalThis.fetch = (async (u: any) => f(String(u))) as typeof fetch; };
const entrada = (id: string, titulo: string) => `<entry><yt:videoId>${id}</yt:videoId><title>${titulo}</title></entry>`;
const LISTA = '<feed><title>Live streams</title>' + [
  entrada('8gTEu9por6s', 'Miércoles de Oración presencial  | 30/12/2026'), entrada('PGlWpt6krjY', 'Culto JA - 26-12-2026'),
  entrada('5NnlDmD4I-0', 'Canto &amp; &quot;palabra&quot;'), entrada('Kk4D_TqR0mA', 'Cuatro'), entrada('Kf4E5hl8bIw', 'Cinco'), entrada('4vosY2C40Ag', 'Seis'),
].join('') + '</feed>';

test('si YouTube falla o responde otra cosa, la página abre sin lista', async () => {
  responder(() => new Response('no', { status: 500 }));
  assert.deepEqual(await transmisiones(), []);
  responder(() => new Response('<entry><yt:videoId>"><script></yt:videoId><title>x</title></entry>'));
  assert.deepEqual(await transmisiones(), []);
  responder(() => { throw new Error('sin red'); });
  assert.deepEqual(await transmisiones(), []);
});

test('trae las cinco últimas, con el nombre limpio y la fecha aparte', async () => {
  responder((u) => new Response(u.includes('feeds') ? LISTA : null));
  const v = await transmisiones();
  assert.deepEqual(v.map((x) => x.id), ['8gTEu9por6s', 'PGlWpt6krjY', '5NnlDmD4I-0', 'Kk4D_TqR0mA', 'Kf4E5hl8bIw']);
  assert.deepEqual([v[0].titulo, v[0].fecha], ['Miércoles de Oración presencial', '30 de diciembre']);
  assert.deepEqual([v[1].titulo, v[1].fecha], ['Culto JA', '26 de diciembre']);
  assert.deepEqual([v[2].titulo, v[2].fecha], ['Canto & "palabra"', '']);
  assert.equal(v[0].imagen, 'https://i.ytimg.com/vi/8gTEu9por6s/maxresdefault.jpg');
  assert.equal(v[1].imagen, 'https://i.ytimg.com/vi/PGlWpt6krjY/hqdefault.jpg');
});

test('si no hay imagen grande, usa la que siempre existe', async () => {
  responder((u) => (u.includes('feeds') ? new Response(LISTA) : new Response(null, { status: 404 })));
  assert.equal((await transmisiones())[0].imagen, 'https://i.ytimg.com/vi/8gTEu9por6s/hqdefault.jpg');
});

test('si después falla, sigue mostrando las últimas que leyó', async () => {
  responder(() => { throw new Error('sin red'); });
  assert.equal((await transmisiones()).length, 5);
});
