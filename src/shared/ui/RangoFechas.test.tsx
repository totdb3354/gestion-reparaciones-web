import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RangoFechas } from './RangoFechas'

describe('RangoFechas (calco de Desde:/Hasta: + DatePicker)', () => {
  it('etiqueta los dos campos y avisa con el par completo', async () => {
    const onChange = vi.fn()
    render(<RangoFechas desde="" hasta="2026-09-16" onChange={onChange} />)
    const desde = screen.getByLabelText('Desde:')
    expect(desde).toHaveAttribute('type', 'date')
    expect(screen.getByLabelText('Hasta:')).toHaveValue('2026-09-16')
    await userEvent.type(desde, '2026-09-01')
    expect(onChange).toHaveBeenLastCalledWith('2026-09-01', '2026-09-16')
  })

  it('en el móvil, letra de 16 px y alto de dedo (iOS no amplía); en el ordenador, las clases de siempre (1.17.1)', () => {
    render(<RangoFechas desde="" hasta="" onChange={() => {}} />)
    for (const campo of [screen.getByLabelText('Desde:'), screen.getByLabelText('Hasta:')]) {
      expect(campo).toHaveClass('h-10', 'w-[130px]', 'text-[12px]')
      expect(campo).toHaveClass('max-md:h-11', 'max-md:w-[150px]', 'max-md:text-base')
    }
  })
})
