import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query'
import { useCallback } from 'react'
import { api, type DiaHorario, type PeriodoHorario } from '@/shared/api/client'
import { CLAVE_TECNICOS_LITERAL, CLAVE_USUARIOS } from '../api'
import { MSG_ERROR_REGISTRO, MSG_ERROR_RESTABLECER } from './textos'
import type { CuerpoAlta, RolPantalla } from './validacion'

/** Tras una escritura con éxito (spec 6, §7): la tabla de esta página (['usuarios', …]) y los combos y listas de técnicos
 *  del resto de la web (['tecnicos', …]): dar o quitar Técnico cambia a quién se le puede asignar trabajo. */
function useRecargaUsuarios(): () => void {
  const qc = useQueryClient()
  return useCallback(() => {
    void qc.invalidateQueries({ queryKey: CLAVE_USUARIOS })
    void qc.invalidateQueries({ queryKey: CLAVE_TECNICOS_LITERAL })
  }, [qc])
}

/** Las escrituras silencian el diálogo global: el error va a la línea inline de la página o al diálogo (spec 6, G9). El
 *  corte de conexión lo sigue avisando el MutationCache. Recargan solo si salen bien. */
/** `clave` va en la cabecera Idempotency-Key (la da la página con crearClavesIdempotencia). Devuelve la contraseña
 *  temporal generada por el servidor. `gcTime: 0` y el `reset()` de la página la sacan de la caché de mutaciones en
 *  cuanto la ventana la recoge: solo debe existir mientras se enseña. */
export function useRegistrar(): UseMutationResult<string, Error, { cuerpo: CuerpoAlta; clave: string }> {
  const recargar = useRecargaUsuarios()
  return useMutation({
    mutationFn: async ({ cuerpo, clave }: { cuerpo: CuerpoAlta; clave: string }) => {
      const { data } = await api.POST('/api/usuarios', { params: { header: { 'Idempotency-Key': clave } }, body: cuerpo })
      const password = data?.value
      if (typeof password !== 'string' || password === '') throw new Error(MSG_ERROR_REGISTRO)
      return password
    },
    gcTime: 0,
    meta: { silenciarError: true },
    onSuccess: recargar,
  })
}

/** Cambia los roles marcados (1.4.0). La persona afectada tendrá que volver a entrar (su sesión lleva los de antes). */
export function useCambiarRoles(): UseMutationResult<void, Error, { idUsu: number; roles: RolPantalla[] }> {
  const recargar = useRecargaUsuarios()
  return useMutation({
    mutationFn: async ({ idUsu, roles }: { idUsu: number; roles: RolPantalla[] }) => {
      await api.PUT('/api/usuarios/{idUsu}/roles', { params: { path: { idUsu } }, body: { roles } })
    },
    meta: { silenciarError: true },
    onSuccess: recargar,
  })
}

export function useCambiarActivo(): UseMutationResult<void, Error, { idUsu: number; activar: boolean }> {
  const recargar = useRecargaUsuarios()
  return useMutation({
    mutationFn: async ({ idUsu, activar }: { idUsu: number; activar: boolean }) => {
      const params = { path: { idUsu } }
      if (activar) await api.PATCH('/api/usuarios/{idUsu}/activar', { params })
      else await api.PATCH('/api/usuarios/{idUsu}/desactivar', { params })
    },
    meta: { silenciarError: true },
    onSuccess: recargar,
  })
}

export function useEliminar(): UseMutationResult<void, Error, { idUsu: number }> {
  const recargar = useRecargaUsuarios()
  return useMutation({
    mutationFn: async ({ idUsu }: { idUsu: number }) => {
      await api.DELETE('/api/usuarios/{idUsu}', { params: { path: { idUsu } } })
    },
    meta: { silenciarError: true },
    onSuccess: recargar,
  })
}

/** Lectura bajo demanda antes de borrar (no es una consulta de caché: la pide la papelera en cada clic, como el JavaFX). */
export async function consultarTieneHistorial(idUsu: number): Promise<boolean> {
  const { data } = await api.GET('/api/usuarios/{idUsu}/tiene-historial', { params: { path: { idUsu } } })
  return data?.value === true
}

/**
 * Contraseña temporal para otro usuario (spec sp7b §5.4). Función suelta y no `useMutation` a propósito: la contraseña
 * entregada solo debe existir mientras la pantalla la enseña, y la caché de mutaciones la conservaría en memoria después.
 * Tampoco invalida nada: la tabla de usuarios no muestra esta marca. Sin Idempotency-Key: cada llamada entrega una distinta,
 * así que un reintento a ciegas no es lo que quiere quien la pide.
 */
export async function entregarPasswordTemporal(idUsu: number): Promise<string> {
  const { data } = await api.POST('/api/usuarios/{idUsu}/password-temporal', { params: { path: { idUsu } } })
  const password = data?.value
  if (typeof password !== 'string' || password === '') throw new Error(MSG_ERROR_RESTABLECER)
  return password
}

/** Periodos del horario de un técnico (1.11.0). Cuelga de CLAVE_USUARIOS: cualquier escritura de la página la recarga. */
export const claveHorario = (idUsu: number) => [...CLAVE_USUARIOS, 'horario', idUsu] as const

export function usePeriodosHorario(idUsu: number): UseQueryResult<PeriodoHorario[]> {
  return useQuery({
    queryKey: claveHorario(idUsu),
    queryFn: async () => {
      const { data } = await api.GET('/api/usuarios/{idUsu}/horario', { params: { path: { idUsu } } })
      return data ?? []
    },
    meta: { silenciarError: true },
  })
}

type GuardarPeriodo = { idUsu: number; desde: string; taller: boolean; dias: DiaHorario[] | null }

/** Crea o sustituye el periodo de ese «desde». Sin Idempotency-Key: repetirlo deja lo mismo. */
export function useGuardarPeriodo(): UseMutationResult<PeriodoHorario[], Error, GuardarPeriodo> {
  const recargar = useRecargaUsuarios()
  return useMutation({
    mutationFn: async ({ idUsu, desde, taller, dias }: GuardarPeriodo) => {
      const { data } = await api.PUT('/api/usuarios/{idUsu}/horario/{desde}', {
        params: { path: { idUsu, desde } }, body: { taller, dias },
      })
      return data ?? []
    },
    meta: { silenciarError: true },
    onSuccess: recargar,
  })
}

export function useBorrarPeriodo(): UseMutationResult<void, Error, { idUsu: number; desde: string }> {
  const recargar = useRecargaUsuarios()
  return useMutation({
    mutationFn: async ({ idUsu, desde }: { idUsu: number; desde: string }) => {
      await api.DELETE('/api/usuarios/{idUsu}/horario/{desde}', { params: { path: { idUsu, desde } } })
    },
    meta: { silenciarError: true },
    onSuccess: recargar,
  })
}

/** 1.12.0: cambia el papel en estadísticas. El servidor lo apunta en el Log y recalcula las estadísticas, así que además
 *  de la lista se recargan las consultas de Estadísticas (prefijo ['estadisticas']). */
export function useCambiarPapel(): UseMutationResult<void, Error, { idUsu: number; papel: string }> {
  const recargar = useRecargaUsuarios()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ idUsu, papel }: { idUsu: number; papel: string }) => {
      await api.PUT('/api/usuarios/{idUsu}/papel-estadistica', { params: { path: { idUsu } }, body: { papel } })
    },
    meta: { silenciarError: true },
    onSuccess: () => {
      recargar()
      // Literal: un módulo no importa de otro (CLAVE_ESTADISTICAS vive en modules/estadisticas/api).
      void qc.invalidateQueries({ queryKey: ['estadisticas'] })
    },
  })
}
