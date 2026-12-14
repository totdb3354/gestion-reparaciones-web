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

describe('Pedidos: la vista del Simulador ensena lo mismo que Pedidos (solo lectura)', () => {
  const irAlSimulador = async () => {
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: /Simulador/ }))
  }
  const celdaDe = (pedido: string) => screen.getAllByText(pedido)[0].closest('tr')!.querySelector('td[data-imei]') as HTMLElement

  it('con IMEI y aviso, la celda ensena las partes del aviso y el panel el aviso', async () => {
    SIMULADOR = [fila({ idFila: 51, pedido: '7301', ...SIM, imei: '350000000000051', nivel: 'MAL', motivo: 'MODELO', skuMovil: 'i14128NegroA' })]
    await irAlSimulador()
    await screen.findByText('7301')
    const c = celdaDe('7301')
    expect(c).toHaveTextContent('350000000000051')
    expect(c).toHaveTextContent('otro modelo')
    expect(c.querySelector('button')).toBeNull()
    await userEvent.click(screen.getByText('7301'))
    const p = await screen.findByRole('region', { name: 'Detalle del pedido' })
    expect(p).toHaveTextContent('Avisootro modelo: es i14128NegroA')
    expect(p).toHaveTextContent('TiendaSimulador')
  })

  it('con caja y sin aviso, la celda ensena la caja', async () => {
    SIMULADOR = [fila({ idFila: 52, pedido: '7302', ...SIM, imei: '350000000000052', caja: 'CAJA LISTOS' })]
    await irAlSimulador()
    await screen.findByText('7302')
    expect(celdaDe('7302')).toHaveTextContent('CAJA LISTOS')
  })

  it('1.5.4: con aviso, la celda ensena tambien la caja, detras del aviso', async () => {
    SIMULADOR = [fila({ idFila: 56, pedido: '7306', ...SIM, imei: '350000000000056', nivel: 'MAL', motivo: 'COLOR', skuMovil: 'i16512BlancoA',
      caja: 'Caja · Listos', detalle: { sim: null, na: false, ms: false, dato: 'Blanco', trabajos: [], color: null } })]
    await irAlSimulador()
    await screen.findByText('7306')
    const c = celdaDe('7306')
    expect(c).toHaveTextContent('350000000000056color: BlancoCaja · Listos')
    expect(c.querySelector('[title]')!.getAttribute('title')!.split('\n').at(-1)).toBe('Caja · Listos')
  })

  it('reservada: IMEI tenue con el titulo del Simulador, sin boton, y no abre campo', async () => {
    SIMULADOR = [fila({ idFila: 53, pedido: '7303', ...SIM, imei: null, imeiReservado: '356001112223331' })]
    await irAlSimulador()
    await screen.findByText('7303')
    const c = celdaDe('7303')
    expect(c.querySelector('[data-reservado]')).toHaveClass('opacity-45')
    expect(c.querySelector('button')).toBeNull()
    expect(c.querySelector('[title]')).toHaveAttribute('title', 'Reservado: este es el IMEI que hay que poner en el Simulador')
    await userEvent.click(c)
    expect(screen.queryByRole('textbox', { name: 'IMEI' })).not.toBeInTheDocument()
  })

  it('una fila del historico no editable sigue ensenando solo el IMEI', async () => {
    abrir()
    await screen.findByText('402-8812231-1102')
    SIMULADOR = [fila({ idFila: 54, pedido: '7304', canal: null, estado: 'HISTORICO', editable: false, imei: '350000000000054', nivel: 'MAL', motivo: 'MODELO', caja: 'CAJA LISTOS' })]
    await userEvent.click(await screen.findByRole('button', { name: /Simulador/ }))
    await screen.findByText('7304')
    const c = celdaDe('7304')
    expect(c.textContent).toBe('350000000000054')
  })

  it('el panel de una fila pendiente sin IMEI dice Simulador y «Sin IMEI todavía.»', async () => {
    SIMULADOR = [fila({ idFila: 55, pedido: '7305', ...SIM, imei: null })]
    await irAlSimulador()
    await userEvent.click(await screen.findByText('7305'))
    const p = await screen.findByRole('region', { name: 'Detalle del pedido' })
    expect(p).toHaveTextContent('TiendaSimulador')
    expect(p).toHaveTextContent('Sin IMEI todavía.')
  })
})

describe('Pedidos: la vista del Simulador no habla de ShippyPro', () => {
  it('el historial dice «Entró desde el Simulador» y la línea borrada «ya no está en el Simulador»', async () => {
    server.use(http.get('*/api/pedidos/filas/:id/cambios', () => HttpResponse.json([
      { usuario: null, fecha: '2026-11-24T10:00:00', imeiAnterior: '356001112223331', imeiNuevo: null, tipo: 'RESERVA_QUITADA', detalle: 'YA_NO_ESTA' },
    ])))
    SIMULADOR = [fila({ idFila: 61, pedido: '7401', ...SIM, imei: null })]
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: /Simulador/ }))
    await userEvent.click(await screen.findByText('7401'))
    const historial = await screen.findByRole('list', { name: 'Historial de la fila' })
    expect(historial).toHaveTextContent('Entró desde el Simulador')
    expect(historial).toHaveTextContent('356001112223331: la línea ya no está en el Simulador')
    expect(historial).not.toHaveTextContent('ShippyPro')
  })

  it('el filtro de «Enviado» dice «Cerradas en el Simulador» y en Pedidos sigue «Ya no están en ShippyPro»', async () => {
    abrir()
    await screen.findByText('402-8812231-1102')
    await userEvent.click(screen.getByRole('button', { name: 'Filtrar Enviado' }))
    expect(screen.getByRole('checkbox', { name: /^Ya no están en ShippyPro/ })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('button', { name: /Simulador/ }))
    await screen.findAllByText('6572')
    await userEvent.click(screen.getByRole('button', { name: 'Filtrar Enviado' }))
    await userEvent.click(screen.getByRole('checkbox', { name: /^Cerradas en el Simulador/ }))
    expect(screen.queryByRole('checkbox', { name: /ShippyPro/ })).not.toBeInTheDocument()
    // La etiqueta del filtro puesto (encima de la tabla) usa el mismo texto.
    expect((await screen.findAllByText(/Cerradas en el Simulador/)).length).toBeGreaterThan(1)
  })
})
