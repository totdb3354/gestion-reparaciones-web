import type { ReparacionResumen } from '@/shared/api/client'
import { cn } from '@/shared/lib/utils'
import { BadgesEstadoPendiente } from '../componentes/BadgesEstadoPendiente'
import { BotonAnadir } from './BotonAnadir'
import { BotonMas, CabeceraTarjeta, DatosTarjeta, ImeiTarjeta } from './PartesTarjeta'

/** Tarjeta de Reparaciones y Glass en el móvil (1.9.0, opción B): «Añadir» a un toque; el resto, en «⋯» (onMas). El borde
 *  izquierdo, como el de la fila: naranja con solicitud de pieza, rojo con incidencia. */
export function TarjetaPendiente({ rep, glass, hoy, onMas }: { rep: ReparacionResumen; glass: boolean; hoy: string; onMas: (boton: HTMLElement) => void }) {
  const borde = rep.esSolicitud > 0 ? 'border-l-fila-solicitud-brd' : rep.esIncidencia ? 'border-l-fila-incidencia-brd' : 'border-l-transparent'
  return (
    <article aria-label={`Asignación ${rep.idRep}`} className={cn('rounded-[10px] border border-l-[7px] border-fila-sep bg-superficie px-3 pt-2.5 pb-3', borde)}>
      <CabeceraTarjeta rep={rep} />
      <ImeiTarjeta rep={rep} />
      <DatosTarjeta rep={rep} />
      <BadgesEstadoPendiente rep={rep} hoy={hoy} className="mt-2 flex-row flex-wrap gap-1.5" />
      <div className="mt-2.5 flex justify-end gap-2">
        <BotonAnadir rep={rep} glass={glass} className="h-11 flex-1 text-[14px]" />
        <BotonMas onClick={onMas} />
      </div>
    </article>
  )
}
