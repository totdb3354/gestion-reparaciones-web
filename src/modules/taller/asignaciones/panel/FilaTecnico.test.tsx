import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { filaCarga } from '../../test/fabrica'
import { FilaTecnico } from './FilaTecnico'

describe('FilaTecnico con horario propio (1.10.0)', () => {
  it('el tooltip añade la jornada de hoy', () => {
    render(<FilaTecnico fila={filaCarga({ nombre: 'Técnico 3', horarioPropio: true, horasHoy: 6 })} alcance="total" onElegir={() => {}} />)
    expect(screen.getByRole('button').getAttribute('title')).toContain('Jornada de hoy: 6 h (horario propio)')
  })
  it('el día que no trabaja dice «no trabaja hoy»', () => {
    render(<FilaTecnico fila={filaCarga({ sinJornada: true, horarioPropio: true, horasHoy: 0 })} alcance="total" onElegir={() => {}} />)
    expect(screen.getByText('no trabaja hoy')).toBeInTheDocument()
  })
})
