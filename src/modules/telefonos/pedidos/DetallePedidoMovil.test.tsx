import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { simularMovil } from '@/test/movil'
import type { FilaVista } from '@/shared/api/client'
import { candidato, estadoNsys, fila, fuente } from '../test/fabrica'
import { congelarHoy } from '../test/hoy'
import { estadoPedidos } from './estado'
import { PedidosPage } from './PedidosPage'

congelarHoy()

// El detalle de una fila en el móvil (spec 2026-12-19): el IMEI (campo, recomendados, «Siguiente sin IMEI»), el pedido, los
// botones del panel y el historial. Datos inventados; IMEIs con la cifra de control buena.
const BUENO = '350000000000014'
let filas: FilaVista[] = []
let puts: { id: string; imei: string | null }[] = []

beforeEach(() => {
  simularMovil()
  estadoPedidos.reset()
  Element.prototype.scrollIntoView = vi.fn()
  puts = []
  filas = [
    fila({ idFila: 1, pedido: 'W-1', fecha: '2026-11-20' }),
    fila({ idFila: 2, pedido: 'W-2', fecha: '2026-11-21', imei: '350000000000022' }),
    fila({ idFila: 3, pedido: 'W-3', fecha: '2026-11-22' }),
    fila({ idFila: 4, pedido: 'W-4', fecha: '2026-11-22', canal: 'SIMULADOR', editable: false, imeiReservado: '350000000000030' }),
  ]
  server.use(
    http.get('*/api/pedidos/filas', () => HttpResponse.json({ filas, hayMas: false })),
    http.get('*/api/pedidos/fuentes', () => HttpResponse.json([fuente({ fuente: 'SHIPPYPRO' })])),
    http.get('*/api/stock-telefonos/estado', () => HttpResponse.json(estadoNsys())),
    http.get('*/api/pedidos/filas/:id/recomendados', () => HttpResponse.json([candidato({ imei: '350000000000048', caja: 'Caja 3' })])),
    http.get('*/api/pedidos/filas/:id/cambios', () => HttpResponse.json([])),
    http.put('*/api/pedidos/filas/:id/imei', async ({ params, request }) => {
      const c = await request.json() as { imei: string | null }
      puts.push({ id: String(params.id), imei: c.imei })
      const f = filas.find((x) => x.idFila === Number(params.id))!
      f.imei = c.imei
      return HttpResponse.json({ ...f })
    }),
  )
})
afterEach(() => { vi.unstubAllGlobals() })

const abrir = (id: number) => renderConProviders(<PedidosPage />, { sesion: SESION_SUPER, ruta: `/telefonos/pedidos?fila=${id}`, patron: '/telefonos/pedidos' })
const detalle = () => screen.findByRole('region', { name: 'Detalle del pedido' })

describe('Detalle de la fila en el móvil', () => {
  it('sin IMEI: campo a la vista; escribir uno bueno y «Guardar» lo guarda y ofrece «Siguiente sin IMEI →» a W-3', async () => {
    abrir(1)
    const d = await detalle()
    expect(screen.getByRole('heading', { name: /W-1/ })).toBeInTheDocument()
    await userEvent.type(within(d).getByRole('textbox', { name: 'IMEI' }), BUENO)
    await userEvent.click(within(d).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(puts).toEqual([{ id: '1', imei: BUENO }]))
    expect(await within(d).findByText('✓ Guardado')).toBeInTheDocument()
    await userEvent.click(within(d).getByRole('button', { name: 'Siguiente sin IMEI →' }))
    expect(await screen.findByRole('heading', { name: /W-3/ })).toBeInTheDocument()
  })

  it('la cifra de control mal: no guarda, lo dice y ofrece «Guardar igual»', async () => {
    abrir(1)
    const d = await detalle()
    await userEvent.type(within(d).getByRole('textbox', { name: 'IMEI' }), '350000000000015')
    // Sale dos veces: debajo del campo y en el aviso de arriba («Pedido W-1: …»).
    expect(await within(d).findAllByText(/IMEI no válido: 350000000000015/)).toHaveLength(2)
    expect(puts).toEqual([])
    await userEvent.click(within(d).getByRole('button', { name: 'Guardar igual' }))
    await waitFor(() => expect(puts).toEqual([{ id: '1', imei: '350000000000015' }]))
  })

  it('«Recomendados» se abre en la página y tocar uno lo guarda', async () => {
    abrir(1)
    const d = await detalle()
    await userEvent.click(within(d).getByRole('button', { name: 'Recomendados' }))
    await userEvent.click(await within(d).findByRole('button', { name: /350000000000048/ }))
    await waitFor(() => expect(puts).toEqual([{ id: '1', imei: '350000000000048' }]))
  })

  it('con IMEI: lo enseña con «Cambiar IMEI»; vaciar y «Guardar» lo quita', async () => {
    abrir(2)
    const d = await detalle()
    expect(within(d).getByText('350000000000022')).toBeInTheDocument()
    await userEvent.click(within(d).getByRole('button', { name: 'Cambiar IMEI' }))
    await userEvent.click(within(d).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(puts).toEqual([{ id: '2', imei: null }]))
  })

  it('fila del Simulador: sin campo, el reservado como texto; están los botones y el historial', async () => {
    abrir(4)
    const d = await detalle()
    expect(within(d).queryByRole('textbox', { name: 'IMEI' })).toBeNull()
    expect(within(d).getByText('350000000000030')).toBeInTheDocument()
    expect(within(d).getByRole('heading', { name: 'Historial' })).toBeInTheDocument()
  })

  it('el último sin IMEI: «No quedan filas sin IMEI»', async () => {
    abrir(3)
    const d = await detalle()
    await userEvent.type(within(d).getByRole('textbox', { name: 'IMEI' }), BUENO)
    await userEvent.click(within(d).getByRole('button', { name: 'Guardar' }))
    expect(await within(d).findByText('No quedan filas sin IMEI')).toBeInTheDocument()
  })
})
