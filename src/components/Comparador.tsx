/**
 * Dos imágenes una sobre otra, con una línea que se mueve con el dedo, el mouse o las flechas del teclado.
 * Adaptado de «Compare Slider», de Dice UI (licencia MIT, © 2024 Sadman Sakib): https://21st.dev/@diceui/components/compare-slider
 */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

interface Imagen { src: string; rotulo: string }
interface Props { izquierda: Imagen; derecha: Imagen; etiqueta: string }

const PASOS: Record<string, number> = { ArrowLeft: -2, ArrowDown: -2, PageDown: -20, ArrowRight: 2, ArrowUp: 2, PageUp: 20, Home: -100, End: 100 };
const ROTULO = 'absolute bottom-0 bg-papel px-3.5 py-1.5 font-medium text-tinta';

export default function Comparador({ izquierda, derecha, etiqueta }: Props) {
  const [valor, setValor] = useState(50);
  const moviendo = useRef(false);
  const mover = (v: number) => setValor(Math.round(Math.min(100, Math.max(0, v))));

  const seguir = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    mover(((e.clientX - caja.left) / caja.width) * 100);
  };
  const soltar = () => { moviendo.current = false; };
  const tecla = (e: KeyboardEvent) => {
    const paso = PASOS[e.key];
    if (paso === undefined) return;
    e.preventDefault();
    mover(valor + paso);
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={valor}
      aria-valuetext={`${izquierda.rotulo}: ${valor} %. ${derecha.rotulo}: ${100 - valor} %`}
      className="comparador relative aspect-video rounded-[var(--radio)] overflow-hidden select-none touch-pan-y cursor-ew-resize"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        moviendo.current = true;
        seguir(e);
      }}
      onPointerMove={(e) => { if (moviendo.current) seguir(e); }}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      onKeyDown={tecla}
    >
      <img src={derecha.src} alt="" loading="lazy" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
      <span className={`${ROTULO} right-0 rounded-tl-[6px]`}>{derecha.rotulo}</span>
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - valor}% 0 0)` }}>
        <img src={izquierda.src} alt="" loading="lazy" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
        <span className={`${ROTULO} left-0 rounded-tr-[6px]`}>{izquierda.rotulo}</span>
      </div>
      <div className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-white" style={{ left: `${valor}%` }}>
        <span className="absolute top-1/2 left-1/2 grid size-12 -translate-1/2 place-items-center rounded-full bg-azul text-white">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m9 7-5 5 5 5M15 7l5 5-5 5" /></svg>
        </span>
      </div>
    </div>
  );
}
