"""Dibuja las olas de la web: siete olas cruzadas por siete días. La semana va de la noche a la luz,
y el séptimo, el sábado, se ilumina. Sin contornos ni textura: no debe parecer un vitral.

Uso: python scripts/olas.py   (necesita shapely). Vuelve a escribir los .svg; siempre da el mismo dibujo.
"""
import math
from shapely.geometry import Polygon

# De la ola de arriba a la de abajo. Los días del medio se mezclan entre NOCHE y ALBA.
NOCHE = ['#2438E6', '#1C34CC', '#1A24B8', '#141C8F', '#121872', '#10154F', '#4A3490']
ALBA = ['#58BDFF', '#2F9DF5', '#1F7BEA', '#1C5CE0', '#2438E6', '#1A24B8', '#7D58BA']
SABADO = ['#58BDFF', '#8CD0FF', '#EEF8FF', '#D8EFFF', '#8CD0FF', '#58BDFF', '#A98BDC']
LUZ = '#F8E71C'  # el único amarillo: el filo con que empieza el sábado


def a_oklab(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = (x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)
    l, m, s = ((.4122214708 * r + .5363325363 * g + .0514459929 * b) ** (1 / 3), (.2119034982 * r + .6806995451 * g + .1073969566 * b) ** (1 / 3),
               (.0883024619 * r + .2817188376 * g + .6299787005 * b) ** (1 / 3))
    return (.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s,
            .0259040371 * l + .7827717662 * m - .808675766 * s)


def a_hex(o):
    L, a, b = o
    l, m, s = (L + .3963377774 * a + .2158037573 * b) ** 3, (L - .1055613458 * a - .0638541728 * b) ** 3, (L - .0894841775 * a - 1.291485548 * b) ** 3
    c = (4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s)
    c = [max(0, min(1, x)) for x in c]
    return '#' + ''.join(f'{round(255 * (12.92 * x if x <= .0031308 else 1.055 * x ** (1 / 2.4) - .055)):02x}' for x in c)


def mezcla(a, b, t):
    """Mezcla pareja a la vista: a medio camino no se ensucia."""
    return a_hex([x * (1 - t) + y * t for x, y in zip(a_oklab(a), a_oklab(b))])


def suave(p):
    """Curva que pasa por los puntos (Catmull-Rom)."""
    q = [(2 * p[0][0] - p[1][0], p[0][1])] + p + [(2 * p[-1][0] - p[-2][0], p[-1][1])]

    def f(x):
        i = next((i for i in range(1, len(q) - 2) if x <= q[i + 1][0]), len(q) - 3)
        t = (x - q[i][0]) / (q[i + 1][0] - q[i][0])
        a, b, c, d = (q[i + j][1] for j in (-1, 0, 1, 2))
        return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
    return f


def olas(archivo, w, h, borde, cuales=range(7), amp=18, abre=(120, 74), luz=5, base=.93):
    """cuales: qué olas de la paleta se usan. abre: cuánto se inclinan el primer día y el último."""
    cuales = list(cuales)
    n, cima = len(cuales), suave(borde)
    xs, vs = [-40 + j * (w + 80) / 120 for j in range(121)], [-30, h + 30]

    def y(i, x):
        onda = sum(math.sin(i * a + x / w * b * math.pi + c) * k for a, b, c, k in ((1.7, 3.1, .4, .7), (2.9, 5.3, 1.1, .3)))
        return cima(x) + (h * base - cima(x)) * (i / n) ** .92 + (onda * amp if i else 0)

    def filo(k, v):
        return w * k / 7 + (abre[0] + (abre[1] - abre[0]) * k / 7) * (v / h - .55)

    def camino(g):
        return 'M' + 'L'.join(f'{a:.1f} {b:.1f}' for a, b in list(g.simplify(.2).exterior.coords)[:-1]) + 'Z'
    dias = []
    for k in range(7):
        izq = [(filo(k, v) if k else -400, v) for v in vs]
        der = [(filo(k + 1, v) if k < 6 else w + 400, v) for v in vs]
        dia, trozos = Polygon(izq + der[::-1]), []
        for i, c in enumerate(cuales):
            abajo = [(x, y(i + 1, x)) for x in xs] if i < n - 1 else [(xs[0], h + 40), (xs[-1], h + 40)]
            g = Polygon([(x, y(i, x)) for x in xs] + abajo[::-1]).buffer(0).intersection(dia)
            color = SABADO[c] if k == 6 else mezcla(NOCHE[c], ALBA[c], min(1, max(0, (k / 5) ** .9 + (.06 if (k + i) % 2 else -.04))))
            # El borde de su mismo color tapa la rendija entre dos trozos.
            trozos += [f'<path fill="{color}" stroke="{color}" d="{camino(q)}"/>' for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 2]
        if k == 6:
            vv = [-30 + j * (h + 60) / 12 for j in range(13)]
            g = Polygon([(filo(6, v) - luz * max(0, min(1, .25 + v / h)), v) for v in vv] + [(filo(6, v), v) for v in vv][::-1])
            g = g.intersection(Polygon([(x, cima(x)) for x in xs] + [(w + 40, h + 40), (-40, h + 40)]).buffer(0))
            trozos.append(f'<path fill="{LUZ}" stroke="none" d="{camino(g)}"/>')
        dias.append(f'<g data-dia="{k + 1}">{"".join(trozos)}</g>')
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="none" stroke-width=".8" aria-hidden="true">{"".join(dias)}</svg>'
    open(archivo, 'w', encoding='utf8', newline='\n').write(svg)
    print(archivo, len(svg) // 1024, 'KB')


# Son franjas bajas a propósito: las olas son un detalle, no la escena.
if __name__ == '__main__':
    # Inicio: por debajo del texto y del recuadro con la semana. En el celular, los siete días caben bajo el recuadro.
    olas('src/assets/olas.svg', 1440, 300, [(-20, 150), (240, 112), (520, 150), (800, 92), (1120, 40), (1300, 30), (1470, 60)])
    olas('src/assets/olas-celular.svg', 390, 200, [(-10, 96), (70, 84), (150, 96), (240, 70), (320, 50), (400, 56)], amp=7, abre=(46, 28), luz=3)
    # Páginas interiores y pie.
    olas('public/olas-pagina.svg', 1440, 96, [(-20, 62), (260, 40), (600, 66), (960, 30), (1240, 16), (1470, 34)], (0, 1, 3, 5), 6, (60, 40), 4, 1)
    olas('public/olas-pie.svg', 1440, 64, [(-20, 20), (260, 34), (620, 14), (1000, 36), (1470, 12)], (0, 2, 4), 5, (44, 30), 4, 1)
