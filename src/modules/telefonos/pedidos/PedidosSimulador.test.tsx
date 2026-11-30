import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { estadoNsys, fila, fuente } from '../test/fabrica'
import { estadoPedidos } from './estado'
import { PedidosPage } from './PedidosPage'
import { maquetarJsdom } from '@/test/layoutJsdom'
import { congelarHoy } from '../test/hoy'

congelarHoy()

const AMZ = [fila({ idFila: 1, pedido: '402-8812231-1102' })]
const SIMULADOR = [
  fila({ idFila: 11, pedido: '6572', canal: 'SIMULADOR', editable: false, imei: null }),
  fila({ idFila: 12, pedido: '6572', canal: 'SIMULADOR', editable: false, imei: '350000000000012', imeiReservado: '350000000000012' }),
]
let vistas: (string | null)[] = []

beforeEach(() => {
  vistas = []
  estadoPedidos.reset()
  maquetarJsdom()
  server.use(
    http.get('*/api/pedidos/filas', ({ request }) => {
      const vista = new URL(request.url).searchParams.get('vista')
      vistas.push(vista)
      return HttpResponse.json({ filas: vista === 'simulador' ? SIMULADOR : AMZ, hayMas: false })
    }),
    http.get('*/api/pedidos/fuentes', () => HttpResponse.json([fuente({ fuente: 'SHIPPYPRO' })])),
    http.get('*/api/stock-telefonos/estado', () => HttpResponse.json(estadoNsys())),
  )
})

const abrir = () => renderConProviders(<PedidosPage />, { sesion: SESION_SUPER, ruta: '/telefonos/pedidos' })

describe('Pedidos: vista del Simulador', () => {
  it('el selector cambia a la vista del Simulador con su número y pide vista=simulador', async () => {
    abrir()
    expect(await screen.findByRole('button', { name: /Simulador \(1\)/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pedidos' })).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByText('402-8812231-1102')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Simulador/ }))
    expect(await screen.findAllByText('6572')).toHaveLength(2)
    expect(screen.queryByText('402-8812231-1102')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Simulador/ })).toHaveAttribute('aria-pressed', 'true')
    expect(vistas).toContain('simulador')
    expect(vistas).toContain(null)
  })

  it('en la vista del Simulador la celda no se abre (filas no editables)', async () => {
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: /Simulador/ }))
    await screen.findAllByText('6572')
    const celdas = screen.getAllByText('6572')[0].closest('tr')!.querySelectorAll('td')
    await userEvent.click(celdas[3])
    expect(screen.queryByRole('textbox', { name: 'IMEI' })).not.toBeInTheDocument()
  })
})
