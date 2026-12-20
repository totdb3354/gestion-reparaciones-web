import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { fila } from '../test/fabrica'
import { TarjetaPedido } from './TarjetaPedido'

const HOY = '2026-11-23'

describe('TarjetaPedido', () => {
  it('enseña pedido con n/m, plataforma, estado, SKU y «Sin IMEI»; tocarla abre la fila', async () => {
    const onAbrir = vi.fn()
    render(<TarjetaPedido fila={fila({ idFila: 4, pedido: 'W-4', plataforma: 'Web', sku: 'i13128AzulA' })} numero="1/2" hoy={HOY} aqui={false} onAbrir={onAbrir} />)
    const t = screen.getByRole('article', { name: 'Pedido W-4 1/2' })
    expect(within(t).getByText('i13128AzulA')).toBeInTheDocument()
    expect(within(t).getByText('Pendiente')).toBeInTheDocument()
    expect(within(t).getByText('Sin IMEI')).toBeInTheDocument()
    await userEvent.click(within(t).getByRole('button'))
    expect(onAbrir).toHaveBeenCalledWith(4)
  })

  it('con IMEI lo enseña; con reservado, el reservado tenue; con lectura no válida, el texto en rojo', () => {
    const { rerender } = render(<TarjetaPedido fila={fila({ idFila: 1, pedido: 'W-1', imei: '350000000000014' })} hoy={HOY} aqui={false} onAbrir={vi.fn()} />)
    expect(screen.getByText('350000000000014')).toBeInTheDocument()
    rerender(<TarjetaPedido fila={fila({ idFila: 1, pedido: 'W-1', imeiReservado: '350000000000022' })} hoy={HOY} aqui={false} onAbrir={vi.fn()} />)
    expect(screen.getByText('350000000000022')).toHaveAttribute('data-reservado')
    rerender(<TarjetaPedido fila={fila({ idFila: 1, pedido: 'W-1' })} hoy={HOY} aqui={false} onAbrir={vi.fn()}
      noValido={{ imei: '350000000000015', motivo: 'luhn', imeiFila: null, en: 0 }} />)
    expect(screen.getByText('IMEI no válido · …0015')).toBeInTheDocument()
  })

  it('Amazon sin asociar se nombra así y la marca sale con su texto', () => {
    render(<TarjetaPedido fila={fila({ idFila: 2, canal: 'AMAZON', asociadaEn: null, marca: 'ESPERA_STOCK' })} hoy={HOY} aqui={false} onAbrir={vi.fn()} />)
    const t = screen.getByRole('article', { name: 'Pedido sin asociar' })
    expect(within(t).getByText('En espera de stock')).toBeInTheDocument()
  })
})
