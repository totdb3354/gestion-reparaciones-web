import { useQuery } from '@tanstack/react-query'
import { api, type ContadorIncidencias, type IncidenciaFicha, type IncidenciasLista, type ImportacionesIncidencias } from '@/shared/api/client'

export { useImeisConIncidencia } from '@/shared/api/incidenciasAbiertas'

export const CLAVE_INCIDENCIAS = ['incidencias'] as const

/** GET /api/incidencias: la lista completa (el filtrado se hace en el cliente). Sin diálogo de error: la página enseña el suyo. */
export function useIncidencias() {
  return useQuery<IncidenciasLista | null>({
    queryKey: [...CLAVE_INCIDENCIAS, 'lista'],
    queryFn: async () => (await api.GET('/api/incidencias')).data ?? null,
    refetchOnWindowFocus: false,
    meta: { silenciarError: true },
  })
}

/** GET /api/incidencias/{id}: la ficha. Sin id, no pregunta. */
export function useFichaIncidencia(id: number | null) {
  return useQuery<IncidenciaFicha | null>({
    queryKey: [...CLAVE_INCIDENCIAS, 'ficha', id],
    enabled: id != null,
    queryFn: async () => (await api.GET('/api/incidencias/{id}', { params: { path: { id: id as number } } })).data ?? null,
    meta: { silenciarError: true }, // el panel dice él mismo «Esa incidencia no existe.»
  })
}

/** Incidencias con aviso por tarde, para la insignia del menú. Sondeo cada 2 min, sin capa de carga. */
export function useContadorIncidencias(habilitado: boolean) {
  return useQuery<ContadorIncidencias | null>({
    queryKey: [...CLAVE_INCIDENCIAS, 'contador'],
    enabled: habilitado,
    queryFn: async () => (await api.GET('/api/incidencias/contador')).data ?? null,
    refetchInterval: 120_000,
    meta: { sinCapa: true },
  })
}

/** Importaciones del espejo (el panel «Comprobar»). Solo pregunta con el panel abierto. */
export function useImportacionesIncidencias(abierto: boolean) {
  return useQuery<ImportacionesIncidencias | null>({
    queryKey: [...CLAVE_INCIDENCIAS, 'importaciones'],
    enabled: abierto,
    queryFn: async () => (await api.GET('/api/incidencias/importaciones')).data ?? null,
    meta: { silenciarError: true }, // el panel dice él mismo «No se pudo cargar la comprobación.»
  })
}
