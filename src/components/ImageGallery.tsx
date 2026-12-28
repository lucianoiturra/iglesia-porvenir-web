import { useEffect, useRef, useState } from 'react';
import Lightbox from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import Captions from 'yet-another-react-lightbox/plugins/captions';
import 'yet-another-react-lightbox/plugins/captions.css';

interface GalleryImage {
  src: string;
  full: string;
  alt: string;
  caption: string;
  category: string;
}

const images: GalleryImage[] = [
  // Exterior
  { src: '/images/renders/thumbs/magnific__enhance__17105.webp', full: '/images/renders/full/magnific__enhance__17105.webp', alt: 'Corredor de acceso principal', caption: 'Corredor de acceso principal', category: 'Exterior' },

  // Salas
  { src: '/images/renders/thumbs/magnific__enhance__49.webp', full: '/images/renders/full/magnific__enhance__49.webp', alt: 'Sala de Bebés', caption: 'Sala de Bebés (0 a 12 meses)', category: 'Salas' },

  { src: '/images/renders/thumbs/magnific__enhance__17101.webp', full: '/images/renders/full/magnific__enhance__17101.webp', alt: 'Sala Principiantes', caption: 'Sala Principiantes (1 a 3 años)', category: 'Salas' },
  { src: '/images/renders/thumbs/magnific__enhance__17102.webp', full: '/images/renders/full/magnific__enhance__17102.webp', alt: 'Sala Principiantes, vista 2', caption: 'Sala Principiantes (1 a 3 años), vista 2', category: 'Salas' },
  { src: '/images/renders/thumbs/magnific__enhance__17103.webp', full: '/images/renders/full/magnific__enhance__17103.webp', alt: 'Sala Principiantes, vista 3', caption: 'Sala Principiantes (1 a 3 años), vista 3', category: 'Salas' },

  { src: '/images/renders/thumbs/magnific__enhance__50.webp', full: '/images/renders/full/magnific__enhance__50.webp', alt: 'Sala Infantes', caption: 'Sala Infantes (4 a 6 años)', category: 'Salas' },
  { src: '/images/renders/thumbs/magnific__enhance__51.webp', full: '/images/renders/full/magnific__enhance__51.webp', alt: 'Sala Infantes, vista 2', caption: 'Sala Infantes (4 a 6 años), vista 2', category: 'Salas' },

  { src: '/images/renders/thumbs/Sala priomarios.webp', full: '/images/renders/full/Sala priomarios.webp', alt: 'Sala Primarios', caption: 'Sala Primarios (7 a 9 años)', category: 'Salas' },

  { src: '/images/renders/thumbs/magnific__enhance__52.webp', full: '/images/renders/full/magnific__enhance__52.webp', alt: 'Sala Intermediarios', caption: 'Sala Intermediarios (10 a 12 años)', category: 'Salas' },
  { src: '/images/renders/thumbs/magnific__enhance__53.webp', full: '/images/renders/full/magnific__enhance__53.webp', alt: 'Sala Intermediarios, vista 2', caption: 'Sala Intermediarios (10 a 12 años), vista 2', category: 'Salas' },

  { src: '/images/renders/thumbs/magnific__enhance__17104.webp', full: '/images/renders/full/magnific__enhance__17104.webp', alt: 'Sala Gteen', caption: 'Sala Gteen (13 a 15 años)', category: 'Salas' },
  { src: '/images/renders/thumbs/magnific__enhance__47.webp', full: '/images/renders/full/magnific__enhance__47.webp', alt: 'Sala Gteen, vista 2', caption: 'Sala Gteen (13 a 15 años), vista 2', category: 'Salas' },

  { src: '/images/renders/thumbs/Sala jovenes.webp', full: '/images/renders/full/Sala jovenes.webp', alt: 'Sala de Jóvenes', caption: 'Sala de Jóvenes (16 a 25 años)', category: 'Salas' },

  // Servicios
  { src: '/images/renders/thumbs/magnific__enhance__17098.webp', full: '/images/renders/full/magnific__enhance__17098.webp', alt: 'Baño accesible con mudador', caption: 'Baño accesible con mudador de bebés', category: 'Servicios' },
  { src: '/images/renders/thumbs/magnific__enhance__17099.webp', full: '/images/renders/full/magnific__enhance__17099.webp', alt: 'Baño accesible, vista 2', caption: 'Baño accesible, vista 2', category: 'Servicios' },
  { src: '/images/renders/thumbs/magnific__enhance__17100.webp', full: '/images/renders/full/magnific__enhance__17100.webp', alt: 'Baño accesible, vista 3', caption: 'Baño accesible, vista 3', category: 'Servicios' },
];

// Las que se ven al llegar, sin repetir las de «Una sala para cada etapa». La primera es la grande.
const PORTADA = ['17102', '17105', '17100', '52'].map((n) => images.find((img) => img.src.endsWith(`__${n}.webp`))!);
const LUGAR = ['col-span-2 aspect-video lg:row-span-2 lg:aspect-auto', 'aspect-square lg:aspect-auto', 'aspect-square lg:aspect-auto', 'col-span-2 aspect-video lg:aspect-auto'];

const categories = ['Todos', 'Exterior', 'Salas', 'Servicios'];

export default function ImageGallery() {
  const [activeCategory, setActiveCategory] = useState('Todos');
  const [lightboxIndex, setLightboxIndex] = useState(-1);

  const [todas, setTodas] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const cambio = useRef(false);

  // El botón que se tocó desaparece: el teclado sigue en lo primero que aparece.
  useEffect(() => {
    if (cambio.current) caja.current?.querySelector('button')?.focus({ preventScroll: todas });
  }, [todas]);
  const mostrar = (si: boolean) => { cambio.current = true; setActiveCategory('Todos'); setTodas(si); };

  const filtered = activeCategory === 'Todos'
    ? images
    : images.filter((img) => img.category === activeCategory);

  const lightboxSlides = filtered.map((img) => ({
    src: img.full,
    alt: img.alt,
    title: img.caption,
  }));

  return (
    <div ref={caja}>
      {todas ? (<>
      <div className="flex flex-wrap gap-2 mb-7" role="group" aria-label="Filtrar por categoría">
        {categories.map((cat) => (
          <button
            key={cat}
            aria-pressed={activeCategory === cat}
            onClick={() => setActiveCategory(cat)}
            className={`min-h-[46px] px-5 rounded-[6px] font-medium transition-colors shadow-[inset_0_0_0_1.5px] ${activeCategory === cat ? 'bg-azul text-white shadow-azul' : 'shadow-[#8D98C6] hover:bg-[var(--color-muro)]'}`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-6 sm:gap-x-4">
        {filtered.map((img, i) => (
          <button key={img.src} onClick={() => setLightboxIndex(i)} className="group text-left self-start">
            <span className="block rounded-[var(--radio)] overflow-hidden aspect-[4/3]">
              <img src={img.src} alt="" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.05]" loading="lazy" decoding="async" />
            </span>
            <span className="block mt-2 text-[0.95rem] leading-snug text-suave group-hover:underline underline-offset-4">{img.caption}</span>
          </button>
        ))}
      </div>
      <button type="button" className="boton linea mt-9" onClick={() => mostrar(false)}>Mostrar menos</button>
      </>) : (<>
      <div className="grid grid-cols-2 lg:grid-cols-4 lg:grid-rows-2 gap-2 sm:gap-3 lg:aspect-[2.3/1]">
        {PORTADA.map((img, i) => (
          <button key={img.src} type="button" onClick={() => setLightboxIndex(images.indexOf(img))} className={`group relative rounded-[var(--radio)] overflow-hidden text-left focus-visible:z-10 ${LUGAR[i]}`}>
            <img src={img.src} alt="" className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" loading="lazy" decoding="async" />
            <span className="absolute bottom-0 left-0 max-w-full rounded-tr-[6px] bg-papel pl-3 pr-3.5 py-1.5 text-[0.95rem] leading-snug font-medium group-hover:underline underline-offset-4">{img.caption.replace(/, vista \d$/, '')}</span>
          </button>
        ))}
      </div>
      <button type="button" className="boton linea mt-7" onClick={() => mostrar(true)}>{`Ver las ${images.length} imágenes`}</button>
      </>)}

      {/* Lightbox */}
      <Lightbox
        open={lightboxIndex >= 0}
        index={lightboxIndex}
        close={() => setLightboxIndex(-1)}
        slides={lightboxSlides}
        plugins={[Zoom, Captions]}
        zoom={{ maxZoomPixelRatio: 4, scrollToZoom: true }}
        captions={{ showToggle: false }}
        styles={{
          container: { backgroundColor: 'rgba(8, 11, 48, 0.97)' },
        }}
      />
    </div>
  );
}
