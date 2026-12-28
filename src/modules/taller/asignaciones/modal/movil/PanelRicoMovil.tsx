import type { Dispatch } from 'react'
import type { Cliente, FilaCarga, Tecnico } from '@/shared/api/client'
import { CampoEscaneo } from '../CampoEscaneo'
import { DetalleEntrada } from '../DetalleEntrada'
import { FilaCola } from '../FilaCola'
import { MensajeEscaneo } from '../MensajeEscaneo'
import { filasCola, imeiEnColaActiva, noEstaEnNsys } from '../estado/derivados'
import type { Accion, Entrada, EstadoModal } from '../estado/tipos'
import { CLASE_VOLVER } from './clasesMovil'

type Props = {
  estado: EstadoModal; dispatch: Dispatch<Accion>; tecnicos: Tecnico[]; carga: FilaCarga[]; clientes: Cliente[]; ultimoItems?: string | null
  detalle: boolean; onAbrir: () => void; onVolver: () => void
}

/** Reparación y Glass en el móvil, por pasos (spec 2026-12-21): la lista (escaneo y colas) o el detalle del IMEI en curso. */
export function PanelRicoMovil({ estado, dispatch, tecnicos, carga, clientes, ultimoItems, detalle, onAbrir, onVolver }: Props) {
  if (estado.pestana === 'PULIDO') return null
  if (detalle) {
    return (
      <div className="flex flex-col gap-3">
        <button type="button" onClick={onVolver} className={CLASE_VOLVER}>← Lista</button>
        <DetalleEntrada estado={estado} dispatch={dispatch} tecnicos={tecnicos} carga={carga} clientes={clientes} ultimoItems={ultimoItems} />
      </div>
    )
  }
  const { rojas, verdes } = filasCola(estado, estado.pestana)
  // En el orden de la lista de técnicos, como en el escritorio (PanelRico)
  const nombres = (e: Entrada) => tecnicos.filter((t) => e.tecnicos.includes(t.idTec)).map((t) => t.nombre).join(', ')
  const fila = (e: Entrada) => (
    <FilaCola key={e.seq} e={e} nombresTecnicos={nombres(e)} seleccionada={false} noEstaEnNsys={noEstaEnNsys(estado, e.imei)} ultimoItems={ultimoItems}
      onCargar={() => { onAbrir(); dispatch({ tipo: 'CARGAR', seq: e.seq }) }} onQuitar={() => dispatch({ tipo: 'QUITAR', seq: e.seq })} />
  )
  return (
    <div className="flex flex-col gap-3">
      <CampoEscaneo etiqueta="Escanear IMEI → pendiente de asignar" autoFocus
        onTeclear={() => dispatch({ tipo: 'LIMPIAR_MENSAJE', panel: 'rico' })}
        onImei={(imei) => { const repetido = imeiEnColaActiva(estado, imei); dispatch({ tipo: 'ESCANEAR', imei }); return !repetido }}
        onPegado={(texto) => dispatch({ tipo: 'PEGAR', texto })} />
      <MensajeEscaneo mensaje={estado.mensajeScan} />
      <section aria-label="Pendiente de asignar" className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold text-cola-roja">{`Pendiente de asignar (${rojas.length})`}</span>
        <div className="min-h-[34px] rounded-md border border-cola-roja-brd bg-white">{rojas.map(fila)}</div>
      </section>
      <section aria-label="Asignados sin guardar" className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold text-recibido-text">{`Asignados (${verdes.length}) · sin guardar`}</span>
        <div className="min-h-[34px] rounded-md border border-cola-verde-brd bg-white">{verdes.map(fila)}</div>
      </section>
    </div>
  )
}
