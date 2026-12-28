import { useEffect } from 'react'
import { Navigate, Outlet } from 'react-router'
import { MSG_SIN_PERMISOS } from '@/shared/api/errors'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import { useAlerta } from '@/shared/ui/AlertaProvider'

/** Usuarios (antes Técnicos) y Logs (spec 6, §6.4 y Roles): solo ADMIN. Se entra desde el grupo Gestión de la columna lateral (0.9.14).
 *  TECNICO y SUPERTECNICO no tienen esas pestañas, así que solo llegan por URL: reciben el aviso genérico y salen a /reparaciones, que ya reparte por rol. Mismo
 *  patrón que RequiereSupertecnicoOAdmin (modules/taller/rutas.tsx), copiado porque un módulo no importa de otro. */
export function RequiereAdmin() {
  const { sesion } = useSession()
  const { mostrarError } = useAlerta()
  const permitido = tiene(sesion, 'ADMIN')
  useEffect(() => {
    if (!permitido) mostrarError(MSG_SIN_PERMISOS)
  }, [permitido, mostrarError])
  if (!permitido) return <Navigate to="/reparaciones" replace />
  return <Outlet />
}

/** Gestión › Usuarios (carga por puntos, spec 2026-12-17 §9.2): también quien tiene RENDIMIENTO, que ve la lista y el reloj ⏱
 *  (horario y días que no viene). El resto de la página sigue siendo solo del ADMIN, y Logs también (RequiereAdmin). */
export function RequiereAdminORendimiento() {
  const { sesion } = useSession()
  const { mostrarError } = useAlerta()
  const permitido = tiene(sesion, 'ADMIN') || tiene(sesion, 'RENDIMIENTO')
  useEffect(() => {
    if (!permitido) mostrarError(MSG_SIN_PERMISOS)
  }, [permitido, mostrarError])
  if (!permitido) return <Navigate to="/reparaciones" replace />
  return <Outlet />
}
