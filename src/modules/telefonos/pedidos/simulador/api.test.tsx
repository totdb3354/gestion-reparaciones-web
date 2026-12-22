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
import type { CatalogoVentas } from '@/shared/api/client'
import {
  CLAVE_VENTAS, useCancelarPedidoVenta, useCatalogoVentas, useCrearPedidoVenta, useEditarPedidoVenta, useQuitarLineaVenta, useListaPedidosVenta, usePonerEspera, usePonerNota, usePonerNotaPedido, usePonerOk, useResolverConflicto,
} from './api'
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
  facturado: false, enEspera: false, nota: null, lineas: [], complementos: [], editable: true, numeroCambiadoDe: null,
})

type Llamada = { metodo: string; url: string; cuerpo: unknown; clave: string | null }

function espiar(metodo: 'put' | 'post' | 'delete', ruta: string, llamadas: Llamada[]) {
  server.use(http[metodo](ruta, async ({ request }) => {
    llamadas.push({ metodo: request.method, url: new URL(request.url).pathname, cuerpo: request.method === 'DELETE' ? null : await request.json(), clave: request.headers.get('Idempotency-Key') })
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

  it('useCatalogoVentas lee el catálogo', async () => {
    const cat: CatalogoVentas = { moviles: ['i13128RosaA100'], complementos: ['GLS24'], clientes: ['Cliente Uno SL'] }
    server.use(http.get('*/api/ventas/simulador/catalogo', () => HttpResponse.json(cat)))
    const r = renderHook(() => useCatalogoVentas(), { wrapper: envoltorio() })
    await waitFor(() => expect(r.result.current.data).toEqual(cat))
  })

  it('una escritura de ventas no recarga el catálogo', async () => {
    let cargas = 0
    server.use(http.get('*/api/ventas/simulador/catalogo', () => { cargas++; return HttpResponse.json({ moviles: [], complementos: [], clientes: [] }) }))
    server.use(http.put('*/api/ventas/simulador/pedidos/:id/nota', () => HttpResponse.json(pedido())))
    const r = renderHook(() => ({ cat: useCatalogoVentas(), nota: usePonerNotaPedido() }), { wrapper: envoltorio() })
    await waitFor(() => expect(r.result.current.cat.data).toBeTruthy())
    await r.result.current.nota.mutateAsync({ orderId: 'P1', nota: 'x' })
    await new Promise(res => setTimeout(res, 50))
    expect(cargas).toBe(1)
  })

  it('useCrearPedidoVenta hace POST de cliente y líneas con Idempotency-Key', async () => {
    const llamadas: Llamada[] = []
    espiar('post', '*/api/ventas/simulador/pedidos', llamadas)
    const lineas = [{ idVFila: 0, sku: 'i13128RosaA100', cantidad: 2 }]
    const r = renderHook(() => useCrearPedidoVenta(), { wrapper: envoltorio() })
    await r.result.current.mutateAsync({ cliente: 'Cliente Uno SL', lineas })
    expect(llamadas[0]).toMatchObject({ metodo: 'POST', url: '/api/ventas/simulador/pedidos', cuerpo: { cliente: 'Cliente Uno SL', lineas } })
    expect(llamadas[0].clave).toBeTruthy()
  })

  it('useCrearPedidoVenta: tras un 500, el reintento con el mismo cuerpo lleva la MISMA clave; tras crearlo, otro pedido lleva otra', async () => {
    const claves: (string | null)[] = []
    server.use(http.post('*/api/ventas/simulador/pedidos', ({ request }) => {
      claves.push(request.headers.get('Idempotency-Key'))
      return claves.length === 1 ? HttpResponse.json({ message: 'Error interno' }, { status: 500 }) : HttpResponse.json(pedido())
    }))
    const cuerpo = { cliente: 'Cliente Uno SL', lineas: [{ idVFila: null, sku: 'GLS24', cantidad: 1 }] }
    const r = renderHook(() => useCrearPedidoVenta(), { wrapper: envoltorio() })
    await expect(r.result.current.mutateAsync(cuerpo)).rejects.toThrow()
    await r.result.current.mutateAsync(cuerpo)
    await r.result.current.mutateAsync(cuerpo)
    expect(claves).toHaveLength(3)
    expect(claves[0]).toBeTruthy()
    expect(claves[1]).toBe(claves[0])
    expect(claves[2]).toBeTruthy()
    expect(claves[2]).not.toBe(claves[1])
  })

  it('useEditarPedidoVenta hace PUT de las líneas del pedido', async () => {
    const llamadas: Llamada[] = []
    espiar('put', '*/api/ventas/simulador/pedidos/:id/lineas', llamadas)
    const lineas = [{ idVFila: 5, sku: 'GLS24', cantidad: 1 }]
    const r = renderHook(() => useEditarPedidoVenta(), { wrapper: envoltorio() })
    await r.result.current.mutateAsync({ orderId: 'P1', lineas })
    expect(llamadas[0]).toMatchObject({ metodo: 'PUT', url: '/api/ventas/simulador/pedidos/P1/lineas', cuerpo: { cliente: '', lineas } })
    expect(llamadas[0].clave).toBeTruthy()
  })

  it('useQuitarLineaVenta hace DELETE de la línea', async () => {
    const llamadas: Llamada[] = []
    espiar('delete', '*/api/ventas/simulador/pedidos/:id/lineas/:v', llamadas)
    const r = renderHook(() => useQuitarLineaVenta(), { wrapper: envoltorio() })
    await r.result.current.mutateAsync({ orderId: 'P1', idVFila: 9 })
    expect(llamadas[0]).toMatchObject({ metodo: 'DELETE', url: '/api/ventas/simulador/pedidos/P1/lineas/9' })
    expect(llamadas[0].clave).toBeTruthy()
  })

  it('useCancelarPedidoVenta resuelve null con 204 (cancelado del todo)', async () => {
    let clave: string | null = null
    server.use(http.post('*/api/ventas/simulador/pedidos/:id/cancelar', ({ request }) => {
      clave = request.headers.get('Idempotency-Key')
      return new HttpResponse(null, { status: 204 })
    }))
    const r = renderHook(() => useCancelarPedidoVenta(), { wrapper: envoltorio() })
    await expect(r.result.current.mutateAsync({ orderId: 'P1' })).resolves.toBeNull()
    expect(clave).toBeTruthy()
  })

  it('useCancelarPedidoVenta devuelve el pedido con 200 (quedaron líneas)', async () => {
    server.use(http.post('*/api/ventas/simulador/pedidos/:id/cancelar', () => HttpResponse.json(pedido('P1'))))
    const r = renderHook(() => useCancelarPedidoVenta(), { wrapper: envoltorio() })
    await expect(r.result.current.mutateAsync({ orderId: 'P1' })).resolves.toMatchObject({ orderId: 'P1' })
  })

  it('un 409 al cancelar sale como error con el texto del servidor', async () => {
    server.use(http.post('*/api/ventas/simulador/pedidos/:id/cancelar', () =>
      HttpResponse.json({ message: 'Pedido ya facturado' }, { status: 409 })))
    const r = renderHook(() => useCancelarPedidoVenta(), { wrapper: envoltorio() })
    await expect(r.result.current.mutateAsync({ orderId: 'P1' })).rejects.toThrow(/Pedido ya facturado/)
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

  it.each([['{}', {}], ['[]', []]])('picar un IMEI con una lista de ventas con otra forma (%s) no falla: la fila se guarda y se ve', async (_n, cuerpo) => {
    guardarSesion(SESION_SUPER)
    const qc = crearQueryClient({ retry: false })
    const claveVentas = [...CLAVE_VENTAS, 'pedidos', false]
    qc.setQueryData(claveVentas, cuerpo)
    const claveFilas = [...CLAVE_FILAS, 'lista', 'x']
    const fila = P6605.lineas[1].fila
    qc.setQueryData(claveFilas, { filas: [fila], hayMas: false })
    server.use(http.put('*/api/pedidos/filas/:id/imei', () => HttpResponse.json({ ...fila, imei: '350000000000077' })))
    const r = renderHook(() => usePonerImei(), {
      wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}><SessionProvider>{children}</SessionProvider></QueryClientProvider>,
    })
    await r.result.current.mutateAsync({ idFila: fila.idFila, imei: '350000000000077', imeiAnterior: '', clave: 'k2' })
    expect(qc.getQueryData<{ filas: { imei: string | null }[] }>(claveFilas)?.filas[0].imei).toBe('350000000000077')
    expect(qc.getQueryData(claveVentas)).toEqual(cuerpo)
  })
})
