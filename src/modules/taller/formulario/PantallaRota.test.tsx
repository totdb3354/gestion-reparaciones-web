import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { agrupados } from '../test/fabrica'
import { estadoInicial, reducir } from './estado'
import { PantallaRota } from './PantallaRota'

const glass = () => estadoInicial({
  modo: 'glass', idAsignacion: 'AG20261221_1', imei: '355400000000222', agrupados: agrupados(), solicitudes: [],
  incidencia: null, modeloTelefono: '13',
})

describe('PantallaRota', () => {
  it('«Pantalla rota» y dos botones sin marcar, sin «(opcional)» ni textos de ayuda', () => {
    render(<PantallaRota estado={glass()} dispatch={vi.fn()} />)
    const zona = screen.getByTestId('pantalla-rota')
    expect(zona).toHaveTextContent(/^Pantalla rotaRota en glassRota al abrir$/)
    expect(screen.getByRole('button', { name: 'Rota en glass' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Rota al abrir' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('los dos botones forman un grupo con nombre «Pantalla rota» (para el lector de pantalla), en escritorio y en el móvil', () => {
    const { unmount } = render(<PantallaRota estado={glass()} dispatch={vi.fn()} />)
    const grupo = screen.getByRole('group', { name: 'Pantalla rota' })
    expect(grupo.querySelectorAll('button')).toHaveLength(2)
    unmount()
    render(<PantallaRota estado={glass()} dispatch={vi.fn()} movil />)
    expect(screen.getByRole('group', { name: 'Pantalla rota' }).querySelectorAll('button')).toHaveLength(2)
  })

  it('un clic despacha la marca; el marcado sale pulsado con «×» y otro clic lo quita', async () => {
    const dispatch = vi.fn()
    const marcado = reducir(glass(), { tipo: 'MARCAR_PANTALLA_ROTA', valor: 'ABRIR' })
    render(<PantallaRota estado={marcado} dispatch={dispatch} />)
    const abrir = screen.getByRole('button', { name: 'Rota al abrir' })
    expect(abrir).toHaveAttribute('aria-pressed', 'true')
    expect(abrir).toHaveTextContent('×')
    await userEvent.click(abrir)
    expect(dispatch).toHaveBeenCalledWith({ tipo: 'MARCAR_PANTALLA_ROTA', valor: 'ABRIR' })
  })

  it('no se pinta fuera de glass', () => {
    const rep = estadoInicial({
      modo: 'nuevo', idAsignacion: 'A20261221_1', imei: '355400000000111', agrupados: agrupados(), solicitudes: [],
      incidencia: null, modeloTelefono: '13',
    })
    render(<PantallaRota estado={rep} dispatch={vi.fn()} />)
    expect(screen.queryByTestId('pantalla-rota')).not.toBeInTheDocument()
  })
})
