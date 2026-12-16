import { useState } from 'react'
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { api, type ListaPedidosVenta, type PedidoVentaVista } from '@/shared/api/client'
import { crearClavesIdempotencia } from '@/shared/lib/clavesIdempotencia'
import { CLAVE_FILAS } from '@/shared/api/nsys'

/** Cuelga de CLAVE_FILAS: picar un IMEI en la celda (usePonerImei recarga las filas de Pedidos) recarga también los pedidos de venta. */
export const CLAVE_VENTAS = [...CLAVE_FILAS, 'ventas'] as const

/** GET /api/ventas/simulador/pedidos: los pedidos de venta (abiertos, o los cerrados con `cerrados`) y el estado del volcado a la
 *  hoja. Con `escribir` encendido refresca cada 20 s para ver el volcado hecho. Con `escribir` apagado la consulta corre UNA vez
 *  al cargar, solo para saberlo, y se queda quieta: sin sondeo, sin recarga al volver el foco ni al picar un IMEI en Pedidos (se
 *  desactiva, y una consulta desactivada no se recarga al invalidar CLAVE_FILAS), y sin diálogo de error. Un fallo NO cuenta como
 *  «probada»: mientras no haya una respuesta buena se reintenta cada 20 s (en silencio) y PedidosPage avisa. Si se enciende el
 *  interruptor, basta recargar la página. */
export function useListaPedidosVenta({ cerrados }: { cerrados: boolean }): UseQueryResult<ListaPedidosVenta | null> {
  const qc = useQueryClient()
  const clave = [...CLAVE_VENTAS, 'pedidos', cerrados]
  const estado = qc.getQueryState<ListaPedidosVenta | null>(clave)
  const probada = !!estado && estado.dataUpdatedAt > 0
  const escribir = estado?.data?.estado.escribir === true
  return useQuery({
    queryKey: clave,
    queryFn: async ({ signal }) => (await api.GET('/api/ventas/simulador/pedidos', { params: { query: { cerrados } }, signal })).data ?? null,
    enabled: !probada || escribir,
    refetchInterval: 20_000,
    meta: { silenciarError: true },
  })
}

/** Mutación de escritura: manda `Idempotency-Key` (misma operación y mismo cuerpo = misma clave, un reintento; la clave se
 *  suelta al terminar bien), devuelve el pedido releído y al terminar recarga el Simulador y las filas de Pedidos. Los fallos
 *  (409 incluido) salen por la vía normal con el mensaje del servidor. */
function useEscritura<V>(operacion: (v: V) => string, cuerpo: (v: V) => unknown, enviar: (v: V, clave: string) => Promise<PedidoVentaVista | undefined>) {
  const qc = useQueryClient()
  const [claves] = useState(() => crearClavesIdempotencia())
  return useMutation({
    mutationFn: async (v: V): Promise<PedidoVentaVista> => {
      const op = operacion(v)
      const data = await enviar(v, claves.para(op, cuerpo(v)))
      if (!data) throw new Error('El servidor no devolvió el pedido')
      claves.hecha(op)
      return data
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: CLAVE_VENTAS })
      void qc.invalidateQueries({ queryKey: CLAVE_FILAS })
    },
  })
}

/** PUT /api/ventas/simulador/lineas/{idFila}/nota */
export function usePonerNota() {
  return useEscritura(
    ({ idFila }: { idFila: number; nota: string | null }) => `nota:${idFila}`,
    ({ nota }) => ({ nota }),
    async ({ idFila, nota }, clave) => (await api.PUT('/api/ventas/simulador/lineas/{idFila}/nota', {
      params: { path: { idFila }, header: { 'Idempotency-Key': clave } }, body: { nota },
    })).data,
  )
}

/** PUT /api/ventas/simulador/lineas/{idFila}/ok */
export function usePonerOk() {
  return useEscritura(
    ({ idFila }: { idFila: number; ok: boolean }) => `ok:${idFila}`,
    ({ ok }) => ({ ok }),
    async ({ idFila, ok }, clave) => (await api.PUT('/api/ventas/simulador/lineas/{idFila}/ok', {
      params: { path: { idFila }, header: { 'Idempotency-Key': clave } }, body: { ok },
    })).data,
  )
}

/** PUT /api/ventas/simulador/pedidos/{orderId}/espera */
export function usePonerEspera() {
  return useEscritura(
    ({ orderId }: { orderId: string; espera: boolean }) => `espera:${orderId}`,
    ({ espera }) => ({ espera }),
    async ({ orderId, espera }, clave) => (await api.PUT('/api/ventas/simulador/pedidos/{orderId}/espera', {
      params: { path: { orderId }, header: { 'Idempotency-Key': clave } }, body: { espera },
    })).data,
  )
}

/** PUT /api/ventas/simulador/pedidos/{orderId}/nota */
export function usePonerNotaPedido() {
  return useEscritura(
    ({ orderId }: { orderId: string; nota: string | null }) => `nota-pedido:${orderId}`,
    ({ nota }) => ({ nota }),
    async ({ orderId, nota }, clave) => (await api.PUT('/api/ventas/simulador/pedidos/{orderId}/nota', {
      params: { path: { orderId }, header: { 'Idempotency-Key': clave } }, body: { nota },
    })).data,
  )
}

/** POST /api/ventas/simulador/lineas/{idFila}/conflicto: la nota difiere entre la hoja y el ERP; `quedarse` dice cuál vale. */
export function useResolverConflicto() {
  return useEscritura(
    ({ idFila }: { idFila: number; quedarse: 'HOJA' | 'ERP' }) => `conflicto:${idFila}`,
    ({ quedarse }) => ({ quedarse }),
    async ({ idFila, quedarse }, clave) => (await api.POST('/api/ventas/simulador/lineas/{idFila}/conflicto', {
      params: { path: { idFila }, header: { 'Idempotency-Key': clave } }, body: { quedarse },
    })).data,
  )
}
