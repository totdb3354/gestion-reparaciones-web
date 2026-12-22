import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { useLocation } from 'react-router'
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

/** Enseña la URL del router de la prueba (ruta y `?…`). */
function SondaUrl() {
  const { pathname, search } = useLocation()
  return <output data-testid="url">{`${pathname}${search}`}</output>
}

describe('Detalle de la fila en el móvil', () => {
  it('sin IMEI: campo a la vista; escribir uno bueno y «Guardar» lo guarda y ofrece «Siguiente sin IMEI →» a W-3', async () => {
    abrir(1)
    const d = await detalle()
    expect(screen.getByRole('heading', { name: /W-1/ })).toBeInTheDocument()
    // El botón antes de escribir: con 15 cifras el campo se comprueba solo a los 120 ms y el botón puede pasar a «Guardando…».
    const guardar = within(d).getByRole('button', { name: 'Guardar' })
    await userEvent.type(within(d).getByRole('textbox', { name: 'IMEI' }), BUENO)
    await userEvent.click(guardar)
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
    const guardar = within(d).getByRole('button', { name: 'Guardar' })
    await userEvent.type(within(d).getByRole('textbox', { name: 'IMEI' }), BUENO)
    await userEvent.click(guardar)
    expect(await within(d).findByText('No quedan filas sin IMEI')).toBeInTheDocument()
  })

  it('15 cifras buenas se guardan solas (lector o pegar), sin pulsar «Guardar»', async () => {
    abrir(1)
    const d = await detalle()
    await userEvent.type(within(d).getByRole('textbox', { name: 'IMEI' }), BUENO)
    await waitFor(() => expect(puts).toEqual([{ id: '1', imei: BUENO }]))
    expect(await within(d).findByText('✓ Guardado')).toBeInTheDocument()
  })

  it('un 409 de «otra persona lo cambió» cierra el campo; «Cambiar IMEI» manda el IMEI de ahora como anterior', async () => {
    const OTRO = '350000000000055'
    const cuerpos: { imei: string | null; imeiAnterior: string }[] = []
    server.use(http.put('*/api/pedidos/filas/:id/imei', async ({ request }) => {
      const c = await request.json() as { imei: string | null; imeiAnterior: string }
      cuerpos.push(c)
      const f = filas.find((x) => x.idFila === 1)!
      if (cuerpos.length === 1) {
        f.imei = OTRO
        return HttpResponse.json({ message: 'Otra persona lo ha cambiado' }, { status: 409 })
      }
      f.imei = c.imei
      return HttpResponse.json({ ...f })
    }))
    abrir(1)
    const d = await detalle()
    await userEvent.type(within(d).getByRole('textbox', { name: 'IMEI' }), BUENO)
    expect(await within(d).findByText(/Pedido W-1: Otra persona lo ha cambiado/)).toBeInTheDocument()
    await waitFor(() => expect(within(d).queryByRole('textbox', { name: 'IMEI' })).toBeNull())
    expect(await within(d).findByText(OTRO)).toBeInTheDocument()
    await userEvent.click(within(d).getByRole('button', { name: 'Cambiar IMEI' }))
    await userEvent.type(within(d).getByRole('textbox', { name: 'IMEI' }), BUENO)
    await waitFor(() => expect(cuerpos).toHaveLength(2))
    expect(cuerpos[0]).toEqual({ imei: BUENO, imeiAnterior: '' })
    expect(cuerpos[1]).toEqual({ imei: BUENO, imeiAnterior: OTRO })
  })

  it('si falla el guardado, los textos son del móvil (sin «celda») y «Guardar» lo reintenta', async () => {
    let falla = true
    server.use(http.put('*/api/pedidos/filas/:id/imei', async ({ params, request }) => {
      if (falla) return HttpResponse.json({ message: 'Error interno' }, { status: 500 })
      const c = await request.json() as { imei: string | null }
      puts.push({ id: String(params.id), imei: c.imei })
      return HttpResponse.json({ ...filas[0], imei: c.imei })
    }))
    abrir(1)
    const d = await detalle()
    await userEvent.type(within(d).getByRole('textbox', { name: 'IMEI' }), BUENO)
    expect(await within(d).findByText('No se guardó …0014. Vuelve a pulsar Guardar.')).toBeInTheDocument()
    expect(within(d).getByRole('alert')).toHaveTextContent('No se guardó el IMEI del pedido W-1. Vuelve a pulsar Guardar en su detalle.')
    expect(within(d).queryByText(/celda|pulsa para reintentar/)).toBeNull()
    falla = false
    await userEvent.click(within(d).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(puts).toEqual([{ id: '1', imei: BUENO }]))
  })

  it('un 409 de IMEI duplicado: el texto del servidor sale bajo el campo y en el aviso, el campo sigue abierto y «Guardar» con otro valor manda otro PUT', async () => {
    const DUP = 'Este IMEI ya está en el pedido W-9'
    const NUEVO = '350000000000048'
    const cuerpos: { imei: string | null }[] = []
    server.use(http.put('*/api/pedidos/filas/:id/imei', async ({ request }) => {
      const c = await request.json() as { imei: string | null }
      cuerpos.push(c)
      if (cuerpos.length === 1) return HttpResponse.json({ message: DUP }, { status: 409 })
      return HttpResponse.json({ ...filas[0], imei: c.imei })
    }))
    abrir(1)
    const d = await detalle()
    await userEvent.type(within(d).getByRole('textbox', { name: 'IMEI' }), BUENO)
    // Sale dos veces: debajo del campo y en el aviso de arriba («Pedido W-1: …»).
    expect(await within(d).findAllByText(new RegExp(DUP))).toHaveLength(2)
    expect(within(d).getByRole('alert')).toHaveTextContent(`Pedido W-1: ${DUP}`)
    const campo = within(d).getByRole('textbox', { name: 'IMEI' })
    expect(cuerpos).toHaveLength(1)
    const guardar = within(d).getByRole('button', { name: 'Guardar' })
    await userEvent.clear(campo)
    await userEvent.type(campo, NUEVO)
    await userEvent.click(guardar)
    await waitFor(() => expect(cuerpos.length).toBeGreaterThanOrEqual(2))
    expect(cuerpos.at(-1)).toMatchObject({ imei: NUEVO })
  })

  it('con IMEI y el campo abierto («Cambiar IMEI»): arriba sigue «Ahora: …» con el IMEI guardado', async () => {
    abrir(2)
    const d = await detalle()
    await userEvent.click(within(d).getByRole('button', { name: 'Cambiar IMEI' }))
    expect(within(d).getByRole('textbox', { name: 'IMEI' })).toBeInTheDocument()
    expect(within(d).getByText(/Ahora:/)).toHaveTextContent('Ahora: 350000000000022')
  })

  it('fila editable con reserva: el campo lleva encima «Reservado: …»', async () => {
    filas.push(fila({ idFila: 6, pedido: 'W-6', fecha: '2026-11-23', imeiReservado: '350000000000030' }))
    abrir(6)
    const d = await detalle()
    expect(within(d).getByRole('textbox', { name: 'IMEI' })).toBeInTheDocument()
    expect(within(d).getByText(/Reservado:/)).toHaveTextContent('Reservado: 350000000000030')
  })

  it('están los botones del panel: «Falta por enviar», «Cancelar móvil», «Marca» y el historial', async () => {
    filas.push(fila({ idFila: 7, canal: 'DISTRIBUIDORES', plataforma: 'Cliente Web A', pedido: 'W-7', fecha: '2026-11-23', estado: 'ENVIADA', envioFecha: '2026-11-09T10:30:00', tieneEtiqueta: true }))
    abrir(7)
    const d = await detalle()
    expect(within(d).getByRole('button', { name: 'Falta por enviar' })).toBeInTheDocument()
    expect(within(d).getByRole('button', { name: 'Cancelar móvil' })).toBeInTheDocument()
    expect(within(d).getByRole('combobox', { name: 'Marca' })).toBeInTheDocument()
    expect(within(d).getByRole('heading', { name: 'Historial' })).toBeInTheDocument()
  })

  it('con ?fila= de una fila que no está, vuelve a la lista', async () => {
    renderConProviders(<><PedidosPage /><SondaUrl /></>, { sesion: SESION_SUPER, ruta: '/telefonos/pedidos?fila=999', patron: '/telefonos/pedidos' })
    expect(await screen.findByRole('article', { name: 'Pedido W-1' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('url')).toHaveTextContent(/^\/telefonos\/pedidos$/))
    expect(screen.queryByRole('region', { name: 'Detalle del pedido' })).toBeNull()
  })
})
