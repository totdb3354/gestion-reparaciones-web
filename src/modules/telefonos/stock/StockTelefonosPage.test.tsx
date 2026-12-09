import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { Route, useLocation } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '@/test/server'
import { renderConProviders, SESION_SUPER } from '@/test/render'
import { estadoNsys, filaColor, filaGrado, movil, movilBuscado, movilComprobado, tarjetas, trabajo } from '../test/fabrica'
import { StockTelefonosPage } from './StockTelefonosPage'

// iPhone 13: 128GB con 001 (Listos) y 003 (En revisión), 256GB con 006 y 512GB solo de pedido (007); además 002 de pedido
// y 004 que no cuenta, y 008 reservado (de pedido por el bot). iPhone 14: 005. En stock, 4.
const STOCK = [
  movil({ imeiSn: '350000000000001', color: 'Azul', grado: 'A', ubicacion: 'Caja · Listos', sku: 'i13128AzulA', dias: 2 }),
  movil({ imeiSn: '350000000000002', color: 'Azul', grado: 'A-', bateriaNueva: true, ubicacion: 'Caja · Glass', estado: 'DE_PEDIDO', sku: 'i13128AzulA-100', dias: 30 }),
  movil({ imeiSn: '350000000000003', color: 'Rosa', grado: 'n/a', ubicacion: 'En revisión', sku: null, dias: 4 }),
  movil({ imeiSn: '350000000000004', color: 'Azul', grado: 'B', ubicacion: 'Esperando pieza', estado: 'NO_CUENTA', sku: 'i13128AzulB', dias: 9 }),
  movil({ imeiSn: '350000000000005', modelo: '14', modeloMaestro: '14', ubicacion: 'Caja · Listos', sku: 'i14128AzulA', dias: 3 }),
  movil({ imeiSn: '350000000000006', capacidad: '256GB', color: 'Rosa', grado: 'B', ubicacion: 'Caja · Listos', sku: 'i13256RosaB', dias: 1 }),
  movil({ imeiSn: '350000000000007', capacidad: '512GB', ubicacion: 'Caja · Listos', estado: 'DE_PEDIDO', sku: 'i13512AzulA', dias: 50 }),
  movil({ imeiSn: '350000000000008', color: 'Azul', grado: 'n/a', ubicacion: 'Caja 7', estado: 'DE_PEDIDO', sku: 'i13128AzulNA', dias: 11,
    reserva: { pedido: '10482', cliente: 'Cliente Uno', canal: 'PARTICULARES', desde: '2026-10-16T09:14:00', aviso: null } }),
]

beforeEach(() => {
  server.use(
    http.get('*/api/stock-telefonos', () => HttpResponse.json(STOCK)),
    http.get('*/api/stock-telefonos/estado', () => HttpResponse.json(estadoNsys())),
  )
})

function DetalleFalso() {
  const desde = (useLocation().state as { desde?: string } | null)?.desde
  return <p>Detalle del IMEI{desde ? ` desde ${desde}` : ''}</p>
}

const abrir = () => renderConProviders(<StockTelefonosPage />, {
  sesion: SESION_SUPER, ruta: '/telefonos/stock',
  rutas: <Route path="/reparaciones/imeis/:imei" element={<DetalleFalso />} />,
})
const filas = () => within(screen.getByRole('region', { name: 'Tabla de móviles' })).getAllByRole('row').slice(1)
const primeraFila = async () => (await within(await screen.findByRole('region', { name: 'Tabla de móviles' })).findAllByRole('row'))[1]
const matriz = () => screen.getByRole('table', { name: 'Color y grado' })
const imeiDe = (fila: HTMLElement) => fila.textContent?.match(/3500000000000\d\d/)?.[0]
const lista = () => screen.getByRole('navigation', { name: 'Modelos' })
const modelosDeLaLista = () => within(lista()).getAllByRole('button', { name: / en stock$/ }).map((b) => b.getAttribute('aria-label'))
/** La celda de una fila bajo la cabecera `columna` de su misma tabla. */
const celda = (fila: HTMLElement, columna: string) => {
  const cabeceras = within(fila.closest('table') as HTMLElement).getAllByRole('columnheader')
  return within(fila).getAllByRole('cell')[cabeceras.findIndex((c) => c.textContent === columna)]
}
const colorAzul = () => within(matriz()).getByRole('button', { name: 'Color Azul' })
const interruptor = () => screen.getByRole('switch', { name: 'Ver también lo que no cuenta como stock' })

describe('Stock de teléfonos (spec pieza 1 §9.2 y spec 0.9.18 §4)', () => {
  it('cabecera con el total en stock, la píldora de NSYS y una fila por modelo con su total y sus capacidades', async () => {
    abrir()
    expect(await screen.findByRole('heading', { name: 'Stock de teléfonos' })).toBeInTheDocument()
    expect(await screen.findByText('4 móviles en stock')).toBeInTheDocument()
    expect(screen.getByText(/^NSYS: /)).toHaveAttribute('role', 'status')
    expect(modelosDeLaLista()).toEqual(['iPhone 14: 1 en stock', 'iPhone 13: 3 en stock'])
    expect(within(lista()).getByRole('button', { name: 'iPhone 13 128GB: 2' })).toBeInTheDocument()
    expect(within(lista()).getByRole('button', { name: 'iPhone 13 256GB: 1' })).toBeInTheDocument()
    expect(within(lista()).queryByRole('button', { name: /^iPhone 13 512GB/ })).not.toBeInTheDocument()
  })

  it('el nombre abre el modelo con «Todas» y la columna Cap.; una pastilla, con esa capacidad', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    expect(screen.getByRole('heading', { level: 2, name: 'iPhone 13' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Todas: 3' })).toHaveAttribute('aria-pressed', 'true')
    expect(filas().map(imeiDe)).toEqual(['350000000000006', '350000000000001', '350000000000003'])
    expect(screen.getByRole('columnheader', { name: 'Cap.' })).toBeInTheDocument()
    expect(celda(filas()[0], 'Cap.')).toHaveTextContent('256 GB')
    expect(screen.getByText('3 móviles')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'iPhone 13 128GB: 2' }))
    expect(screen.getByRole('button', { name: '128 GB: 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'iPhone 13 128GB: 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(filas().map(imeiDe)).toEqual(['350000000000001', '350000000000003'])
    expect(screen.queryByRole('columnheader', { name: 'Cap.' })).not.toBeInTheDocument()
  })

  it('las pestañas sin stock van apagadas, con el interruptor se abren y cambiar de pestaña quita los filtros', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    expect(screen.getByRole('button', { name: '512 GB: 0' })).toBeDisabled()
    await user.click(colorAzul())
    expect(screen.getByRole('button', { name: 'Quitar filtros (1)' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '128 GB: 2' }))
    expect(screen.queryByRole('button', { name: /Quitar filtros/ })).not.toBeInTheDocument()
    await user.click(interruptor())
    await user.click(screen.getByRole('button', { name: '512 GB: 0' }))
    expect(filas().map(imeiDe)).toEqual(['350000000000007'])
  })

  it('al elegir un modelo salen sus móviles y los filtros se combinan', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13 128GB: 2' }))
    expect(filas()).toHaveLength(2)
    await user.click(colorAzul())
    expect(filas()).toHaveLength(1)
    // El filtro, no la cabecera de la tabla (0.9.28: las cabeceras también son botones).
    await user.click(screen.getAllByRole('button', { name: 'Ubicación' }).find((b) => !b.closest('table')) as HTMLElement)
    await user.click(screen.getByRole('checkbox', { name: 'Caja · Listos (1)' }))
    expect(filas()).toHaveLength(1)
    // La tabla color × grado respeta los demás filtros: en Listos no hay ningún Rosa, así que su fila desaparece.
    expect(within(matriz()).queryByRole('button', { name: 'Color Rosa' })).not.toBeInTheDocument()
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Quitar filtros (2)' }))
    expect(filas()).toHaveLength(2)
  })

  it('el interruptor enseña lo que no cuenta como stock, en gris y fuera de los totales', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    await user.click(interruptor())
    expect(filas().map(imeiDe)).toEqual(['350000000000006', '350000000000001', '350000000000003', '350000000000004', '350000000000002', '350000000000007'])
    expect(screen.getAllByText('NO CUENTA · De pedido')).toHaveLength(2)
    expect(screen.getAllByText('NO CUENTA · No cuenta como stock')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'iPhone 13: 3 en stock' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Todas: 3' })).toBeInTheDocument()
    expect(screen.getByText('4 móviles en stock')).toBeInTheDocument()
  })

  it('lo de pedido se oculta sin el interruptor y con él sale en gris, sin borde rojo', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13 128GB: 2' }))
    expect(screen.queryByText('350000000000002')).not.toBeInTheDocument()
    await user.click(interruptor())
    const fila = filas().find((f) => imeiDe(f) === '350000000000002')!
    expect(fila).toHaveTextContent('NO CUENTA · De pedido')
    expect(fila).toHaveClass('text-texto-suave')
    expect(fila).not.toHaveClass('border-l-fila-urgente-brd')
  })

  it('el IMEI de una fila abre el detalle diciendo que viene del stock', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'Abrir 350000000000005' }))
    expect(await screen.findByText('Detalle del IMEI desde /telefonos/stock')).toBeInTheDocument()
  })

  it('el buscador de IMEI encuentra cualquier IMEI y abre su detalle', async () => {
    const user = userEvent.setup()
    server.use(http.get('*/api/stock-telefonos/buscar', () => HttpResponse.json([
      movilBuscado({ imeiSn: '353918700112233', modelo: '11', modeloMaestro: '11', capacidad: '64GB', color: 'Negro', estado: 'VENDIDO', ubicacion: null, fechaVenta: '2023-05-02' }),
    ])))
    abrir()
    await user.type(await screen.findByRole('searchbox', { name: 'Buscar IMEI en todos los móviles' }), '3539')
    await user.click(await screen.findByRole('button', { name: /353918700112233 · iPhone 11 64GB Negro · Vendido el 02\/05\/2023/ }))
    expect(await screen.findByText(/^Detalle del IMEI/)).toBeInTheDocument()
  })

  it('el desplegable del buscador de IMEI se cierra al salir y vuelve al enfocar', async () => {
    const user = userEvent.setup()
    server.use(http.get('*/api/stock-telefonos/buscar', () => HttpResponse.json([movilBuscado({ imeiSn: '353918700112233' })])))
    abrir()
    const caja = await screen.findByRole('searchbox', { name: 'Buscar IMEI en todos los móviles' })
    await user.type(caja, '3539')
    expect(await screen.findByRole('list', { name: 'Móviles encontrados' })).toBeInTheDocument()
    await user.click(interruptor())
    expect(screen.queryByRole('list', { name: 'Móviles encontrados' })).not.toBeInTheDocument()
    await user.click(caja)
    expect(await screen.findByRole('list', { name: 'Móviles encontrados' })).toBeInTheDocument()
  })

  it('escribir en el buscador de la columna filtra la lista pero no cambia el modelo abierto', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    await user.type(screen.getByRole('textbox', { name: 'Buscar modelo o SKU' }), '14')
    expect(modelosDeLaLista()).toEqual(['iPhone 14: 1 en stock'])
    expect(screen.getByRole('heading', { level: 2, name: 'iPhone 13' })).toBeInTheDocument()
  })

  const buscador = () => screen.getByRole('textbox', { name: 'Buscar modelo o SKU' })
  const skusSugeridos = () => within(screen.getByRole('list', { name: 'SKU en stock' })).getAllByRole('button')
    .map((b) => b.querySelector('.font-mono')?.textContent)

  it('un principio de SKU con Enter abre su modelo, filtra por los que empiezan así y lo resalta', async () => {
    const user = userEvent.setup()
    abrir()
    await screen.findByText('4 móviles en stock')
    await user.type(buscador(), 'i13')
    expect(skusSugeridos()).toEqual(['i13128AzulA', 'i13256RosaB'])
    expect(screen.getByText('Enter: todos los que empiezan así')).toBeInTheDocument()
    expect(modelosDeLaLista()).toEqual(['iPhone 13: 3 en stock'])
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { level: 2, name: 'iPhone 13' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Todas: 3' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('pastilla-sku')).toHaveTextContent('SKU empieza por i13')
    expect(filas().map(imeiDe)).toEqual(['350000000000006', '350000000000001'])
    expect(within(filas()[0]).getByText('i13', { selector: 'mark' })).toBeInTheDocument()
    expect(within(filas()[0]).getByText('i13', { selector: 'mark' }).closest('[title]')).toHaveAttribute('title', 'i13256RosaB')
    expect(buscador()).toHaveValue('')
  })

  it('un SKU exacto con las flechas y Enter abre su modelo y su capacidad con ese SKU', async () => {
    const user = userEvent.setup()
    abrir()
    await screen.findByText('4 móviles en stock')
    await user.type(buscador(), 'i13')
    await user.keyboard('{ArrowDown}{Enter}')
    expect(screen.getByRole('button', { name: '128 GB: 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('pastilla-sku')).toHaveTextContent('SKU i13128AzulA')
    expect(screen.getByTestId('pastilla-sku')).not.toHaveTextContent('empieza por')
    expect(filas().map(imeiDe)).toEqual(['350000000000001'])
  })

  it('un clic en un SKU de la lista hace lo mismo', async () => {
    const user = userEvent.setup()
    abrir()
    await screen.findByText('4 móviles en stock')
    await user.type(buscador(), 'i13')
    await user.click(within(screen.getByRole('list', { name: 'SKU en stock' })).getAllByRole('button')[1])
    expect(screen.getByRole('button', { name: '256 GB: 1' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('pastilla-sku')).toHaveTextContent('SKU i13256RosaB')
    expect(filas().map(imeiDe)).toEqual(['350000000000006'])
  })

  it('si los SKU son de varios modelos, Enter avisa y no abre nada', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    await user.type(buscador(), 'i1')
    expect(screen.getByText('Hay SKU de 2 modelos: elige uno o escribe más')).toBeInTheDocument()
    await user.keyboard('{Enter}')
    expect(screen.getByText('Hay SKU de 2 modelos que empiezan así: elige uno o escribe más')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'iPhone 13' })).toBeInTheDocument()
    expect(screen.queryByTestId('pastilla-sku')).not.toBeInTheDocument()
  })

  it('un modelo escrito entero con Enter lo abre con «Todas»; sin nada que empiece así, lo dice; Escape lo borra', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13 128GB: 2' }))
    await user.type(buscador(), '14{Enter}')
    expect(screen.getByRole('heading', { level: 2, name: 'iPhone 14' })).toBeInTheDocument()
    expect(buscador()).toHaveValue('')
    await user.type(buscador(), '13 pro')
    expect(within(lista()).queryAllByRole('button', { name: / en stock$/ })).toHaveLength(0)
    expect(screen.getByText('Ningún modelo ni SKU en stock empieza así.')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(buscador()).toHaveValue('')
    expect(modelosDeLaLista()).toHaveLength(2)
  })

  it('la × de la pastilla quita el SKU, y cambiar de pestaña también', async () => {
    const user = userEvent.setup()
    abrir()
    await screen.findByText('4 móviles en stock')
    await user.type(buscador(), 'i13{Enter}')
    await user.click(screen.getByRole('button', { name: 'Quitar el filtro de SKU' }))
    expect(screen.queryByTestId('pastilla-sku')).not.toBeInTheDocument()
    expect(filas()).toHaveLength(3)
    await user.type(buscador(), 'i13{Enter}')
    expect(screen.getByTestId('pastilla-sku')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '128 GB: 2' }))
    expect(screen.queryByTestId('pastilla-sku')).not.toBeInTheDocument()
  })

  it('al volver de un móvil sigue el filtro de SKU', async () => {
    const user = userEvent.setup()
    const primera = abrir()
    await screen.findByText('4 móviles en stock')
    await user.type(buscador(), 'i13{Enter}')
    await user.click(screen.getAllByRole('button', { name: /^Abrir / })[0])
    expect(await screen.findByText(/^Detalle del IMEI/)).toBeInTheDocument()
    primera.unmount()
    abrir()
    expect(await screen.findByTestId('pastilla-sku')).toHaveTextContent('SKU empieza por i13')
    expect(filas()).toHaveLength(2)
  })

  it('si tras recargar el modelo elegido ya no existe, cae al primero sin filtros', async () => {
    const user = userEvent.setup()
    const { queryClient } = abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    await user.click(colorAzul())
    server.use(http.get('*/api/stock-telefonos', () => HttpResponse.json([STOCK[4]])))
    await queryClient.invalidateQueries()
    expect(await screen.findByRole('heading', { level: 2, name: 'iPhone 14' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Quitar filtros/ })).not.toBeInTheDocument()
    expect(filas()).toHaveLength(1)
  })

  it('volver a pulsar el modelo elegido no borra sus filtros', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    await user.click(colorAzul())
    await user.click(screen.getByRole('button', { name: 'iPhone 13: 3 en stock' }))
    expect(screen.getByRole('button', { name: 'Quitar filtros (1)' })).toBeInTheDocument()
  })

  it('sin datos de NSYS sale la banda roja', async () => {
    server.use(http.get('*/api/stock-telefonos/estado', () => HttpResponse.json(estadoNsys({ nivel: 'SIN_DATOS', ultimaExportacion: null }))))
    abrir()
    expect(await screen.findByRole('alert')).toHaveTextContent('Todavía no ha llegado ningún dato de NSYS.')
  })

  it('la fila y el buscador también abren el detalle diciendo que vienen del stock', async () => {
    const user = userEvent.setup()
    server.use(http.get('*/api/stock-telefonos/buscar', () => HttpResponse.json([movilBuscado({ imeiSn: '353918700112233' })])))
    const { unmount } = abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 14: 1 en stock' }))
    await user.dblClick(filas()[0])
    expect(await screen.findByText('Detalle del IMEI desde /telefonos/stock')).toBeInTheDocument()
    unmount()
    abrir()
    await user.type(await screen.findByRole('searchbox', { name: 'Buscar IMEI en todos los móviles' }), '3539')
    await user.click(await screen.findByRole('button', { name: /353918700112233/ }))
    expect(await screen.findByText('Detalle del IMEI desde /telefonos/stock')).toBeInTheDocument()
  })

  it('al volver de un móvil siguen el modelo, la capacidad, el filtro, el interruptor y el texto del buscador', async () => {
    const user = userEvent.setup()
    const primera = abrir()
    await user.click(await screen.findByRole('switch', { name: 'Ver también lo que no cuenta como stock' }))
    await user.click(await screen.findByRole('button', { name: 'iPhone 13 128GB: 2' }))
    await user.click(colorAzul())
    await user.type(screen.getByRole('textbox', { name: 'Buscar modelo o SKU' }), 'iPhone 1')
    await user.click(screen.getAllByRole('button', { name: /^Abrir / })[0])
    expect(await screen.findByText(/^Detalle del IMEI/)).toBeInTheDocument()
    primera.unmount()

    abrir()
    expect(await screen.findByRole('heading', { level: 2, name: 'iPhone 13' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '128 GB: 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Quitar filtros (1)' })).toBeInTheDocument()
    expect(interruptor()).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('textbox', { name: 'Buscar modelo o SKU' })).toHaveValue('iPhone 1')
    expect(filas()).toHaveLength(3)
  })

  it('mientras NSYS no contesta la píldora es neutra, no roja', async () => {
    server.use(http.get('*/api/stock-telefonos/estado', async () => { await new Promise(() => {}) }))
    abrir()
    const pildora = await screen.findByText('NSYS: comprobando…')
    expect(pildora).not.toHaveClass('bg-urgente-bg')
    expect(pildora).not.toHaveClass('text-fila-urgente-brd')
    expect(pildora.querySelector('span')).not.toHaveClass('bg-verde-ok')
    expect(pildora.querySelector('span')).toHaveClass('bg-gris-borde')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('si falla la consulta del estado la píldora lo dice sin banda roja', async () => {
    server.use(http.get('*/api/stock-telefonos/estado', () => new HttpResponse(null, { status: 500 })))
    abrir()
    const pildora = await screen.findByText('NSYS: no se pudo comprobar')
    expect(pildora).not.toHaveClass('bg-urgente-bg')
    expect(pildora).not.toHaveClass('text-fila-urgente-brd')
    expect(pildora.querySelector('span')).not.toHaveClass('bg-verde-ok')
    expect(pildora.querySelector('span')).toHaveClass('bg-gris-borde')
    expect(screen.queryByText(/Todavía no ha llegado ningún dato/)).not.toBeInTheDocument()
  })

  it('si la primera carga del stock falla no dice que hay 0 móviles', async () => {
    server.use(http.get('*/api/stock-telefonos', () => new HttpResponse(null, { status: 500 })))
    abrir()
    expect(await screen.findByText('No se pudo cargar el stock de teléfonos.')).toBeInTheDocument()
    expect(screen.queryByText('No hay móviles en stock.')).not.toBeInTheDocument()
    expect(screen.queryByText(/móviles? en stock$/)).not.toBeInTheDocument()
  })

  it('un grado vacío se ve como raya en la tabla', async () => {
    server.use(http.get('*/api/stock-telefonos', () => HttpResponse.json([movil({ imeiSn: '350000000000009', grado: '' })])))
    abrir()
    expect(celda(await primeraFila(), 'Grado')).toHaveTextContent('—')
  })

  it('la tabla color × grado cuenta el stock y filtra por casilla, color, grado y Ctrl+clic', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    expect(screen.queryByRole('group', { name: 'Color' })).not.toBeInTheDocument()
    // El bloque de la tabla color × grado tiene tope de alto y scroll propio (spec §4.6).
    expect(matriz().parentElement).toHaveClass('max-h-[45%]', 'overflow-auto')
    // Del iPhone 13 en stock: Azul A (001), Rosa B (006, 256 GB) y Rosa n/a (003, en revisión).
    expect(within(matriz()).getByRole('button', { name: 'Azul A: 1' })).toHaveAttribute('title', 'Azul A: 1 listos · 0 en taller · 0 en revisión')
    expect(within(matriz()).getByRole('button', { name: 'Rosa n/a: 1' })).toHaveAttribute('title', 'Rosa n/a: 0 listos · 0 en taller · 1 en revisión')
    await user.click(within(matriz()).getByRole('button', { name: 'Rosa B: 1' }))
    expect(filas().map(imeiDe)).toEqual(['350000000000006'])
    expect(within(matriz()).getByRole('button', { name: 'Azul A: 1' })).toBeInTheDocument()
    await user.click(within(matriz()).getByRole('button', { name: 'Rosa B: 1' }))
    expect(filas()).toHaveLength(3)
    await user.click(within(matriz()).getByRole('button', { name: 'Color Rosa' }))
    expect(filas().map(imeiDe)).toEqual(['350000000000006', '350000000000003'])
    await user.click(within(matriz()).getByRole('button', { name: 'Grado A' }))
    expect(filas().map(imeiDe)).toEqual(['350000000000001'])
    await user.click(within(matriz()).getByRole('button', { name: 'Rosa B: 1' }))
    await user.keyboard('{Control>}')
    await user.click(within(matriz()).getByRole('button', { name: 'Azul A: 1' }))
    await user.keyboard('{/Control}')
    expect(filas().map(imeiDe)).toEqual(['350000000000006', '350000000000001'])
    expect(screen.getByRole('button', { name: 'Quitar filtros (4)' })).toBeInTheDocument()
  })

  it('«Quitar filtros» cuenta también el SKU y lo quita todo', async () => {
    const user = userEvent.setup()
    abrir()
    await screen.findByText('4 móviles en stock')
    await user.type(screen.getByRole('textbox', { name: 'Buscar modelo o SKU' }), 'i13{Enter}')
    await user.click(colorAzul())
    await user.click(screen.getByRole('button', { name: 'Quitar filtros (2)' }))
    expect(screen.queryByTestId('pastilla-sku')).not.toBeInTheDocument()
    expect(filas()).toHaveLength(3)
  })

  const CON_TRABAJOS = [
    movil({ imeiSn: '350000000000011', ubicacion: 'Caja · Reparación', dias: 3,
      trabajos: [trabajo({ tecnico: 'Técnico 1' }), trabajo({ categoria: 'GLASS', tecnico: 'Técnico 3' })] }),
    movil({ imeiSn: '350000000000012', ubicacion: 'Caja · Glass', dias: 5 }),
    movil({ imeiSn: '350000000000013', ubicacion: 'Caja · Listos', dias: 1, trabajos: [trabajo({ tecnico: 'Técnico 2', desde: '2026-01-12T09:00:00' })] }),
  ]

  it('«Quién lo tiene»: el descuadre y la caja sin asignar primero, con sus avisos junto a los filtros', async () => {
    server.use(http.get('*/api/stock-telefonos', () => HttpResponse.json(CON_TRABAJOS)))
    abrir()
    expect(await screen.findByRole('columnheader', { name: 'Quién lo tiene' })).toBeInTheDocument()
    expect(filas().map(imeiDe)).toEqual(['350000000000013', '350000000000012', '350000000000011'])
    expect(celda(filas()[0], 'Quién lo tiene')).toHaveTextContent('⚠ Técnico 2: trabajo abierto')
    expect(celda(filas()[1], 'Quién lo tiene')).toHaveTextContent('⚠ En caja, sin asignar')
    expect(celda(filas()[2], 'Quién lo tiene')).toHaveTextContent('Técnico 1 · glass Técnico 3 sin entregar')
    expect(within(filas()[2]).getByText('Técnico 1').closest('[title]')).toHaveAttribute('title',
      'Reparación de Técnico 1 desde el 16/10 · Glass de Técnico 3 desde el 16/10: el móvil aún no le ha llegado')
    expect(screen.getByText('⚠ 1 en caja de taller sin asignar')).toBeInTheDocument()
    expect(screen.getByText('⚠ 1 con descuadre')).toBeInTheDocument()
  })

  it('el filtro Técnico: un técnico, los sin asignar y los descuadres; un móvil sale si coincide uno', async () => {
    const user = userEvent.setup()
    server.use(http.get('*/api/stock-telefonos', () => HttpResponse.json(CON_TRABAJOS)))
    abrir()
    await user.click(await screen.findByRole('button', { name: 'Técnico' }))
    await user.click(screen.getByRole('checkbox', { name: 'Técnico 3 (1)' }))
    expect(filas().map(imeiDe)).toEqual(['350000000000011'])
    await user.click(screen.getByRole('checkbox', { name: 'Sin asignar (en caja de taller) (1)' }))
    expect(filas().map(imeiDe)).toEqual(['350000000000012', '350000000000011'])
    await user.click(screen.getByRole('checkbox', { name: 'Con descuadre (1)' }))
    expect(filas()).toHaveLength(3)
    expect(screen.getByRole('button', { name: 'Técnico' })).toHaveTextContent('Técnico: 3')
  })

  it('el grado lleva su color y las marcas de batería nueva y eSIM, sin columnas Batería ni Estado', async () => {
    server.use(http.get('*/api/stock-telefonos', () => HttpResponse.json([
      movil({ imeiSn: '350000000000031', grado: 'MsB', bateriaNueva: true, esEsim: true }),
    ])))
    abrir()
    const grado = celda(await primeraFila(), 'Grado')
    expect(within(grado).getByText('MsB')).toHaveClass('border-tipo-glass-text')
    expect(within(grado).getByText('100')).toHaveAttribute('title', 'Batería nueva')
    expect(within(grado).getByText('eSIM')).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Batería' })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Estado' })).not.toBeInTheDocument()
  })

  it('Color y Grado, cortados con «…» a 1366, dicen todo al pasar el ratón (preprod 0.9.18)', async () => {
    server.use(http.get('*/api/stock-telefonos', () => HttpResponse.json([
      movil({ imeiSn: '350000000000032', color: 'Titanio Natural', grado: 'A', bateriaNueva: true, esEsim: true }),
    ])))
    abrir()
    const fila = await primeraFila()
    expect(within(celda(fila, 'Color')).getByTitle('Titanio Natural')).toHaveTextContent('Titanio Natural')
    expect(within(celda(fila, 'Grado')).getByTitle('A · batería nueva · eSIM')).toHaveTextContent('A100eSIM')
  })

  it('pegar varios IMEIs en el buscador abre el diálogo con lo pegado y lo comprueba; el botón lo abre vacío', async () => {
    const user = userEvent.setup()
    const pedidos: string[][] = []
    server.use(http.post('*/api/stock-telefonos/comprobar', async ({ request }) => {
      const { imeis } = (await request.json()) as { imeis: string[] }
      pedidos.push(imeis)
      return HttpResponse.json(imeis.map((i) => movilComprobado({ imei: i })))
    }))
    abrir()
    const caja = await screen.findByRole('searchbox', { name: 'Buscar IMEI en todos los móviles' })
    await user.click(caja)
    await user.paste('350000000000001\n350000000000002')
    const dialogo = await screen.findByRole('dialog', { name: 'Comprobar una lista de IMEIs' })
    expect(within(dialogo).getByRole('textbox', { name: 'IMEIs' })).toHaveValue('350000000000001\n350000000000002')
    expect(await within(dialogo).findByText('2 en stock')).toBeInTheDocument()
    expect(pedidos).toEqual([['350000000000001', '350000000000002']])
    expect(caja).toHaveValue('')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Comprobar una lista de IMEIs' })).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Pegar varios IMEIs' }))
    const vacio = await screen.findByRole('dialog', { name: 'Comprobar una lista de IMEIs' })
    expect(within(vacio).getByRole('textbox', { name: 'IMEIs' })).toHaveValue('')
  })

  it('pegar un solo IMEI en el buscador lo deja en el buscador', async () => {
    const user = userEvent.setup()
    abrir()
    const caja = await screen.findByRole('searchbox', { name: 'Buscar IMEI en todos los móviles' })
    await user.click(caja)
    await user.paste('350000000000001')
    expect(caja).toHaveValue('350000000000001')
    expect(screen.queryByRole('dialog', { name: 'Comprobar una lista de IMEIs' })).not.toBeInTheDocument()
  })

  it('lo del taller: color, grado y SKU con la marca y lo de NSYS debajo (spec 0.9.21 §2.4)', async () => {
    server.use(http.get('*/api/stock-telefonos', () => HttpResponse.json([
      movil({ imeiSn: '350000000000011', color: 'Rojo', colorNsys: 'Azul', grado: 'A', bateriaNueva: true, gradoNsys: 'B',
        sku: 'i13128RojoA100', skuNsys: 'i13128AzulB', dias: 1 }),
      movil({ imeiSn: '350000000000012', grado: 'C', gradoNsys: 'B', sku: null, skuNsys: 'i13128AzulB', dias: 2 }),
      movil({ imeiSn: '350000000000013', dias: 3 }),
    ])))
    abrir()
    await primeraFila()
    const [rojo, sinSku, normal] = filas()
    expect(celda(rojo, 'Color')).toHaveTextContent('Rojo taller')
    expect(within(celda(rojo, 'Color')).getByText('NSYS: Azul')).toBeInTheDocument()
    expect(within(celda(rojo, 'Grado')).getByText('NSYS: B')).toBeInTheDocument()
    expect(within(celda(rojo, 'SKU')).getByText('NSYS: i13128AzulB')).toBeInTheDocument()
    expect(celda(sinSku, 'SKU')).toHaveTextContent('sin SKU en el maestro')
    expect(within(celda(sinSku, 'Color')).queryByText('taller')).not.toBeInTheDocument()
    expect(within(normal).queryByText('taller')).not.toBeInTheDocument()
    expect(celda(normal, 'SKU')).toHaveTextContent('i13128AzulA')
  })

  it('el buscador de IMEI dice el color que vale con la marca (spec 0.9.21 §2.4)', async () => {
    const user = userEvent.setup()
    server.use(http.get('*/api/stock-telefonos/buscar', () => HttpResponse.json([
      movilBuscado({ imeiSn: '353918700112233', color: 'Rojo', colorNsys: 'Azul' }),
    ])))
    abrir()
    await user.type(await screen.findByRole('searchbox', { name: 'Buscar IMEI en todos los móviles' }), '3539')
    expect(await screen.findByRole('button', { name: /^353918700112233 · iPhone 13 128GB Rojo taller NSYS: Azul · Caja · Listos$/ }))
      .toBeInTheDocument()
  })
})

describe('Stock de teléfonos: ordenar la tabla de móviles por columna (0.9.28)', () => {
  const tabla = () => screen.getByRole('region', { name: 'Tabla de móviles' })
  const imeis = () => filas().map(imeiDe)
  const cabecera = (nombre: string) => within(tabla()).getByRole('button', { name: nombre })

  it('Días: primer clic de mayor a menor, segundo de menor a mayor y tercero el orden de siempre', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    const siempre = imeis()
    await user.click(cabecera('Días'))
    expect(imeis()).toEqual(['350000000000003', '350000000000001', '350000000000006'])
    expect(within(tabla()).getByRole('columnheader', { name: 'Días' })).toHaveAttribute('aria-sort', 'descending')
    await user.click(cabecera('Días'))
    expect(imeis()).toEqual(['350000000000006', '350000000000001', '350000000000003'])
    await user.click(cabecera('Días'))
    expect(imeis()).toEqual(siempre)
    expect(within(tabla()).getByRole('columnheader', { name: 'Días' })).not.toHaveAttribute('aria-sort')
  })

  it('con lo que no cuenta a la vista, se ordena todo junto', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    await user.click(interruptor())
    await user.click(cabecera('Días'))
    expect(imeis()).toEqual(['350000000000007', '350000000000002', '350000000000004', '350000000000003', '350000000000001', '350000000000006'])
  })

  it('el orden sigue al cambiar de modelo y al volver a montar la página', async () => {
    const user = userEvent.setup()
    const { unmount } = abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    await user.click(cabecera('IMEI'))
    await user.click(cabecera('IMEI'))
    expect(imeis()).toEqual(['350000000000006', '350000000000003', '350000000000001'])
    await user.click(within(lista()).getByRole('button', { name: 'iPhone 14: 1 en stock' }))
    expect(within(tabla()).getByRole('columnheader', { name: 'IMEI' })).toHaveAttribute('aria-sort', 'descending')
    unmount()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    expect(within(tabla()).getByRole('columnheader', { name: 'IMEI' })).toHaveAttribute('aria-sort', 'descending')
  })

  it('un orden por «Cap.» se quita al elegir una capacidad, que deja la tabla sin esa columna', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    await user.click(cabecera('Cap.'))
    expect(within(tabla()).getByRole('columnheader', { name: 'Cap.' })).toHaveAttribute('aria-sort', 'ascending')
    expect(imeis()[2]).toBe('350000000000006')
    await user.click(screen.getByRole('button', { name: /^256 GB/ }))
    expect(within(tabla()).queryByRole('columnheader', { name: 'Cap.' })).not.toBeInTheDocument()
    await user.click(within(screen.getByRole('group', { name: 'Capacidad' })).getByRole('button', { name: /^Todas/ }))
    expect(within(tabla()).getByRole('columnheader', { name: 'Cap.' })).not.toHaveAttribute('aria-sort')
  })
})

describe('Stock de teléfonos: «Por pasar a NSYS» con cuatro tarjetas (spec 0.9.22 §3)', () => {
  it('la pestaña cuenta lo pendiente de las cuatro tarjetas y abre el detalle desde una fila', async () => {
    const user = userEvent.setup()
    server.use(http.get('*/api/stock-telefonos/por-pasar/tarjetas', () => HttpResponse.json(tarjetas({
      color: [filaColor(), filaColor({ imeiSn: '350000000000012', hechoPor: 'Supertécnico 1', hechoEn: '2026-10-25T12:31:00' })],
      grado: [filaGrado()],
    }))))
    abrir()
    await user.click(await screen.findByRole('button', { name: 'Por pasar a NSYS (2)' }))
    expect(screen.getByRole('button', { name: 'Por pasar a NSYS (2)' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('article', { name: 'Cambio de color' })).toHaveTextContent('2 móviles · 1 hecho')
    await user.click(screen.getByRole('button', { name: 'Abrir 350000000000011' }))
    expect(await screen.findByText('Detalle del IMEI desde /telefonos/stock')).toBeInTheDocument()
  })

  it('si la lista no carga lo dice y no afirma que no haya nada', async () => {
    const user = userEvent.setup()
    server.use(http.get('*/api/stock-telefonos/por-pasar/tarjetas', () => new HttpResponse(null, { status: 500 })))
    abrir()
    const error = await screen.findByRole('dialog', { name: 'Error' })
    await user.click(within(error).getByRole('button', { name: /Aceptar|Cerrar|OK/i }))
    await user.click(await screen.findByRole('button', { name: /^Por pasar a NSYS/ }))
    expect(await screen.findByText('No se pudo cargar la lista.')).toBeInTheDocument()
    expect(screen.queryByText('Ningún cambio de color pendiente.')).not.toBeInTheDocument()
  })

  it('«Móviles» vuelve a la vista de siempre', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'Por pasar a NSYS (0)' }))
    expect(screen.queryByRole('region', { name: 'Tabla de móviles' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Móviles' }))
    expect(await screen.findByRole('region', { name: 'Tabla de móviles' })).toBeInTheDocument()
  })
})

describe('Stock de teléfonos: «Qué revisar» (spec 0.9.25 §3)', () => {
  it('la pestaña cuenta lo pendiente de las dos tarjetas, elige un modelo-color, enseña sus móviles en el panel y abre el detalle', async () => {
    const user = userEvent.setup()
    abrir()
    expect(screen.getByRole('button', { name: 'Qué revisar' })).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Qué revisar (2)' }))
    expect(screen.getByRole('button', { name: 'Qué revisar (2)' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('region', { name: 'Tabla de móviles' })).not.toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Revisar sin grado' })).toHaveTextContent('1 modelo-color · 1 móvil')
    expect(screen.getByRole('article', { name: 'Subir B a A' })).toHaveTextContent('1 modelo-color · 1 móvil')
    expect(screen.getByRole('table', { name: 'Revisar sin grado' })).toBeInTheDocument()
    const panel = () => screen.getByRole('region', { name: 'Móviles del modelo-color' })
    expect(panel()).toHaveTextContent('Pulsa un modelo-color para ver sus móviles.')
    await user.click(screen.getByRole('button', { name: 'Ver los móviles de iPhone 13 128 GB Rosa' }))
    expect(within(panel()).getByRole('heading')).toHaveTextContent(/^iPhone 13 128 GB Rosa · 1 sin grado$/)
    await user.click(within(panel()).getByRole('button', { name: 'Abrir 350000000000003' }))
    expect(await screen.findByText('Detalle del IMEI desde /telefonos/stock')).toBeInTheDocument()
  })

  it('un trozo de IMEI en la caja elige su modelo-color en su tarjeta y lo resalta en el panel; al borrarlo, sigue elegido', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'Qué revisar (2)' }))
    const panel = () => screen.getByRole('region', { name: 'Móviles del modelo-color' })
    const titulo = () => within(panel()).getByRole('heading')
    const caja = screen.getByRole('searchbox', { name: 'Buscar IMEI, modelo o SKU en Qué revisar' })
    await user.type(caja, '000003')
    expect(titulo()).toHaveTextContent(/^iPhone 13 128 GB Rosa · 1 sin grado$/)
    expect(screen.getByRole('button', { name: 'Ver los móviles de iPhone 13 128 GB Rosa' })).toHaveAttribute('aria-current', 'true')
    expect(within(panel()).getByRole('button', { name: 'Abrir 350000000000003' }).closest('tr')).toHaveClass('bg-amarillo/40')
    await user.clear(caja)
    await user.type(caja, '000006')
    await user.click(screen.getByRole('button', { name: 'Subir B a A' }))
    expect(titulo()).toHaveTextContent(/^iPhone 13 256 GB Rosa · 1 B · 0 B100$/)
    await user.clear(caja)
    await user.click(screen.getByRole('button', { name: 'Revisar sin grado' }))
    expect(titulo()).toHaveTextContent(/^iPhone 13 128 GB Rosa · 1 sin grado$/)
    expect(within(panel()).getByRole('button', { name: 'Abrir 350000000000003' }).closest('tr')).not.toHaveClass('bg-amarillo/40')
  })

  it('«Móviles» vuelve a la vista de siempre', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'Qué revisar (2)' }))
    await user.click(screen.getByRole('button', { name: 'Móviles' }))
    expect(await screen.findByRole('region', { name: 'Tabla de móviles' })).toBeInTheDocument()
  })

  it('el interruptor de lo que no cuenta como stock no cambia la pestaña', async () => {
    const user = userEvent.setup()
    abrir()
    expect(await screen.findByRole('button', { name: 'Qué revisar (2)' })).toBeInTheDocument()
    await user.click(await screen.findByRole('switch', { name: 'Ver también lo que no cuenta como stock' }))
    expect(screen.getByRole('button', { name: 'Qué revisar (2)' })).toBeInTheDocument()
  })

  it('en «Qué revisar» la caja de arriba busca por palabras clave; en «Móviles» sigue siendo de IMEI', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'Qué revisar (2)' }))
    const caja = screen.getByRole('searchbox', { name: 'Buscar IMEI, modelo o SKU en Qué revisar' })
    expect(caja).toHaveAttribute('placeholder', 'Buscar IMEI, modelo o SKU…')
    await user.type(caja, 'rosa 128')
    expect(caja).toHaveValue('rosa 128')
    expect(screen.getByRole('table', { name: 'Revisar sin grado' })).toHaveTextContent('iPhone 13')
    await user.clear(caja)
    await user.type(caja, 'azul')
    expect(screen.getByText('Ningún modelo-color con «azul».')).toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Revisar sin grado' })).toHaveTextContent('1 modelo-color · 1 móvil')
    expect(screen.getByRole('button', { name: 'Qué revisar (2)' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Móviles encontrados' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Móviles' }))
    const imei = screen.getByRole('searchbox', { name: 'Buscar IMEI en todos los móviles' })
    await user.type(imei, '13 5')
    expect(imei).toHaveValue('135')
  })
})

describe('el buscador de IMEI con la eSIM (0.9.24)', () => {
  it('«iPhone 14 eSIM 256GB» si NSYS dice que es eSIM', async () => {
    const user = userEvent.setup()
    server.use(http.get('*/api/stock-telefonos/buscar', () => HttpResponse.json([
      movilBuscado({ imeiSn: '350000000000071', modelo: '14', modeloMaestro: '14', capacidad: '256GB', color: 'Negro', esEsim: true }),
    ])))
    abrir()
    await user.type(await screen.findByRole('searchbox', { name: 'Buscar IMEI en todos los móviles' }), '3500')
    expect(await screen.findByRole('button', { name: /^350000000000071 · iPhone 14 eSIM 256GB Negro · Caja · Listos$/ })).toBeInTheDocument()
  })
})

describe('1.1.0: Ver reservados', () => {
  const verReservados = () => screen.getByRole('switch', { name: /Ver reservados/ })
  it('apagado no enseña el reservado, tampoco con «lo que no cuenta»; encendido lo enseña con su etiqueta y sin cambiar los totales', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    expect(screen.queryByText('350000000000008')).not.toBeInTheDocument()
    await user.click(interruptor())
    expect(screen.queryByText('350000000000008')).not.toBeInTheDocument()
    expect(verReservados()).toHaveTextContent('(1)')
    await user.click(verReservados())
    const fila = (await screen.findByText('350000000000008')).closest('tr')!
    expect(fila).toHaveTextContent('RESERVADO · Cliente Uno · 10482')
    expect(fila).not.toHaveTextContent('NO CUENTA')
    expect(screen.getByText('4 móviles en stock')).toBeInTheDocument()
  })
  it('1.2.1: el número de «Ver reservados» es el del modelo que se ve y no hay píldora con el total', async () => {
    const user = userEvent.setup()
    abrir()
    // Se abre el iPhone 14 (el primero): sin reservados.
    await primeraFila()
    expect(verReservados()).toHaveTextContent('(0)')
    expect(screen.queryByRole('button', { name: /reservados$/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'iPhone 13: 3 en stock' }))
    expect(verReservados()).toHaveTextContent('(1)')
  })
  it('1.2.1: el número sigue a la pestaña de capacidad y a los filtros, con el interruptor apagado o encendido', async () => {
    const user = userEvent.setup()
    abrir()
    await user.click(await screen.findByRole('button', { name: 'iPhone 13: 3 en stock' }))
    expect(verReservados()).toHaveTextContent('(1)')
    // El reservado es Azul: filtrar por Rosa lo deja fuera.
    await user.click(within(matriz()).getByRole('button', { name: 'Color Rosa' }))
    expect(verReservados()).toHaveTextContent('(0)')
    await user.click(verReservados())
    expect(verReservados()).toHaveTextContent('(0)')
  })
})

describe('1.5.0: selector SIM física / eSIM', () => {
  // iPhone 14: 101 física (128GB, Azul); eSIM 102 (128GB, Rosa), 103 y 104 (256GB, Azul). iPhone 13: 105, solo física.
  const MIXTO = [
    movil({ imeiSn: '350000000000101', modelo: '14', modeloMaestro: '14', color: 'Azul', sku: 'i14128AzulA', dias: 1 }),
    movil({ imeiSn: '350000000000102', modelo: '14', modeloMaestro: '14', color: 'Rosa', esEsim: true, sku: 'i14128RosaA', dias: 2 }),
    movil({ imeiSn: '350000000000103', modelo: '14', modeloMaestro: '14', capacidad: '256GB', color: 'Azul', esEsim: true, sku: 'i14256AzulA', dias: 3 }),
    movil({ imeiSn: '350000000000104', modelo: '14', modeloMaestro: '14', capacidad: '256GB', color: 'Azul', esEsim: true, sku: 'i14256AzulA', dias: 4 }),
    movil({ imeiSn: '350000000000105', color: 'Azul', sku: 'i13128AzulA', dias: 5 }),
  ]
  beforeEach(() => {
    server.use(http.get('*/api/stock-telefonos', () => HttpResponse.json(MIXTO)))
  })
  const grupoSim = () => screen.queryByRole('group', { name: 'Tipo de SIM' })
  // `imeiDe` busca IMEIs de dos cifras al final; aquí son de tres.
  const imeis = () => filas().map((f) => f.textContent?.match(/35000000000\d{4}/)?.[0]).sort()

  it('sale con sus números; 1.5.1: también con un modelo de un solo tipo, con el otro a 0 y apagado', async () => {
    const user = userEvent.setup()
    abrir()
    await primeraFila()
    expect(screen.getByRole('heading', { level: 2, name: 'iPhone 14' })).toBeInTheDocument()
    const g = grupoSim()!
    expect(within(g).getByRole('button', { name: 'Todas las SIM: 4' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(g).getByRole('button', { name: 'SIM física: 1' })).toHaveTextContent('Física1')
    expect(within(g).getByRole('button', { name: 'eSIM: 3' })).toHaveTextContent('eSIM3')
    await user.click(screen.getByRole('button', { name: 'iPhone 13: 1 en stock' }))
    const g13 = grupoSim()!
    expect(within(g13).getByRole('button', { name: 'Todas las SIM: 1' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(g13).getByRole('button', { name: 'SIM física: 1' })).toBeEnabled()
    expect(within(g13).getByRole('button', { name: 'eSIM: 0' })).toBeDisabled()
  })

  it('eSIM filtra la tabla y los números de capacidad; cambiar de capacidad la mantiene', async () => {
    const user = userEvent.setup()
    abrir()
    await primeraFila()
    await user.click(screen.getByRole('button', { name: 'eSIM: 3' }))
    expect(imeis()).toEqual(['350000000000102', '350000000000103', '350000000000104'])
    expect(screen.getByText('3 móviles')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Todas: 3' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '128 GB: 1' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: '256 GB: 2' }))
    expect(screen.getByRole('button', { name: 'eSIM: 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'SIM física: 0' })).toBeDisabled()
    expect(imeis()).toEqual(['350000000000103', '350000000000104'])
  })

  it('una pastilla de capacidad de la columna mantiene la SIM si tiene algo en esa capacidad', async () => {
    const user = userEvent.setup()
    abrir()
    await primeraFila()
    await user.click(screen.getByRole('button', { name: 'eSIM: 3' }))
    await user.click(screen.getByRole('button', { name: 'iPhone 14 256GB: 2' }))
    expect(screen.getByRole('button', { name: '256 GB: 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'eSIM: 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(imeis()).toEqual(['350000000000103', '350000000000104'])
  })

  it('si la SIM no tiene nada en la capacidad pulsada en la columna, gana la capacidad y la SIM vuelve a «Todas»', async () => {
    const user = userEvent.setup()
    abrir()
    await primeraFila()
    await user.click(screen.getByRole('button', { name: 'SIM física: 1' }))
    await user.click(colorAzul())
    await user.click(screen.getByRole('button', { name: 'iPhone 14 256GB: 2' }))
    expect(screen.getByRole('button', { name: '256 GB: 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Todas las SIM: 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(imeis()).toEqual(['350000000000103', '350000000000104'])
  })

  it('cambiar de SIM mantiene los filtros; abrir otro modelo vuelve a «Todas»', async () => {
    const user = userEvent.setup()
    abrir()
    await primeraFila()
    await user.click(colorAzul())
    expect(screen.getByRole('button', { name: 'Quitar filtros (1)' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'eSIM: 3' }))
    expect(screen.getByRole('button', { name: 'Quitar filtros (1)' })).toBeInTheDocument()
    expect(imeis()).toEqual(['350000000000103', '350000000000104'])
    await user.click(screen.getByRole('button', { name: 'iPhone 13: 1 en stock' }))
    await user.click(screen.getByRole('button', { name: 'iPhone 14: 4 en stock' }))
    expect(screen.getByRole('button', { name: 'Todas las SIM: 4' })).toHaveAttribute('aria-pressed', 'true')
    expect(filas()).toHaveLength(4)
  })

  it('un SKU del buscador que solo es eSIM abre su capacidad con eSIM', async () => {
    const user = userEvent.setup()
    abrir()
    await primeraFila()
    await user.type(screen.getByRole('textbox', { name: 'Buscar modelo o SKU' }), 'i14256')
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: '256 GB: 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'eSIM: 2' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('al volver de un móvil sigue la SIM elegida', async () => {
    const user = userEvent.setup()
    const primera = abrir()
    await primeraFila()
    await user.click(screen.getByRole('button', { name: 'eSIM: 3' }))
    await user.click(screen.getAllByRole('button', { name: /^Abrir / })[0])
    expect(await screen.findByText(/^Detalle del IMEI/)).toBeInTheDocument()
    primera.unmount()

    abrir()
    expect(await screen.findByRole('button', { name: 'eSIM: 3' })).toHaveAttribute('aria-pressed', 'true')
    expect(filas()).toHaveLength(3)
  })
})
