import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { simularMovil } from '@/test/movil'
import { useEsMovil } from './movil'

afterEach(() => vi.unstubAllGlobals())

describe('useEsMovil', () => {
  it('sin matchMedia (jsdom) es escritorio', () => {
    expect(renderHook(() => useEsMovil()).result.current).toBe(false)
  })
  it('sigue a la consulta del móvil y cambia al cambiar el ancho', () => {
    const pantalla = simularMovil(true)
    const { result } = renderHook(() => useEsMovil())
    expect(result.current).toBe(true)
    act(() => pantalla.cambiar(false))
    expect(result.current).toBe(false)
  })
})
