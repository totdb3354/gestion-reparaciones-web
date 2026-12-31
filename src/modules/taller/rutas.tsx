import { useEffect } from 'react'
import { ClipboardList, History, Smartphone, Wrench } from 'lucide-react'
import { Navigate, Outlet } from 'react-router'
import { MSG_SIN_PERMISOS } from '@/shared/api/errors'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'
import type { Sesion } from '@/shared/session/storage'
import { useAlerta } from '@/shared/ui/AlertaProvider'
import type { Enlace } from '@/shared/lib/enlaces'

export type EnlaceTaller = Enlace

/** Columna lateral de Reparaciones: Asignaciones · Pendientes · Historial · IMEIs. Con LOGISTICA (que el ADMIN incluye),
 *  Asignaciones, Historial e IMEIs (estos dos, solo con ella desde la 1.21.0); con TECNICO y su ficha, Pendientes. */
// eslint-disable-next-line react-refresh/only-export-components -- la función vive con las rutas que la usan, patrón del proyecto
export function enlacesReparaciones(sesion: Sesion | null): EnlaceTaller[] {
  const enlaces: EnlaceTaller[] = []
  const logistica = tiene(sesion, 'LOGISTICA')
  if (logistica) enlaces.push({ to: '/reparaciones/asignaciones', label: 'Asignaciones', icono: ClipboardList, badge: 'asignaciones' })
  if (tiene(sesion, 'TECNICO') && sesion?.idTec != null) enlaces.push({ to: '/reparaciones/pendientes', label: 'Pendientes', icono: Wrench, badge: 'pendientes' })
  if (logistica) enlaces.push({ to: '/reparaciones/historial', label: 'Historial', icono: History }, { to: '/reparaciones/imeis', label: 'IMEIs', icono: Smartphone })
  return enlaces
}

/** A dónde entra cada uno (spec 2026-12-29-progreso-tecnicos §8): ADMIN, Historial; LOGISTICA, Asignaciones; TECNICO con ficha,
 *  Mis pendientes; RENDIMIENTO, Carga por puntos; cualquier otro, Stock. Cada destino lo tiene que poder abrir quien llega a
 *  él: si no, su guarda lo devolvería aquí y sería una vuelta en bucle (lo comprueba app/router.test.tsx). */
function rutaInicio(sesion: Sesion | null): string {
  if (tiene(sesion, 'LOGISTICA')) return tiene(sesion, 'ADMIN') ? '/reparaciones/historial' : '/reparaciones/asignaciones'
  if (tiene(sesion, 'TECNICO') && sesion?.idTec != null) return '/reparaciones/pendientes'
  if (tiene(sesion, 'RENDIMIENTO')) return '/estadisticas/rendimiento'
  return '/stock'
}

/** Entrada por rol al pulsar "Reparaciones" y tras el login. */
export function InicioReparaciones() {
  const { sesion } = useSession()
  return <Navigate to={rutaInicio(sesion)} replace />
}

/** Pendientes exige el rol TECNICO y su ficha en sesión: sin ellos (el ADMIN, logística) cada uno va a su entrada. */
export function RequiereTecnico() {
  const { sesion } = useSession()
  if (!tiene(sesion, 'TECNICO') || sesion?.idTec == null) return <Navigate to={rutaInicio(sesion)} replace />
  return <Outlet />
}

/** Asignaciones y, desde la 1.21.0, Historial e IMEIs (con sus formularios de editar): solo con LOGISTICA, que el ADMIN
 *  incluye; el servidor pide lo mismo. Sin ella no salen en el lateral, así que solo se llega por URL: aviso genérico y a
 *  /reparaciones, que ya reparte por rol. */
export function RequiereSupertecnicoOAdmin() {
  const { sesion } = useSession()
  const { mostrarError } = useAlerta()
  const permitido = tiene(sesion, 'LOGISTICA')
  useEffect(() => {
    if (!permitido) mostrarError(MSG_SIN_PERMISOS)
  }, [permitido, mostrarError])
  if (!permitido) return <Navigate to="/reparaciones" replace />
  return <Outlet />
}
