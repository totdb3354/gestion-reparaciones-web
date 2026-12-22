import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CatalogoVentas } from '@/shared/api/client'
import { hoyMadrid } from '@/shared/lib/fechas'
import { avisaAlSalir } from '@/test/avisoAlSalir'
import { renderConRouter, SESION_SUPER } from '@/test/render'
import { server } from '@/test/server'
import { linea, pedidoVenta } from '../../test/datosSimulador'
import { PedidoVentaDialog } from './PedidoVentaDialog'

/** Datos inventados: ni clientes ni IMEI reales. */
const CATALOGO: CatalogoVentas = {
  moviles: ['i13128NegroA', 'iSE64BlancoB'], complementos: ['GLS24', 'GLS72'], clientes: ['Cliente Uno SL', 'Tienda Demo SL'],
}

/** 6606, del ERP: un móvil con OK, otro con IMEI, otro sin nada y una GLS24 × 1. */
const P6606 = pedidoVenta({
  orderId: '6606', cliente: 'Cliente Dos SL', fecha: '2026-12-20', origen: 'ERP',
  lineas: [
    linea({ idFila: 501, pedido: '6606', sku: 'i14256MoradoA' }, { idVFila: 11, ok: true }),
    linea({ idFila: 502, pedido: '6606', sku: 'i14256MoradoA', imei: '350000000006502' }, { idVFila: 12 }),
    linea({ idFila: 503, pedido: '6606', sku: 'i13128AzulB' }, { idVFila: 13 }),
  ],
  complementos: [{ sku: 'GLS24', cantidad: 1, precio: null, idVFila: 21, porCrear: false, porBorrar: false, avisoHoja: null }],
})

type Llamada = { metodo: string; url: string; cuerpo: unknown; clave: string | null }
let llamadas: Llamada[]
let respuesta: () => Response

beforeEach(() => {
  llamadas = []
  respuesta = () => HttpResponse.json(P6606)
  const apuntar = async ({ request }: { request: Request }) => {
    llamadas.push({ metodo: request.method, url: new URL(request.url).pathname, cuerpo: await request.json(), clave: request.headers.get('Idempotency-Key') })
    return respuesta()
  }
  server.use(
    http.get('*/api/ventas/simulador/catalogo', () => HttpResponse.json(CATALOGO)),
    http.post('*/api/ventas/simulador/pedidos', apuntar),
    http.put('*/api/ventas/simulador/pedidos/:orderId/lineas', apuntar),
  )
})

function abrir(pedido?: typeof P6606) {
  const onCerrar = vi.fn()
  renderConRouter([{ path: '/', element: <PedidoVentaDialog pedido={pedido} onCerrar={onCerrar} /> }], { sesion: SESION_SUPER })
  return onCerrar
}

const sku = (n: number) => screen.getByRole('combobox', { name: `SKU de la línea ${n}` })
const cantidad = (n: number) => screen.getByRole('textbox', { name: `Cantidad de la línea ${n}` })
const fila = (n: number) => cantidad(n).closest('tr') as HTMLElement

async function escribirCantidad(n: number, valor: string) {
  await userEvent.clear(cantidad(n))
  await userEvent.type(cantidad(n), valor)
}

describe('PedidoVentaDialog · nuevo', () => {
  it('título, botón, fecha de hoy fija y el texto de lo que pone la hoja', async () => {
    abrir()
    expect(await screen.findByRole('dialog', { name: 'Nuevo pedido de venta' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crear pedido' })).toBeInTheDocument()
    const [a, m, d] = hoyMadrid().split('-')
    expect(screen.getByRole('textbox', { name: 'Fecha' })).toHaveValue(`${d}/${m}/${a}`)
    expect(screen.getByRole('textbox', { name: 'Fecha' })).toHaveAttribute('readonly')
    expect(screen.getByText('Línea de facturación y forma de pago: las pone la hoja.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Cliente' })).toBeEnabled()
  })

  it('crear manda POST con el cliente (aunque sea nuevo), las líneas nuevas y la Idempotency-Key, y cierra', async () => {
    const onCerrar = abrir()
    await userEvent.type(await screen.findByRole('combobox', { name: 'Cliente' }), 'Cliente Nuevo SL')
    await userEvent.type(sku(1), 'i13128NegroA')
    await escribirCantidad(1, '2')
    await userEvent.click(screen.getByRole('button', { name: '+ Añadir línea' }))
    await userEvent.type(sku(2), 'GLS24')
    await userEvent.click(screen.getByRole('button', { name: 'Crear pedido' }))
    await vi.waitFor(() => expect(onCerrar).toHaveBeenCalled())
    expect(llamadas).toHaveLength(1)
    expect(llamadas[0]).toMatchObject({
      metodo: 'POST', url: '/api/ventas/simulador/pedidos',
      cuerpo: { cliente: 'Cliente Nuevo SL', lineas: [{ idVFila: null, sku: 'i13128NegroA', cantidad: 2 }, { idVFila: null, sku: 'GLS24', cantidad: 1 }] },
    })
    expect(llamadas[0].clave).toBeTruthy()
  })

  it('dos clics seguidos en «Crear pedido» mandan un solo POST (isPending aún no ha llegado al botón)', async () => {
    // Se cuentan al llegar (antes de leer el cuerpo); el primero tarda un poco, como en la red; el segundo sería el 409 «en curso».
    let posts = 0
    server.use(http.post('*/api/ventas/simulador/pedidos', async () => {
      posts++
      if (posts > 1) return HttpResponse.json({ message: 'Esa petición ya está en curso' }, { status: 409 })
      await new Promise((r) => setTimeout(r, 50))
      return HttpResponse.json(P6606)
    }))
    const onCerrar = abrir()
    await userEvent.type(await screen.findByRole('combobox', { name: 'Cliente' }), 'Cliente Nuevo SL')
    await userEvent.type(sku(1), 'i13128NegroA')
    const boton = screen.getByRole('button', { name: 'Crear pedido' })
    // Los dos clics en el mismo act: React no repinta entre uno y otro, así que el botón aún no está desactivado en el segundo.
    act(() => {
      boton.click()
      boton.click()
    })
    await vi.waitFor(() => expect(onCerrar).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 50))
    expect(posts).toBe(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('el SKU sugiere móviles y complementos del catálogo; el cliente, los clientes', async () => {
    abrir()
    await userEvent.type(await screen.findByRole('combobox', { name: 'Cliente' }), 'tienda')
    expect(await screen.findByRole('option', { name: 'Tienda Demo SL' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('option', { name: 'Tienda Demo SL' }))
    await userEvent.type(sku(1), 'i')
    const opciones = (await screen.findAllByRole('option')).map((o) => o.textContent)
    expect(opciones).toEqual(expect.arrayContaining(['i13128NegroA', 'iSE64BlancoB']))
    await userEvent.clear(sku(1))
    await userEvent.type(sku(1), 'gls')
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual(['GLS24', 'GLS72'])
  })

  it('la etiqueta dice móvil o complemento, y la línea de info cuántas filas creará en la hoja', async () => {
    abrir()
    await userEvent.type(await screen.findByRole('combobox', { name: 'Cliente' }), 'Cliente Uno SL')
    await userEvent.type(sku(1), 'i13128NegroA')
    await escribirCantidad(1, '2')
    await userEvent.click(screen.getByRole('button', { name: '+ Añadir línea' }))
    await userEvent.type(sku(2), 'GLS24')
    expect(within(fila(1)).getByText('móvil')).toBeInTheDocument()
    expect(within(fila(2)).getByText('complemento')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('3 filas en la hoja: 2 del móvil y 1 de la GLS24.')
  })

  it('un cliente nuevo que empieza como uno del catálogo: Enter no lo cambia por la sugerencia', async () => {
    const onCerrar = abrir()
    await userEvent.type(await screen.findByRole('combobox', { name: 'Cliente' }), 'Tienda')
    expect(await screen.findByRole('option', { name: 'Tienda Demo SL' })).toBeInTheDocument()
    await userEvent.type(screen.getByRole('combobox', { name: 'Cliente' }), '{Enter}')
    expect(screen.getByRole('combobox', { name: 'Cliente' })).toHaveValue('Tienda')
    await userEvent.type(sku(1), 'GLS24')
    await userEvent.click(screen.getByRole('button', { name: 'Crear pedido' }))
    await vi.waitFor(() => expect(onCerrar).toHaveBeenCalled())
    expect(llamadas[0].cuerpo).toMatchObject({ cliente: 'Tienda' })
  })

  it('sin cliente enseña «Falta el cliente.» y no llama al servidor', async () => {
    const onCerrar = abrir()
    await userEvent.type(await screen.findByRole('combobox', { name: 'SKU de la línea 1' }), 'i13128NegroA')
    await userEvent.click(screen.getByRole('button', { name: 'Crear pedido' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Falta el cliente.')
    expect(llamadas).toHaveLength(0)
    expect(onCerrar).not.toHaveBeenCalled()
  })

  it('una cantidad fuera de 1..50 marca su línea y no llama', async () => {
    abrir()
    await userEvent.type(await screen.findByRole('combobox', { name: 'Cliente' }), 'Cliente Uno SL')
    await userEvent.type(sku(1), 'i13128NegroA')
    await escribirCantidad(1, '60')
    await userEvent.click(screen.getByRole('button', { name: 'Crear pedido' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Línea 1: la cantidad va de 1 a 50.')
    expect(fila(1)).toHaveAttribute('data-error')
    expect(llamadas).toHaveLength(0)
    await escribirCantidad(1, '6')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fila(1)).not.toHaveAttribute('data-error')
  })

  it('un 400 del servidor sale en el aviso del diálogo (sin otro diálogo encima), marca la línea y el diálogo sigue abierto', async () => {
    respuesta = () => HttpResponse.json({ message: 'El maestro no conoce el SKU i99128VerdeA' }, { status: 400 })
    const onCerrar = abrir()
    await userEvent.type(await screen.findByRole('combobox', { name: 'Cliente' }), 'Cliente Uno SL')
    await userEvent.type(sku(1), 'i99128VerdeA')
    await userEvent.click(screen.getByRole('button', { name: 'Crear pedido' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El maestro no conoce el SKU i99128VerdeA')
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.getByRole('dialog', { name: 'Nuevo pedido de venta' })).toBeInTheDocument()
    expect(fila(1)).toHaveAttribute('data-error')
    expect(onCerrar).not.toHaveBeenCalled()
    await userEvent.type(sku(1), '{Backspace}')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fila(1)).not.toHaveAttribute('data-error')
  })

  it('Atrás con líneas pide «Descartar» con el texto de las líneas (como el pedido de compra)', async () => {
    const { router } = renderConRouter(
      [{ path: '/lista', element: <p>lista</p> }, { path: '/pedido', element: <PedidoVentaDialog onCerrar={vi.fn()} /> }],
      { sesion: SESION_SUPER, ruta: '/lista' },
    )
    await act(async () => { await router.navigate('/pedido') })
    await userEvent.type(await screen.findByRole('combobox', { name: 'SKU de la línea 1' }), 'GLS24')
    await act(async () => { await router.navigate(-1) })
    expect(await screen.findByRole('dialog', { name: 'Descartar' })).toHaveTextContent('Se descartará la línea del pedido.')
  })

  it('sin catálogo (falla) el formulario sigue valiendo con texto libre', async () => {
    server.use(http.get('*/api/ventas/simulador/catalogo', () => HttpResponse.json({ message: 'no' }, { status: 400 })))
    const onCerrar = abrir()
    await userEvent.type(await screen.findByRole('combobox', { name: 'Cliente' }), 'Cliente Uno SL')
    await userEvent.type(sku(1), 'GLS72')
    await userEvent.click(screen.getByRole('button', { name: 'Crear pedido' }))
    await vi.waitFor(() => expect(onCerrar).toHaveBeenCalled())
    expect(llamadas[0].cuerpo).toEqual({ cliente: 'Cliente Uno SL', lineas: [{ idVFila: null, sku: 'GLS72', cantidad: 1 }] })
  })

  it('quitar una línea nueva la saca del formulario', async () => {
    abrir()
    await userEvent.type(await screen.findByRole('combobox', { name: 'SKU de la línea 1' }), 'i13128NegroA')
    await userEvent.click(screen.getByRole('button', { name: '+ Añadir línea' }))
    await userEvent.type(sku(2), 'GLS24')
    await userEvent.click(screen.getByRole('button', { name: 'Quitar línea 1' }))
    expect(sku(1)).toHaveValue('GLS24')
    expect(screen.queryByRole('combobox', { name: 'SKU de la línea 2' })).toBeNull()
  })
})

describe('PedidoVentaDialog · editar', () => {
  it('título, botón, cliente y fecha del pedido fijos; los móviles con SKU y cantidad de solo lectura', async () => {
    abrir(P6606)
    expect(await screen.findByRole('dialog', { name: 'Editar pedido 6606' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Cliente' })).toBeDisabled()
    expect(screen.getByRole('combobox', { name: 'Cliente' })).toHaveValue('Cliente Dos SL')
    expect(screen.getByRole('textbox', { name: 'Fecha' })).toHaveValue('20/12/2026')
    const skuFijo = screen.getByRole('textbox', { name: 'SKU de la línea 3' })
    expect(skuFijo).toHaveValue('i13128AzulB')
    expect(skuFijo).toHaveAttribute('readonly')
    expect(skuFijo).toHaveAttribute('title', 'Para cambiar el SKU de un móvil, quítalo y añade otro')
    expect(cantidad(3)).toHaveAttribute('readonly')
    // el complemento sí cambia
    expect(sku(4)).toHaveValue('GLS24')
    expect(cantidad(4)).not.toHaveAttribute('readonly')
  })

  it('una línea con OK o con IMEI no se quita: ✕ desactivada con el motivo, y la etiqueta lo dice', async () => {
    abrir(P6606)
    const conOk = await screen.findByRole('button', { name: 'Quitar línea 1' })
    expect(conOk).toBeDisabled()
    expect(conOk).toHaveAttribute('title', 'Tiene el OK: no se quita')
    expect(within(fila(1)).getByText('✓ OK')).toBeInTheDocument()
    const conImei = screen.getByRole('button', { name: 'Quitar línea 2' })
    expect(conImei).toBeDisabled()
    expect(conImei).toHaveAttribute('title', 'Quita antes el IMEI de la línea')
    expect(within(fila(2)).getByText('IMEI picado')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Quitar línea 3' })).toBeEnabled()
  })

  it('editar manda PUT .../pedidos/6606/lineas sin la línea quitada, con la nueva y la Idempotency-Key, y cierra', async () => {
    const onCerrar = abrir(P6606)
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar línea 3' }))
    await userEvent.click(screen.getByRole('button', { name: '+ Añadir línea' }))
    await userEvent.type(sku(4), 'iSE64BlancoB')
    expect(within(fila(4)).getByText('nueva')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Al guardar: se añade 1 fila a la hoja (la del iSE64BlancoB).')
    await escribirCantidad(3, '3')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(onCerrar).toHaveBeenCalled())
    expect(llamadas).toHaveLength(1)
    expect(llamadas[0]).toMatchObject({
      metodo: 'PUT', url: '/api/ventas/simulador/pedidos/6606/lineas',
      cuerpo: {
        cliente: '',
        lineas: [
          { idVFila: 11, sku: 'i14256MoradoA', cantidad: 1 },
          { idVFila: 12, sku: 'i14256MoradoA', cantidad: 1 },
          { idVFila: 21, sku: 'GLS24', cantidad: 3 },
          { idVFila: null, sku: 'iSE64BlancoB', cantidad: 1 },
        ],
      },
    })
    expect(llamadas[0].clave).toBeTruthy()
  })

  it('Atrás con cambios pide «Descartar» con «Se descartarán los cambios del pedido.»', async () => {
    const onCerrar = vi.fn()
    const { router } = renderConRouter(
      [{ path: '/lista', element: <p>lista</p> }, { path: '/pedido', element: <PedidoVentaDialog pedido={P6606} onCerrar={onCerrar} /> }],
      { sesion: SESION_SUPER, ruta: '/lista' },
    )
    await act(async () => { await router.navigate('/pedido') })
    await screen.findByRole('dialog', { name: 'Editar pedido 6606' })
    expect(avisaAlSalir()).toBe(false)
    // una línea nueva vacía aún no cambia el pedido
    await userEvent.click(screen.getByRole('button', { name: '+ Añadir línea' }))
    expect(avisaAlSalir()).toBe(false)
    await userEvent.click(screen.getByRole('button', { name: 'Quitar línea 3' }))
    expect(avisaAlSalir()).toBe(true)
    await act(async () => { await router.navigate(-1) })
    const confirmacion = await screen.findByRole('dialog', { name: 'Descartar' })
    expect(confirmacion).toHaveTextContent('Se descartarán los cambios del pedido.')
    await userEvent.click(within(confirmacion).getByRole('button', { name: 'Descartar' }))
    expect(onCerrar).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(router.state.location.pathname).toBe('/lista'))
  })

  it('Atrás en un pedido sin cambios sale sin preguntar', async () => {
    const { router } = renderConRouter(
      [{ path: '/lista', element: <p>lista</p> }, { path: '/pedido', element: <PedidoVentaDialog pedido={P6606} onCerrar={vi.fn()} /> }],
      { sesion: SESION_SUPER, ruta: '/lista' },
    )
    await act(async () => { await router.navigate('/pedido') })
    await screen.findByRole('dialog', { name: 'Editar pedido 6606' })
    await act(async () => { await router.navigate(-1) })
    expect(router.state.location.pathname).toBe('/lista')
  })

  it('un 409 del servidor sale en el aviso y el diálogo sigue abierto', async () => {
    respuesta = () => HttpResponse.json({ message: 'Esa línea ya tiene el OK: no se quita' }, { status: 409 })
    const onCerrar = abrir(P6606)
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar línea 3' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Esa línea ya tiene el OK: no se quita')
    expect(screen.getByRole('dialog', { name: 'Editar pedido 6606' })).toBeInTheDocument()
    expect(onCerrar).not.toHaveBeenCalled()
  })
})
