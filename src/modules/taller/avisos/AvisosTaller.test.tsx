import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { render, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { claveAsignaciones, claveHistorial } from '../api'
import { recargarTaller } from './AvisosTaller'

function Lista({ clave, fn }: { clave: readonly unknown[]; fn: () => Promise<number> }) {
  useQuery({ queryKey: clave, queryFn: fn })
  return null
}

describe('recargarTaller', () => {
  it('vuelve a pedir las listas del taller montadas y no las que no lo están', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const glass = vi.fn(async () => 1)
    const pedidos = vi.fn(async () => 1)
    qc.setQueryData([...claveHistorial('PULIDO')], 0) // en caché, sin observador
    render(
      <QueryClientProvider client={qc}>
        <Lista clave={[...claveAsignaciones('GLASS'), 'propio']} fn={glass} />
        <Lista clave={['pedidos', 'filas']} fn={pedidos} />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(glass).toHaveBeenCalledTimes(1))
    recargarTaller(qc)
    await waitFor(() => expect(glass).toHaveBeenCalledTimes(2))
    expect(pedidos).toHaveBeenCalledTimes(1)
    expect(qc.getQueryState([...claveHistorial('PULIDO')])?.isInvalidated).toBe(true)
  })

  it('no toca la tabla unificada de Asignaciones (va por useRecargaPorAviso)', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const todas = vi.fn(async () => 1)
    render(
      <QueryClientProvider client={qc}>
        <Lista clave={['asignaciones', 'todas']} fn={todas} />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(todas).toHaveBeenCalledTimes(1))
    recargarTaller(qc)
    await new Promise((r) => setTimeout(r, 20))
    expect(todas).toHaveBeenCalledTimes(1)
  })
})
