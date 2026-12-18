import { useEffect, useState } from 'react'
import type { ReparacionResumen } from '@/shared/api/client'
import type { Patron } from '@/shared/lib/fechas'
import { tipoDe } from '@/shared/lib/tipoTrabajo'
import { cn } from '@/shared/lib/utils'
import { BadgeTipo } from '@/shared/ui/BadgeTipo'
import { CeldaFechas } from '@/shared/ui/CeldaFechas'
import { HojaAcciones, type OpcionHoja } from '@/shared/ui/HojaAcciones'
import { CeldaEstadoTrabajo } from '../componentes/CeldaEstadoTrabajo'
import { CeldaIncidencia } from '../componentes/CeldaIncidencia'
import { CeldaReparador } from '../componentes/CeldaReparador'
import { estadoIncidencia } from '../lib/filtros'
import { descripcionTrabajo } from '../lib/modelos'
import { BotonMas } from '../pendientes/PartesTarjeta'

type PropsTarjeta = {
  rep: ReparacionResumen; patronFechas: Patron; atenuada: boolean; seleccionada: boolean
  onIrA: (idRep: string) => void; onMas: (boton: HTMLElement) => void
}

/** Un trabajo del detalle del IMEI en el móvil (spec «Stock de teléfonos en el móvil»): lo de las columnas de la tabla, apilado, con
 *  el borde de 8 px de incidencia de la fila (rojo abierta, verde cerrada). «Anterior: R…» lleva a esa tarjeta, como el enlace de la
 *  tabla (no en los pulidos). «⋯» abre las acciones. */
export function TarjetaTrabajo({ rep, patronFechas, atenuada, seleccionada, onIrA, onMas }: PropsTarjeta) {
  const incidencia = estadoIncidencia(rep)
  const anterior = rep.idRepAnterior && tipoDe(rep.idRep) !== 'PULIDO' ? rep.idRepAnterior : null
  return (
    <article id={`trabajo-${rep.idRep}`} aria-label={`Trabajo ${rep.idRep}`}
      className={cn('rounded-[10px] border border-l-8 border-fila-sep bg-superficie px-3 pt-2.5 pb-3 text-[13px] text-azul-medio',
        incidencia === 'abiertas' ? 'border-l-fila-incidencia-brd' : incidencia === 'cerradas' ? 'border-l-fila-reparado-brd' : 'border-l-transparent',
        atenuada && 'opacity-45', seleccionada && 'ring-2 ring-azul-noche')}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <BadgeTipo idRep={rep.idRep} />
            <span className="text-[12px] font-semibold text-azul-gris">{rep.idRep}</span>
          </div>
          <div className="mt-1 text-[12px]"><CeldaFechas inicio={rep.fechaAsig} fin={rep.fechaFin} patron={patronFechas} /></div>
        </div>
        <BotonMas onClick={onMas} />
      </div>
      {rep.tipoComponente && (
        <p className="mt-1.5 font-semibold text-azul-noche">
          {rep.tipoComponente}
          {rep.esReutilizado && <span className="ml-1.5 text-[11px] font-normal text-texto-fecha-inicio italic">Reutilizado</span>}
        </p>
      )}
      {/* div y no p: CeldaReparador es un div (flex-col). */}
      <div className="mt-1 flex flex-wrap items-baseline gap-x-1 text-[12.5px]">
        <span className="text-azul-gris">Reparador:</span><CeldaReparador rep={rep} />
        <span className="text-azul-gris">{`· Asignó: ${rep.nombreTecnicoAsigna ?? '—'}`}</span>
      </div>
      <p className="mt-0.5 text-[12.5px]"><span className="text-azul-gris">Cliente: </span>{rep.cliente ?? '—'}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <CeldaEstadoTrabajo esIncidencia={rep.esIncidencia} esResuelto={rep.esResuelto} />
        {/* Solo en la tarjeta: botón de 44 px y sin el -m-2 que en la tabla lleva el verde al borde de la celda. */}
        <div data-testid="incidencia-tarjeta" className="min-w-0 [&_button]:min-h-11 [&>div]:m-0"><CeldaIncidencia rep={rep} /></div>
      </div>
      {rep.observaciones && <p className="mt-1.5 rounded-md bg-pill-bg px-2 py-1 text-[12.5px] whitespace-pre-wrap">{rep.observaciones}</p>}
      {anterior && (
        <button type="button" onClick={() => onIrA(anterior)} className="mt-1 min-h-11 cursor-pointer text-[13px] text-texto-accion underline">
          {`Anterior: ${anterior}`}
        </button>
      )}
    </article>
  )
}

type Props = {
  filas: ReparacionResumen[]; vacio: string; patronFechas: Patron; esAjena: (r: ReparacionResumen) => boolean
  seleccionada: string | null; peticion: number; onIrA: (idRep: string) => void
  opciones: (r: ReparacionResumen) => OpcionHoja[]; onElegir: (r: ReparacionResumen, clave: string) => void
}

/** Los trabajos del detalle del IMEI en el móvil, en tarjetas, con la hoja de acciones (`HojaAcciones`, 1.9.0). Ir a un trabajo
 *  («Anterior» o el rastro) desplaza hasta su tarjeta, como `pedirDesplazamiento` en la tabla. */
export function TrabajosMovil({ filas, vacio, patronFechas, esAjena, seleccionada, peticion, onIrA, opciones, onElegir }: Props) {
  const [hojaDe, setHojaDe] = useState<ReparacionResumen | null>(null)
  const [boton, setBoton] = useState<HTMLElement | null>(null)
  useEffect(() => {
    if (peticion > 0 && seleccionada) document.getElementById(`trabajo-${seleccionada}`)?.scrollIntoView?.({ block: 'center' })
  }, [peticion, seleccionada])
  return (
    <>
      {filas.length === 0 ? (vacio ? <p className="py-8 text-center text-[13px] text-texto-vacio">{vacio}</p> : null) : (
        <div className="flex flex-col gap-2.5">
          {filas.map((r) => (
            <TarjetaTrabajo key={r.idRep} rep={r} patronFechas={patronFechas} atenuada={esAjena(r)} seleccionada={r.idRep === seleccionada}
              onIrA={onIrA} onMas={(b) => { setBoton(b); setHojaDe(r) }} />
          ))}
        </div>
      )}
      <HojaAcciones abierta={hojaDe !== null} titulo={hojaDe?.idRep ?? ''} subtitulo={hojaDe ? descripcionTrabajo(hojaDe) : undefined}
        opciones={hojaDe ? opciones(hojaDe) : []} onElegir={(clave) => { if (hojaDe) onElegir(hojaDe, clave) }}
        onCerrar={() => setHojaDe(null)} devolverFocoA={boton} />
    </>
  )
}
