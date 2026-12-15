import { Children, type ReactNode } from 'react'
import type { ReparacionResumen } from '@/shared/api/client'
import { formatear } from '@/shared/lib/fechas'
import { TIPO_TRABAJO } from '@/shared/lib/tipoTrabajo'
import { cn } from '@/shared/lib/utils'
import { BadgeTipo } from '@/shared/ui/BadgeTipo'
import { CLASES_MINI_PILDORA } from '@/shared/ui/pildora'
import { etiquetaGlassPendiente, etiquetaRepAbierta } from '../lib/entregaGlass'
import { descripcionTrabajo } from '../lib/modelos'
import { FMT_PENDIENTES } from './textoCelda'

/** Partes comunes de las tarjetas de Pendientes en el móvil (1.9.0): lo mismo que las columnas de la tabla, apilado. */
export function CabeceraTarjeta({ rep }: { rep: ReparacionResumen }) {
  return (
    <div className="flex items-center gap-1.5">
      <BadgeTipo idRep={rep.idRep} esChasis={rep.esChasis} />
      <span className="text-[12px] font-semibold text-azul-gris">{rep.idRep}</span>
      <span className="ml-auto text-[11.5px] text-texto-sub">{formatear(rep.fechaAsig, FMT_PENDIENTES)}</span>
    </div>
  )
}

/** El IMEI grande y, como en la celda de la tabla, la mini-píldora «Glass: X» o «Rep: X». */
export function ImeiTarjeta({ rep }: { rep: ReparacionResumen }) {
  const glassPendiente = etiquetaGlassPendiente(rep)
  const repAbierta = !glassPendiente ? etiquetaRepAbierta(rep) : null
  return (
    <p className="mt-1.5 text-[16px] font-extrabold tracking-wide text-azul-noche tabular-nums">
      {rep.imei}
      {glassPendiente && <span className={cn(CLASES_MINI_PILDORA, TIPO_TRABAJO.GLASS.clases, 'ml-1.5 align-[2px]')}>{glassPendiente}</span>}
      {repAbierta && <span className={cn(CLASES_MINI_PILDORA, TIPO_TRABAJO.REPARACION.clases, 'ml-1.5 align-[2px]')}>{repAbierta}</span>}
    </p>
  )
}

/** Modelo, quién la asignó, cliente y comentario completo. */
export function DatosTarjeta({ rep }: { rep: ReparacionResumen }) {
  return (
    <>
      <p className="text-[13.5px] text-[#222]">{descripcionTrabajo(rep)}</p>
      <p className="mt-0.5 text-[12px] text-azul-gris">
        Asignó: {rep.nombreTecnicoAsigna ?? '—'}
        {rep.cliente && ` · Cliente: ${rep.cliente}`}
      </p>
      {rep.comentarioAsignacion && <p className="mt-1.5 rounded-md bg-pill-bg px-2 py-1 text-[12px] whitespace-pre-wrap text-[#444]">{rep.comentarioAsignacion}</p>}
    </>
  )
}

/** «⋯» de la tarjeta: avisa con el propio botón para que la hoja le devuelva el foco al cerrarse. 44 px de alto (dedo). */
export function BotonMas({ onClick }: { onClick: (boton: HTMLElement) => void }) {
  return (
    <button
      type="button"
      aria-label="Más acciones"
      onClick={(e) => { e.stopPropagation(); onClick(e.currentTarget) }}
      className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-pill-borde bg-superficie text-[20px] leading-none font-extrabold text-azul-medio"
    >
      ⋯
    </button>
  )
}

export function ListaTarjetas({ vacio, children }: { vacio: string; children: ReactNode }) {
  if (Children.count(children) === 0) return <p className="py-8 text-center text-[13px] text-texto-vacio">{vacio}</p>
  return <div className="flex flex-col gap-2.5">{children}</div>
}
