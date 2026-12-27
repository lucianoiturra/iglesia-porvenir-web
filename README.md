# Web de la Iglesia Adventista Porvenir

> Horarios, transmisiones y Proyecto Nuevas Generaciones de la Iglesia Adventista del Séptimo Día Porvenir, Santiago de Chile.

---

## Qué hace

El inicio muestra la semana de la iglesia, con el sábado destacado. La página `/proyecto` reúne el proyecto de renovación de una bodega abandonada en 7 salas dedicadas para personas de 0 a 25 años. Incluye visualización de renders arquitectónicos, planos interactivos por planta, galería filtrable con lightbox, desglose de presupuesto y pasos para donar. Integra también transmisiones en vivo vía YouTube.

Meta de recaudación: **CLP 49.365.960** · Recaudado a la fecha: CLP 12.000.000 (24 %)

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

Sitio hecho con Astro. El inicio se arma al pedirlo y se guarda cinco minutos, para que la semana esté al día; las demás páginas se generan al publicar. Las actividades llegan firmadas desde la app del equipo (`/api/publicar`) y se guardan en Vercel Blob; la llave pública va en `PORVENIR_LLAVE_PUBLICA`. Quien deja su correo en `/recibir` queda cifrado en el mismo almacén con `PORVENIR_LLAVE_CORREOS` (también pública) hasta que la app lo recoge; sin esa llave, el campo no aparece. En el computador, `PORVENIR_ALMACEN_LOCAL` usa una carpeta en su lugar. Los horarios fijos salen de `src/data/horarios.ts`. Pruebas: `npm test`. Los componentes React interactivos se hidratan en el cliente con `client:load`.

```
Usuario → Astro page (SSR/SSG)
             └── React components (client:load)
                  ├── RoomCards     → modales de sala
                  ├── FloorPlan     → planos SVG interactivos
                  └── ImageGallery  → galería con lightbox
```

Los datos del proyecto (salas, presupuesto, banco) están centralizados en `src/data/salas.ts`.

---

## Uso

### Desarrollo

```bash
npm run dev
```

### Actualizar datos del proyecto

Editar `src/data/salas.ts`:
- `SALAS` — array con las 7 salas (nombre, capacidad, área, piso, color, descripción)
- `PROYECTO` — meta, monto recaudado y desglose de costos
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
| `/transmisiones` | `transmisiones.astro` | Canal de YouTube con grilla de videos recientes |

---

## Estructura de Carpetas y Archivos

```text
/
├── public/
│   ├── favicon.svg             # Favicon del sitio web (logo negro)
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
│   │   │   ├── HeroSection.astro
│   │   │   ├── HistoriaSection.astro
│   │   │   └── PresupuestoSection.astro
│   │   ├── FloorPlan.tsx       # Planos SVG interactivos (React)
│   │   ├── Footer.astro        # Pie de página global
│   │   ├── ImageGallery.tsx    # Galería con filtros y Lightbox (React)
│   │   ├── Nav.astro           # Barra de navegación principal
│   │   ├── RoomCards.tsx       # Tarjetas de salas y modal (React)
│   │   └── YouTubeEmbed.astro  # Componente para embeber streams
│   │
│   ├── data/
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
- El color institucional primario es `#003366` (azul marino).
- La meta de donación y el monto recaudado se actualizan manualmente en `PROYECTO` dentro de `salas.ts`.
- Los datos bancarios actuales: BCI · Cta 35418532 · RUT 65.002.737-K · Iglesia de Porvenir.
