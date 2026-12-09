import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, type ImeiAbierto } from '@/shared/api/client'
import { useSession } from '@/shared/session/SessionProvider'
import { tiene } from '@/shared/session/roles'

export const CLAVE_IMEIS_CON_INCIDENCIA = ['incidencias', 'imeis-abiertos'] as const

/** IMEI -> su incidencia abierta (1.6.0). Lo usan IMEIs y Stock de teléfonos para marcar los móviles con incidencia, por eso
 *  vive en `shared`. Solo pregunta con rol LOGISTICA (al TECNICO le daría 403); sin capa de carga ni diálogo de error. */
export function useImeisConIncidencia(): Map<string, ImeiAbierto> {
  const { sesion } = useSession()
  const { data } = useQuery({
    queryKey: CLAVE_IMEIS_CON_INCIDENCIA,
    enabled: tiene(sesion, 'LOGISTICA'),
    queryFn: async () => (await api.GET('/api/incidencias/imeis-abiertos')).data ?? [],
    staleTime: 300_000,
    meta: { sinCapa: true, silenciarError: true },
  })
  return useMemo(() => new Map((data ?? []).map((i) => [i.imei, i])), [data])
}
