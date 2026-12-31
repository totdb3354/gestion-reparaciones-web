import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { MiProgreso } from '@/shared/api/client'
import { DetalleProgreso } from './DetalleProgreso'
import { mensajeDe } from './mensajes'
import { diasDe, progreso } from './test/fabrica'

const abrir = (p: MiProgreso) => render(<DetalleProgreso progreso={p} mensaje={mensajeDe(p, { vuelta: 0 })} />)
const lista = (nombre: string) => within(screen.getByRole('list', { name: nombre })).getAllByRole('listitem').map((li) => li.textContent?.replace(/\u00a0/g, ' '))

describe('DetalleProgreso (spec 2026-12-29 §6.2)', () => {
  it('porcentaje, barra con su texto, mensaje, racha y mejor marca; por debajo del 100 % no hay llamas', () => {
    abrir(progreso({ pct: 92 }))
    expect(screen.getByTestId('progreso-pct')).toHaveTextContent('92 %')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '92 % de tu objetivo de hoy. Racha de 4 días')
    expect(screen.getByText('Ya salta la chispa.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Llamas de hoy' })).not.toBeInTheDocument()
    expect(screen.getByTestId('progreso-racha')).toHaveTextContent('Racha4 días')
    expect(screen.getByTestId('progreso-mejor')).toHaveTextContent('Tu mejor racha12 días')
  })
  it('desde el 100 %, las cinco llamas, encendidas las conseguidas', () => {
    abrir(progreso({ pct: 121 }))
    expect(lista('Llamas de hoy')).toEqual(['100 %: encendida', '110 %: encendida', '120 %: encendida', '130 %: apagada', '150 %: apagada'])
  })
  it('los diez últimos días, sin decir el porcentaje de los pasados', () => {
    abrir(progreso({ pct: 64, dias: diasDe('NCSSSNNNS') }))
    expect(lista('Últimos diez días')).toEqual([
      'D 20: no cuenta', 'L 21: sin llegar al 100 %', 'M 22: al 100 %', 'X 23: al 100 %', 'J 24: al 100 %',
      'V 25: no cuenta', 'S 26: no cuenta', 'D 27: no cuenta', 'L 28: al 100 %', 'Hoy: en marcha',
    ])
  })
  it('hoy: al 100 % cuando llega, y no cuenta si no se mide', () => {
    const { unmount } = abrir(progreso({ pct: 100 }))
    expect(lista('Últimos diez días').at(-1)).toBe('Hoy: al 100 %')
    unmount()
    abrir(progreso({ pct: null, mide: false }))
    expect(lista('Últimos diez días').at(-1)).toBe('Hoy: no cuenta')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.queryByText('Todo listo para empezar.')).not.toBeInTheDocument()
  })
  it('mejor racha y todo terminado', () => {
    const { unmount } = abrir(progreso({ pct: 100, racha: 13, mejor: 13, esRecord: true }))
    expect(screen.getByTestId('progreso-mensaje')).toHaveTextContent('Objetivo de hoy, hecho. Buen trabajo. Nueva mejor racha: 13 días.')
    expect(screen.getByTestId('progreso-mejor')).toHaveTextContent('Nueva mejor racha13 días')
    unmount()
    abrir(progreso({ pct: 82, terminado: true }))
    expect(screen.getByTestId('progreso-mensaje')).toHaveTextContent('✓Todo lo de hoy, terminado.')
  })
  it('sin objetivo: barra y mensaje, sin racha ni días', () => {
    abrir(progreso({ pct: 64, conObjetivo: false, racha: 0, mejor: 0 }))
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '64 %')
    expect(screen.queryByText(/racha/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })
})
