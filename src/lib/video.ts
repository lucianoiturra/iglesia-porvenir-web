export interface Transmision { id: string; titulo: string; fecha: string; imagen: string }

// Solo las transmisiones del canal, de la más nueva a la más antigua. En las pruebas, una lista inventada.
const lista = () => (!process.env.VERCEL && process.env.PORVENIR_CANAL_LOCAL) || 'https://www.youtube.com/feeds/videos.xml?playlist_id=UULVVohdxDj7SY23bGss_qLS0w';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const SIGNOS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };

/** "Culto JA - 26-12-2026" queda como nombre y fecha aparte. */
function separar(escrito: string) {
  const texto = escrito.replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, s) => SIGNOS[s]).replace(/\s+/g, ' ').trim();
  const f = texto.match(/^(.+?)[\s|–-]*\b(\d{1,2})[/-](\d{1,2})[/-]\d{4}$/), mes = f && MESES[+f[3] - 1];
  return mes ? { titulo: f[1], fecha: `${+f[2]} de ${mes}` } : { titulo: texto, fecha: '' };
}

let ultimas: Transmision[] = [];

/** Las cinco últimas transmisiones. Si YouTube no responde a tiempo, las últimas que se leyeron. */
export async function transmisiones(): Promise<Transmision[]> {
  const signal = AbortSignal.timeout(1500);
  try {
    const r = await fetch(lista(), { signal });
    if (!r.ok) return ultimas;
    const imagen = (id: string, tamano: string) => `https://i.ytimg.com/vi/${id}/${tamano}.jpg`;
    const nuevas = [...(await r.text()).matchAll(/<entry>[\s\S]*?<yt:videoId>([\w-]{11})<\/yt:videoId>[\s\S]*?<title>([^<]+)<\/title>/g)]
      .slice(0, 5).map(([, id, titulo]) => ({ id, ...separar(titulo), imagen: imagen(id, 'hqdefault') }));
    if (!nuevas.length) return ultimas;
    const grande = await fetch(imagen(nuevas[0].id, 'maxresdefault'), { method: 'HEAD', signal }).catch(() => null);
    if (grande?.ok) nuevas[0].imagen = imagen(nuevas[0].id, 'maxresdefault');
    return (ultimas = nuevas);
  } catch {
    return ultimas;
  }
}
