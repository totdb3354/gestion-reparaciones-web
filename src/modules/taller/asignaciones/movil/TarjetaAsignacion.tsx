import type { ReparacionResumen } from '@/shared/api/client'
import { FMT_FECHA_ASIGNACION, formatear } from '@/shared/lib/fechas'
import { cn } from '@/shared/lib/utils'
import { BadgesEstadoPendiente } from '../../componentes/BadgesEstadoPendiente'
import { descripcionTrabajo } from '../../lib/modelos'
import { BotonMas, CabeceraTarjeta, ImeiTarjeta } from '../../pendientes/PartesTarjeta'

type Props = {
  fila: ReparacionResumen; hoy: string
  /** Técnicos distintos con el IMEI (sobre la lista completa), como la tercera línea de la celda IMEI. */
  asignados: number
  soloLectura: boolean; seleccionada: boolean; onSeleccionar: () => void
  onTecnico: (boton: HTMLElement) => void; onMas: (boton: HTMLElement) => void
}

/** Tarjeta de una asignación en el móvil (spec 2026-12-21): lo de las once columnas, apilado. El técnico, a la vista (se reasigna con
 *  un toque); el resto, en «⋯». Franja izquierda como la fila: ámbar con solicitud de pieza, roja con incidencia. */
export function TarjetaAsignacion({ fila, hoy, asignados, soloLectura, seleccionada, onSeleccionar, onTecnico, onMas }: Props) {
  const borde = fila.esSolicitud > 0 ? 'border-l-fila-solicitud-brd' : fila.esIncidencia ? 'border-l-fila-incidencia-brd' : 'border-l-transparent'
  return (
    <article aria-label={`Asignación ${fila.idRep}`} aria-current={seleccionada || undefined} onClick={onSeleccionar}
      className={cn('rounded-[10px] border border-l-[7px] border-fila-sep px-3 pt-2.5 pb-3', borde, seleccionada ? 'bg-seleccion-suave' : 'bg-superficie')}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <CabeceraTarjeta rep={fila} />
          <ImeiTarjeta rep={fila} />
          {asignados > 1 && <p className="text-[11.5px] font-bold text-pill-aviso-text">{`${asignados} asignados`}</p>}
          <p className="text-[13.5px] text-[#222]">{descripcionTrabajo(fila)}</p>
        </div>
        <BotonMas onClick={onMas} />
      </div>
      {soloLectura ? (
        <p className="mt-2 text-[14px] font-semibold text-azul-medio">{fila.nombreTecnico}</p>
      ) : (
        <button type="button" aria-label={`Técnico de ${fila.idRep}: ${fila.nombreTecnico}`}
          onClick={(e) => { e.stopPropagation(); onTecnico(e.currentTarget) }}
          className="mt-2 flex h-11 max-w-full cursor-pointer items-center gap-1.5 rounded-full bg-azul-noche px-4 text-[14px] font-bold text-crema">
          <span className="truncate">{fila.nombreTecnico}</span><span aria-hidden>▾</span>
        </button>
      )}
      <BadgesEstadoPendiente rep={fila} hoy={hoy} className="mt-2 flex-row flex-wrap gap-1.5" />
      {fila.cliente && <p className="mt-1.5 text-[12px] text-azul-gris">{`Cliente: ${fila.cliente}`}</p>}
      {fila.comentarioAsignacion && <p className="mt-1.5 rounded-md bg-pill-bg px-2 py-1 text-[12px] whitespace-pre-wrap text-[#444]">{fila.comentarioAsignacion}</p>}
      <p className="mt-1.5 text-[11.5px] text-texto-sub">{`${formatear(fila.fechaAsig, FMT_FECHA_ASIGNACION)} · por ${fila.nombreTecnicoAsigna ?? '—'}`}</p>
    </article>
  )
}
