import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { simularMovil } from '@/test/movil'
import { candidato, estadoNsys, fila, fuente } from '../test/fabrica'
import { congelarHoy } from '../test/hoy'
import { estadoPedidos } from './estado'
import { PedidosPage } from './PedidosPage'

congelarHoy()

// Pedidos en el móvil (spec 2026-12-19): tarjetas en vez de tabla, contadores, hoja «Filtros» y abrir el detalle. Datos inventados.
const FILAS = [
  fila({ idFila: 1, pedido: 'W-1', fecha: '2026-11-20', imei: '350000000000014' }),
  fila({ idFila: 2, pedido: 'W-2', fecha: '2026-11-21' }),
  fila({ idFila: 3, pedido: 'W-2', fecha: '2026-11-21', sku: 'i14128NegroA' }),
]

beforeEach(() => {
  simularMovil()
  estadoPedidos.reset()
  Element.prototype.scrollIntoView = vi.fn()
  server.use(
    http.get('*/api/pedidos/filas', () => HttpResponse.json({ filas: FILAS, hayMas: false })),
    http.get('*/api/pedidos/fuentes', () => HttpResponse.json([fuente({ fuente: 'SHIPPYPRO' })])),
    http.get('*/api/stock-telefonos/estado', () => HttpResponse.json(estadoNsys())),
    http.get('*/api/pedidos/filas/:id/recomendados', () => HttpResponse.json([candidato({ imei: '350000000000022' })])),
    http.get('*/api/pedidos/filas/:id/cambios', () => HttpResponse.json([])),
  )
})
afterEach(() => { vi.unstubAllGlobals() })

const abrir = () => renderConProviders(<PedidosPage />, { sesion: SESION_SUPER, ruta: '/telefonos/pedidos' })

/** Enseña la URL del router de la prueba (ruta y `?…`). */
function SondaUrl() {
  const { pathname, search } = useLocation()
  return <output data-testid="url">{`${pathname}${search}`}</output>
}

describe('Pedidos en el móvil', () => {
  it('pinta tarjetas (con n/m) y no la tabla', async () => {
    abrir()
    expect(await screen.findByRole('article', { name: 'Pedido W-2 1/2' })).toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Pedido W-2 2/2' })).toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Pedido W-1' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Tabla de pedidos' })).toBeNull()
  })

  it('un contador filtra como en el escritorio («2 sin IMEI»)', async () => {
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: '2 sin IMEI' }))
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Pedido W-1' })).toBeNull())
    expect(screen.getAllByRole('article')).toHaveLength(2)
    expect(screen.getByRole('button', { name: '2 sin IMEI' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('la hoja «Filtros» filtra («Solo sin IMEI»), cuenta el filtro y deja la etiqueta con su ✕', async () => {
    abrir()
    await screen.findByRole('article', { name: 'Pedido W-1' })
    await userEvent.click(screen.getByRole('button', { name: 'Filtros' }))
    const hoja = screen.getByRole('dialog', { name: 'Filtros' })
    await userEvent.click(within(hoja).getByRole('checkbox', { name: 'Solo sin IMEI' }))
    await userEvent.click(within(hoja).getByRole('button', { name: 'Ver 2 filas' }))
    expect(screen.getByRole('button', { name: 'Filtros (1)' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Quitar filtro Sin IMEI' }))
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(3))
  })

  it('tocar una tarjeta la marca como «la fila en la que estás» y pone ?fila= en la URL', async () => {
    renderConProviders(<><PedidosPage /><SondaUrl /></>, { sesion: SESION_SUPER, ruta: '/telefonos/pedidos' })
    await userEvent.click(within(await screen.findByRole('article', { name: 'Pedido W-1' })).getByRole('button'))
    expect(estadoPedidos.get().filaAqui).toBe(1)
    expect(await screen.findByRole('button', { name: /← Pedidos/ })).toBeInTheDocument()
    expect(screen.getByTestId('url')).toHaveTextContent('/telefonos/pedidos?fila=1')
  })

  it('con más de 200 tarjetas pinta solo un trozo (lista a trozos)', async () => {
    const muchas = Array.from({ length: 201 }, (_, i) => fila({ idFila: i + 1, pedido: `W-${1001 + i}`, fecha: '2026-11-20' }))
    server.use(http.get('*/api/pedidos/filas', () => HttpResponse.json({ filas: muchas, hayMas: false })))
    abrir()
    await screen.findByRole('button', { name: '201 filas' })
    const pintadas = await screen.findAllByRole('article')
    expect(pintadas.length).toBeGreaterThan(0)
    expect(pintadas.length).toBeLessThan(201)
  })

  it('si los filtros dejan 0 filas lo dice (y no hay tarjetas)', async () => {
    abrir()
    await userEvent.click(await screen.findByRole('button', { name: '0 no cuadran' }))
    expect(await screen.findByText('Ningún pedido cumple los filtros. Pulsa «Quitar filtros» para verlos todos.')).toBeInTheDocument()
    expect(screen.queryByRole('article')).toBeNull()
  })

  it('en el escritorio (sin matchMedia) sigue la tabla', async () => {
    vi.unstubAllGlobals()
    abrir()
    expect(await screen.findByRole('region', { name: 'Tabla de pedidos' })).toBeInTheDocument()
    expect(screen.queryByRole('article')).toBeNull()
  })
})
