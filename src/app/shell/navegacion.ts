import { ChartColumn, Gauge, ScrollText, UserCog, Users } from 'lucide-react'
import { enlacesStock } from '@/modules/almacen/rutas'
import { enlacesReparaciones } from '@/modules/taller/rutas'
import { enlacesTelefonos } from '@/modules/telefonos/rutas'
import type { Enlace, GrupoNav } from '@/shared/lib/enlaces'
import { tiene } from '@/shared/session/roles'
import type { Sesion } from '@/shared/session/storage'

/**
 * Grupos de la columna lateral (0.9.14, spec «Navegación por grupos» §2), en este orden: Reparaciones (sus pestañas
 * dependen del rol; sin ninguna, el grupo no sale), Stock (desde la 0.9.16 también: el técnico solo tiene «Stock actual»), Teléfonos (0.9.17: solo SUPERTECNICO y ADMIN), Estadísticas, Clientes y
 * Gestión: ADMIN entero; RENDIMIENTO, solo Usuarios (spec 2026-12-17 §9.2). Las pestañas no repiten el nombre del grupo (Estadísticas › Rendimiento, Clientes › Listado).
 * Estadísticas: «Rendimiento» (1.15.0) solo para el admin y «Carga por puntos» (spec 2026-12-17 §12.2) con RENDIMIENTO, que el
 * admin también tiene. Hasta que las dos se junten, la de la carga por puntos lleva otro nombre y otro icono.
 */
export function gruposNav(sesion: Sesion | null): GrupoNav[] {
  const grupos: GrupoNav[] = [
    { id: 'reparaciones', titulo: 'Reparaciones', enlaces: enlacesReparaciones(sesion) },
    { id: 'stock', titulo: 'Stock', enlaces: enlacesStock(sesion) },
    { id: 'clientes', titulo: 'Clientes', enlaces: [{ to: '/clientes', label: 'Listado', icono: Users }] },
  ]
  const telefonos = enlacesTelefonos(sesion)
  if (telefonos.length > 0) grupos.splice(2, 0, { id: 'telefonos', titulo: 'Teléfonos', enlaces: telefonos })
  const estadisticas: Enlace[] = []
  // 1.15.0: Estadísticas › Rendimiento enseña el rendimiento de cada persona: solo para el admin (spec D3).
  // Sin `end` (sus pestañas son /estadisticas/dia, /equipo…), pero no se enciende en la carga por puntos, que cuelga de él.
  if (tiene(sesion, 'ADMIN'))
    estadisticas.push({ to: '/estadisticas', label: 'Rendimiento', icono: ChartColumn, excepto: ['/estadisticas/rendimiento'] })
  if (tiene(sesion, 'RENDIMIENTO')) estadisticas.push({ to: '/estadisticas/rendimiento', label: 'Carga por puntos', icono: Gauge })
  if (estadisticas.length > 0) {
    grupos.splice(grupos.findIndex((g) => g.id === 'clientes'), 0, { id: 'estadisticas', titulo: 'Estadísticas', enlaces: estadisticas })
  }
  if (tiene(sesion, 'ADMIN')) {
    grupos.push({
      id: 'gestion',
      titulo: 'Gestión',
      enlaces: [
        { to: '/gestion/usuarios', label: 'Usuarios', icono: UserCog },
        { to: '/gestion/logs', label: 'Logs', icono: ScrollText },
      ],
    })
  } else if (tiene(sesion, 'RENDIMIENTO')) {
    grupos.push({ id: 'gestion', titulo: 'Gestión', enlaces: [{ to: '/gestion/usuarios', label: 'Usuarios', icono: UserCog }] })
  }
  // 1.21.0: Reparaciones se queda sin pestañas para quien no es ni técnico ni logística; una cabecera sola no sale.
  return grupos.filter((g) => g.enlaces.length > 0)
}
