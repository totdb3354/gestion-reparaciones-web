import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type CambioValor, type Calculo, type Dias100, type FilaEstimacionVista, type ObjetivosRendimiento, type PreviaObjetivo, type TablaPuntos, type VistaTecnicos } from '@/shared/api/client'
import { CLAVE_CARGA_TECNICOS } from '@/shared/api/cargaTecnicos'

/** Raíz de las consultas de Estadísticas › Rendimiento: una escritura recarga todo lo de debajo. */
export const CLAVE_RENDIMIENTO = ['rendimiento'] as const

async function leer<T>(p: Promise<{ data?: T }>): Promise<T> {
  const { data } = await p
  if (data === undefined) throw new Error('Respuesta vacía del servidor.')
  return data
}

export function useVistaTecnicos() {
  return useQuery({ queryKey: [...CLAVE_RENDIMIENTO, 'tecnicos'], queryFn: () => leer<VistaTecnicos>(api.GET('/api/rendimiento/tecnicos')) })
}
/** `enabled: false` no pide nada (Técnicos solo los necesita en un mes sin sus valores guardados). */
export function useObjetivos({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({ queryKey: [...CLAVE_RENDIMIENTO, 'objetivos'], enabled, queryFn: () => leer<ObjetivosRendimiento>(api.GET('/api/rendimiento/objetivos')) })
}
export function useTablaPuntos() {
  return useQuery({ queryKey: [...CLAVE_RENDIMIENTO, 'puntos-fila'], queryFn: () => leer<TablaPuntos>(api.GET('/api/rendimiento/puntos-fila')) })
}
export function useEstimacion() {
  return useQuery({ queryKey: [...CLAVE_RENDIMIENTO, 'estimacion'], queryFn: () => leer<FilaEstimacionVista[]>(api.GET('/api/rendimiento/estimacion')) })
}

/** «Días al 100 %» (spec 2026-12-29-progreso-tecnicos §5.2). `mes`: el del calendario («2026-11»); null = el actual. Mientras llega otro mes
 *  se queda el que había. */
export function useDias100(mes: string | null, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [...CLAVE_RENDIMIENTO, 'dias-100', mes],
    enabled,
    placeholderData: keepPreviousData,
    queryFn: () => leer<Dias100>(api.GET('/api/rendimiento/dias-100', { params: { query: mes === null ? {} : { mes } } })),
  })
}

/** Escrituras de Rendimiento: el error va dentro del diálogo de confirmación (silencian el global) y una escritura recarga la
 *  vista entera, más la carga de técnicos: cambiar la tabla de puntos rehace niveles, objetivos y la barra del panel. */
function useRecargaRendimiento() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: CLAVE_RENDIMIENTO })
    void qc.invalidateQueries({ queryKey: CLAVE_CARGA_TECNICOS })
  }
}

export function useGuardarPuntos() {
  const recargar = useRecargaRendimiento()
  return useMutation({
    mutationFn: async (cambios: CambioValor[]) => { await api.PUT('/api/rendimiento/puntos-fila', { body: cambios }) },
    meta: { silenciarError: true },
    onSuccess: recargar,
  })
}

export function useGuardarEstimacion() {
  const recargar = useRecargaRendimiento()
  return useMutation({
    mutationFn: async (cambios: CambioValor[]) => { await api.PUT('/api/rendimiento/estimacion', { body: cambios }) },
    meta: { silenciarError: true },
    onSuccess: recargar,
  })
}

/** La calculadora de piezas de un mismo teléfono, con la tabla guardada. */
export function useCalcular() {
  return useMutation({
    mutationFn: (claves: string[]) => leer<Calculo>(api.POST('/api/rendimiento/calculadora', { body: claves })),
    meta: { silenciarError: true },
  })
}

/** Vista previa de los objetivos con otros valores: no guarda nada. */
export function usePreviaObjetivos() {
  return useMutation({
    mutationFn: (o: ObjetivosRendimiento) => leer<PreviaObjetivo[]>(api.POST('/api/rendimiento/objetivos/previa', { body: o })),
    meta: { silenciarError: true },
  })
}

export function useGuardarObjetivos() {
  const recargar = useRecargaRendimiento()
  return useMutation({
    mutationFn: async (o: ObjetivosRendimiento) => { await api.PUT('/api/rendimiento/objetivos', { body: o }) },
    meta: { silenciarError: true },
    onSuccess: recargar,
  })
}
