import { useQuery } from '@tanstack/react-query'
import { api, type FilaEstimacionVista, type ObjetivosRendimiento, type TablaPuntos, type VistaTecnicos } from '@/shared/api/client'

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
export function useObjetivos() {
  return useQuery({ queryKey: [...CLAVE_RENDIMIENTO, 'objetivos'], queryFn: () => leer<ObjetivosRendimiento>(api.GET('/api/rendimiento/objetivos')) })
}
export function useTablaPuntos() {
  return useQuery({ queryKey: [...CLAVE_RENDIMIENTO, 'puntos-fila'], queryFn: () => leer<TablaPuntos>(api.GET('/api/rendimiento/puntos-fila')) })
}
export function useEstimacion() {
  return useQuery({ queryKey: [...CLAVE_RENDIMIENTO, 'estimacion'], queryFn: () => leer<FilaEstimacionVista[]>(api.GET('/api/rendimiento/estimacion')) })
}
