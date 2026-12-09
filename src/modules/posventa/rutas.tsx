import { useEffect } from 'react'
import { LifeBuoy } from 'lucide-react'
import { Navigate, Outlet } from 'react-router'
import type { Enlace } from '@/shared/lib/enlaces'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import type { Sesion } from '@/shared/session/storage'
import { useAlerta } from '@/shared/ui/AlertaProvider'
import { MSG_SIN_ACCESO } from './incidencias/textos'

/** Grupo «Posventa» (1.6.0): «Incidencias» solo con LOGISTICA (el ADMIN la tiene entre sus roles efectivos). */
// eslint-disable-next-line react-refresh/only-export-components -- la función vive con las rutas que la usan, patrón del proyecto
export function enlacesPosventa(sesion: Sesion | null): Enlace[] {
  return tiene(sesion, 'LOGISTICA')
    ? [{ to: '/posventa/incidencias', label: 'Incidencias', icono: LifeBuoy, badge: 'incidencias' }]
    : []
}

/** Sin LOGISTICA, el aviso y vuelta a /reparaciones. Mismo mecanismo que RequiereAccesoTelefonos. */
export function RequiereAccesoPosventa() {
  const { sesion } = useSession()
  const { mostrarError } = useAlerta()
  const permitido = tiene(sesion, 'LOGISTICA')
  useEffect(() => {
    if (!permitido) mostrarError(MSG_SIN_ACCESO)
  }, [permitido, mostrarError])
  if (!permitido) return <Navigate to="/reparaciones" replace />
  return <Outlet />
}
