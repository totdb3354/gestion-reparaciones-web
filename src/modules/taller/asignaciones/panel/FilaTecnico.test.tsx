import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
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

describe('FilaTecnico con la salida del día (1.20.0)', () => {
  it('con onSalida sale el reloj aparte; pulsar la fila sigue eligiendo y el reloj no', async () => {
    const onElegir = vi.fn(), onSalida = vi.fn()
    render(<FilaTecnico fila={filaCarga({ nombre: 'Técnico 2' })} alcance="total" onElegir={onElegir} onSalida={onSalida} />)
    const reloj = screen.getByRole('button', { name: 'Salida de hoy de Técnico 2' })
    expect(reloj.parentElement?.closest('button')).toBeNull()
    await userEvent.click(reloj)
    expect(onSalida).toHaveBeenCalledTimes(1)
    expect(onElegir).not.toHaveBeenCalled()
    await userEvent.click(screen.getByText('Técnico 2'))
    expect(onElegir).toHaveBeenCalledTimes(1)
    expect(onSalida).toHaveBeenCalledTimes(1)
  })

  it('el reloj mide 44 px en el móvil', () => {
    render(<FilaTecnico fila={filaCarga()} alcance="total" onSalida={vi.fn()} />)
    expect(screen.getByRole('button', { name: /Salida de hoy/ })).toHaveClass('size-6', 'max-md:size-11')
  })

  it('sin reloj si no viene o no trabaja hoy, aunque haya onSalida', () => {
    const { rerender } = render(<FilaTecnico fila={filaCarga({ ausente: true })} alcance="total" onSalida={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /Salida de hoy/ })).toBeNull()
    rerender(<FilaTecnico fila={filaCarga({ sinJornada: true, horasHoy: 0 })} alcance="total" onSalida={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /Salida de hoy/ })).toBeNull()
  })

  it('con salida de hoy, «hasta 18:00» bajo el nombre (también sin onSalida)', () => {
    render(<FilaTecnico fila={filaCarga({ nombre: 'Técnico 2', salidaHoy: '18:00', salidaHoyPor: 'Responsable' })} alcance="total" />)
    expect(screen.getByText('hasta 18:00')).toBeInTheDocument()
  })

  it('sin onSalida y sin salida de hoy, la fila es la de siempre: un solo botón, con el nombre suelto', () => {
    const { container } = render(<FilaTecnico fila={filaCarga({ nombre: 'Técnico 2' })} alcance="total" onElegir={vi.fn()} />)
    const boton = screen.getByRole('button')
    expect(container.firstElementChild).toBe(boton)
    expect(container.childElementCount).toBe(1)
    expect(boton.firstElementChild?.outerHTML).toBe('<span class="w-[100px] shrink-0 truncate text-[13px] font-bold text-azul-medio">Técnico 2</span>')
    expect(screen.queryByText(/^hasta/)).toBeNull()
  })
})
