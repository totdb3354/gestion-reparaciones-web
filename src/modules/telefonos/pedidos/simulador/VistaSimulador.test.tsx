import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fila as filaFabrica } from '../../test/fabrica'
import { imeiValido } from '../../test/imeiValido'
import { server } from '@/test/server'
import { renderConProviders, renderConRouter, SESION_SUPER } from '@/test/render'
import type { ListaPedidosVenta } from '@/shared/api/client'
import { AvisoBreveHost } from '@/shared/ui/AvisoBreve'
import { estadoPedidos } from '../estado'
import { VistaSimulador } from './VistaSimulador'
import { linea, listaVenta, P6602, P6603, P6604, P6605, P6606, pedidoVenta } from '../../test/datosSimulador'

type Llamada = { metodo: string; url: string; cuerpo: unknown }
let llamadas: Llamada[] = []
let getsLista = 0
let abiertos: ListaPedidosVenta = listaVenta()
let conCerrados: ListaPedidosVenta = listaVenta([P6605, P6603, P6602, P6604])

beforeEach(() => {
  llamadas = []
  getsLista = 0
  abiertos = listaVenta()
  conCerrados = listaVenta([P6605, P6603, P6602, P6604])
  estadoPedidos.reset()
  const espiar = async ({ request }: { request: Request }) => {
    llamadas.push({ metodo: request.method, url: new URL(request.url).pathname, cuerpo: await request.json() })
    return HttpResponse.json(P6605)
  }
  server.use(
    http.get('*/api/ventas/simulador/pedidos', ({ request }) => {
      getsLista++
      return HttpResponse.json(new URL(request.url).searchParams.get('cerrados') === 'true' ? conCerrados : abiertos)
    }),
    http.put('*/api/ventas/simulador/lineas/:id/ok', espiar),
    http.put('*/api/ventas/simulador/lineas/:id/nota', espiar),
    http.put('*/api/ventas/simulador/pedidos/:id/espera', espiar),
    http.put('*/api/ventas/simulador/pedidos/:id/nota', espiar),
    http.post('*/api/ventas/simulador/lineas/:id/conflicto', espiar),
  )
})

const filaDeVenta = (idFila: number, imei: string) =>
  filaFabrica({ ...P6605.lineas.find((l) => l.fila.idFila === idFila)!.fila, imei, imeiReservado: null })
const abrir = () => renderConProviders(<VistaSimulador />, { sesion: SESION_SUPER, ruta: '/telefonos/pedidos' })
// Por etiqueta (no por rol): getByRole calcula el nombre de todo el árbol y con varios bloques abiertos es lento.
const cabecera = async (orderId: string) => (await screen.findByLabelText(new RegExp(`^(Plegar|Desplegar) pedido ${orderId}$`))).closest('[data-cabecera]') as HTMLElement
const escribir = async (campo: HTMLElement, texto: string) => { await userEvent.click(campo); await userEvent.paste(texto) }
const fila = (sku: string) => screen.getByText(sku, { selector: 'td' }).closest('tr') as HTMLElement

describe('Simulador fase 2: vista de bloques', () => {
  it('pinta un bloque por pedido con su cabecera y el chip de origen', async () => {
    abrir()
    const c = await cabecera('6605')
    expect(c).toHaveTextContent('6605·Marketplace B2B SL·14/12·3/5 pendientes')
    expect(c).toHaveTextContent('⚠ 3')
    expect(within(c).getByText('Marketplace', { selector: '[data-origen]' })).toBeInTheDocument()
    expect(c).toHaveTextContent('id mp-e…')
    expect(within(await cabecera('6602')).getByText('Web', { selector: '[data-origen]' })).toBeInTheDocument()
    const c6603 = await cabecera('6603')
    expect(within(c6603).getByText('ERP', { selector: '[data-origen]' })).toBeInTheDocument()
    expect(within(c6603).getByText('En espera')).toBeInTheDocument()
    expect(c6603).toHaveTextContent('Recoge el jueves')
  })

  it('los bloques con pendientes salen desplegados; los demás, plegados', async () => {
    abrir()
    expect(await screen.findByLabelText('Plegar pedido 6605')).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByLabelText('Desplegar pedido 6602')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('i13128RosaA100')).not.toBeInTheDocument()
    await userEvent.click(screen.getByLabelText('Desplegar pedido 6602'))
    expect(screen.getByText('i13128RosaA100', { selector: 'td' })).toBeInTheDocument()
  })

  it('los facturados no salen hasta marcar «Ver cerrados»', async () => {
    abrir()
    await cabecera('6605')
    expect(screen.queryByLabelText(/^(Plegar|Desplegar) pedido 6604$/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByLabelText('Ver cerrados'))
    const c = await cabecera('6604')
    expect(within(c).getByText('Facturado')).toBeInTheDocument()
  })

  it('el OK está deshabilitado sin IMEI y al marcarlo en otra línea manda PUT …/ok con { ok: true }', async () => {
    abrir()
    await cabecera('6605')
    const sinImei = screen.getByLabelText('OK de i13mini128MedianocheA-100')
    expect(sinImei).toBeDisabled()
    expect(sinImei.closest('[title]')).toHaveAttribute('title', 'Para dar el OK hace falta el IMEI')
    expect(screen.getByLabelText('OK de i12mini128BlancoA100')).toBeChecked()
    await userEvent.click(screen.getByLabelText('OK de i15esim512VerdeA'))
    await waitFor(() => expect(llamadas).toHaveLength(1))
    expect(llamadas[0]).toEqual({ metodo: 'PUT', url: '/api/ventas/simulador/lineas/104/ok', cuerpo: { ok: true } })
  })

  it('✎ → escribir «Llega 29» → PUT …/nota', async () => {
    abrir()
    await cabecera('6605')
    await userEvent.click(screen.getByLabelText('Nota de i13mini128MedianocheA-100'))
    const campo = await screen.findByLabelText('Nota de la línea')
    expect(campo).toHaveAttribute('maxlength', '60')
    await escribir(campo, 'Llega 29')
    await userEvent.click(screen.getByText('Guardar', { selector: 'button' }))
    await waitFor(() => expect(llamadas).toHaveLength(1))
    expect(llamadas[0]).toEqual({ metodo: 'PUT', url: '/api/ventas/simulador/lineas/102/nota', cuerpo: { nota: 'Llega 29' } })
  })

  it('la nota sale en azul en la celda del IMEI; con IMEI no hay ✎', async () => {
    abrir()
    await cabecera('6605')
    const nota = within(fila('i14Plus128AzulA-100')).getByText('Llega 29')
    expect(nota).toHaveAttribute('data-nota')
    expect(screen.queryByLabelText('Nota de i12mini128BlancoA100')).not.toBeInTheDocument()
  })

  it('una línea que el ERP no sigue (editable=false) no tiene ✎ y su OK está deshabilitado', async () => {
    abrir()
    await cabecera('6603')
    expect(screen.queryByLabelText('Nota de i14esim256AzulA')).not.toBeInTheDocument()
    expect(screen.getByLabelText('OK de i15Proesim256AzulA')).toBeDisabled()
  })

  it('estados: reservado, sin stock, en espera, aviso de precio y pendiente de volcar', async () => {
    abrir()
    await cabecera('6605')
    expect(within(fila('i13mini128MedianocheA-100')).getByText('reservado 6102')).toBeInTheDocument()
    const enContra = within(fila('i13mini128MedianocheA-100')).getByTitle('−11 € de tarifa: precio 217 €, tarifa 228 €')
    expect(enContra).toHaveAttribute('data-tono', 'contra')
    expect(within(fila('i16esim128NegroA100')).getByTitle('+15 € de tarifa')).toHaveAttribute('data-tono', 'favor')
    expect(within(fila('i16esim128NegroA100')).getByText('sin stock')).toBeInTheDocument()
    expect(within(fila('i15Proesim256NegroA100')).getByText('en espera')).toBeInTheDocument()
    const vol = within(fila('i15esim512VerdeA')).getByText('⏳ pendiente de volcar')
    expect(vol.getAttribute('title')).toMatch(/Último error: Google no responde/)
  })

  it('los complementos van al final, en gris, sin celda ni OK', async () => {
    abrir()
    await cabecera('6605')
    const gls = fila('GLS24')
    expect(gls).toHaveAttribute('data-complemento')
    expect(within(gls).queryByRole('checkbox')).not.toBeInTheDocument()
    const filas = within(gls.closest('tbody')!).getAllByRole('row')
    expect(filas[filas.length - 1]).toBe(gls)
  })

  it('una línea con conflicto enseña los dos valores y «Quedarme con lo de la hoja» manda { quedarse: HOJA }', async () => {
    abrir()
    await userEvent.click(await screen.findByLabelText('Desplegar pedido 6602'))
    expect(within(fila('i13128RosaA100')).getByText('Cambiada en el Simulador')).toBeInTheDocument()
    const aviso = screen.getByText(/el ERP tenía/).closest('[data-conflicto]') as HTMLElement
    expect(aviso).toHaveTextContent('Cambiada en el Simulador: el ERP tenía 350000000006201, en la hoja pone 350000000006202. El ERP no la pisa.')
    expect(within(aviso).getByRole('button', { name: 'Volver a escribir lo del ERP' })).toBeInTheDocument()
    await userEvent.click(within(aviso).getByRole('button', { name: 'Quedarme con lo de la hoja' }))
    await waitFor(() => expect(llamadas).toHaveLength(1))
    expect(llamadas[0]).toEqual({ metodo: 'POST', url: '/api/ventas/simulador/lineas/201/conflicto', cuerpo: { quedarse: 'HOJA' } })
  })

  it('una línea que falló pero aún se reintenta enseña el motivo a la vista desde el primer intento (M-6)', async () => {
    abiertos = listaVenta([pedidoVenta({ orderId: '6610', lineas: [
      linea({ idFila: 911, pedido: '6610', sku: 'i14esim128RojoA100', imei: '350000000006911' },
        { pendiente: true, pendienteDesde: '2026-12-15T08:00:00', intentos: 1, ultimoError: 'El IMEI ya está en otra fila del Simulador: no se escribe', errorVolcado: false }),
    ] })])
    abrir()
    await userEvent.click(await screen.findByLabelText('Desplegar pedido 6610'))
    expect(within(fila('i14esim128RojoA100')).getByText('⏳ pendiente de volcar')).toBeInTheDocument()
    const aviso = screen.getByText(/lo sigue reintentando solo/).closest('[data-reintento-volcado]') as HTMLElement
    expect(aviso).toHaveTextContent('Aún no se ha podido volcar a la hoja (1 intento): El IMEI ya está en otra fila del Simulador: no se escribe. El ERP lo sigue reintentando solo.')
    expect(within(aviso).queryByRole('button')).not.toBeInTheDocument()
  })

  it('una línea pendiente sin error no enseña la franja de reintento', async () => {
    abiertos = listaVenta([pedidoVenta({ orderId: '6611', lineas: [
      linea({ idFila: 921, pedido: '6611', sku: 'i14esim128RojoA100', imei: '350000000006921' },
        { pendiente: true, pendienteDesde: '2026-12-15T08:00:00', intentos: 0, ultimoError: null, errorVolcado: false }),
    ] })])
    abrir()
    await userEvent.click(await screen.findByLabelText('Desplegar pedido 6611'))
    expect(within(fila('i14esim128RojoA100')).getByText('⏳ pendiente de volcar')).toBeInTheDocument()
    expect(document.querySelector('[data-reintento-volcado]')).toBeNull()
  })

  it('una línea en error final (agotó los intentos) lo dice y «Volver a escribir lo del ERP» manda { quedarse: ERP }', async () => {
    abiertos = listaVenta([pedidoVenta({ orderId: '6609', lineas: [
      linea({ idFila: 901, pedido: '6609', sku: 'i14esim128RojoA100', imei: '350000000006901' },
        { pendiente: true, pendienteDesde: '2026-12-15T08:00:00', intentos: 10, ultimoError: 'No se encuentra la fila en el Simulador', errorVolcado: true }),
    ] })])
    abrir()
    await userEvent.click(await screen.findByLabelText('Desplegar pedido 6609'))
    expect(within(fila('i14esim128RojoA100')).getByText('⚠ sin volcar')).toBeInTheDocument()
    const aviso = screen.getByText(/ya no lo reintenta solo/).closest('[data-error-volcado]') as HTMLElement
    expect(aviso).toHaveTextContent('No se pudo volcar a la hoja tras 10 intentos: No se encuentra la fila en el Simulador. El ERP ya no lo reintenta solo.')
    await userEvent.click(within(aviso).getByRole('button', { name: 'Volver a escribir lo del ERP' }))
    await waitFor(() => expect(llamadas).toHaveLength(1))
    expect(llamadas[0]).toEqual({ metodo: 'POST', url: '/api/ventas/simulador/lineas/901/conflicto', cuerpo: { quedarse: 'ERP' } })
  })

  it('«Poner en espera» del menú manda PUT /pedidos/6605/espera { espera: true }', async () => {
    abrir()
    await cabecera('6605')
    await userEvent.click(screen.getByLabelText('Acciones del pedido 6605'))
    await userEvent.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Poner en espera' }))
    await waitFor(() => expect(llamadas).toHaveLength(1))
    expect(llamadas[0]).toEqual({ metodo: 'PUT', url: '/api/ventas/simulador/pedidos/6605/espera', cuerpo: { espera: true } })
  })

  it('un pedido en espera ofrece «Quitar espera»; uno facturado no deja ponerlo', async () => {
    abrir()
    await cabecera('6603')
    await userEvent.click(screen.getByLabelText('Acciones del pedido 6603'))
    expect(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Quitar espera' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByLabelText('Ver cerrados'))
    await cabecera('6604')
    await userEvent.click(screen.getByLabelText('Acciones del pedido 6604'))
    expect(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Poner en espera' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('«Nota del pedido…» manda PUT /pedidos/6605/nota', async () => {
    abrir()
    await cabecera('6605')
    await userEvent.click(screen.getByLabelText('Acciones del pedido 6605'))
    await userEvent.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Nota del pedido…' }))
    const campo = await screen.findByLabelText('Nota del pedido')
    expect(campo).toHaveAttribute('maxlength', '200')
    await escribir(campo, 'Recoge el lunes')
    await userEvent.click(screen.getByText('Guardar', { selector: 'button' }))
    await waitFor(() => expect(llamadas).toHaveLength(1))
    expect(llamadas[0]).toEqual({ metodo: 'PUT', url: '/api/ventas/simulador/pedidos/6605/nota', cuerpo: { nota: 'Recoge el lunes' } })
  })

  it('sin errores: la línea de estado dice la cola vacía y no hay avisos', async () => {
    abrir()
    await cabecera('6605')
    expect(screen.getByText(/Última lectura del Simulador hace \d+ min · cola de volcado vacía/)).toBeInTheDocument()
    expect(screen.queryByText('Hay cambios sin volcar desde hace más de 15 min')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('con estado.ultimoError sale el aviso en rojo; con pendientesViejas, el de más de 15 min', async () => {
    abiertos = listaVenta(undefined, { ultimoError: 'Google no responde', pendientes: 2, pendientesViejas: 1 })
    abrir()
    const alerta = await screen.findByRole('alert')
    expect(alerta).toHaveTextContent('Google no responde')
    expect(alerta).toHaveClass('text-texto-error')
    expect(screen.getByText('Hay cambios sin volcar desde hace más de 15 min')).toBeInTheDocument()
    expect(screen.getByText(/cola de volcado 2 pendiente\(s\)/)).toBeInTheDocument()
  })

  it('filtra por cliente, solo pendientes y buscador', async () => {
    abrir()
    await cabecera('6605')
    await userEvent.selectOptions(screen.getByLabelText('Cliente'), 'Cliente Web SL')
    expect(screen.queryByLabelText(/^(Plegar|Desplegar) pedido 6605$/)).not.toBeInTheDocument()
    await cabecera('6602')
    await userEvent.selectOptions(screen.getByLabelText('Cliente'), '')
    await userEvent.click(screen.getByLabelText('Solo pendientes'))
    expect(screen.queryByLabelText(/^(Plegar|Desplegar) pedido 6602$/)).not.toBeInTheDocument()
    await escribir(screen.getByLabelText('Buscar'), '6603')
    expect(screen.queryByLabelText(/^(Plegar|Desplegar) pedido 6605$/)).not.toBeInTheDocument()
    await cabecera('6603')
  })

  it('al picar un IMEI en la celda de un bloque, la lista de ventas lo enseña al momento (sin esperar a la recarga)', async () => {
    const imei = imeiValido(77)
    server.use(http.put('*/api/pedidos/filas/:id/imei', ({ params }) =>
      HttpResponse.json(filaDeVenta(Number(params.id), imei))))
    abrir()
    await cabecera('6605')
    await userEvent.click(within(fila('i16esim128NegroA100')).getByRole('button', { name: /pulsa para poner el IMEI/ }))
    await userEvent.type(await screen.findByRole('textbox', { name: 'IMEI' }), `${imei}{Enter}`)
    expect(await within(fila('i16esim128NegroA100')).findByText(imei)).toBeInTheDocument()
    // La recarga de las filas llega 1,5 s después: lo visto viene de la caché, no de un nuevo GET.
  })
})

describe('Simulador fase 2: pedidos creados en el ERP (entrega 2)', () => {
  let respuestaCancelar: () => Response
  beforeEach(() => {
    abiertos = listaVenta([P6606, P6605])
    respuestaCancelar = () => new HttpResponse(null, { status: 204 })
    server.use(
      http.get('*/api/ventas/simulador/catalogo', () => HttpResponse.json({ moviles: [], complementos: [], clientes: [] })),
      http.delete('*/api/ventas/simulador/pedidos/:orderId/lineas/:idVFila', ({ request }) => {
        llamadas.push({ metodo: request.method, url: new URL(request.url).pathname, cuerpo: null })
        return HttpResponse.json(P6606)
      }),
      http.post('*/api/ventas/simulador/pedidos/:orderId/cancelar', ({ request }) => {
        llamadas.push({ metodo: request.method, url: new URL(request.url).pathname, cuerpo: null })
        return respuestaCancelar()
      }),
    )
  })

  const menu = async (orderId: string) => {
    await userEvent.click(screen.getByLabelText(`Acciones del pedido ${orderId}`))
    return within(await screen.findByRole('menu'))
  }

  it('«+ Nuevo pedido» abre el formulario «Nuevo pedido de venta»', async () => {
    abrir()
    await cabecera('6606')
    await userEvent.click(screen.getByRole('button', { name: '+ Nuevo pedido' }))
    expect(await screen.findByRole('dialog', { name: 'Nuevo pedido de venta' })).toBeInTheDocument()
  })

  it('sin `escribir` no hay «+ Nuevo pedido»', async () => {
    abiertos = listaVenta([P6606, P6605], { escribir: false })
    abrir()
    await cabecera('6606')
    expect(screen.queryByRole('button', { name: '+ Nuevo pedido' })).not.toBeInTheDocument()
  })

  it('«Editar…» y «Cancelar pedido…» solo en un pedido editable; «Editar…» abre el formulario con el pedido', async () => {
    abrir()
    await cabecera('6605')
    const m6605 = await menu('6605')
    expect(m6605.queryByRole('menuitem', { name: 'Editar…' })).not.toBeInTheDocument()
    expect(m6605.queryByRole('menuitem', { name: 'Cancelar pedido…' })).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    const m6606 = await menu('6606')
    expect(m6606.getByRole('menuitem', { name: 'Cancelar pedido…' })).toBeInTheDocument()
    await userEvent.click(m6606.getByRole('menuitem', { name: 'Editar…' }))
    expect(await screen.findByRole('dialog', { name: 'Editar pedido 6606' })).toBeInTheDocument()
  })

  it('si el pedido se va de la lista en la recarga (cancelado en otro sitio), «Editar pedido» sigue abierto con lo escrito', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      // Con un router de datos: el aviso al salir del formulario (useBlocker) lo necesita en cuanto hay cambios.
      renderConRouter([{ path: '/telefonos/pedidos', element: <VistaSimulador /> }], { sesion: SESION_SUPER, ruta: '/telefonos/pedidos' })
      await cabecera('6606')
      await userEvent.click((await menu('6606')).getByRole('menuitem', { name: 'Editar…' }))
      const dialogo = await screen.findByRole('dialog', { name: 'Editar pedido 6606' })
      await userEvent.click(within(dialogo).getByRole('button', { name: '+ Añadir línea' }))
      const nueva = within(dialogo).getAllByRole('combobox', { name: /^SKU de la línea/ }).at(-1)!
      await userEvent.type(nueva, 'GLS72')
      abiertos = listaVenta([P6605])
      const antes = getsLista
      await act(async () => { await vi.advanceTimersByTimeAsync(21_000) })
      await waitFor(() => expect(getsLista).toBeGreaterThan(antes))
      await waitFor(() => expect(screen.queryByLabelText(/^(Plegar|Desplegar) pedido 6606$/)).not.toBeInTheDocument())
      expect(screen.getByRole('dialog', { name: 'Editar pedido 6606' })).toBeInTheDocument()
      expect(screen.getByDisplayValue('GLS72')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('si el pedido se va de la lista en la recarga, «Nota del pedido» sigue abierta con lo escrito', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      abrir()
      await cabecera('6606')
      await userEvent.click((await menu('6606')).getByRole('menuitem', { name: 'Nota del pedido…' }))
      await escribir(await screen.findByLabelText('Nota del pedido'), 'Llamar antes')
      abiertos = listaVenta([P6605])
      const antes = getsLista
      await act(async () => { await vi.advanceTimersByTimeAsync(21_000) })
      await waitFor(() => expect(getsLista).toBeGreaterThan(antes))
      await waitFor(() => expect(screen.queryByLabelText(/^(Plegar|Desplegar) pedido 6606$/)).not.toBeInTheDocument())
      expect(screen.getByLabelText('Nota del pedido')).toHaveValue('Llamar antes')
    } finally {
      vi.useRealTimers()
    }
  })

  it('«Cancelar pedido…» pide confirmación y manda POST /pedidos/6606/cancelar; cancelado del todo, sin aviso', async () => {
    renderConProviders(<><VistaSimulador /><AvisoBreveHost /></>, { sesion: SESION_SUPER, ruta: '/telefonos/pedidos' })
    await cabecera('6606')
    await userEvent.click((await menu('6606')).getByRole('menuitem', { name: 'Cancelar pedido…' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Cancelar el pedido 6606' })
    expect(dialogo).toHaveTextContent('Se quitan de la hoja las líneas sin OK ni IMEI. Las que tienen OK o IMEI se quedan.')
    const getsAntes = getsLista
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar pedido' }))
    await waitFor(() => expect(llamadas).toHaveLength(1))
    expect(llamadas[0]).toEqual({ metodo: 'POST', url: '/api/ventas/simulador/pedidos/6606/cancelar', cuerpo: null })
    // La mutación ha terminado (su invalidación ya pide la lista otra vez) y no ha avisado de nada.
    await waitFor(() => expect(getsLista).toBeGreaterThan(getsAntes))
    expect(screen.queryByTestId('aviso-breve')).not.toBeInTheDocument()
  })

  it('«Volver» en la confirmación de cancelar no manda nada', async () => {
    abrir()
    await cabecera('6606')
    await userEvent.click((await menu('6606')).getByRole('menuitem', { name: 'Cancelar pedido…' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Cancelar el pedido 6606' })
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Volver' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cancelar el pedido 6606' })).not.toBeInTheDocument())
    expect(llamadas).toEqual([])
  })

  it('si al cancelar se quedan líneas (con OK o IMEI), lo avisa con cuántas y la cabecera cuenta solo las que se quedan', async () => {
    const [conOk, conImei, libre, porCrear, porBorrar] = P6606.lineas
    const tras = { ...P6606, lineas: [conOk, conImei, { ...libre, porBorrar: true }, { ...porCrear, porBorrar: true }, porBorrar] }
    respuestaCancelar = () => {
      abiertos = listaVenta([tras, P6605])
      return HttpResponse.json(tras)
    }
    renderConProviders(<><VistaSimulador /><AvisoBreveHost /></>, { sesion: SESION_SUPER, ruta: '/telefonos/pedidos' })
    expect(await cabecera('6606')).toHaveTextContent('2/4 pendientes')
    await userEvent.click((await menu('6606')).getByRole('menuitem', { name: 'Cancelar pedido…' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Cancelar el pedido 6606' })).getByRole('button', { name: 'Cancelar pedido' }))
    expect(await screen.findByTestId('aviso-breve')).toHaveTextContent('No se canceló del todo: quedan 2 líneas con OK o IMEI')
    await waitFor(async () => expect(await cabecera('6606')).toHaveTextContent('0/2 pendientes'))
  })

  it('el ✕ de una línea pide confirmación y manda DELETE /pedidos/6606/lineas/<idVFila>', async () => {
    abrir()
    await cabecera('6606')
    await userEvent.click(within(fila('i13128AzulB')).getByRole('button', { name: 'Quitar i13128AzulB del pedido' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Quitar la línea' })
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Quitar' }))
    await waitFor(() => expect(llamadas).toHaveLength(1))
    expect(llamadas[0]).toEqual({ metodo: 'DELETE', url: '/api/ventas/simulador/pedidos/6606/lineas/63', cuerpo: null })
  })

  it('«Cancelar» en la confirmación de quitar no manda nada', async () => {
    abrir()
    await cabecera('6606')
    await userEvent.click(within(fila('i13128AzulB')).getByRole('button', { name: 'Quitar i13128AzulB del pedido' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Quitar la línea' })
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Quitar la línea' })).not.toBeInTheDocument())
    expect(llamadas).toEqual([])
  })

  it('sin ✕: la línea con OK, la del IMEI picado, la que se está quitando y las de un pedido que no es del ERP', async () => {
    abrir()
    await cabecera('6606')
    expect(within(fila('i14256MoradoA')).queryByRole('button', { name: /^Quitar / })).not.toBeInTheDocument()
    expect(within(fila('i13128NegroA')).queryByRole('button', { name: /^Quitar / })).not.toBeInTheDocument()
    expect(within(fila('i12mini64RojoA')).queryByRole('button', { name: /^Quitar / })).not.toBeInTheDocument()
    expect(within(fila('iSE64BlancoB')).getByRole('button', { name: 'Quitar iSE64BlancoB del pedido' })).toBeInTheDocument()
    expect(within(fila('i16esim128NegroA100')).queryByRole('button', { name: /^Quitar / })).not.toBeInTheDocument()
  })

  it('el ✕ de un complemento del ERP manda DELETE con su idVFila; el del marketplace no lo tiene', async () => {
    abrir()
    await cabecera('6606')
    const [gls6606, gls6605] = screen.getAllByText('GLS24', { selector: 'td' }).map((td) => td.closest('tr') as HTMLElement)
    expect(within(gls6605).queryByRole('button', { name: /^Quitar / })).not.toBeInTheDocument()
    await userEvent.click(within(gls6606).getByRole('button', { name: 'Quitar GLS24 del pedido' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Quitar la línea' })).getByRole('button', { name: 'Quitar' }))
    await waitFor(() => expect(llamadas).toHaveLength(1))
    expect(llamadas[0].url).toBe('/api/ventas/simulador/pedidos/6606/lineas/66')
  })

  it('«⏳ por crear en la hoja» (líneas y complementos) y «⏳ por quitar de la hoja»', async () => {
    abrir()
    await cabecera('6606')
    expect(within(fila('iSE64BlancoB')).getByText('⏳ por crear en la hoja')).toBeInTheDocument()
    expect(within(fila('12M10')).getByText('⏳ por crear en la hoja')).toBeInTheDocument()
    expect(within(fila('i12mini64RojoA')).getByText('⏳ por quitar de la hoja')).toBeInTheDocument()
    // La etiqueta concreta sustituye a la genérica.
    expect(within(fila('iSE64BlancoB')).queryByText('⏳ pendiente de volcar')).not.toBeInTheDocument()
  })

  it('con `avisoHoja` la línea y el complemento enseñan el aviso en lugar de «⏳ por crear en la hoja»', async () => {
    const [a, b, c, d, e] = P6606.lineas
    abiertos = listaVenta([{
      ...P6606,
      lineas: [a, b, c, { ...d, avisoHoja: 'La fila 12 de la hoja ya está ocupada' }, e],
      complementos: [P6606.complementos[0], { ...P6606.complementos[1], avisoHoja: 'No se pudo escribir en la hoja' }],
    }])
    abrir()
    await cabecera('6606')
    const linea = within(fila('iSE64BlancoB'))
    expect(linea.getByText('⚠ La fila 12 de la hoja ya está ocupada')).toBeInTheDocument()
    expect(linea.queryByText('⏳ por crear en la hoja')).not.toBeInTheDocument()
    const complemento = within(fila('12M10'))
    expect(complemento.getByText('⚠ No se pudo escribir en la hoja')).toBeInTheDocument()
    expect(complemento.queryByText('⏳ por crear en la hoja')).not.toBeInTheDocument()
    // Con `avisoHoja` nulo, lo de siempre.
    expect(within(fila('i12mini64RojoA')).getByText('⏳ por quitar de la hoja')).toBeInTheDocument()
  })

  it('un complemento por quitar de la hoja enseña «⏳ por quitar de la hoja» y no lleva ✕; con `avisoHoja` manda el aviso', async () => {
    const [gls, m10] = P6606.complementos
    abiertos = listaVenta([{ ...P6606, complementos: [{ ...gls, porBorrar: true }, { ...m10, porBorrar: true, avisoHoja: 'No se pudo quitar de la hoja' }] }])
    abrir()
    await cabecera('6606')
    const porQuitar = within(fila('GLS24'))
    expect(porQuitar.getByText('⏳ por quitar de la hoja')).toBeInTheDocument()
    expect(porQuitar.queryByRole('button', { name: /^Quitar / })).not.toBeInTheDocument()
    const conAviso = within(fila('12M10'))
    expect(conAviso.getByText('⚠ No se pudo quitar de la hoja')).toBeInTheDocument()
    expect(conAviso.queryByText('⏳ por quitar de la hoja')).not.toBeInTheDocument()
    expect(conAviso.queryByRole('button', { name: /^Quitar / })).not.toBeInTheDocument()
  })

  it('quitar la última línea de un pedido que se cancela (orderId «N-cancelado-…»): sin releer por el id viejo ni romper', async () => {
    const cancelado = { ...P6606, orderId: 'N-cancelado-77', editable: false, lineas: [], complementos: [] }
    let pedidoPorId = 0
    server.use(
      http.get('*/api/ventas/simulador/pedidos/:orderId', () => { pedidoPorId++; return HttpResponse.json({}, { status: 404 }) }),
      http.delete('*/api/ventas/simulador/pedidos/:orderId/lineas/:idVFila', ({ request }) => {
        llamadas.push({ metodo: request.method, url: new URL(request.url).pathname, cuerpo: null })
        abiertos = listaVenta([P6605])
        return HttpResponse.json(cancelado)
      }),
    )
    abrir()
    await cabecera('6606')
    await userEvent.click(within(fila('i13128AzulB')).getByRole('button', { name: 'Quitar i13128AzulB del pedido' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Quitar la línea' })).getByRole('button', { name: 'Quitar' }))
    await waitFor(() => expect(llamadas).toHaveLength(1))
    await waitFor(() => expect(screen.queryByLabelText(/pedido 6606$/)).not.toBeInTheDocument())
    expect(await cabecera('6605')).toBeInTheDocument()
    expect(pedidoPorId).toBe(0)
  })

  it('con `numeroCambiadoDe` la cabecera dice «Número cambiado de 6606 a 6607»', async () => {
    abiertos = listaVenta([{ ...P6606, orderId: '6607', numeroCambiadoDe: '6606' }])
    abrir()
    const chip = within(await cabecera('6607')).getByText('Número cambiado de 6606 a 6607')
    expect(chip).toHaveAttribute('title', 'Número cambiado de 6606 a 6607')
    expect(chip).toHaveClass('max-md:hidden')
  })
})

describe('Simulador fase 2: «Ver cerrados» tras un fallo', () => {
  afterEach(() => vi.useRealTimers())

  it('si la carga de los cerrados falla, se reintenta sola y acaba enseñándolos', async () => {
    let cerradosPedidos = 0
    server.use(http.get('*/api/ventas/simulador/pedidos', ({ request }) => {
      if (new URL(request.url).searchParams.get('cerrados') !== 'true') return HttpResponse.json(abiertos)
      cerradosPedidos++
      return cerradosPedidos === 1 ? HttpResponse.json({ mensaje: 'caído' }, { status: 503 }) : HttpResponse.json(conCerrados)
    }))
    vi.useFakeTimers({ shouldAdvanceTime: true })
    abrir()
    await cabecera('6605')
    await userEvent.click(screen.getByLabelText('Ver cerrados'))
    expect(await screen.findByText('No se pudieron cargar los pedidos de venta.')).toBeInTheDocument()
    await act(async () => { await vi.advanceTimersByTimeAsync(21_000) })
    expect(within(await cabecera('6604')).getByText('Facturado')).toBeInTheDocument()
  })
})

