import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { crearQueryClient } from '@/shared/api/queryClient'
import { AlertaProvider } from '@/shared/ui/AlertaProvider'
import { server } from '@/test/server'
import { resumen, tecnico } from '../test/fabrica'
import { useCambiarTipoConDeshacer, useInterruptoresAsignacion, useReasignarConDeshacer } from './escriturasConDeshacer'
import type { AccionReversible } from './useAccionConDeshacer'

const fila = resumen({ idRep: 'A20261214_1', imei: '350000000000017', idTec: 1, nombreTecnico: 'Técnico A' })

function conProviders() {
  const qc = crearQueryClient({ retry: false })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}><AlertaProvider>{children}</AlertaProvider></QueryClientProvider>
  )
}

describe('escrituras con «Deshacer» (comunes a la tabla y al móvil)', () => {
  it('reasignar manda el técnico nuevo y nombra la fila y el técnico', async () => {
    let cuerpo: unknown = null
    server.use(http.patch('*/api/reparaciones/asignaciones/:id', async ({ request }) => { cuerpo = await request.json(); return HttpResponse.json({}) }))
    const ejecutar = vi.fn((a: AccionReversible) => void a.hacer())
    const { result } = renderHook(() => useReasignarConDeshacer({ tecnicos: [tecnico({ idTec: 2, nombre: 'Técnico B' })], ejecutar }), { wrapper: conProviders() })
    act(() => result.current(fila, 2))
    expect(ejecutar.mock.calls[0][0].texto).toBe('A20261214_1 reasignada a Técnico B')
    await waitFor(() => expect(cuerpo).toMatchObject({ idTec: 2 }))
  })

  it('urgente y chasis alternan el valor de la fila', () => {
    const ejecutar = vi.fn()
    const { result } = renderHook(() => useInterruptoresAsignacion(ejecutar), { wrapper: conProviders() })
    act(() => result.current.alternarUrgente(fila))
    act(() => result.current.alternarChasis(fila))
    expect(ejecutar.mock.calls[0][0].texto).toBe('IMEI 350000000000017 marcado como urgente')
    expect(ejecutar.mock.calls[1][0].texto).toBe('A20261214_1 marcada como chasis')
  })

  it('cambiar el tipo devuelve el ID nuevo a onCambiado', async () => {
    server.use(http.patch('*/api/reparaciones/asignaciones/:id/tipo', () => HttpResponse.json({ idRep: 'AG20261214_9' })))
    const onCambiado = vi.fn()
    const ejecutar = vi.fn((a: AccionReversible) => void a.hacer())
    const { result } = renderHook(() => useCambiarTipoConDeshacer({ ejecutar, onCambiado }), { wrapper: conProviders() })
    act(() => result.current(fila, 'GLASS'))
    await waitFor(() => expect(onCambiado).toHaveBeenCalledWith('AG20261214_9'))
  })
})
