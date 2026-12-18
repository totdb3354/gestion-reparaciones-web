import type { ReparacionResumen } from '@/shared/api/client'
import { ContextMenuItem, ContextMenuSeparator } from '@/shared/ui/context-menu'
import type { CeldaPulsada } from '@/shared/ui/DataTable'
import { MenuCopiarCelda } from '@/shared/ui/MenuCopiarCelda'
import { opcionesHistorial, type OpcionHistorial } from '../lib/opcionesHistorial'

export type AccionesHistorial = {
  editar: (rep: ReparacionResumen) => void
  borrar: (rep: ReparacionResumen) => void
  anadirIncidencia: (rep: ReparacionResumen) => void
  cancelarIncidencia: (rep: ReparacionResumen) => void
  corregirCliente: (rep: ReparacionResumen) => void
}

/** Menú contextual del Historial y del detalle de IMEIs: Editar (solo filas R y G; abre el formulario en modo edición,
 *  sin confirmación previa), Borrar, Copiar celda, Añadir incidencia (si no tiene), Cancelar incidencia (si está abierta).
 *  Corregir cliente (filas cerradas, supertécnico y administrador). Sin permisos de edición: Copiar celda y, si puede, Corregir cliente.
 *  Las opciones salen de `opcionesHistorial`, las mismas que la hoja «⋯» del móvil. */
export function MenuHistorial({ rep, celda, texto, puedeEditar, puedeCorregirCliente, acciones }: { rep: ReparacionResumen; celda: CeldaPulsada; texto: string | null; puedeEditar: boolean; puedeCorregirCliente: boolean; acciones: AccionesHistorial }) {
  const opciones = opcionesHistorial(rep, puedeEditar, puedeCorregirCliente)
  const item = (o: OpcionHistorial) => <ContextMenuItem key={o.clave} onSelect={() => acciones[o.clave](rep)}>{o.texto}</ContextMenuItem>
  const trabajo = opciones.filter((o) => o.grupo === 'trabajo')
  const incidencia = opciones.filter((o) => o.grupo === 'incidencia')
  if (!puedeEditar) {
    if (trabajo.length === 0) return <MenuCopiarCelda texto={texto} celda={celda} />
    return (
      <>
        <MenuCopiarCelda texto={texto} celda={celda} />
        <ContextMenuSeparator />
        {trabajo.map(item)}
      </>
    )
  }
  return (
    <>
      {trabajo.map(item)}
      <ContextMenuSeparator />
      <MenuCopiarCelda texto={texto} celda={celda} />
      {incidencia.length > 0 && <ContextMenuSeparator />}
      {incidencia.map(item)}
    </>
  )
}
