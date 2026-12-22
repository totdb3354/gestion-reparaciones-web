import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { FiltroColumna } from './FiltroColumna'

const VALORES = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'b1']

describe('FiltroColumna: texto de «Acortar la lista…»', () => {
  it('sigue ahí al cerrar y reabrir el desplegable', async () => {
    const user = userEvent.setup()
    render(<FiltroColumna columna="SKU" valores={VALORES} seleccion={new Set()} onChange={() => {}} />)
    await user.click(screen.getByRole('button', { name: /Filtrar SKU/ }))
    await user.type(screen.getByLabelText('Buscar en SKU'), 'b1')
    await user.keyboard('{Escape}')
    expect(screen.queryByLabelText('Buscar en SKU')).toBeNull()
    await user.click(screen.getByRole('button', { name: /Filtrar SKU/ }))
    expect(screen.getByLabelText('Buscar en SKU')).toHaveValue('b1')
  })
})
