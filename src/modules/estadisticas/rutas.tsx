import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { MSG_SIN_PERMISOS } from '@/shared/api/errors'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import { useAlerta } from '@/shared/ui/AlertaProvider'

/** Estadísticas › Rendimiento (1.12.0): solo ADMIN, como en el servidor. Quien llega por la dirección recibe el aviso
 *  genérico y vuelve a /reparaciones. Mismo patrón que RequiereAdmin de gestion/rutas.tsx, copiado porque un módulo no importa de otro. */
export function RequiereAdminEstadisticas() {
  const { sesion } = useSession()
  const { mostrarError } = useAlerta()
  const permitido = tiene(sesion, 'ADMIN')
  useEffect(() => {
    if (!permitido) mostrarError(MSG_SIN_PERMISOS)
  }, [permitido, mostrarError])
  if (!permitido) return <Navigate to="/reparaciones" replace />
  return <Outlet />
}

/** /estadisticas (o una pestaña desconocida) -> /estadisticas/dia, conservando el periodo y el día de la dirección. */
export function RedirigirADia() {
  const { search } = useLocation()
  return <Navigate to={{ pathname: '/estadisticas/dia', search }} replace />
}
