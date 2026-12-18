import { useEffect } from 'react'
import { Navigate, Outlet } from 'react-router'
import { MSG_SIN_PERMISOS } from '@/shared/api/errors'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import { useAlerta } from '@/shared/ui/AlertaProvider'

/** Estadísticas › Rendimiento: solo RENDIMIENTO (el admin lo tiene). Copiado porque un módulo no importa de otro. */
export function RequiereRendimiento() {
  const { sesion } = useSession()
  const { mostrarError } = useAlerta()
  const permitido = tiene(sesion, 'RENDIMIENTO')
  useEffect(() => {
    if (!permitido) mostrarError(MSG_SIN_PERMISOS)
  }, [permitido, mostrarError])
  if (!permitido) return <Navigate to="/reparaciones" replace />
  return <Outlet />
}
