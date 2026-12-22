import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { filaCarga } from '../../test/fabrica'
import { FilaTecnico } from './FilaTecnico'

describe('FilaTecnico con horario propio (1.11.0)', () => {
  it('el tooltip añade la jornada de hoy', () => {
    render(<FilaTecnico fila={filaCarga({ nombre: 'Técnico 3', horarioPropio: true, horasHoy: 6 })} alcance="total" onElegir={() => {}} />)
    expect(screen.getByRole('button').getAttribute('title')).toContain('Jornada de hoy: 6 h (horario propio)')
  })
  it('el día que no trabaja dice «no trabaja hoy»', () => {
    render(<FilaTecnico fila={filaCarga({ sinJornada: true, horarioPropio: true, horasHoy: 0 })} alcance="total" onElegir={() => {}} />)
    expect(screen.getByText('no trabaja hoy')).toBeInTheDocument()
  })
  it('con puntos: «hechos / 100 %» en gris bajo el ✓, solo en escritorio', () => {
    render(<FilaTecnico fila={filaCarga({ pctHecho: 50, puntosHecho: 9, puntosPendiente: 3, puntosCien: 18, usaMediana: false })} alcance="total" onElegir={() => {}} />)
    const t = screen.getByText('9,0 / 18,0')
    expect(t).toHaveClass('max-md:hidden')
    expect(screen.getByRole('button').title).toContain('Puntos: 9,0 hechos + 3,0 estimados')
  })
  it('sin puntos no sale la cifra y la columna sigue en 58 px', () => {
    const { container } = render(<FilaTecnico fila={filaCarga({ pctHecho: 50 })} alcance="total" onElegir={() => {}} />)
    expect(screen.queryByText(/ \/ /)).toBeNull()
    expect(container.querySelector('.w-\\[58px\\]')).not.toBeNull()
  })
  it('sin onElegir la fila no se pulsa (RENDIMIENTO sin LOGISTICA)', () => {
    render(<FilaTecnico fila={filaCarga()} alcance="total" />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByText('Técnico A').closest('[title]')?.getAttribute('title')).not.toContain('Click')
  })
})
