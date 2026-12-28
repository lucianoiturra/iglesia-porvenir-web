"""Dibuja los vitrales de la web a partir de los del templo: olas azules y un rayo de luz angosto.
El borde sigue la forma de una ola (silueta), para que el vidrio abrace el texto sin taparlo.

Uso: python scripts/vitral.py   (necesita shapely). Vuelve a escribir los .svg; siempre da el mismo dibujo.
"""
import math, random
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import split, unary_union

TINTA = '#070a2a'
# El rayo es casi todo celeste y blanco: el amarillo va en una sola hilera angosta.
LUZ = ['#f8e71c', '#fff6a8', '#ffee5a']
CLARO = ['#d8efff', '#b9e2ff', '#eef8ff', '#9ed6ff']
# De arriba abajo: cielo, cobalto, noche y la tierra morada de la base.
TONOS = [(0.00, ['#58bdff', '#2f9df5', '#79cbff', '#1f86ee']), (0.20, ['#1f7bea', '#2a93f3', '#1a5fe0']),
         (0.38, ['#1c49dc', '#2438e6', '#1b6be0', '#1930c4']), (0.58, ['#1a24b8', '#141c8f', '#2233dd', '#10176f']),
         (0.76, ['#10154f', '#1b1f63', '#0e1240', '#2a2a6e']), (0.91, ['#6b46a8', '#5a3b96', '#7d58ba'])]


def ondas(w, h, n, amp, rnd):
    """Líneas de nube de lado a lado."""
    lineas = []
    for i in range(1, n):
        y0, f1, f2 = h * i / n, rnd.uniform(0, 6.3), rnd.uniform(0, 6.3)
        k1, k2 = rnd.uniform(1.0, 1.7) * max(1, w / 620), rnd.uniform(2.2, 3.4) * max(1, w / 620)
        pts = [(x, y0 + amp * (math.sin(f1 + k1 * math.pi * x / w) * .75 + abs(math.sin(f2 + k2 * math.pi * x / w)) * .6)) for x in [-20 + (w + 40) * j / 90 for j in range(91)]]
        lineas.append(LineString(pts))
    return lineas


def cortar(piezas, linea):
    salida = []
    for p in piezas:
        salida += [g for g in split(p, linea).geoms if g.area > 1] if p.intersects(linea) else [p]
    return salida


def camino(p):
    pts = list(p.simplify(.3).exterior.coords)[:-1]
    return 'M' + 'L'.join(f'{x:.0f} {y:.0f}' for x, y in pts) + 'Z'


def suave(puntos):
    """Curva que pasa por los puntos (Catmull-Rom)."""
    q = [puntos[0]] + puntos + [puntos[-1]]
    out = []
    for a, b, c, d in zip(q, q[1:], q[2:], q[3:]):
        for i in range(14):
            t = i / 14
            out.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    return out + [puntos[-1]]


def vitral(archivo, w, h, rayo, filas, cortes, circulo, semilla, grosor, borde=None, cierre=None, ajuste='xMaxYMax'):
    rnd = random.Random(semilla)
    marco = box(-12, -12, w + 12, h + 12)  # sobra un poco: el plomo del borde queda fuera
    silueta = Polygon(suave(borde) + cierre).buffer(0) if borde else marco
    (ax, ay), (bx, by), (cx, cy), (dx, dy) = rayo  # arranque izq. y der.; llegada der. e izq.
    haz = Polygon(rayo).intersection(marco)
    luna = Point(circulo[0], circulo[1]).buffer(circulo[2], 24).difference(haz) if circulo else None
    fondo = [marco]
    for l in ondas(w, h, filas, h / filas * .62, rnd):
        fondo = cortar(fondo, l)
    # Cada franja de nube se parte con cortes oblicuos propios.
    piezas = []
    for p in fondo:
        x0, y0, x1, y1 = p.bounds
        trozos, n = [p], max(1, round(cortes * p.area / (w * h / filas)))
        for i in range(n):
            x = x0 + (x1 - x0) * (i + rnd.uniform(.35, .65) + .5) / (n + 1)
            t = rnd.uniform(-.45, .45) * min(y1 - y0, h / filas * 1.3)
            trozos = cortar(trozos, LineString([(x - t, y0 - 5), (x + rnd.uniform(-8, 8), (y0 + y1) / 2), (x + t, y1 + 5)]))
        piezas += trozos
    piezas = [g for p in piezas for q in [p.intersection(silueta)] for g in (q.geoms if hasattr(q, 'geoms') else [q]) if g.geom_type == 'Polygon']
    fuera = unary_union([haz] + ([luna] if luna else []))
    limpias = []
    for p in piezas:
        d = p.difference(fuera)
        limpias += [g for g in (d.geoms if hasattr(d, 'geoms') else [d]) if g.geom_type == 'Polygon' and g.area > min(w * h * .0006, 130)]
    # El rayo: dos hileras de piezas alternadas, como en el templo.
    def en(t, u):
        ix, iy = ax + (dx - ax) * t, ay + (dy - ay) * t
        ex, ey = bx + (cx - bx) * t, by + (cy - by) * t
        return ix + (ex - ix) * u, iy + (ey - iy) * u
    largo = math.hypot(dx - ax, dy - ay)
    n = max(5, round(largo / (w * h) ** .5 * 6))
    luces = []
    for lado, (u0, u1) in enumerate([(0, .4), (.4, 1)]):
        cortes_t = [0] + [(i + (.5 if lado else 0)) / n for i in range(1, n)] + [1]
        for t0, t1 in zip(cortes_t, cortes_t[1:]):
            q = Polygon([en(t0, u0), en(t0, u1), en(t1, u1), en(t1, u0)]).intersection(silueta)
            if q.geom_type == 'Polygon' and q.area > 4:
                luces.append((q, t0, LUZ if lado == 0 else CLARO))
    out = []
    for p in sorted(limpias, key=lambda g: g.centroid.y):
        y = max(0, p.centroid.y / h)
        tonos = [t for lim, t in TONOS if y >= lim][-1]
        cerca = p.distance(haz) / max(w, h)
        d = .55 + p.centroid.y / h * .9 + cerca * 1.6
        out.append(f'<path fill="{rnd.choice(tonos)}" style="--d:{d:.2f}s" d="{camino(p)}"/>')
    if luna:
        for g in (luna.geoms if hasattr(luna, 'geoms') else [luna]):
            out.append(f'<path fill="#2136ff" style="--d:1.5s" d="{camino(g)}"/>')
    for q, t, tonos in luces:
        out.append(f'<path fill="{rnd.choice(tonos)}" style="--d:{.35 + t * .8:.2f}s" d="{camino(q)}"/>')
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="{ajuste} slice" aria-hidden="true">'
           f'<filter id="veta" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".006 .035" numOctaves="3" seed="4"/>'
           f'<feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.9 0 0 0 -.78"/></filter>'
           f'<clipPath id="forma"><path d="{camino(silueta)}"/></clipPath><path d="{camino(silueta)}" fill="{TINTA}" stroke="{TINTA}" stroke-width="{grosor * 1.6:.1f}"/>'
           f'<g stroke="{TINTA}" stroke-width="{grosor}" stroke-linejoin="round">{"".join(out)}</g>'
           f'<rect width="{w}" height="{h}" clip-path="url(#forma)" filter="url(#veta)" opacity=".3"/></svg>')
    open(archivo, 'w', encoding='utf8', newline='\n').write(svg)
    print(archivo, len(out), 'piezas', len(svg) // 1024, 'KB')


# Son franjas bajas a propósito: el vitral es un detalle, no la escena.
# Inicio: pasa por debajo del texto y del recuadro con la semana.
vitral('src/assets/vitral.svg', 1440, 300, [(660, -40), (700, -40), (905, 330), (835, 330)], 5, 7, None, 21, 2.2,
       [(-20, 150), (240, 112), (520, 150), (800, 92), (1120, 40), (1300, 30), (1470, 60)], [(1470, 320), (-20, 320)])
# Páginas interiores.
vitral('public/vitral-pagina.svg', 1440, 96, [(1120, -40), (1144, -40), (1262, 120), (1222, 120)], 3, 8, None, 33, 2,
       [(-20, 62), (260, 40), (600, 66), (960, 30), (1240, 16), (1470, 34)], [(1470, 116), (-20, 116)])
# Pie.
vitral('public/vitral-pie.svg', 1440, 64, [(300, -40), (318, -40), (396, 90), (366, 90)], 2, 9, None, 12, 2,
       [(-20, 20), (260, 34), (620, 14), (1000, 36), (1470, 12)], [(1470, 84), (-20, 84)])
