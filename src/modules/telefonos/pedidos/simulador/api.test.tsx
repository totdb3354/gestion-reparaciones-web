import { renderHook, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { HttpResponse, http } from 'msw'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { crearQueryClient } from '@/shared/api/queryClient'
import { SessionProvider } from '@/shared/session/SessionProvider'
import { guardarSesion } from '@/shared/session/storage'
import { server } from '@/test/server'
import { SESION_SUPER } from '@/test/render'
import type { ListaPedidosVenta, PedidoVentaVista } from '@/shared/api/client'
import { CLAVE_FILAS } from '@/shared/api/nsys'
import { CLAVE_VENTAS, useListaPedidosVenta, usePonerEspera, usePonerNota, usePonerNotaPedido, usePonerOk, useResolverConflicto } from './api'
import { usePonerImei } from '../../api'
import { listaVenta, P6605 } from '../../test/datosSimulador'

function envoltorio() {
  guardarSesion(SESION_SUPER)
  const qc = crearQueryClient({ retry: false })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}><SessionProvider>{children}</SessionProvider></QueryClientProvider>
  )
}

const pedido = (orderId = 'P1'): PedidoVentaVista => ({
  orderId, cliente: 'Ana', fecha: '2026-12-01', origen: 'Amazon', idMarketplace: null, lineaFact: null, formaPago: null,
  facturado: false, enEspera: false, nota: null, lineas: [], complementos: [],
})

type Llamada = { metodo: string; url: string; cuerpo: unknown; clave: string | null }

function espiar(metodo: 'put' | 'post', ruta: string, llamadas: Llamada[]) {
  server.use(http[metodo](ruta, async ({ request }) => {
    llamadas.push({ metodo: request.method, url: new URL(request.url).pathname, cuerpo: await request.json(), clave: request.headers.get('Idempotency-Key') })
    return HttpResponse.json(pedido())
  }))
}

describe('api de la vista Simulador', () => {
  it('CLAVE_VENTAS cuelga de CLAVE_FILAS: picar un IMEI (que recarga las filas) recarga también los pedidos de venta', () => {
    expect(CLAVE_VENTAS.slice(0, CLAVE_FILAS.length)).toEqual([...CLAVE_FILAS])
    expect(CLAVE_VENTAS.length).toBeGreaterThan(CLAVE_FILAS.length)
  })

  it('useListaPedidosVenta devuelve la lista y manda cerrados', async () => {
    const lista: ListaPedidosVenta = {
      estado: { escribir: true, ultimaLectura: null, ultimaPasadaBuena: null, ultimoError: null, pendientes: 0, pendientesViejas: 0 },
      pedidos: [pedido()],
    }
    const cerrados: (string | null)[] = []
    server.use(http.get('*/api/ventas/simulador/pedidos', ({ request }) => {
      cerrados.push(new URL(request.url).searchParams.get('cerrados'))
      return HttpResponse.json(lista)
    }))
    const r = renderHook(() => useListaPedidosVenta({ cerrados: true }), { wrapper: envoltorio() })
    await waitFor(() => expect(r.result.current.data?.pedidos).toHaveLength(1))
    expect(cerrados).toEqual(['true'])
  })

  it('usePonerNota hace PUT de la nota con Idempotency-Key', async () => {
    const llamadas: Llamada[] = []
    espiar('put', '*/api/ventas/simulador/lineas/:id/nota', llamadas)
    const r = renderHook(() => usePonerNota(), { wrapper: envoltorio() })
    await r.result.current.mutateAsync({ idFila: 7, nota: 'Llega 29' })
    expect(llamadas).toHaveLength(1)
    expect(llamadas[0]).toMatchObject({ metodo: 'PUT', url: '/api/ventas/simulador/lineas/7/nota', cuerpo: { nota: 'Llega 29' } })
    expect(llamadas[0].clave).toBeTruthy()
  })

  it('un 409 sale como error con el texto del servidor', async () => {
    server.use(http.put('*/api/ventas/simulador/lineas/:id/nota', () =>
      HttpResponse.json({ message: 'La línea cambió en la hoja' }, { status: 409 })))
    const r = renderHook(() => usePonerNota(), { wrapper: envoltorio() })
    await expect(r.result.current.mutateAsync({ idFila: 7, nota: 'x' })).rejects.toThrow(/La línea cambió en la hoja/)
  })

  it('usePonerOk hace PUT del ok', async () => {
    const llamadas: Llamada[] = []
    espiar('put', '*/api/ventas/simulador/lineas/:id/ok', llamadas)
    const r = renderHook(() => usePonerOk(), { wrapper: envoltorio() })
    await r.result.current.mutateAsync({ idFila: 7, ok: true })
    expect(llamadas[0]).toMatchObject({ metodo: 'PUT', url: '/api/ventas/simulador/lineas/7/ok', cuerpo: { ok: true } })
    expect(llamadas[0].clave).toBeTruthy()
  })

  it('usePonerEspera hace PUT de la espera del pedido', async () => {
    const llamadas: Llamada[] = []
    espiar('put', '*/api/ventas/simulador/pedidos/:id/espera', llamadas)
    const r = renderHook(() => usePonerEspera(), { wrapper: envoltorio() })
    await r.result.current.mutateAsync({ orderId: 'P1', espera: true })
    expect(llamadas[0]).toMatchObject({ metodo: 'PUT', url: '/api/ventas/simulador/pedidos/P1/espera', cuerpo: { espera: true } })
    expect(llamadas[0].clave).toBeTruthy()
  })

  it('usePonerNotaPedido hace PUT de la nota del pedido', async () => {
    const llamadas: Llamada[] = []
    espiar('put', '*/api/ventas/simulador/pedidos/:id/nota', llamadas)
    const r = renderHook(() => usePonerNotaPedido(), { wrapper: envoltorio() })
    await r.result.current.mutateAsync({ orderId: 'P1', nota: 'Esperar' })
    expect(llamadas[0]).toMatchObject({ metodo: 'PUT', url: '/api/ventas/simulador/pedidos/P1/nota', cuerpo: { nota: 'Esperar' } })
    expect(llamadas[0].clave).toBeTruthy()
  })

  it('useResolverConflicto hace POST de quedarse', async () => {
    const llamadas: Llamada[] = []
    espiar('post', '*/api/ventas/simulador/lineas/:id/conflicto', llamadas)
    const r = renderHook(() => useResolverConflicto(), { wrapper: envoltorio() })
    await r.result.current.mutateAsync({ idFila: 7, quedarse: 'HOJA' })
    expect(llamadas[0]).toMatchObject({ metodo: 'POST', url: '/api/ventas/simulador/lineas/7/conflicto', cuerpo: { quedarse: 'HOJA' } })
    expect(llamadas[0].clave).toBeTruthy()
  })

  it('quitar el IMEI de una línea con OK la enseña sin OK al momento (el servidor quita los dos)', async () => {
    guardarSesion(SESION_SUPER)
    const qc = crearQueryClient({ retry: false })
    const clave = [...CLAVE_VENTAS, 'pedidos', false]
    qc.setQueryData<ListaPedidosVenta>(clave, listaVenta([P6605]))
    const linea = P6605.lineas[0]
    expect(linea.ok).toBe(true)
    server.use(http.put('*/api/pedidos/filas/:id/imei', () => HttpResponse.json({ ...linea.fila, imei: null })))
    const r = renderHook(() => usePonerImei(), {
      wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}><SessionProvider>{children}</SessionProvider></QueryClientProvider>,
    })
    r.result.current.mutate({ idFila: linea.fila.idFila, imei: null, imeiAnterior: linea.fila.imei ?? '', clave: 'k1' })
    await waitFor(() => expect(qc.getQueryData<ListaPedidosVenta>(clave)?.pedidos[0].lineas[0].fila.imei).toBeNull())
    expect(qc.getQueryData<ListaPedidosVenta>(clave)?.pedidos[0].lineas[0].ok).toBe(false)
  })
})
