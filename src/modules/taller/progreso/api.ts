import { useQuery } from '@tanstack/react-query'
import { CLAVE_CARGA_TECNICOS } from '@/shared/api/cargaTecnicos'
import { api, type MiProgreso } from '@/shared/api/client'
import { INTERVALO_CARGA_MS, useIntervaloRefrescoTaller } from '@/shared/api/refresco'
import { tiene } from '@/shared/session/roles'
import { useSession } from '@/shared/session/SessionProvider'

/** Cuelga de la clave de la carga a propósito: lo que recarga el panel (cualquier escritura, los avisos en directo) recarga también esto. */
export const CLAVE_MI_PROGRESO = [...CLAVE_CARGA_TECNICOS, 'mia'] as const

/** El progreso de hoy del técnico de la sesión (spec 2026-12-29-progreso-tecnicos §6.5). Solo lo pide quien tiene TECNICO y su ficha.
 *  Un fallo no avisa de nada: se queda lo último o, sin datos, `null` y no se pinta (404: servidor anterior; 503: sin carga en puntos). */
export function useMiProgreso(): { progreso: MiProgreso | null } {
  const { sesion } = useSession()
  const esTecnico = tiene(sesion, 'TECNICO') && sesion?.idTec != null
  const intervalo = useIntervaloRefrescoTaller(esTecnico, INTERVALO_CARGA_MS)
  const { data } = useQuery({
    queryKey: CLAVE_MI_PROGRESO,
    queryFn: async (): Promise<MiProgreso | null> => (await api.GET('/api/mi-progreso')).data ?? null,
    enabled: esTecnico,
    refetchInterval: intervalo,
    meta: { silenciarError: true, sinCapa: true },
  })
  return { progreso: esTecnico && data?.visible ? data : null }
}
