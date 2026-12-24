import type { ReparacionResumen } from '@/shared/api/client'
import { ContextMenuItem } from '@/shared/ui/context-menu'
import type { CeldaPulsada } from '@/shared/ui/DataTable'
import { MenuCopiarCelda } from '@/shared/ui/MenuCopiarCelda'
import { opcionesPendiente } from '../lib/opcionesPendiente'
import { textoCeldaPendiente } from './textoCelda'

export type AccionesPendiente = {
  porCerrar: (rep: ReparacionResumen) => void
  entrega: (rep: ReparacionResumen) => void
  llegada: (rep: ReparacionResumen) => void
  deshacerLlegada: (rep: ReparacionResumen) => void
  pantallaGlass: (rep: ReparacionResumen) => void
  pantallaAbrir: (rep: ReparacionResumen) => void
  quitarPantalla: (rep: ReparacionResumen) => void
}

/** Menú contextual de Mis pendientes (calco del setRowFactory de PendientesTecnicoController). */
export function MenuPendiente({ rep, celda, glass, idTec, acciones }: { rep: ReparacionResumen; celda: CeldaPulsada; glass: boolean; idTec: number | null; acciones: AccionesPendiente }) {
  return (
    <>
      <MenuCopiarCelda texto={textoCeldaPendiente(rep, celda.columnaId)} celda={celda} />
      {opcionesPendiente(rep, glass, idTec).map((o) => (
        <ContextMenuItem key={o.clave} onSelect={() => acciones[o.clave](rep)}>{o.texto}</ContextMenuItem>
      ))}
    </>
  )
}
