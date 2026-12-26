import { useEffect } from 'react'
import type { ReparacionResumen } from '@/shared/api/client'
import { ContextMenuItem } from '@/shared/ui/context-menu'
import type { CeldaPulsada } from '@/shared/ui/DataTable'
import { MenuCopiarCelda } from '@/shared/ui/MenuCopiarCelda'
// El texto que copia cada columna es el mismo que en Pendientes del técnico y las columnas comparten id
// (Task 7), así que se reutiliza su cálculo en vez de duplicar la tabla de la hoja de contrato §6.
import { textoCeldaPendiente } from '../pendientes/textoCelda'
import { opcionesPantallaRota } from '../lib/pantallaRota'
import { useInterruptoresAsignacion } from './escriturasConDeshacer'
import { tipoDe } from './filtros'
import type { AccionReversible } from './useAccionConDeshacer'

type Props = {
  fila: ReparacionResumen
  celda: CeldaPulsada
  /** ADMIN (spec §12): solo "Copiar celda"; desaparecen los editores y los dos interruptores. */
  soloLectura: boolean
  ejecutar: (accion: AccionReversible) => void
  /** Los editores son la Task 12; aquí solo están los ítems que los abren. */
  onEditarComentario: (fila: ReparacionResumen) => void
  onEditarModelo: (fila: ReparacionResumen) => void
  onEditarCliente: (fila: ReparacionResumen) => void
  /** Aviso de menú abierto/cerrado (spec 3a, D4). Debe ser estable entre renders: es la dependencia del efecto. */
  onInteraccion: (abierto: boolean) => void
}

/**
 * Menú contextual de la tabla de asignaciones (spec §10), calco del `setOnShowing` de
 * PendientesSuperTecnicoController: los ítems dependen de la categoría de la fila y del rol, y el texto de los dos
 * interruptores alterna según el estado de la fila.
 *
 * Se aparta del JavaFX en dos puntos, y en los dos manda la spec: el urgente no se ofrece en un pulido (el pulido
 * no tiene urgente en el servidor, hoja de contrato §1, aunque el JavaFX pinte el ítem), y urgente y chasis se
 * escriben con vuelta atrás (D2) en vez de a pelo.
 */
export function MenuAsignacion({ fila, celda, soloLectura, ejecutar, onEditarComentario, onEditarModelo, onEditarCliente, onInteraccion }: Props) {
  const { alternarUrgente, alternarChasis, ponerPantallaRota } = useInterruptoresAsignacion(ejecutar)
  const tipo = tipoDe(fila.idRep)
  const esRep = tipo === 'REPARACION'
  const esPulido = tipo === 'PULIDO'

  // Radix solo monta el contenido del menú mientras está abierto, así que montarse y desmontarse ES abrirse y
  // cerrarse. Así el aviso no exige que DataTable exponga el onOpenChange de su ContextMenu.
  useEffect(() => {
    onInteraccion(true)
    return () => onInteraccion(false)
  }, [onInteraccion])

  return (
    <>
      <MenuCopiarCelda texto={textoCeldaPendiente(fila, celda.columnaId)} celda={celda} />
      {!soloLectura && (
        <>
          <ContextMenuItem onSelect={() => onEditarComentario(fila)}>Editar comentario</ContextMenuItem>
          {/* Solo el pulido: reparación y glass cambian de modelo por el modal de piezas. */}
          {esPulido && <ContextMenuItem onSelect={() => onEditarModelo(fila)}>Editar modelo</ContextMenuItem>}
          <ContextMenuItem onSelect={() => onEditarCliente(fila)}>Editar cliente</ContextMenuItem>
          {/* Los dos interruptores van después de los "Editar…", como en el JavaFX. */}
          {!esPulido && <ContextMenuItem onSelect={() => alternarUrgente(fila)}>{fila.urgente ? 'Quitar urgente' : 'Marcar urgente'}</ContextMenuItem>}
          {esRep && <ContextMenuItem onSelect={() => alternarChasis(fila)}>{fila.esChasis ? 'Quitar chasis' : 'Marcar chasis'}</ContextMenuItem>}
          {!esPulido && opcionesPantallaRota(fila.pantallaRota).map((o) => (
            <ContextMenuItem key={o.clave} onSelect={() => ponerPantallaRota(fila, o.clave)}>{o.texto}</ContextMenuItem>
          ))}
        </>
      )}
    </>
  )
}
