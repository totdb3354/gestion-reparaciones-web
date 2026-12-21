import type { Dispatch } from 'react'
import type { Cliente, FilaCarga, Tecnico } from '@/shared/api/client'
import { ComboNavy } from '@/shared/ui/ComboNavy'
import { CampoEscaneo } from '../CampoEscaneo'
import { DetallePulido } from '../DetallePulido'
import { MensajeEscaneo } from '../MensajeEscaneo'
import { MarcaNoNsys } from '../MarcaNoNsys'
import { noEstaEnNsys } from '../estado/derivados'
import { opcionesTecnicoPulido } from '../opcionesTecnico'
import type { Accion, EstadoModal } from '../estado/tipos'
import { CLASE_VOLVER } from './clasesMovil'

type Props = {
  estado: EstadoModal; dispatch: Dispatch<Accion>; tecnicos: Tecnico[]; carga: FilaCarga[]; clientes: Cliente[]; ultimoItems?: string | null
  detalle: number | null; onAbrir: (seq: number) => void; onVolver: () => void
}

/** Pulido en el móvil (spec 2026-12-21): técnico de arriba, escaneo de seguido y la lista; tocar una fila abre su detalle. */
export function PanelPulidoMovil({ estado, dispatch, tecnicos, carga, clientes, ultimoItems, detalle, onAbrir, onVolver }: Props) {
  if (detalle !== null) {
    return (
      <div className="flex flex-col gap-3">
        <button type="button" onClick={onVolver} className={CLASE_VOLVER}>← Lista</button>
        <DetallePulido estado={estado} dispatch={dispatch} tecnicos={tecnicos} carga={carga} clientes={clientes} ultimoItems={ultimoItems} />
      </div>
    )
  }
  const nombreTec = (id: number | null) => tecnicos.find((t) => t.idTec === id)?.nombre
  const nombreCli = (sinCliente: boolean, idCli: number | null) => (sinCliente ? 'sin cliente' : clientes.find((c) => c.idCli === idCli)?.nombre ?? '—')
  return (
    <div className="flex flex-col gap-3">
      <span className="text-[13px] font-bold text-azul-gris">Técnico (se aplica a los IMEIs que escanees)</span>
      <ComboNavy aria-label="Técnico para los IMEIs que escanees" valor={estado.tecPulidoArriba == null ? null : String(estado.tecPulidoArriba)}
        opciones={opcionesTecnicoPulido(tecnicos, carga)} onChange={(v) => dispatch({ tipo: 'PULIDO_TEC_ARRIBA', idTec: Number(v) })} textoVacio="" ancho="full" grande />
      <CampoEscaneo etiqueta="Escanear IMEI → pulido"
        onTeclear={() => dispatch({ tipo: 'LIMPIAR_MENSAJE', panel: 'pulido' })}
        onImei={(imei) => { const repetido = estado.pulido.some((f) => f.imei === imei); dispatch({ tipo: 'PULIDO_ESCANEAR', imei }); return !repetido }}
        onPegado={(texto) => dispatch({ tipo: 'PULIDO_PEGAR', texto })} />
      <MensajeEscaneo mensaje={estado.mensajePulido} />
      <span className="text-[13px] font-bold text-recibido-text">{estado.pulido.length === 0 ? 'Nada añadido aún' : `${estado.pulido.length} en pulido`}</span>
      <div className="rounded-md border border-cola-verde-brd bg-white">
        {estado.pulido.map((f) => (
          <div key={f.seq} onClick={() => { onAbrir(f.seq); dispatch({ tipo: 'PULIDO_SELECCIONAR', seq: f.seq }) }}
            className="flex min-h-14 cursor-pointer items-center gap-2 border-b border-pill-buscando-bg p-2">
            <div className="flex min-w-0 flex-1 flex-col gap-px">
              <span className="font-mono text-[14px] font-bold text-azul-medio">{f.imei}</span>
              <span className={f.idTec == null ? 'text-[12px] font-bold text-cola-roja' : 'text-[12px] text-azul-gris'}>
                {`${f.idTec == null ? '(sin técnico)' : nombreTec(f.idTec)} · ${nombreCli(f.sinCliente, f.idCli)}`}
              </span>
              {noEstaEnNsys(estado, f.imei) && <MarcaNoNsys ultimoItems={ultimoItems} />}
            </div>
            <button type="button" aria-label={`Quitar ${f.imei}`} className="flex size-11 items-center justify-center text-[16px] text-cola-quitar"
              onClick={(ev) => { ev.stopPropagation(); dispatch({ tipo: 'PULIDO_QUITAR', seq: f.seq }) }}>✕</button>
          </div>
        ))}
      </div>
    </div>
  )
}
