import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Porcentaje } from './Porcentaje'

const numero = () => screen.getByTestId('progreso-pct')
const avanzar = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Porcentaje', () => {
  it('en la cabecera cuenta desde cero y, al cambiar, desde donde estaba', () => {
    const { rerender } = render(<Porcentaje pct={64} desdeCero />)
    expect(numero()).toHaveTextContent(/^0 %$/)
    avanzar(1500)
    expect(numero()).toHaveTextContent(/^64 %$/)
    rerender(<Porcentaje pct={71} desdeCero />)
    expect(numero()).toHaveTextContent(/^64 %$/)
    avanzar(1000)
    expect(numero()).toHaveTextContent(/^71 %$/)
  })
  it('en el detalle sale en su sitio, y no lo leen los lectores de pantalla (lo dice la barra)', () => {
    render(<Porcentaje pct={64} />)
    expect(numero()).toHaveTextContent(/^64 %$/)
    expect(numero()).toHaveAttribute('aria-hidden', 'true')
  })
  it('con «reducir movimiento», directo', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }))
    const { rerender } = render(<Porcentaje pct={64} desdeCero />)
    expect(numero()).toHaveTextContent(/^64 %$/)
    rerender(<Porcentaje pct={30} desdeCero />)
    expect(numero()).toHaveTextContent(/^30 %$/)
  })
})
