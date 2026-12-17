import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { avisar } from '@/shared/ui/avisos'
import { api, type EstDia, type EstEquipo, type EstMetodo, type EstPeriodos, type EstProductividad, type ValorDificultad } from '@/shared/api/client'

/** Prefijo de todo lo de Estadísticas: invalidarlo recarga las pestañas (spec §6.1: el servidor rehace su foto). */
export const CLAVE_ESTADISTICAS = ['estadisticas'] as const
export const CLAVE_VALORES = ['valores-dificultad'] as const
export type Agrupacion = 'semana' | 'bloque' | 'mes'

const CINCO_MIN = 5 * 60_000
const comun = { staleTime: 60_000, refetchInterval: CINCO_MIN, placeholderData: keepPreviousData } as const

function exigir<T>(data: T | undefined, que = 'las estadísticas'): T {
  if (data === undefined) throw new Error(`No se pudieron cargar ${que}.`)
  return data
}

export function usePeriodos() {
  // La página pone su propio aviso con «Reintentar» (spec §9.3): sin el diálogo general.
  return useQuery<EstPeriodos>({ queryKey: [...CLAVE_ESTADISTICAS, 'periodos'], ...comun, meta: { silenciarError: true },
    queryFn: async () => exigir((await api.GET('/api/estadisticas/periodos')).data) })
}

export function useDia(fecha: string | undefined) {
  // Cada pestaña pone su aviso con «Reintentar» (spec §9.3), como la página con los periodos: sin el diálogo general.
  return useQuery<EstDia>({ queryKey: [...CLAVE_ESTADISTICAS, 'dia', fecha ?? 'hoy'], ...comun, meta: { silenciarError: true },
    queryFn: async () => exigir((await api.GET('/api/estadisticas/dia', { params: { query: fecha ? { fecha } : {} } })).data) })
}

export function useEquipo(periodo: string, agrupacion: Agrupacion) {
  return useQuery<EstEquipo>({ queryKey: [...CLAVE_ESTADISTICAS, 'equipo', periodo, agrupacion], ...comun, meta: { silenciarError: true },
    queryFn: async () => exigir((await api.GET('/api/estadisticas/equipo', { params: { query: { periodo, agrupacion } } })).data) })
}

export function useProductividad(periodo: string, agrupacion: Agrupacion) {
  return useQuery<EstProductividad>({ queryKey: [...CLAVE_ESTADISTICAS, 'productividad', periodo, agrupacion], ...comun, meta: { silenciarError: true },
    queryFn: async () => exigir((await api.GET('/api/estadisticas/productividad', { params: { query: { periodo, agrupacion } } })).data) })
}

export function useMetodo() {
  // La pestaña pone su aviso con «Reintentar» (spec §9.3): sin el diálogo general.
  return useQuery<EstMetodo>({ queryKey: [...CLAVE_ESTADISTICAS, 'metodo'], ...comun, meta: { silenciarError: true },
    queryFn: async () => exigir((await api.GET('/api/estadisticas/metodo')).data) })
}

export function useValores() {
  // El formulario pone su aviso con «Reintentar»: sin el diálogo general. Sin datos es un error, no «cero valores».
  return useQuery<ValorDificultad[]>({ queryKey: CLAVE_VALORES, refetchOnWindowFocus: false, meta: { silenciarError: true },
    queryFn: async () => exigir((await api.GET('/api/valores-dificultad')).data, 'los valores de puntos') })
}

/** Guardar los valores: el servidor apunta el cambio en el Log y rehace la foto; aquí se recarga todo. */
export function useGuardarValores() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (valores: ValorDificultad[]) => { await api.PUT('/api/valores-dificultad', { body: valores }) },
    meta: { silenciarError: true },
    onSuccess: () => {
      // Aquí y no en el formulario: si se cambia de pestaña durante el guardado, el aviso sale igual.
      avisar({ texto: 'Guardado y en el Log. Estadísticas recalculadas.', tipo: 'ok' })
      void qc.invalidateQueries({ queryKey: CLAVE_VALORES })
      void qc.invalidateQueries({ queryKey: CLAVE_ESTADISTICAS })
    },
  })
}
