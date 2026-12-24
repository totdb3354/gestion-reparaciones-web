import { Check } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useAbierto } from '@/shared/ui/Deslizante'
import type { EventoRastro } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { hayAntesDelHistorico, NOTA_ANTES_DEL_HISTORICO, verEvento } from './rastro'

const LEYENDA: [string, string][] = [
  ['bg-texto-suave', 'Lote'], ['bg-ambar', 'Revisión'], ['bg-tipo-reparacion-text', 'Cajas del taller'], ['bg-fila-recibido-brd', 'Caja · Listos'],
  ['bg-fila-urgente-brd', 'De pedido'], ['bg-azul-noche', 'Vendido'], ['bg-fila-solicitud-brd', 'Devolución'], ['bg-gris-borde', 'No cuenta como stock'], ['bg-taller', 'Lo del taller'], ['bg-fila-parcial-brd', 'Pantalla rota'],
]

/** La marca del evento de revisión (0.9.18, spec §5.3): un círculo verde con un ✓, en el rastro y en la leyenda. */
function MarcaRevision({ className }: { className?: string }) {
  return (
    <span aria-hidden data-testid="marca-revision" className={cn('flex items-center justify-center rounded-full bg-verde-ok text-superficie', className)}>
      <Check className="size-2.5" strokeWidth={4} />
    </span>
  )
}

type Props = { imei: string; eventos: EventoRastro[]; onCerrar: () => void; onIrATrabajo: (idRep: string) => void
  /** Ya se ha pedido cerrarlo y está saliendo (desliza hacia la derecha): el padre lo desmonta al terminar. */
  saliendo?: boolean }

/** El rastro del teléfono en un panel lateral sobre la vista de trabajos (0.9.17, spec §9.3; opción A del prototipo):
 *  línea de tiempo del más reciente al más antiguo. Un evento de taller resalta su fila en la tabla de detrás. */
export function PanelRastro({ imei, eventos, onCerrar, onIrATrabajo, saliendo = false }: Props) {
  const raiz = useRef<HTMLElement>(null)
  const abierto = useAbierto(saliendo, raiz)
  // onCerrar en una ref: el listener se registra una sola vez aunque el padre pase una función nueva en cada render.
  const cerrar = useRef(onCerrar)
  useEffect(() => { cerrar.current = onCerrar })
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      // Otro diálogo abierto (error, confirmación...) o un menú gestionan antes su Escape: no se cierra el rastro a la vez.
      if (document.querySelector('[role="dialog"]:not([aria-label="Rastro"]), [role="alertdialog"], [role="menu"]')) return
      cerrar.current()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])
  return (
    <aside ref={raiz} role="dialog" aria-label="Rastro" data-saliendo={saliendo || undefined}
      className={cn('fixed inset-y-0 right-0 z-40 flex w-[min(500px,42vw)] min-w-[380px] flex-col bg-superficie shadow-[-6px_0_24px_rgba(0,18,50,0.25)] transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none max-md:w-full max-md:min-w-0',
        abierto ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0')}>
      <header className="flex items-center gap-2.5 border-b border-fila-sep px-[18px] py-3.5">
        <h2 className="text-[15px] font-bold text-azul-noche">Rastro</h2>
        <span className="font-mono text-[12px] text-azul-gris">{imei}</span>
        <button type="button" aria-label="Cerrar el rastro" onClick={onCerrar} className="ml-auto cursor-pointer text-xl text-azul-gris">×</button>
      </header>
      <div className="flex-1 overflow-auto px-[18px] py-3">
        <ul aria-hidden className="mb-2 flex flex-wrap gap-3 text-[11px] text-azul-gris">
          {LEYENDA.map(([color, texto]) => (
            <li key={texto} className="flex items-center gap-1.5"><span className={cn('h-2.5 w-2.5 rounded-full', color)} />{texto}</li>
          ))}
          <li className="flex items-center gap-1.5"><MarcaRevision className="h-3 w-3" />Revisado</li>
        </ul>
        <p className="mb-3 text-[11.5px] text-azul-gris">Las horas de NSYS son las de la exportación en que se vio el cambio (± 30 min). Las del ERP son exactas.</p>
        {eventos.length === 0 && <p className="text-[12px] text-azul-gris">Todavía no hay eventos.</p>}
        <ol className="relative ml-2.5 border-l-[3px] border-fila-sep pl-6">
          {eventos.map((e, i) => {
            const v = verEvento(e)
            const idRep = e.idRep
            return (
              <li key={i} className="relative mb-3">
                {v.revision
                  ? <MarcaRevision className="absolute top-[1px] -left-[37px] h-[18px] w-[18px] border-[3px] border-superficie" />
                  : <span aria-hidden className={cn('absolute top-[3px] -left-[35px] h-3.5 w-3.5 rounded-full border-[3px] border-superficie', v.color)} />}
                <div className="text-[11px] font-bold text-azul-gris">
                  {v.fecha}
                  <span className={cn('ml-1.5 rounded px-1.5 text-[9.5px] font-extrabold', e.fuente === 'ERP' ? 'bg-recibido-bg text-recibido-text'
                    : e.fuente === 'TALLER' ? 'bg-taller-bg text-taller-text' : 'bg-badge-neutro-bg text-azul-gris')}>{e.fuente}</span>
                </div>
                {idRep
                  ? <button type="button" onClick={() => onIrATrabajo(idRep)} className="cursor-pointer text-left text-[13px] font-bold text-azul-noche underline decoration-dotted">{v.titulo}</button>
                  : <div className="text-[13px] font-bold text-azul-noche">{v.titulo}</div>}
                {v.detalle && <div className="text-[12px] text-azul-medio">{v.detalle}</div>}
              </li>
            )
          })}
        </ol>
        {hayAntesDelHistorico(eventos) && <p className="mt-1 text-[11.5px] text-azul-gris italic">{NOTA_ANTES_DEL_HISTORICO}</p>}
      </div>
    </aside>
  )
}
