import { useState } from 'react';
import { SALAS, SERVICE_ROOMS } from '@/data/salas';

type RoomId = string;

interface RoomInfo {
  nombre: string;
  edad?: string;
  capacidad?: number;
  area?: number;
  desc: string;
  img?: string | null;
}

const getRoomInfo = (id: RoomId): RoomInfo | undefined => SALAS.find((s) => s.id === id) ?? SERVICE_ROOMS.find((s) => s.id === id);

// El interior de cada recinto, medido sobre la imagen del plano (1414×2000)
const FLOOR1_ROOMS = [
  { id: 'bebes',         d: 'M360 214H836V656H875V810H360Z' },
  { id: 'principiantes', d: 'M360 1066H836V1716H360Z' },
  { id: 'circ1',         d: 'M883 214H1249V1190H1075V1210H883V1018H360V815H883Z' },
  { id: 'cocina',        d: 'M883 1210H1249V1410H883Z' },
  { id: 'bano1',         d: 'M883 1458H1249V1716H883Z' },
];

const FLOOR2_ROOMS = [
  { id: 'balcon',         d: 'M108 106H682V288H108Z' },
  { id: 'jovenes',        d: 'M707 122H1275V533H592V314H707Z' },
  { id: 'primarios',      d: 'M118 314H548V996H118Z' },
  { id: 'circ2',          d: 'M592 558H922V1328H592Z' },
  { id: 'intermediarios', d: 'M966 558H1275V1180H966Z' },
  { id: 'gteen',          d: 'M118 996H548V1606H118Z' },
  { id: 'bano2',          d: 'M592 1372H922V1606H592Z' },
  { id: 'infantes',       d: 'M966 1222H1275V1820H966Z' },
];

export default function FloorPlan() {
  const [floor, setFloor] = useState<1 | 2>(1);
  const [selected, setSelected] = useState<RoomId>('principiantes');
  const info = getRoomInfo(selected);
  const rooms = floor === 1 ? FLOOR1_ROOMS : FLOOR2_ROOMS;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] gap-8 lg:gap-16 items-start">
      <div>
        <div className="flex gap-2 mb-4" role="group" aria-label="Pisos del edificio">
          {([1, 2] as const).map((f) => (
            <button
              key={f}
              aria-pressed={floor === f}
              onClick={() => { setFloor(f); setSelected(f === 1 ? 'principiantes' : 'gteen'); }}
              className={`min-h-[48px] px-7 rounded-[6px] font-medium transition-colors ${floor === f ? 'bg-azul text-white' : 'bg-white hover:bg-[var(--color-muro)]'}`}
            >
              Piso {f}
            </button>
          ))}
        </div>

        <div className="relative rounded-[var(--radio)] overflow-hidden bg-white">
          <img src={floor === 1 ? '/images/planta-1.png' : '/images/planta-2.png'} alt={`Planta del ${floor === 1 ? 'primer' : 'segundo'} piso`} className="w-full block" draggable={false} />
          <svg className="absolute inset-0 w-full h-full mix-blend-multiply" viewBox="0 0 1414 2000" xmlns="http://www.w3.org/2000/svg">
            {rooms.map(({ id, d }) => (
              <path
                key={id}
                d={d}
                className={`cursor-pointer transition-[fill] duration-200 outline-none focus-visible:stroke-azul focus-visible:[stroke-width:14] ${selected === id ? 'fill-cielo' : 'fill-transparent hover:fill-[var(--color-muro)]'}`}
                onClick={() => setSelected(id)}
                tabIndex={0}
                role="button"
                aria-pressed={selected === id}
                aria-label={getRoomInfo(id)?.nombre ?? id}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(id); } }}
              />
            ))}
          </svg>
        </div>
      </div>

      {info && (
        <div aria-live="polite" className="lg:sticky lg:top-28">
          {info.img && <img src={info.img.replace('/thumbs/', '/full/')} srcSet={`${encodeURI(info.img)} 900w, ${encodeURI(info.img.replace('/thumbs/', '/full/'))} 1920w`} sizes="(max-width: 1023px) 92vw, 60vw" alt={`Así se verá: ${info.nombre}`} className="w-full aspect-video object-cover rounded-[var(--radio)] mb-6" />}
          <h3 className="t2 !text-[clamp(1.7rem,3vw,2.6rem)]">{info.nombre}</h3>
          {info.edad && <p className="mt-2 font-medium text-azul">{info.edad}, {info.capacidad} niños, {info.area?.toLocaleString('es-CL')} m²</p>}
          <p className="mt-3 max-w-[60ch] text-[#333B68]">{info.desc}</p>
        </div>
      )}
    </div>
  );
}
