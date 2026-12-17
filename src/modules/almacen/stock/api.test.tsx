import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { HttpResponse, delay, http } from 'msw'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { crearQueryClient } from '@/shared/api/queryClient'
import { guardarSesion } from '@/shared/session/storage'
import { SESION_SUPER } from '@/test/render'
import { server } from '@/test/server'
import { pedirCantidadEnCamino, useComponentesStock, useEditarStock, useMarcarAutoPedido } from './api'

const base = { fechaRegistro: '2026-09-01T10:00:00', stockMinimo: 2, updatedAt: '2026-09-01T10:00:00', enCamino: 0, ultimoPedido: null, idComMaster: null, consumoDiario: null, pedir60: null, autoPedido: null, pendiente: null, proveedores: null }

function envoltorio() {
  const qc = crearQueryClient({ retry: false })
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  return { qc, wrapper }
}

describe('api de Stock', () => {
  it('useComponentesStock devuelve los gestionados con los activos primero', async () => {
    guardarSesion(SESION_SUPER)
    server.use(http.get('*/api/componentes/gestionados', () => HttpResponse.json([
      { ...base, idCom: 4, tipo: 'mc-x', stock: 1, activo: false },
      { ...base, idCom: 1, tipo: 'lcd-x', stock: 5, activo: true },
    ])))
    const { wrapper } = envoltorio()
    const { result } = renderHook(() => useComponentesStock({ activo: true }), { wrapper })
    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.data?.map((c) => c.idCom)).toEqual([1, 4])
  })
  it('pedirCantidadEnCamino lee el value tipado', async () => {
    guardarSesion(SESION_SUPER)
    server.use(http.get('*/api/compras/cantidad-en-camino/12', () => HttpResponse.json({ value: 7 })))
    expect(await pedirCantidadEnCamino(12)).toBe(7)
  })
  it('useEditarStock manda tipo, stock, stockMinimo y updatedAt tal cual, e invalida los componentes y la campana', async () => {
    guardarSesion(SESION_SUPER)
    let cuerpo: unknown = null
    server.use(http.put('*/api/componentes/1', async ({ request }) => { cuerpo = await request.json(); return new HttpResponse(null, { status: 200 }) }))
    const { qc, wrapper } = envoltorio()
    qc.setQueryData(['componentes', 'gestionados'], [])
    qc.setQueryData(['notificaciones', 'componentes'], [])
    const { result } = renderHook(() => useEditarStock(), { wrapper })
    const c = { ...base, idCom: 1, tipo: 'lcd-x', stock: 5, activo: true }
    await result.current.mutateAsync({ c, stock: 9 })
    expect(cuerpo).toEqual({ tipo: 'lcd-x', stock: 9, stockMinimo: 2, updatedAt: '2026-09-01T10:00:00' })
    expect(qc.getQueryState(['componentes', 'gestionados'])?.isInvalidated).toBe(true)
    expect(qc.getQueryState(['notificaciones', 'componentes'])?.isInvalidated).toBe(true)
  })
  it('useMarcarAutoPedido pinta la marca al momento en el master y sus slaves, manda el PATCH e invalida', async () => {
    guardarSesion(SESION_SUPER)
    let cuerpo: unknown = null
    server.use(http.patch('*/api/componentes/1/auto-pedido', async ({ request }) => { cuerpo = await request.json(); return new HttpResponse(null, { status: 200 }) }))
    const { qc, wrapper } = envoltorio()
    qc.setQueryData(['componentes', 'gestionados'], [
      { ...base, idCom: 1, tipo: 'lcd-x', stock: 5, activo: true, autoPedido: false },
      { ...base, idCom: 2, tipo: 'lcd-y', stock: 5, activo: true, idComMaster: 1, autoPedido: false },
      { ...base, idCom: 3, tipo: 'bat-x', stock: 5, activo: true, autoPedido: false },
    ])
    const { result } = renderHook(() => useMarcarAutoPedido(), { wrapper })
    const promesa = result.current.mutateAsync({ idCom: 1, autoPedido: true })
    await waitFor(() => expect(qc.getQueryData<{ idCom: number; autoPedido: boolean }[]>(['componentes', 'gestionados'])?.map((c) => c.autoPedido)).toEqual([true, true, false]))
    await promesa
    expect(cuerpo).toEqual({ autoPedido: true })
    expect(qc.getQueryState(['componentes', 'gestionados'])?.isInvalidated).toBe(true)
  })
  it('useMarcarAutoPedido manda los PATCH en el orden de los clics aunque el primero tarde más', async () => {
    guardarSesion(SESION_SUPER)
    const llegadas: unknown[] = []
    let n = 0
    server.use(http.patch('*/api/componentes/1/auto-pedido', async ({ request }) => {
      const esElPrimero = n++ === 0
      if (esElPrimero) await delay(150)
      llegadas.push((await request.json() as { autoPedido: boolean }).autoPedido)
      return new HttpResponse(null, { status: 200 })
    }))
    const { qc, wrapper } = envoltorio()
    qc.setQueryData(['componentes', 'gestionados'], [{ ...base, idCom: 1, tipo: 'lcd-x', stock: 5, activo: true, autoPedido: false }])
    const { result } = renderHook(() => useMarcarAutoPedido(), { wrapper })
    const a = result.current.mutateAsync({ idCom: 1, autoPedido: true })
    const b = result.current.mutateAsync({ idCom: 1, autoPedido: false })
    await Promise.all([a, b])
    expect(llegadas).toEqual([true, false])
  })
  it('useMarcarAutoPedido vuelve atrás si el servidor falla', async () => {
    guardarSesion(SESION_SUPER)
    server.use(http.patch('*/api/componentes/3/auto-pedido', () => HttpResponse.json({ message: 'fallo' }, { status: 500 })))
    const { qc, wrapper } = envoltorio()
    const antes = [{ ...base, idCom: 3, tipo: 'bat-x', stock: 5, activo: true, autoPedido: false }]
    qc.setQueryData(['componentes', 'gestionados'], antes)
    const { result } = renderHook(() => useMarcarAutoPedido(), { wrapper })
    await expect(result.current.mutateAsync({ idCom: 3, autoPedido: true })).rejects.toBeDefined()
    expect(qc.getQueryData<{ autoPedido: boolean }[]>(['componentes', 'gestionados'])?.[0].autoPedido).toBe(false)
  })
})

describe('useMarcarAutoPedido y el aviso «Sin actualizar» (spec 2026-12-17)', () => {
  /** Lista cargada a la hora X y con su último refresco fallido (lo que pinta la etiqueta en ámbar). */
  async function listaSinActualizar() {
    guardarSesion(SESION_SUPER)
    server.use(http.get('*/api/componentes/gestionados', () => HttpResponse.json([{ ...base, idCom: 3, tipo: 'bat-x', stock: 5, activo: true, autoPedido: false }])))
    const { qc, wrapper } = envoltorio()
    const lista = renderHook(() => useComponentesStock({ activo: true }), { wrapper })
    await waitFor(() => expect(lista.result.current.isSuccess).toBe(true))
    const horaX = qc.getQueryState(['componentes', 'gestionados'])!.dataUpdatedAt
    server.use(http.get('*/api/componentes/gestionados', () => HttpResponse.text('boom', { status: 503 })))
    await qc.refetchQueries({ queryKey: ['componentes', 'gestionados'] })
    await waitFor(() => expect(lista.result.current.isRefetchError).toBe(true))
    // Que la hora del pintado optimista, si se colase, no pudiera coincidir con X.
    await new Promise((r) => setTimeout(r, 5))
    return { qc, wrapper, horaX }
  }

  it('el pintado optimista no pone la hora de ahora: conserva la del último refresco bueno', async () => {
    const { qc, wrapper, horaX } = await listaSinActualizar()
    let liberar: () => void = () => {}
    const retenido = new Promise<void>((resolve) => { liberar = resolve })
    server.use(http.patch('*/api/componentes/3/auto-pedido', async () => { await retenido; return new HttpResponse(null, { status: 200 }) }))
    const { result } = renderHook(() => useMarcarAutoPedido(), { wrapper })
    const enVuelo = result.current.mutateAsync({ idCom: 3, autoPedido: true })
    await waitFor(() => expect(qc.getQueryData<{ autoPedido: boolean }[]>(['componentes', 'gestionados'])?.[0].autoPedido).toBe(true))
    expect(qc.getQueryState(['componentes', 'gestionados'])!.dataUpdatedAt).toBe(horaX)
    liberar()
    await enVuelo
  })

  it('la vuelta atrás tampoco: si el PATCH falla, la hora sigue siendo la del último refresco bueno', async () => {
    const { qc, wrapper, horaX } = await listaSinActualizar()
    server.use(http.patch('*/api/componentes/3/auto-pedido', () => HttpResponse.json({ message: 'fallo' }, { status: 422 })))
    const { result } = renderHook(() => useMarcarAutoPedido(), { wrapper })
    await expect(result.current.mutateAsync({ idCom: 3, autoPedido: true })).rejects.toBeDefined()
    expect(qc.getQueryData<{ autoPedido: boolean }[]>(['componentes', 'gestionados'])?.[0].autoPedido).toBe(false)
    expect(qc.getQueryState(['componentes', 'gestionados'])!.dataUpdatedAt).toBe(horaX)
  })
})
