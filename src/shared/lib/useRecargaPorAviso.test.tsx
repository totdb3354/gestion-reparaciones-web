import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { avisosTaller } from '@/shared/api/avisosEnDirecto'
import { useRecargaPorAviso } from './useRecargaPorAviso'

const aviso = () => act(() => avisosTaller.set((n) => n + 1))

describe('useRecargaPorAviso', () => {
  it('activo: recarga con cada aviso, no al montarse', () => {
    const recargar = vi.fn()
    renderHook(() => useRecargaPorAviso(recargar, true))
    expect(recargar).not.toHaveBeenCalled()
    aviso()
    aviso()
    expect(recargar).toHaveBeenCalledTimes(2)
  })
  it('congelado: guarda el aviso y recarga UNA vez al descongelarse', () => {
    const recargar = vi.fn()
    const { rerender } = renderHook(({ activo }) => useRecargaPorAviso(recargar, activo), { initialProps: { activo: false } })
    aviso()
    aviso()
    expect(recargar).not.toHaveBeenCalled()
    rerender({ activo: true })
    expect(recargar).toHaveBeenCalledTimes(1)
    rerender({ activo: true })
    expect(recargar).toHaveBeenCalledTimes(1)
  })
  it('sin diferir: lo que llega inactivo se descarta', () => {
    const recargar = vi.fn()
    const { rerender } = renderHook(({ activo }) => useRecargaPorAviso(recargar, activo, { diferir: false }), { initialProps: { activo: false } })
    aviso()
    rerender({ activo: true })
    expect(recargar).not.toHaveBeenCalled()
  })
})
