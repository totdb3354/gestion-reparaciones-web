import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { maquetarJsdom } from '@/test/layoutJsdom'
import { estadoNsys, fila, fuente } from '../test/fabrica'
import type { FilaVista } from '@/shared/api/client'
import { estadoPedidos } from './estado'
import { PedidosPage } from './PedidosPage'
import { congelarHoy } from '../test/hoy'

congelarHoy()

const SIM = { canal: 'SIMULADOR', editable: false } as const
const WEB = [
  fila({ idFila: 1, pedido: '402-0000000-0000001' }),
  fila({ idFila: 2, pedido: '402-0000000-0000002', estado: 'NO_PENDIENTE' }),
  fila({ idFila: 3, pedido: '402-0000000-0000003', estado: 'ENVIADA', imei: '350000000000003' }),
]
let filasWeb: FilaVista[] = WEB
let filasSim: FilaVista[] = []

beforeEach(() => {
  filasWeb = WEB
  filasSim = []
  estadoPedidos.reset()
  maquetarJsdom()
  server.use(
    http.get('*/api/pedidos/filas', ({ request }) => {
      const vista = new URL(request.url).searchParams.get('vista')
      return HttpResponse.json({ filas: vista === 'simulador' ? filasSim : filasWeb, hayMas: false })
    }),
    http.get('*/api/pedidos/fuentes', () => HttpResponse.json([fuente({ fuente: 'SHIPPYPRO' })])),
    http.get('*/api/stock-telefonos/estado', () => HttpResponse.json(estadoNsys())),
  )
})

const abrir = () => renderConProviders(<PedidosPage />, { sesion: SESION_SUPER, ruta: '/telefonos/pedidos' })

describe('Pedidos 1.2.0: las filas que ya no están', () => {
  it('apagado, la NO_PENDIENTE no sale ni cuenta; el interruptor la enseña y los contadores la cuentan', async () => {
    abrir()
    expect(await screen.findByRole('button', { name: '2 filas' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1 sin IMEI' })).toBeInTheDocument()
    expect(screen.queryByText('402-0000000-0000002')).not.toBeInTheDocument()
    expect(screen.queryByText('Ya no está en ShippyPro')).not.toBeInTheDocument()
    const interruptor = screen.getByRole('switch', { name: 'Ver las que ya no están (1)' })
    expect(interruptor).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(interruptor)
    expect(await screen.findByText('402-0000000-0000002')).toBeInTheDocument()
    expect(screen.getByText('Ya no está en ShippyPro')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '3 filas' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2 sin IMEI' })).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Ver las que ya no están (1)' })).toHaveAttribute('aria-checked', 'true')
  })

  it('buscando, la NO_PENDIENTE sale aunque el interruptor esté apagado, y el interruptor no se pinta', async () => {
    abrir()
    await screen.findByRole('button', { name: '2 filas' })
    await userEvent.type(screen.getByRole('textbox', { name: 'Buscar en todo el historial' }), '402')
    expect(await screen.findByText('402-0000000-0000002')).toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })

  it('sin ninguna NO_PENDIENTE no hay interruptor', async () => {
    filasWeb = [WEB[0], WEB[2]]
    abrir()
    await screen.findByRole('button', { name: '2 filas' })
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })

  it('vista Simulador: «Ya no está en el Simulador» se oculta y «IMEI en el Simulador» se ve', async () => {
    filasSim = [
      fila({ idFila: 11, pedido: '6601', ...SIM, estado: 'NO_PENDIENTE', imei: null }),
      fila({ idFila: 12, pedido: '6602', ...SIM, estado: 'NO_PENDIENTE', imei: '350000000000012' }),
    ]
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: /Simulador/ }))
    expect(await screen.findByText('6602')).toBeInTheDocument()
    expect(screen.getByText('IMEI en el Simulador')).toBeInTheDocument()
    expect(screen.queryByText('6601')).not.toBeInTheDocument()
    expect(screen.queryByText('Ya no está en el Simulador')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('switch', { name: 'Ver las que ya no están (1)' }))
    expect(await screen.findByText('Ya no está en el Simulador')).toBeInTheDocument()
  })

  it('la numeracion n/m no cuenta las filas ocultas; con el interruptor, si', async () => {
    filasWeb = [
      fila({ idFila: 21, pedido: '402-0000000-0000021', canal: 'SHIPPYPRO' }),
      fila({ idFila: 22, pedido: '402-0000000-0000021', canal: 'SHIPPYPRO', estado: 'NO_PENDIENTE' }),
    ]
    const { container } = abrir()
    await screen.findByRole('switch', { name: 'Ver las que ya no están (1)' })
    expect(container.querySelectorAll('[data-numero-pedido]')).toHaveLength(0)
    await userEvent.click(screen.getByRole('switch', { name: 'Ver las que ya no están (1)' }))
    expect(await screen.findByText('1/2')).toBeInTheDocument()
    expect(screen.getByText('2/2')).toBeInTheDocument()
  })
})
