import type { ReparacionResumen } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { Checkbox } from '@/shared/ui/checkbox'
import { BotonMas, CabeceraTarjeta, DatosTarjeta, ImeiTarjeta } from './PartesTarjeta'

/** Tarjeta de Pulidos en el móvil (1.9.0): tocarla marca o desmarca (como la casilla); «⋯» abre la hoja (Copiar IMEI y, para
 *  el supertécnico, Borrar). Marcada, en azul claro. */
export function TarjetaPulido({ rep, marcado, onAlternar, onMas }: { rep: ReparacionResumen; marcado: boolean; onAlternar: () => void; onMas: (boton: HTMLElement) => void }) {
  return (
    <article
      aria-label={`Pulido ${rep.idRep}`}
      onClick={onAlternar}
      className={cn('cursor-pointer rounded-[10px] border border-fila-sep bg-superficie px-3 pt-2.5 pb-3', marcado && 'border-fila-selected-brd bg-seleccion-suave')}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <CabeceraTarjeta rep={rep} />
          <ImeiTarjeta rep={rep} />
          <DatosTarjeta rep={rep} />
        </div>
        <div className="flex flex-col items-center gap-2">
          <Checkbox aria-label={`Seleccionar ${rep.idRep}`} checked={marcado} onClick={(e) => e.stopPropagation()} onCheckedChange={onAlternar} className="size-6" />
          <BotonMas onClick={onMas} />
        </div>
      </div>
    </article>
  )
}
