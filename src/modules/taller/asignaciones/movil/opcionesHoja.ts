import type { ReparacionResumen } from '@/shared/api/client'
import type { OpcionHoja } from '@/shared/ui/HojaAcciones'
import { opcionesPantallaRota, type ClaveOpcionPantalla } from '../../lib/pantallaRota'
import { tipoDe } from '../filtros'

export type ClaveHojaAsignacion = 'tipo' | 'comentario' | 'modelo' | 'cliente' | 'urgente' | 'chasis' | ClaveOpcionPantalla | 'copiar' | 'borrar'
type Opcion = OpcionHoja & { clave: ClaveHojaAsignacion }

/** Las opciones del «⋯» de una tarjeta de Asignaciones (móvil, spec 2026-12-21): las mismas que en el escritorio dan el
 *  menú del botón derecho (MenuAsignacion), con la misma regla por tipo de trabajo. En solo lectura, solo copiar. */
export function opcionesHojaAsignacion(fila: ReparacionResumen, soloLectura: boolean): Opcion[] {
  const copiar: Opcion = { clave: 'copiar', texto: 'Copiar IMEI' }
  if (soloLectura) return [copiar]
  const tipo = tipoDe(fila.idRep)
  const ops: Opcion[] = []
  if (tipo !== 'PULIDO') ops.push({ clave: 'tipo', texto: tipo === 'REPARACION' ? 'Cambiar a glass' : 'Cambiar a reparación' })
  ops.push({ clave: 'comentario', texto: 'Editar comentario' })
  if (tipo === 'PULIDO') ops.push({ clave: 'modelo', texto: 'Editar modelo' })
  ops.push({ clave: 'cliente', texto: 'Editar cliente' })
  if (tipo !== 'PULIDO') ops.push({ clave: 'urgente', texto: fila.urgente ? 'Quitar urgente' : 'Marcar urgente' })
  if (tipo === 'REPARACION') ops.push({ clave: 'chasis', texto: fila.esChasis ? 'Quitar chasis' : 'Marcar chasis' })
  if (tipo !== 'PULIDO') ops.push(...opcionesPantallaRota(fila.pantallaRota))
  ops.push(copiar, { clave: 'borrar', texto: 'Borrar asignación', peligro: true })
  return ops
}
