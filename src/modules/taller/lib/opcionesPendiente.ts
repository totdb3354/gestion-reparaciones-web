import type { ReparacionResumen } from '@/shared/api/client'
import { tipoDe } from '@/shared/lib/tipoTrabajo'
import { mostrarMarcarLlegada, opcionDeshacerLlegada, opcionMenuEntrega } from './entregaGlass'

export type ClaveOpcionPendiente = 'porCerrar' | 'entrega' | 'llegada' | 'deshacerLlegada'
export type OpcionPendiente = { clave: ClaveOpcionPendiente; texto: string }

/** Acciones de una fila de Mis pendientes, en el orden del menú (1.9.0). Las usan el clic derecho del escritorio
 *  (`MenuPendiente`) y la hoja «⋯» del móvil, para que nunca se separen. Calco del setRowFactory de PendientesTecnicoController. */
export function opcionesPendiente(rep: ReparacionResumen, glass: boolean, idTec: number | null): OpcionPendiente[] {
  const opciones: OpcionPendiente[] = []
  if (!glass && tipoDe(rep.idRep) === 'REPARACION') opciones.push({ clave: 'porCerrar', texto: rep.porCerrar ? 'Quitar por cerrar' : 'Marcar por cerrar' })
  const entrega = opcionMenuEntrega(rep, glass, idTec)
  if (entrega) opciones.push({ clave: 'entrega', texto: entrega })
  if (mostrarMarcarLlegada(rep, glass)) opciones.push({ clave: 'llegada', texto: 'Marcar que llegó' })
  const deshacer = opcionDeshacerLlegada(rep, glass, idTec)
  if (deshacer) opciones.push({ clave: 'deshacerLlegada', texto: deshacer })
  return opciones
}
