import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { maquetarJsdom } from '@/test/layoutJsdom'
import { candidato, estadoNsys, fila, fuente } from '../test/fabrica'
import { estadoPedidos } from './estado'
import { PedidosPage } from './PedidosPage'
import { congelarHoy } from '../test/hoy'

congelarHoy()

// Pantalla v2 (parte 2): filtro de Plataforma por tienda y panel de la fila. Datos inventados.
const FILAS = [
  fila({ idFila: 1, canal: 'AMAZON', plataforma: 'AMZ', pedido: '402-0000000-0000041', asociadaEn: '2026-11-12T09:00:00', asociadaOrigen: 'LIBRO' }),
  fila({ idFila: 2, canal: 'DISTRIBUIDORES', plataforma: 'Cliente Web A', pedido: '402-0000000-0000042', imei: '350000000000011', nivel: 'MAL', motivo: 'MODELO', skuMovil: 'i14128NegroA', caja: 'CAJA LISTOS' }),
  fila({ idFila: 3, canal: 'DISTRIBUIDORES', plataforma: 'Cliente Web B', pedido: '402-0000000-0000043', estado: 'ENVIADA', envioFecha: '2026-11-09T10:30:00', impresaEn: '2026-11-10T09:15:00', tieneEtiqueta: true, transportista: 'UPSv2', seguimiento: '1Z0000000000000002' }),
  fila({ idFila: 4, canal: null, estado: 'HISTORICO', editable: false, plataforma: 'Cliente Web C', imei: '350000000000012', pedido: '402-0000000-0000044' }),
]

let respuesta = FILAS
let pedidosCambios: string[] = []
let cambios: Record<string, unknown[]> = {}

afterEach(() => { vi.restoreAllMocks() })

beforeEach(() => {
  respuesta = FILAS
  pedidosCambios = []
  cambios = {
    '2': [
      { usuario: 'Supertécnico 1', fecha: '2026-11-10T12:05:00', imeiAnterior: '350000000000010', imeiNuevo: '350000000000011' },
      { usuario: null, fecha: '2026-11-09T08:00:00', imeiAnterior: null, imeiNuevo: '350000000000010' },
      { usuario: 'Supertécnico 1', fecha: '2026-11-08T09:00:00', imeiAnterior: '350000000000009', imeiNuevo: null },
    ],
  }
  estadoPedidos.reset()
  maquetarJsdom()
  server.use(
    http.get('*/api/pedidos/filas', () => HttpResponse.json({ filas: respuesta, hayMas: false })),
    http.get('*/api/pedidos/fuentes', () => HttpResponse.json([fuente({ fuente: 'SHIPPYPRO' })])),
    http.get('*/api/stock-telefonos/estado', () => HttpResponse.json(estadoNsys())),
    http.get('*/api/pedidos/filas/:id/recomendados', () => HttpResponse.json([candidato({ imei: '350000000000101', caja: 'CAJA LISTOS' })])),
    http.get('*/api/pedidos/filas/:id/cambios', ({ params }) => { pedidosCambios.push(String(params.id)); return HttpResponse.json(cambios[String(params.id)] ?? []) }),
    http.put('*/api/pedidos/filas/:id/imei', ({ params }) => HttpResponse.json(fila({ idFila: Number(params.id), imei: '350000000000101' }))),
  )
})

const abrir = () => renderConProviders(<PedidosPage />, { sesion: SESION_SUPER, ruta: '/telefonos/pedidos' })
const filasPintadas = () => screen.getAllByRole('row').length - 1
const panel = () => screen.queryByRole('region', { name: 'Detalle del pedido' })
const tr = (pedido: string) => screen.getAllByText(pedido)[0].closest('tr')!
const celda = (t: string) => screen.getAllByText(t)[0]
const esperar = () => screen.findByRole('button', { name: '4 filas' })

describe('Pedidos v2: filtro de Plataforma por tienda', () => {
  it('ofrece casillas por tienda con su recuento (sin clientes); marcar una deja sus filas con el cliente en la columna', async () => {
    const user = userEvent.setup()
    abrir()
    await esperar()
    await user.click(screen.getByRole('button', { name: 'Filtrar Plataforma' }))
    const casillas = screen.getAllByRole('checkbox').map((c) => c.closest('label')!.textContent)
    expect(casillas).toEqual(['Todos', 'AMZ1', 'Fonestockroom2', 'Histórico (otros)1'])
    expect(screen.queryByRole('checkbox', { name: /Cliente/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: /^Fonestockroom/ }))
    expect(filasPintadas()).toBe(2)
    expect(tr('402-0000000-0000042')).toHaveTextContent('Cliente Web A')
    expect(screen.getByRole('button', { name: 'Quitar filtro Plataforma: Fonestockroom' })).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: /^Fonestockroom/ }))
    await user.click(screen.getByRole('checkbox', { name: /^Histórico \(otros\)/ }))
    expect(filasPintadas()).toBe(1)
    expect(tr('402-0000000-0000044')).toBeInTheDocument()
  })
})

describe('Pedidos: la fila en la que estás (una sola marca)', () => {
  it('abrir el panel de una fila la marca; abrir la celda del IMEI de otra mueve la marca sin cerrar ni cambiar el panel; sobrevive a filtrar', async () => {
    const user = userEvent.setup()
    abrir()
    await esperar()
    expect(document.querySelector('tr[data-aqui]')).toBeNull()
    await user.click(celda('Cliente Web A'))
    expect(document.querySelectorAll('tr[data-aqui]')).toHaveLength(1)
    expect(tr('402-0000000-0000042')).toHaveAttribute('data-aqui')
    expect(tr('402-0000000-0000042').querySelector('td')).toHaveClass('shadow-[inset_4px_0_0_#2f6fe0]', 'bg-seleccion-suave')
    expect(screen.getAllByText('Fila en la que estás')).toHaveLength(1)
    await user.click(screen.getAllByRole('button', { name: /pulsa para poner el IMEI/ })[0])
    await screen.findByRole('textbox', { name: 'IMEI' })
    expect(document.querySelectorAll('tr[data-aqui]')).toHaveLength(1)
    expect(tr('402-0000000-0000041')).toHaveAttribute('data-aqui')
    expect(panel()).toHaveTextContent('402-0000000-0000042') // el panel sigue con su fila
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: '1 no cuadran' }))
    expect(estadoPedidos.get().filaAqui).toBe(1)
    await user.click(screen.getByRole('button', { name: '4 filas' }))
    expect(document.querySelectorAll('tr[data-aqui]')).toHaveLength(1)
    expect(tr('402-0000000-0000041')).toHaveAttribute('data-aqui')
  })

  it('el panel entra y sale: al cerrar sigue montado mientras sale y luego se desmonta', async () => {
    const user = userEvent.setup()
    abrir()
    await esperar()
    await user.click(celda('Cliente Web A'))
    await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(panel()).toBeInTheDocument()
    expect(panel()!.parentElement).toHaveAttribute('data-saliendo')
    await waitFor(() => expect(panel()).toBeNull())
    expect(estadoPedidos.get().filaAqui).toBe(2) // la marca no se quita al cerrar el panel
  })

  it('con «reducir movimiento» el panel desaparece al momento', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false }))
    const user = userEvent.setup()
    abrir()
    await esperar()
    await user.click(celda('Cliente Web A'))
    await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(panel()).toBeNull()
    vi.unstubAllGlobals()
  })
})

describe('Pedidos v2: el panel de la fila', () => {
  it('se abre al pulsar una celda que no es la del IMEI, cambia de fila, y se cierra con la misma fila, «Cerrar» y Escape', async () => {
    const user = userEvent.setup()
    abrir()
    await esperar()
    expect(panel()).toBeNull()
    await user.click(celda('Cliente Web A'))
    expect(panel()).toBeInTheDocument()
    expect(tr('402-0000000-0000042')).toHaveAttribute('data-aqui')
    await user.click(celda('Cliente Web B'))
    expect(panel()).toHaveTextContent('402-0000000-0000043')
    expect(document.querySelectorAll('tr[data-aqui]')).toHaveLength(1)
    expect(tr('402-0000000-0000043')).toHaveAttribute('data-aqui')
    await user.click(celda('Cliente Web B'))
    await waitFor(() => expect(panel()).toBeNull())
    await user.click(celda('Cliente Web A'))
    await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(panel()).toBeNull())
    await user.click(screen.getByRole('button', { name: '402-0000000-0000041' })) // con teclado/botón
    expect(panel()).toHaveTextContent('402-0000000-0000041')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(panel()).toBeNull())
  })

  it('con el panel y el desplegable del IMEI abiertos, un Escape cierra el desplegable y el siguiente, el panel', async () => {
    const user = userEvent.setup()
    abrir()
    await esperar()
    await user.click(celda('Cliente Web A'))
    expect(panel()).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: /pulsa para poner el IMEI/ })[0])
    expect(screen.getByRole('textbox', { name: 'IMEI' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'IMEI' })).not.toBeInTheDocument())
    expect(panel()).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(panel()).toBeNull())
  })

  it('pulsar la celda del IMEI abre el desplegable y no el panel', async () => {
    const user = userEvent.setup()
    abrir()
    await esperar()
    await user.click(screen.getAllByRole('button', { name: /pulsa para poner el IMEI/ })[0])
    expect(screen.getByRole('textbox', { name: 'IMEI' })).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Ver recomendados' }))
    await user.click(await screen.findByRole('button', { name: /350000000000101/ })) // un recomendado, dentro del desplegable
    expect(panel()).toBeNull()
  })

  it('enseña el pedido, el móvil y los cambios del IMEI de más reciente a más antiguo', async () => {
    const user = userEvent.setup()
    abrir()
    await esperar()
    await user.click(celda('Cliente Web A'))
    const p = await screen.findByRole('region', { name: 'Detalle del pedido' })
    expect(p.querySelector('dl')!.textContent).toMatch(/TiendaFonestockroom.*PlataformaCliente Web A/)
    for (const t of ['402-0000000-0000042', 'Cliente Web A', 'Fonestockroom', 'i13128AzulA', '09/11/2026', '08/11/2026', 'Pendiente', '350000000000011', 'i14128NegroA', 'CAJA LISTOS', 'otro modelo: es i14128NegroA']) {
      expect(p).toHaveTextContent(t)
    }
    expect(within(p).getByRole('heading', { name: 'Historial' })).toBeInTheDocument()
    expect(within(p).queryByText('Quién ha tocado el IMEI')).not.toBeInTheDocument()
    const items = await screen.findAllByRole('listitem')
    // La fila entró el 09/11 (solo día: su inicio), así que va entre el cambio del 09/11 08:00 y el del 08/11.
    expect(items.map((i) => i.textContent)).toEqual([
      'Supertécnico 1 cambió 350000000000010 por 35000000000001110/11/2026 12:05',
      'Carga desde la hoja puso 35000000000001009/11/2026 08:00',
      'Entró desde ShippyPro09/11/2026',
      'Supertécnico 1 quitó 35000000000000908/11/2026 09:00',
    ])
    expect(within(p).getByRole('list', { name: 'Historial de la fila' })).toHaveClass('overflow-y-auto', 'max-h-[40vh]')
  })

  it('el historial de la reserva sale con etiquetas de color y la caja como píldora', async () => {
    const A = '350000000000010', B = '350000000000020'
    cambios['2'] = [
      { usuario: 'Usuario A', fecha: '2026-11-24T11:00:00', imeiAnterior: A, imeiNuevo: B, tipo: 'RESERVA_SUSTITUIDA', detalle: null },
      { usuario: null, fecha: '2026-11-24T10:00:00', imeiAnterior: null, imeiNuevo: A, tipo: 'RESERVADO', detalle: 'Puesto 1 · Caja · Glass · A-' },
    ]
    const user = userEvent.setup()
    abrir()
    await esperar()
    await user.click(celda('Cliente Web A'))
    const p = await screen.findByRole('region', { name: 'Detalle del pedido' })
    const lista = await within(p).findByRole('list', { name: 'Historial de la fila' })
    const etiquetas = Array.from(lista.querySelectorAll('[data-etiqueta]'))
    expect(etiquetas.map((e) => e.textContent)).toEqual(['Picó otro', 'Vuelve a stock', 'Reservado'])
    expect(etiquetas[0]).toHaveClass('text-azul-gris')
    expect(etiquetas[1]).toHaveClass('text-[#7B1FA2]')
    expect(etiquetas[2]).toHaveClass('text-[#1565C0]')
    expect(lista).toHaveTextContent(`${B} en lugar del reservado ${A}`)
    expect(lista).toHaveTextContent(`${A} · Puesto 1 · A-`)
    const caja = lista.querySelector('[data-caja]')!
    expect(caja).toHaveTextContent('Caja · Glass')
    expect(caja).toHaveClass('bg-tipo-glass-bg')
    expect(lista).toHaveTextContent('24/11/2026 10:00 · ERP')
    expect(lista).toHaveTextContent('24/11/2026 11:00 · Usuario A')
  })

  it('una enviada enseña transportista y seguimiento; sin cambios dice que nadie ha puesto IMEI', async () => {
    const user = userEvent.setup()
    abrir()
    await esperar()
    await user.click(celda('Cliente Web B'))
    const p = await screen.findByRole('region', { name: 'Detalle del pedido' })
    expect(p).toHaveTextContent('Enviado 10/11')
    expect(p).toHaveTextContent('Etiqueta generada09/11/2026 10:30')
    expect(p).toHaveTextContent('Enviado (etiqueta impresa)10/11/2026 09:15')
    expect(p).toHaveTextContent('UPS')
    expect(p).toHaveTextContent('1Z0000000000000002')
    expect(await screen.findByText('Nadie ha puesto IMEI todavía.')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').map((i) => i.textContent)).toEqual([
      'Enviado (etiqueta impresa)10/11/2026 09:15',
      'Etiqueta generada · UPS09/11/2026 10:30',
      'Entró desde ShippyPro09/11/2026',
    ])
  })

  it('con la etiqueta generada y sin imprimir, el panel dice «Etiqueta sin imprimir todavía» y no pone fecha de envío', async () => {
    const user = userEvent.setup()
    respuesta = [fila({ idFila: 7, canal: 'DISTRIBUIDORES', plataforma: 'Cliente Web D', pedido: '402-0000000-0000047', estado: 'ENVIADA', envioFecha: '2026-11-09T11:05:00', tieneEtiqueta: true, transportista: 'GLSSpain', seguimiento: '1Z0000000000000003' })]
    abrir()
    await screen.findByRole('button', { name: '1 filas' })
    await user.click(celda('Cliente Web D'))
    const p = await screen.findByRole('region', { name: 'Detalle del pedido' })
    expect(p).toHaveTextContent('Etiqueta generada 09/11')
    expect(p).toHaveTextContent('Etiqueta generada09/11/2026 11:05')
    expect(p).toHaveTextContent('EnviadoEtiqueta sin imprimir todavía')
    expect(p).not.toHaveTextContent('Enviado (etiqueta impresa)')
    expect(p).toHaveTextContent('GLS')
  })

  it('una fila del histórico no pide nada y dice que viene de la hoja', async () => {
    const user = userEvent.setup()
    abrir()
    await esperar()
    await user.click(celda('Cliente Web C'))
    expect(await screen.findByText('Viene de la hoja: no hay registro de quién lo puso.')).toBeInTheDocument()
    expect(pedidosCambios).toEqual([])
  })

  it('si falla la consulta lo dice dentro del panel, sin diálogo de error', async () => {
    const user = userEvent.setup()
    server.use(http.get('*/api/pedidos/filas/:id/cambios', () => HttpResponse.json({ message: 'Fallo' }, { status: 500 })))
    abrir()
    await esperar()
    await user.click(celda('Cliente Web A'))
    expect(await screen.findByText('No se pudo cargar quién ha tocado el IMEI.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Error' })).not.toBeInTheDocument()
  })

  it('tras guardar un IMEI en esa fila se vuelve a pedir su lista de cambios', async () => {
    const user = userEvent.setup()
    abrir()
    await esperar()
    await user.click(celda('AMZ'))
    await screen.findByText('Nadie ha puesto IMEI todavía.')
    expect(pedidosCambios).toEqual(['1'])
    await user.click(screen.getAllByRole('button', { name: /pulsa para poner el IMEI/ })[0])
    await user.click(await screen.findByRole('button', { name: 'Ver recomendados' }))
    await user.click(await screen.findByRole('button', { name: /350000000000101/ }))
    // La recarga llega 1,5 s despues del guardado (una sola, compartida entre guardados).
    await waitFor(() => expect(pedidosCambios.filter((i) => i === '1').length).toBeGreaterThanOrEqual(2), { timeout: 4000 })
  })

  it('al poner un IMEI con el panel abierto, el IMEI y la entrada del historial salen al momento, antes de que acabe la recarga', async () => {
    const user = userEvent.setup()
    abrir()
    await esperar()
    await user.click(celda('AMZ'))
    const p = await screen.findByRole('region', { name: 'Detalle del pedido' })
    await screen.findByText('Nadie ha puesto IMEI todavía.')
    expect(p).toHaveTextContent('Sin IMEI todavía.')
    // A partir de aquí las recargas se quedan esperando: lo que se vea es lo que escribió la mutación, no la recarga.
    let soltar = () => {}
    const puerta = new Promise<void>((r) => { soltar = r })
    let recargas = 0
    server.use(
      http.get('*/api/pedidos/filas', async () => { recargas++; await puerta; return HttpResponse.json({ filas: FILAS, hayMas: false }) }),
      http.get('*/api/pedidos/filas/:id/cambios', async () => { recargas++; await puerta; return HttpResponse.json([]) }),
    )
    await user.click(screen.getAllByRole('button', { name: /pulsa para poner el IMEI/ })[0])
    await user.click(await screen.findByRole('button', { name: 'Ver recomendados' }))
    await user.click(await screen.findByRole('button', { name: /350000000000101/ }))
    await waitFor(() => expect(within(p).getByText('350000000000101', { selector: 'span' })).toBeInTheDocument())
    expect(p).not.toHaveTextContent('Sin IMEI todavía.')
    const primera = within(p).getAllByRole('listitem')[0]
    expect(primera.textContent).toMatch(/^tecnico_f puso 350000000000101\d\d\/\d\d\/\d{4} \d\d:\d\d$/)
    expect(within(p).getAllByRole('listitem')).toHaveLength(2)
    await waitFor(() => expect(recargas).toBeGreaterThan(0), { timeout: 4000 }) // ya se pidió la recarga y sigue sin llegar
    soltar()
  })

  it('quitar el IMEI con el panel abierto antepone «quitó» con el IMEI anterior', async () => {
    const user = userEvent.setup()
    abrir()
    await esperar()
    await user.click(celda('Cliente Web A'))
    const p = await screen.findByRole('region', { name: 'Detalle del pedido' })
    await waitFor(() => expect(within(p).getAllByRole('listitem')).toHaveLength(4))
    const puerta = new Promise<void>(() => {}) // las recargas no acaban: se ve lo que escribió la mutación
    server.use(
      http.get('*/api/pedidos/filas', async () => { await puerta; return HttpResponse.json({ filas: FILAS, hayMas: false }) }),
      http.get('*/api/pedidos/filas/:id/cambios', async () => { await puerta; return HttpResponse.json([]) }),
    )
    server.use(http.put('*/api/pedidos/filas/:id/imei', ({ params }) => HttpResponse.json(fila({ idFila: Number(params.id), pedido: '402-0000000-0000042', plataforma: 'Cliente Web A', canal: 'DISTRIBUIDORES', imei: null }))))
    await user.click(screen.getByRole('button', { name: /350000000000011/ }))
    await user.keyboard('{Enter}') // campo vacío + Enter quita el IMEI
    await waitFor(() => expect(within(p).getAllByRole('listitem')).toHaveLength(5))
    expect(within(p).getAllByRole('listitem')[0].textContent).toMatch(/^tecnico_f quitó 350000000000011/)
  })

  it('si el panel de esa fila nunca se abrió, no se crea su lista de cambios en la caché', async () => {
    const user = userEvent.setup()
    const { queryClient } = abrir()
    await esperar()
    await user.click(screen.getAllByRole('button', { name: /pulsa para poner el IMEI/ })[0])
    await user.click(await screen.findByRole('button', { name: 'Ver recomendados' }))
    await user.click(await screen.findByRole('button', { name: /350000000000101/ }))
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'IMEI' })).not.toBeInTheDocument())
    expect(queryClient.getQueryCache().findAll().filter((q) => q.queryKey.includes('cambios'))).toHaveLength(0)
  })

  it('la fila elegida sigue al filtrar y el panel se cierra si la fila deja de estar entre las recibidas', async () => {
    const user = userEvent.setup()
    const { queryClient } = abrir()
    await esperar()
    await user.click(celda('Cliente Web A'))
    await user.click(screen.getByRole('button', { name: '1 no cuadran' }))
    expect(panel()).toHaveTextContent('402-0000000-0000042')
    await user.click(screen.getByRole('button', { name: '4 filas' }))
    respuesta = FILAS.filter((f) => f.idFila !== 2)
    await queryClient.invalidateQueries()
    await waitFor(() => expect(panel()).toBeNull())
    expect(estadoPedidos.get().filaElegida).toBeNull()
  })
})

describe('Pedidos v2: panel de una fila validada', () => {
  it('conserva la SIM junto a «SKU validado»', async () => {
    const user = userEvent.setup()
    respuesta = [fila({ idFila: 7, canal: 'DISTRIBUIDORES', plataforma: 'Cliente Web A', pedido: '402-0000000-0000077', imei: '350000000000077', nivel: 'OK', motivo: null,
      motivoValidado: 'COLOR', validadaPor: 'Supertécnico 1', validadaEn: '2026-11-20T10:00:00', skuMovil: 'i14128NegroA',
      detalle: { sim: 'ESIM', na: false, ms: false, dato: null, trabajos: [], color: null } })]
    abrir()
    await screen.findByText('402-0000000-0000077')
    await user.click(celda('Cliente Web A'))
    const p = await screen.findByRole('region', { name: 'Detalle del pedido' })
    expect(p).toHaveTextContent('SKU validado')
    expect(p).toHaveTextContent('el pedido es de SIM física y el móvil es eSIM')
  })
})
