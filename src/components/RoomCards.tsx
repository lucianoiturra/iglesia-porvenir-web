import { useCallback, useEffect, useRef, useState } from 'react';
import { SALAS, type Sala } from '@/data/salas';

function RoomModal({ sala, onClose }: { sala: Sala; onClose: () => void }) {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      
      if (e.key === 'Tab' && modalRef.current) {
        const focusableElements = modalRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        const firstElement = focusableElements[0] as HTMLElement;
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            lastElement?.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === lastElement) {
            firstElement?.focus();
            e.preventDefault();
          }
        }
      }
    };

    const antes = document.activeElement as HTMLElement | null;
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    // Focus the modal to trap keyboard
    setTimeout(() => {
      if (modalRef.current) modalRef.current.focus();
    }, 10);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
      antes?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-noche/80"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="rounded-[var(--radio)] bg-papel max-w-3xl w-full max-h-[92dvh] overflow-y-auto focus:outline-none motion-safe:animate-[sala_0.3s_cubic-bezier(0.22,1,0.36,1)]"
      >
        {sala.img && <img src={sala.img.replace('/thumbs/', '/full/')} alt={`Así se verá: ${sala.nombre}`} className="w-full aspect-video max-h-[42dvh] object-cover" />}
        <div className="p-6 sm:p-9">
          <h3 id="modal-title" className="t2 !text-[clamp(1.8rem,4vw,2.75rem)]">{sala.nombre}</h3>
          <p className="mt-1 text-suave">{sala.edad}, piso {sala.piso}</p>
          <dl className="flex flex-wrap gap-x-10 gap-y-3 my-6">
            {([[sala.capacidad, 'niños'], [sala.maestros, sala.maestros === 1 ? 'maestro' : 'maestros'], [sala.area.toLocaleString('es-CL'), 'm²']] as const).map(([n, t]) => (
              <div key={t} className="flex flex-col-reverse">
                <dt className="text-suave">{t}</dt>
                <dd className="text-4xl font-semibold tracking-tight">{n}</dd>
              </div>
            ))}
          </dl>
          <p className="max-w-[60ch]">{sala.desc}</p>
          <button onClick={onClose} className="boton mt-7">Cerrar</button>
        </div>
      </div>
    </div>
  );
}

// Dos grandes, tres chicas, dos grandes.
const ANCHOS = [3, 3, 2, 2, 2, 3, 3];
const SPAN: Record<number, string> = { 2: 'lg:col-span-2', 3: 'lg:col-span-3' };

export default function RoomCards() {
  const [selected, setSelected] = useState<Sala | null>(null);
  const cerrar = useCallback(() => setSelected(null), []);

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-x-5 gap-y-9">
        {SALAS.map((sala, i) => (
          <button key={sala.id} onClick={() => setSelected(sala)} className={`group text-left ${SPAN[ANCHOS[i] ?? 2]}`}>
            <span className={`block rounded-[var(--radio)] overflow-hidden aspect-video ${ANCHOS[i] === 3 ? '' : 'lg:aspect-[4/3]'}`}>
              {sala.img && <img src={sala.img} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" />}
            </span>
            <span className="flex flex-wrap items-baseline justify-between gap-x-4 mt-3">
              <span className="t3 group-hover:underline underline-offset-4">{sala.nombre}</span>
              <span className="text-suave">{sala.edad}</span>
            </span>
          </button>
        ))}
      </div>

      {selected && <RoomModal sala={selected} onClose={cerrar} />}

      <style>{`@keyframes sala { from { transform: translateY(24px); opacity: 0; } }`}</style>
    </>
  );
}
