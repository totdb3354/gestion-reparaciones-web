import { screen, waitFor } from '@testing-library/react'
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
const SIM = { canal: 'SIMULADOR', editable: false } as const
const SIMULADOR_INICIAL = [
  fila({ idFila: 11, pedido: '6572', ...SIM, imei: null }),
  fila({ idFila: 12, pedido: '6572', ...SIM, imei: '350000000000012', imeiReservado: '350000000000012' }),
]
let SIMULADOR = SIMULADOR_INICIAL
let vistas: (string | null)[] = []

beforeEach(() => {
  vistas = []
  SIMULADOR = SIMULADOR_INICIAL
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
    const celda = screen.getAllByText('6572')[0].closest('tr')!.querySelector('td[data-imei]')!
    await userEvent.click(celda)
    expect(screen.queryByRole('textbox', { name: 'IMEI' })).not.toBeInTheDocument()
  })

  it('la vista Pedidos nunca manda vista y la del Simulador ensena el IMEI reservado, tenue y sin abrirse', async () => {
    SIMULADOR = [fila({ idFila: 21, pedido: '7001', ...SIM, imei: null, imeiReservado: '356001112223331' })]
    abrir()
    await screen.findByText('402-8812231-1102')
    expect(vistas.filter((v) => v === null).length).toBeGreaterThan(0)
    await userEvent.click(await screen.findByRole('button', { name: /Simulador/ }))
    const reservado = await screen.findByText('356001112223331')
    expect(reservado).toHaveAttribute('data-reservado')
    expect(reservado).toHaveClass('opacity-45')
    const celda = reservado.closest('td[data-imei]')!
    await userEvent.click(celda)
    expect(screen.queryByRole('textbox', { name: 'IMEI' })).not.toBeInTheDocument()
  })

  it('en la vista del Simulador los contadores cuentan sin IMEI, reservadas y sin stock', async () => {
    SIMULADOR = [
      fila({ idFila: 31, pedido: '7101', ...SIM, imei: null, imeiReservado: '356001112223331' }),
      fila({ idFila: 32, pedido: '7102', ...SIM, imei: null, imeiReservado: null }),
      fila({ idFila: 33, pedido: '7103', ...SIM, imei: '350000000000033' }),
    ]
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: /Simulador/ }))
    expect(await screen.findByRole('button', { name: /2 sin IMEI/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /1 reservadas/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /1 sin stock/ })).toBeInTheDocument()
  })

  it('el numero del selector no cuenta las canceladas ni las en revision', async () => {
    SIMULADOR = [
      fila({ idFila: 41, pedido: '7201', ...SIM, imei: null }),
      fila({ idFila: 42, pedido: '7202', ...SIM, imei: null, marca: 'CANCELADO' }),
      fila({ idFila: 43, pedido: '7203', ...SIM, imei: null, marca: 'EN_REVISION' }),
    ]
    abrir()
    expect(await screen.findByRole('button', { name: /Simulador \(1\)/ })).toBeInTheDocument()
  })

  it('sin lineas del Simulador en el periodo no hay selector', async () => {
    SIMULADOR = []
    abrir()
    await screen.findByText('402-8812231-1102')
    await waitFor(() => expect(vistas).toContain('simulador'))
    expect(screen.queryByRole('button', { name: /Simulador/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Vista' })).not.toBeInTheDocument()
  })
})
