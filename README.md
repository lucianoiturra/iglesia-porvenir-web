# Web de la Iglesia Adventista Porvenir

> Horarios, transmisiones y Proyecto Nuevas Generaciones de la Iglesia Adventista del Séptimo Día Porvenir, Santiago de Chile.

---

## Qué hace

El inicio muestra la semana de la iglesia, con el sábado destacado. La página `/proyecto` reúne el proyecto de renovación de una bodega abandonada en 7 salas dedicadas para personas de 0 a 25 años. Incluye visualización de renders arquitectónicos, planos interactivos por planta, galería filtrable con lightbox, desglose de presupuesto y pasos para donar. Integra también transmisiones en vivo vía YouTube.

Meta de recaudación: **CLP 49.365.960** · Recaudado a la fecha: CLP 31.500.000 (64 %)

---

## Instalación / Requisitos

- Node.js 24
- npm

```bash
npm install
npm run dev     # desarrollo en localhost:4321
npm run build   # build de producción en /dist
npm run preview # previsualizar el build
```
## Cómo funciona

Sitio hecho con Astro. El inicio se arma al pedirlo y se guarda cinco minutos, o hasta que la app envía un cambio, para que la semana esté al día; las demás páginas se generan al publicar. Las actividades llegan firmadas desde la app del equipo (`/api/publicar`) y se guardan en Vercel Blob; la llave pública va en `PORVENIR_LLAVE_PUBLICA`. Quien deja su correo en `/recibir` queda cifrado en el mismo almacén con `PORVENIR_LLAVE_CORREOS` (también pública) hasta que la app lo recoge; sin esa llave, el campo no aparece. Con `PORVENIR_APP` (la dirección de la app) la web además le avisa al momento, para que el mensaje llegue enseguida. Por si ese aviso falla, la app pregunta cada cinco minutos si hay algo nuevo (una marca en la memoria de Vercel, que no gasta el almacén). En el computador, `PORVENIR_ALMACEN_LOCAL` usa una carpeta en su lugar. Las visitas se cuentan con Vercel Web Analytics, sin cookies, salvo en las páginas con `buscable={false}` (las que llevan un correo o un enlace personal). Los horarios fijos salen de `src/data/horarios.ts`. Pruebas: `npm test`. Los componentes React interactivos se hidratan en el cliente con `client:load`.

```
Usuario → Astro page (SSR/SSG)
             └── React components (client:load)
                  ├── RoomCards     → modales de sala
                  ├── FloorPlan     → planos SVG interactivos
                  ├── ImageGallery  → cuatro imágenes, y las 16 con filtros y lightbox al pedirlas
                  └── Comparador    → la sala de hoy y la del proyecto, con una línea que se mueve
```

`Comparador` está adaptado de «Compare Slider», de Dice UI (licencia MIT), y los botones para copiar cada dato del banco siguen la idea de «Copy Button»; ambos se encontraron en [21st.dev](https://21st.dev).

Los datos del proyecto (salas, presupuesto, banco) están centralizados en `src/data/salas.ts`.

---

## Uso

### Desarrollo

```bash
npm run dev
```

### Actualizar datos del proyecto

Editar `src/data/salas.ts`:
- `SALAS` — array con las 7 salas (nombre, capacidad, área, piso, descripción)
- `PROYECTO` — meta, monto recaudado y desglose de costos (una prueba revisa que los costos sumen la meta)
- `BANCO` — datos bancarios para donaciones

### Agregar imágenes

Colocar en `public/images/renders/`. Los nombres de archivo se referencian en `salas.ts` y en las páginas de galería.

---

## Páginas

| Ruta | Archivo | Contenido |
|------|---------|-----------|
| `/` | `index.astro` | La semana de la iglesia, transmisiones y acceso al proyecto |
| `/proyecto` | `proyecto.astro` | Proyecto Nuevas Generaciones: salas, planos, galería, presupuesto y donación (`/galeria` lleva aquí) |
| `/nosotros` | `nosotros.astro` | Historia, misión, valores y horarios de la iglesia |
| `/contacto` | `contacto.astro` | Datos de contacto, redes sociales y botón de donación |
| `/transmisiones` | `transmisiones.astro` | La última transmisión y las cuatro anteriores |

---

## Estructura de Carpetas y Archivos

```text
/
├── public/
│   ├── icono.png               # Ícono de la pestaña: el logo sobre las olas
│   ├── favicon.svg             # Logo negro del menú
│   ├── olas-pagina.svg, olas-pie.svg  # Olas de las portadas y del pie
│   ├── logo-blanco.svg         # Logo usado en la barra de navegación (header)
│   └── images/
│       ├── renders/            # Imágenes 3D del proyecto arquitectónico final
│       └── salas_actuales/     # Fotos reales de la situación actual, separadas por:
│           ├── 01-bebes-y-principiantes/
│           ├── 02-infante/
│           ├── 03-primarios/
│           ├── 04-intermediarios/
│           ├── 05-gteen/
│           └── 06-jovenes/
│
├── src/
│   ├── components/             # Componentes de UI reusables
│   │   ├── sections/           # Secciones modulares de la página principal
│   │   │   ├── DonarSection.astro
│   │   │   ├── PresupuestoSection.astro
│   │   │   ├── ProximasSection.astro
│   │   │   └── SemanaSection.astro  # La portada del inicio
│   │   ├── Avance.astro        # Lo recaudado, en veinte piezas
│   │   ├── CampoCorreo.astro
│   │   ├── Encabezado.astro    # Portada de las páginas interiores
│   │   ├── FilaActividad.astro
│   │   ├── FloorPlan.tsx       # Planos SVG interactivos (React)
│   │   ├── Footer.astro        # Pie de página global
│   │   ├── ImageGallery.tsx    # Galería con filtros y Lightbox (React)
│   │   ├── Nav.astro           # Barra de navegación principal
│   │   ├── Orilla.astro        # Orilla ondulada con que empieza una sección
│   │   ├── VideoAlTocar.astro  # YouTube se carga recién al tocarlo
│   │   ├── RoomCards.tsx       # Tarjetas de salas y modal (React)
│   │   └── YouTubeEmbed.astro  # Componente para embeber streams
│   │
│   ├── data/
│   │   ├── iglesia.ts          # Mapa y redes sociales
│   │   └── salas.ts            # Datos centralizados: salas, presupuesto y banco
│   │
│   ├── layouts/
│   │   └── Layout.astro        # Layout principal (SEO, estructura HTML base)
│   │
│   ├── pages/                  # Rutas de Astro (Páginas del sitio)
│   │   ├── contacto.astro
│   │   ├── index.astro         # Inicio, con la semana
│   │   ├── nosotros.astro      # Página corporativa e historia
│   │   ├── proyecto.astro      # Proyecto Nuevas Generaciones
│   │   └── transmisiones.astro # Visualización de streams de YouTube
│   │
│   └── styles/
│       └── global.css          # Estilos globales y utilidades de diseño
```

---

## Stack

| Tecnología | Versión | Uso |
|------------|---------|-----|
| Astro | 7.5 | Framework principal, con `@astrojs/vercel` |
| React | 19.2.5 | Componentes interactivos |
| Tailwind CSS | 4.2.0 | Sistema de diseño |
| TypeScript | — | Tipado de datos |
| yet-another-react-lightbox | 3.31.0 | Galería con zoom |
| lucide-react | 1.14.0 | Iconos |

---

## Notas

- El diseño usa la fuente **Prompt** (Google Fonts) con fallback a Calibri.
- El diseño son siete olas cruzadas por siete días: la semana va de la noche a la luz y el séptimo, el sábado, se ilumina. Los colores vienen de los vitrales del templo, pero no debe parecer un vitral: sin contornos negros, pedazos irregulares ni textura de vidrio. Las olas van solo en las portadas y sobre el pie, con la información como protagonista. En el inicio, los días se encienden de a uno cuando las olas están a la vista; el celular tiene su propio dibujo, para que quepan los siete.
- Para que no sea todo recto: orillas onduladas entre secciones (`Orilla.astro`), esquinas de 12 px (`--radio`) y una veta apenas visible en los bloques azules (`.veta`). Nada más que eso. La portada no lleva fotos. El amarillo solo va en el filo con que empieza el sábado y en una pieza de la barra de avance, nunca en fondos ni botones.
- Las páginas interiores comparten un eje (`.eje`): el título a la izquierda y la información a la derecha, en la misma línea. En el inicio cada sección tiene su propio orden, para no dejar columnas vacías.
- Los colores están en `src/styles/global.css` (`@theme`): azul `#10154F` (botones y bloques; el azul vivo queda solo en las olas), amarillo `#F8E71C`, noche `#080B30`, papel `#F3F5FC`.
- Las cuatro olas se dibujan con `python scripts/olas.py` (necesita `shapely`); no se editan a mano.
- La meta de donación y el monto recaudado se actualizan manualmente en `PROYECTO` dentro de `salas.ts`.
- Los datos bancarios actuales: BCI · Cta 35418532 · RUT 65.002.737-K · Iglesia de Porvenir.
