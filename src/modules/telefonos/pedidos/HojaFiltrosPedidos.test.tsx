import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HojaFiltrosPedidos, type PropsHojaFiltrosPedidos } from './HojaFiltrosPedidos'

const props = (p: Partial<PropsHojaFiltrosPedidos> = {}): PropsHojaFiltrosPedidos => ({
  abierta: true, onCerrar: vi.fn(),
  fechas: { periodo: 'mes', rango: { desde: '', hasta: '' }, onPeriodo: vi.fn(), onRango: vi.fn(), atenuado: false },
  vista: null,
  tienda: { tiendas: [{ valor: 'AMAZON', texto: 'Amazon', n: 3 }], seleccion: new Set(), onChange: vi.fn() },
  sku: { columna: 'SKU', valores: ['i13128AzulA', 'i14128NegroA'], seleccion: new Set(), onChange: vi.fn() },
  enviado: { seleccion: new Set(), onChange: vi.fn(), recuentos: { PENDIENTE: 4 } },
  imei: { sinImei: false, noCuadran: false, onSinImei: vi.fn(), onNoCuadran: vi.fn(), marcas: new Set(), onMarcas: vi.fn(), recuentoMarcas: {}, sinAsociar: false, onSinAsociar: vi.fn(), recuentoSinAsociar: 0 },
  orden: { valor: null, onCambiar: vi.fn(), textos: { asc: 'antiguo → nuevo', desc: 'nuevo → antiguo' } },
  yaNoEsta: null,
  activos: 0, onQuitar: vi.fn(), nFilas: 8,
  ...p,
})

describe('HojaFiltrosPedidos', () => {
  it('reúne periodo, plataforma, SKU, Enviado, IMEI y orden; «Ver 8 filas» cierra', async () => {
    const p = props()
    render(<HojaFiltrosPedidos {...p} />)
    const hoja = screen.getByRole('dialog', { name: 'Filtros' })
    for (const s of ['Periodo', 'Plataforma', 'SKU', 'Enviado', 'IMEI', 'Ordenar el SKU']) expect(within(hoja).getByRole('region', { name: s })).toBeInTheDocument()
    await userEvent.click(within(hoja).getByRole('button', { name: 'Ver 8 filas' }))
    expect(p.onCerrar).toHaveBeenCalled()
  })

  it('marcar una casilla llama a su filtro (Solo sin IMEI) y «Quitar filtros» va deshabilitado sin filtros', async () => {
    const p = props()
    render(<HojaFiltrosPedidos {...p} />)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Solo sin IMEI' }))
    expect(p.imei.onSinImei).toHaveBeenCalledWith(true)
    expect(screen.getByRole('button', { name: 'Quitar filtros' })).toBeDisabled()
  })

  it('con vista y «ya no están» salen sus controles; el orden cambia con el desplegable', async () => {
    const p = props({ vista: { actual: 'pedidos', nSimulador: 2, onCambiar: vi.fn() }, yaNoEsta: { ver: false, n: 3, onCambiar: vi.fn() }, activos: 1 })
    render(<HojaFiltrosPedidos {...p} />)
    await userEvent.click(screen.getByRole('button', { name: 'Simulador (2)' }))
    expect(p.vista!.onCambiar).toHaveBeenCalledWith('simulador')
    await userEvent.click(screen.getByRole('switch', { name: 'Ver las que ya no están (3)' }))
    expect(p.yaNoEsta!.onCambiar).toHaveBeenCalled()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Ordenar el SKU' }), 'desc')
    expect(p.orden.onCambiar).toHaveBeenCalledWith('desc')
    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtros' }))
    expect(p.onQuitar).toHaveBeenCalled()
  })
})
