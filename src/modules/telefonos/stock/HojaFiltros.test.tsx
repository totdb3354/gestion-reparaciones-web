import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { visto } from '../test/fabrica'
import { HojaFiltros } from './HojaFiltros'
import { FILTROS_VACIOS, type Filtros } from './modelo'

const MOVILES = [
  visto({ imeiSn: '350000000000001', color: 'Azul', grado: 'A' }),
  visto({ imeiSn: '350000000000002', color: 'Rosa', grado: 'B', ubicacion: 'Caja 7' }),
]

function pintar(p: Partial<Parameters<typeof HojaFiltros>[0]> = {}) {
  const props = {
    abierta: true, onCerrar: vi.fn(), moviles: MOVILES, filtros: FILTROS_VACIOS, onCambiar: vi.fn(), activos: 0, onQuitar: vi.fn(), nVisibles: 2,
    orden: [], onOrden: vi.fn(), conCapacidad: true,
    interruptores: { verNoCuenta: false, verReservados: false, nReservados: 0, onNoCuenta: vi.fn(), onReservados: vi.fn() }, ...p,
  }
  render(<HojaFiltros {...props} />)
  return props
}

describe('HojaFiltros (la hoja «Filtros» del móvil)', () => {
  it('«Mostrar» con los dos interruptores y un chip por opción con su número', async () => {
    const p = pintar()
    const hoja = screen.getByRole('dialog', { name: 'Filtros' })
    await userEvent.click(within(hoja).getByRole('switch', { name: 'Ver también lo que no cuenta como stock' }))
    expect(p.interruptores.onNoCuenta).toHaveBeenCalled()
    expect(within(hoja).getByRole('region', { name: 'Color' })).toHaveTextContent('Azul (1)')
    expect(within(hoja).getByRole('region', { name: 'Ubicación' })).toHaveTextContent('Caja 7 (1)')
  })

  it('tocar un chip suma su valor al filtro', async () => {
    const p = pintar()
    await userEvent.click(screen.getByRole('button', { name: 'Azul (1)' }))
    expect((vi.mocked(p.onCambiar).mock.calls[0][0] as Filtros).color).toEqual(new Set(['Azul']))
  })

  it('un chip elegido sale pulsado y tocarlo lo quita', async () => {
    const p = pintar({ filtros: { ...FILTROS_VACIOS, color: new Set(['Azul']) }, activos: 1 })
    const chip = screen.getByRole('button', { name: 'Azul (1)' })
    expect(chip).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(chip)
    expect((vi.mocked(p.onCambiar).mock.calls[0][0] as Filtros).color).toEqual(new Set())
  })

  it('«Ordenar por» pone la columna en su primer sentido; «Quitar filtros» y «Ver N móviles»', async () => {
    const p = pintar({ activos: 1, nVisibles: 1 })
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Ordenar por' }), 'Días en stock')
    expect(p.onOrden).toHaveBeenCalledWith([{ id: 'dias', desc: true }])
    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtros' }))
    expect(p.onQuitar).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Ver 1 móvil' }))
    expect(p.onCerrar).toHaveBeenCalled()
  })

  it('sin filtros, «Quitar filtros» no se puede pulsar; sin «Todas», no se ordena por capacidad', () => {
    pintar({ conCapacidad: false })
    expect(screen.getByRole('button', { name: 'Quitar filtros' })).toBeDisabled()
    expect(within(screen.getByRole('combobox', { name: 'Ordenar por' })).queryByRole('option', { name: 'Capacidad' })).not.toBeInTheDocument()
  })
})
