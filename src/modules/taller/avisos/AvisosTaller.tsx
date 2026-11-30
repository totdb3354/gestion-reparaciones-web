import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { abrirCanal } from '@/shared/api/avisosEnDirecto'
import { CLAVE_CARGA_TECNICOS } from '@/shared/api/cargaTecnicos'
import { CLAVE_CONTADORES, claveAsignaciones, claveHistorial } from '../api'
import { CLAVE_NOTIF } from '../formulario/api'

/** Lo que se recarga con cada «taller-cambiado» (spec avisos en directo §4.2). NO va la tabla unificada de Asignaciones
 *  (['asignaciones','todas']): respeta su congelado D4 con useRecargaPorAviso. Tampoco las cargas del formulario. */
export const CLAVES_TALLER_EN_DIRECTO: readonly (readonly unknown[])[] = [
  claveAsignaciones('REPARACION'), claveAsignaciones('GLASS'), claveAsignaciones('PULIDO'), CLAVE_CONTADORES,
  claveHistorial('REPARACION'), claveHistorial('GLASS'), claveHistorial('PULIDO'), CLAVE_NOTIF, CLAVE_CARGA_TECNICOS,
]

/** TanStack solo vuelve a pedir lo que tiene observadores; lo demás queda viejo y se pide al volver a ello.
 *  `cancelRefetch: false`: si ya hay una recarga en marcha (p. ej. la de una acción propia), se aprovecha. */
export function recargarTaller(qc: QueryClient) {
  for (const queryKey of CLAVES_TALLER_EN_DIRECTO) void qc.invalidateQueries({ queryKey }, { cancelRefetch: false })
}

/** Abre el canal de avisos mientras hay sesión (va en el shell, AppLayout) y lo cierra al salir. */
export function AvisosTaller() {
  const qc = useQueryClient()
  useEffect(() => abrirCanal({ alAviso: () => recargarTaller(qc) }), [qc])
  return null
}
