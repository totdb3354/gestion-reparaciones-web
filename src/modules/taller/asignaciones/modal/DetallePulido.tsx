import type { Dispatch } from 'react'
import type { Cliente, FilaCarga, Tecnico } from '@/shared/api/client'
import { CampoAutocompletar } from '@/shared/ui/CampoAutocompletar'
import { ComboNavy } from '@/shared/ui/ComboNavy'
import { formatearPct, pctTotal } from '../carga'
import { LineaNoNsys } from './MarcaNoNsys'
import { noEstaEnNsys } from './estado/derivados'
import { opcionesCliente, refDeClave, valorCliente } from './opcionesCliente'
import type { Accion, EstadoModal } from './estado/tipos'

type Props = {
  estado: EstadoModal; dispatch: Dispatch<Accion>; tecnicos: Tecnico[]; carga: FilaCarga[]; clientes: Cliente[]
  /** 0.9.23: hora del último Items de NSYS, para «no está en NSYS». */
  ultimoItems?: string | null
}

const ETIQUETA = 'text-[12px] font-bold text-azul-gris'

/** Opciones del combo de técnico del pulido: «Nombre (P%)». Las usan el combo de arriba y el del detalle. */
// eslint-disable-next-line react-refresh/only-export-components -- función compartida con PanelPulido, que la usa en su combo de arriba (brief de la tarea)
export function opcionesTecnicoPulido(tecnicos: Tecnico[], carga: FilaCarga[]) {
  return tecnicos.map((t) => {
    const f = carga.find((x) => x.idTec === t.idTec)
    return { valor: String(t.idTec), etiqueta: `${t.nombre} (P${formatearPct(f ? pctTotal(f) : 0)})` }
  })
}

/** Detalle del IMEI de pulido seleccionado (técnico, cliente, comentario); se aplica al momento. */
export function DetallePulido({ estado, dispatch, tecnicos, carga, clientes, ultimoItems }: Props) {
  const opcionesTec = opcionesTecnicoPulido(tecnicos, carga)
  const sel = estado.pulido.find((f) => f.seq === estado.pulidoSel)
  // Activos más el que ya tenga la fila seleccionada (un inactivo de BD se muestra, D6); helper compartido con DetalleEntrada.
  const opciones = opcionesCliente(clientes, sel?.idCli)
  return (
    <fieldset disabled={!sel} className="flex min-w-[280px] flex-1 flex-col gap-2 rounded-md border border-borde-input bg-white p-4 disabled:opacity-60">
      <div key={sel?.seq ?? 'vacio'} className="contents">
        <span className="text-[11px] font-bold text-azul-gris">IMEI en curso</span>
        <span data-testid="imei-pulido" className="font-mono text-[18px] font-bold text-azul-medio">{sel?.imei ?? '—'}</span>
        {sel && noEstaEnNsys(estado, sel.imei) && <LineaNoNsys ultimoItems={ultimoItems} />}
        <span className={ETIQUETA}>Técnico</span>
        <ComboNavy aria-label="Técnico del pulido" valor={sel?.idTec == null ? null : String(sel.idTec)} opciones={opcionesTec}
          onChange={(v) => dispatch({ tipo: 'PULIDO_TECNICO', idTec: Number(v) })} textoVacio="" ancho="full" disabled={!sel} />
        <span className={ETIQUETA}>Cliente (opcional)</span>
        <CampoAutocompletar aria-label="Cliente" placeholder="Escribe cliente..." opciones={opciones}
          valor={valorCliente(sel ? { idCli: sel.idCli, sinCliente: sel.sinCliente } : null)}
          onElegir={(clave) => dispatch({ tipo: 'PULIDO_CLIENTE', ref: refDeClave(clave) })} />
        <span className={ETIQUETA}>Comentario</span>
        <textarea aria-label="Comentario del pulido" rows={2} placeholder="Instrucciones para el técnico..." value={sel?.comentario ?? ''}
          onChange={(ev) => dispatch({ tipo: 'PULIDO_COMENTARIO', texto: ev.target.value })}
          className="rounded border border-borde-input bg-white p-2 text-[13px] text-azul-medio" />
      </div>
    </fieldset>
  )
}
