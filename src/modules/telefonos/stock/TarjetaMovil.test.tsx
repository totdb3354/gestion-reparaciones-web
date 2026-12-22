import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { visto } from '../test/fabrica'
import { TarjetaMovil } from './TarjetaMovil'

const RESERVA = { pedido: '10482', cliente: 'Cliente Uno', canal: 'PARTICULARES', desde: '2026-10-16T09:14:00', aviso: null }

describe('TarjetaMovil (un móvil del modelo en el móvil)', () => {
  it('lo de la fila: IMEI, capacidad con «Todas», color, grado, ubicación, SKU, quién lo tiene y días; tocar abre el IMEI', async () => {
    const onAbrir = vi.fn()
    render(<TarjetaMovil m={visto({ imeiSn: '350000000000001', capacidad: '256GB', color: 'Rosa', grado: 'B', bateriaNueva: true, sku: 'i13256RosaB100', dias: 3 })}
      conCapacidad sku={null} onAbrir={onAbrir} />)
    const t = screen.getByRole('article', { name: 'Móvil 350000000000001' })
    for (const texto of ['256 GB', 'Rosa', 'B', '100', 'Caja · Listos', 'SKU: i13256RosaB100', 'Quién lo tiene', '3 días']) expect(t).toHaveTextContent(texto)
    await userEvent.click(screen.getByRole('button', { name: 'Abrir 350000000000001' }))
    expect(onAbrir).toHaveBeenCalledWith('350000000000001')
  })

  it('sin «Todas», sin capacidad', () => {
    render(<TarjetaMovil m={visto({ capacidad: '128GB' })} conCapacidad={false} sku={null} onAbrir={vi.fn()} />)
    expect(screen.getByRole('article')).not.toHaveTextContent('128 GB')
  })

  it('reservado: borde azul y «Reservado»; lo que no cuenta, en gris con «NO CUENTA»', () => {
    render(<>
      <TarjetaMovil m={visto({ imeiSn: '350000000000008', estado: 'DE_PEDIDO', reserva: RESERVA })} conCapacidad={false} sku={null} onAbrir={vi.fn()} />
      <TarjetaMovil m={visto({ imeiSn: '350000000000004', estado: 'NO_CUENTA' })} conCapacidad={false} sku={null} onAbrir={vi.fn()} />
    </>)
    const reservado = screen.getByRole('article', { name: 'Móvil 350000000000008' })
    expect(reservado).toHaveClass('border-l-[#1565C0]')
    expect(reservado).toHaveTextContent('Reservado')
    const noCuenta = screen.getByRole('article', { name: 'Móvil 350000000000004' })
    expect(noCuenta).toHaveClass('text-texto-suave')
    expect(noCuenta).toHaveTextContent('NO CUENTA')
  })
})
