import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from '@tanstack/react-query'
import { api, type Componente, type PesosPrevision } from '@/shared/api/client'
import { useIntervaloRefresco } from '@/shared/api/refresco'
import { ordenarStock } from './filtros'

export const CLAVE_COMPONENTES_GESTIONADOS = ['componentes', 'gestionados'] as const
/** Clave con la que la campana (modules/taller/notificaciones) consulta el mismo endpoint: se invalida también para que
 *  las alertas se recalculen tras editar stock. Literal a propósito: un módulo no importa de otro (regla de lint). */
const CLAVE_CAMPANA_COMPONENTES = ['notificaciones', 'componentes'] as const

/** GET /api/componentes/gestionados, la única petición de "Stock actual" (inventario §2): tabla, filtros, donut y pie
 *  salen de aquí. `activo = false` congela el sondeo y el refetch por foco con un menú o un diálogo abiertos (D4 del 3a). */
export function useComponentesStock({ activo }: { activo: boolean }): UseQueryResult<Componente[]> {
  const intervalo = useIntervaloRefresco(activo)
  return useQuery({
    queryKey: CLAVE_COMPONENTES_GESTIONADOS,
    queryFn: async () => ordenarStock((await api.GET('/api/componentes/gestionados')).data ?? []),
    refetchInterval: intervalo,
    refetchOnWindowFocus: activo,
  })
}

/** Barra "Pedido" del gráfico por SKU (inventario §8): solo se pide para ADMIN y SUPERTECNICO. */
export async function pedirCantidadEnCamino(idCom: number): Promise<number> {
  const { data } = await api.GET('/api/compras/cantidad-en-camino/{idCom}', { params: { path: { idCom } } })
  return data?.value ?? 0
}

/** Invalida `['componentes', …]` (tabla de Stock) y la clave de la campana. Los agrupados del formulario van con otra
 *  clave (`['formulario', …]`) y no se tocan: el formulario los recarga al abrirse. */
function useRecarga() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: ['componentes'] })
    void qc.invalidateQueries({ queryKey: CLAVE_CAMPANA_COMPONENTES })
  }
}

/** PUT con el cuerpo que el cliente reenvía tal cual (tipo, mínimo y updatedAt sin cambios). Su 409 lo traduce la vista
 *  ("El componente fue modificado mientras editabas…"), así que silencia el diálogo global. */
export function useEditarStock(): UseMutationResult<unknown, unknown, { c: Componente; stock: number }> {
  const recargar = useRecarga()
  return useMutation({
    mutationFn: ({ c, stock }: { c: Componente; stock: number }) =>
      api.PUT('/api/componentes/{idCom}', { params: { path: { idCom: c.idCom } }, body: { tipo: c.tipo, stock, stockMinimo: c.stockMinimo, updatedAt: c.updatedAt } }),
    meta: { silenciarError: true },
    onSettled: recargar,
  })
}

/** Su 422 se pinta dentro del diálogo (spec §8) y el resto de errores los muestra la vista a mano: silencia el diálogo
 *  global para que el aviso no salga dos veces. */
export function useAjustarMinimo(): UseMutationResult<unknown, unknown, { idCom: number; stockMinimo: number }> {
  const recargar = useRecarga()
  return useMutation({
    mutationFn: ({ idCom, stockMinimo }: { idCom: number; stockMinimo: number }) =>
      api.PATCH('/api/componentes/{idCom}/stock-minimo', { params: { path: { idCom } }, body: { stockMinimo } }),
    meta: { silenciarError: true },
    onSettled: recargar,
  })
}

type MarcaAutoPedido = { idCom: number; autoPedido: boolean }

/** Casilla «Auto» de Stock (spec 0.9.6 §4.3): se ve marcada al momento (en la fila del master y en sus slaves, que
 *  comparten la marca); si el PATCH falla vuelve a como estaba y el error lo enseña el diálogo global. */
export function useMarcarAutoPedido(): UseMutationResult<unknown, unknown, MarcaAutoPedido, { antes: Componente[] | undefined }> {
  const qc = useQueryClient()
  const recargar = useRecarga()
  return useMutation({
    // Mismo scope = TanStack Query las ejecuta en serie: con dos clics seguidos los PATCH llegan al servidor en el orden
    // de los clics y la BD acaba con el último valor (sin scope irían en paralelo y podrían cruzarse).
    scope: { id: 'auto-pedido' },
    mutationFn: ({ idCom, autoPedido }: MarcaAutoPedido) =>
      api.PATCH('/api/componentes/{idCom}/auto-pedido', { params: { path: { idCom } }, body: { autoPedido } }),
    onMutate: async ({ idCom, autoPedido }: MarcaAutoPedido) => {
      await qc.cancelQueries({ queryKey: CLAVE_COMPONENTES_GESTIONADOS })
      const antes = qc.getQueryData<Componente[]>(CLAVE_COMPONENTES_GESTIONADOS)
      // `updatedAt`: el pintado no es un refresco del servidor; sin esto la etiqueta del pie diría «Actualizado <ahora>».
      qc.setQueryData<Componente[]>(CLAVE_COMPONENTES_GESTIONADOS, (ls) =>
        ls?.map((c) => (c.idCom === idCom || c.idComMaster === idCom ? { ...c, autoPedido } : c)),
      { updatedAt: qc.getQueryState(CLAVE_COMPONENTES_GESTIONADOS)?.dataUpdatedAt })
      return { antes }
    },
    onError: (_e, _v, contexto) => {
      if (contexto?.antes !== undefined)
        qc.setQueryData(CLAVE_COMPONENTES_GESTIONADOS, contexto.antes, { updatedAt: qc.getQueryState(CLAVE_COMPONENTES_GESTIONADOS)?.dataUpdatedAt })
    },
    onSettled: recargar,
  })
}

export function useSetActivoComponente(): UseMutationResult<unknown, unknown, { idCom: number; activo: boolean }> {
  const recargar = useRecarga()
  return useMutation({
    mutationFn: ({ idCom, activo }: { idCom: number; activo: boolean }) =>
      api.PATCH('/api/componentes/{idCom}/activo', { params: { path: { idCom } }, body: { activo } }),
    onSettled: recargar,
  })
}

/** "Solicitar pieza": sin recarga ni aviso al terminar (calco, inventario §9.4). `clave` va en la cabecera
 *  Idempotency-Key: la da la página con crearClavesIdempotencia (misma clave mientras el cuerpo no cambie). */
export function useSolicitarPieza(): UseMutationResult<unknown, unknown, { idCom: number; descripcion: string | null; clave: string }> {
  return useMutation({
    mutationFn: ({ idCom, descripcion, clave }: { idCom: number; descripcion: string | null; clave: string }) =>
      api.POST('/api/solicitudes-stock', { params: { header: { 'Idempotency-Key': clave } }, body: { idCom, descripcion } }),
  })
}

export const CLAVE_PARAMETROS_PREVISION = ['parametros', 'prevision'] as const

/** GET /api/parametros/prevision (solo ADMIN): se pide al abrir el diálogo, siempre fresco. Sin refetch por foco: una
 *  recarga con el diálogo abierto pisaría lo que el administrador está tecleando. */
export function useParametrosPrevision(abierto: boolean): UseQueryResult<PesosPrevision | null> {
  return useQuery({
    queryKey: CLAVE_PARAMETROS_PREVISION,
    queryFn: async () => (await api.GET('/api/parametros/prevision')).data ?? null,
    enabled: abierto,
    staleTime: 0,
    refetchOnWindowFocus: false,
  })
}

/** Su 422 se pinta dentro del diálogo; al terminar se recarga Stock (la previsión cambia con los pesos). */
export function useGuardarParametrosPrevision(): UseMutationResult<unknown, unknown, PesosPrevision> {
  const recargar = useRecarga()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (pesos: PesosPrevision) => api.PUT('/api/parametros/prevision', { body: pesos }),
    meta: { silenciarError: true },
    onSettled: () => {
      recargar()
      void qc.invalidateQueries({ queryKey: CLAVE_PARAMETROS_PREVISION })
    },
  })
}
