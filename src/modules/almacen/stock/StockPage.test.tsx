import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, http } from 'msw'
import { Route } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// eslint-disable-next-line no-restricted-imports -- "Descargar CSV" vive en el menú de usuario del AppLayout real (patrón de HistorialPage.test.tsx).
import { AppLayout } from '@/app/shell/AppLayout'
import { INTERVALO_CONECTADO_MS } from '@/shared/api/refresco'
import * as csv from '@/shared/lib/csv'
import { cerrarFormularioPedido, formularioPedido } from '@/shared/lib/formularioPedido'
import type { EstadoStock } from '@/shared/lib/semaforoStock'
import { renderConProviders, renderConRouter, SESION_ADMIN, SESION_SUPER, SESION_TEC } from '@/test/render'
import { server } from '@/test/server'
import { filtrosStock, seleccionStock } from './estado'
import { CABECERAS_CSV_STOCK } from './columnas'
import { StockPage } from './StockPage'

const base = { fechaRegistro: '2026-09-01T10:00:00', updatedAt: '2026-09-01T10:00:00', ultimoPedido: null, idComMaster: null, consumoDiario: null, pedir60: null, autoPedido: null, pendiente: null, proveedores: null }
const componentes = [
  { ...base, idCom: 1, tipo: 'lcd-x', stock: 5, stockMinimo: 2, activo: true, enCamino: 0 },
  { ...base, idCom: 2, tipo: 'bat-x', stock: 2, stockMinimo: 3, activo: true, enCamino: 4, consumoDiario: 0.31, pedir60: 16 },
  { ...base, idCom: 3, tipo: 'cam-x', stock: 0, stockMinimo: 1, activo: true, enCamino: 0 },
  { ...base, idCom: 4, tipo: 'mc-x', stock: 1, stockMinimo: 0, activo: false, enCamino: 0 },
  { ...base, idCom: 5, tipo: 'lcd-y', stock: 5, stockMinimo: 2, activo: true, enCamino: 0, idComMaster: 1 },
]
const cargas = { n: 0 }

beforeEach(() => {
  cargas.n = 0
  server.use(
    http.get('*/api/componentes/gestionados', () => { cargas.n += 1; return HttpResponse.json(componentes) }),
    http.get('*/api/compras/cantidad-en-camino/:id', ({ params }) => HttpResponse.json({ value: params.id === '2' ? 4 : 0 })),
  )
})
afterEach(() => vi.useRealTimers())

const rutasPedidos = <Route path="/stock/pedidos" element={<p data-testid="pedidos">Pedidos</p>} />
const montar = (sesion = SESION_SUPER) => renderConProviders(<StockPage />, { sesion, ruta: '/stock', rutas: rutasPedidos })
const elegirModelo = async (nombre: string) => {
  await userEvent.click(within(screen.getByRole('dialog', { name: 'Solicitar pieza' })).getByRole('combobox', { name: 'Modelo' }))
  await userEvent.click(within(screen.getByRole('listbox', { name: 'Modelo' })).getByRole('button', { name: nombre }))
}
const filaDe = (tipo: string) => screen.getByRole('row', { name: new RegExp(`^${tipo}`) })

describe('StockPage', () => {
  it('título, tabla con activos primero y desactivados al final, pie con "1 desactivado" y "Actualizado"', async () => {
    montar()
    expect(await screen.findByRole('heading', { name: 'Stock actual' })).toBeInTheDocument()
    // El título se pinta antes de que llegue la consulta: se esperan los datos antes de leer las filas.
    await screen.findByText('lcd-x / lcd-y')
    const filas = screen.getAllByRole('row').slice(1).map((r) => r.textContent ?? '')
    expect(filas[filas.length - 1]).toMatch(/^mc-x/)
    expect(screen.getByText('lcd-x / lcd-y')).toBeInTheDocument()
    expect(screen.getByText('1 desactivado')).toHaveClass('text-[10px]', 'text-texto-vacio')
    expect(screen.getByText(/^Actualizado \d\d:\d\d$/)).toBeInTheDocument()
    // "Sin stock" también está en la leyenda del donut: se busca el badge dentro de la tabla.
    expect(within(screen.getByRole('table')).getByText('Sin stock')).toBeInTheDocument()
  })
  it('un master y su slave son una sola fila "lcd-x / lcd-y" con "stock compartido"; el buscador la encuentra por el nombre del slave', async () => {
    montar()
    await screen.findByText('lcd-x / lcd-y')
    expect(screen.getAllByRole('row').slice(1)).toHaveLength(4)
    expect(screen.getAllByText('stock compartido')).toHaveLength(1)
    expect(screen.queryByRole('row', { name: /^lcd-y/ })).not.toBeInTheDocument()
    await userEvent.type(screen.getByPlaceholderText('Buscar componente…'), 'LCD-Y')
    expect(screen.getAllByRole('row').slice(1)).toHaveLength(1)
    expect(screen.getByText('lcd-x / lcd-y')).toBeInTheDocument()
  })
  it('el donut cuenta el grupo una vez', async () => {
    montar()
    await screen.findByText('lcd-x / lcd-y')
    // Activos con stock: lcd-x/lcd-y (OK), bat-x (Bajo), cam-x (Sin stock); mc-x está desactivado.
    expect(screen.getByTestId('donut-total')).toHaveTextContent('3')
    expect(screen.getByTestId('donut-leyenda')).toHaveTextContent('OK1Bajo1Sin stock1')
  })
  it('el pie va en una línea: "N desactivados" a la izquierda y "Actualizado" a la derecha, en el mismo contenedor', async () => {
    montar()
    await screen.findByText('lcd-x / lcd-y')
    const desactivados = screen.getByText('1 desactivado')
    const actualizado = screen.getByRole('button', { name: /^Actualizado \d\d:\d\d$/ })
    const pie = desactivados.parentElement
    expect(pie).toBe(actualizado.parentElement)
    expect(pie).toHaveClass('flex', 'items-center', 'justify-between')
    // El botón no se estira (w-full lo estrechaba todo y partía el texto de la izquierda en dos líneas).
    expect(actualizado).not.toHaveClass('w-full')
    expect(actualizado).toHaveClass('shrink-0', 'whitespace-nowrap')
    expect(desactivados).toHaveClass('whitespace-nowrap')
  })
  it('el donut cuenta sobre todo (activos, un grupo una vez) y no cambia al filtrar; el buscador filtra "contiene" y vacío pinta "Sin componentes"', async () => {
    montar()
    await screen.findByText('lcd-x / lcd-y')
    const leyenda = within(screen.getByTestId('donut-leyenda'))
    expect(leyenda.getByText('OK').nextSibling).toHaveTextContent('1')
    expect(leyenda.getByText('Bajo').nextSibling).toHaveTextContent('1')
    expect(leyenda.getByText('Sin stock').nextSibling).toHaveTextContent('1')
    await userEvent.type(screen.getByPlaceholderText('Buscar componente…'), 'LCD')
    expect(screen.queryByText('bat-x')).not.toBeInTheDocument()
    expect(leyenda.getByText('OK').nextSibling).toHaveTextContent('1')
    await userEvent.clear(screen.getByPlaceholderText('Buscar componente…'))
    await userEvent.type(screen.getByPlaceholderText('Buscar componente…'), 'zzz')
    expect(screen.getByText('Sin componentes')).toBeInTheDocument()
  })
  it('filtro Estado: casillas sin cerrar el desplegable, texto "N estados", "Desactivado" solo si hay; Limpiar filtros', async () => {
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.click(screen.getByRole('button', { name: 'Estado' }))
    // MultiSelect pinta cada opción como checkbox con aria-label = etiqueta (MultiSelect.tsx)
    expect(screen.getAllByRole('checkbox').map((i) => i.getAttribute('aria-label'))).toEqual(['OK', 'Bajo', 'Sin stock', 'Desactivado', 'Auto', 'Manual'])
    await userEvent.click(screen.getByRole('checkbox', { name: 'Bajo' }))
    // marcar no cierra el desplegable (calco de hideOnClick=false)
    expect(screen.getByRole('checkbox', { name: 'Sin stock' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bajo' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Sin stock' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: '2 estados' })).toBeInTheDocument()
    expect(screen.queryByText('lcd-x / lcd-y')).not.toBeInTheDocument()
    expect(screen.getByText('bat-x')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(screen.getByRole('button', { name: 'Estado' })).toBeInTheDocument()
    expect(screen.getByText('lcd-x / lcd-y')).toBeInTheDocument()
  })
  it('sin desactivados el check "Desactivado" no aparece ni el pie', async () => {
    server.use(http.get('*/api/componentes/gestionados', () => HttpResponse.json(componentes.filter((c) => c.activo))))
    montar()
    await screen.findByText('lcd-x / lcd-y')
    expect(screen.queryByText(/desactivado/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Estado' }))
    expect(screen.getByRole('checkbox', { name: 'Sin stock' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Desactivado' })).not.toBeInTheDocument()
  })
  it('seleccionar una fila pinta el gráfico por SKU con la barra Pedido (supertécnico) y la selección sobrevive al refresco', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    montar()
    await screen.findByText('bat-x')
    await userEvent.click(screen.getByText('bat-x'))
    expect(await screen.findByRole('img', { name: 'Stock 2, Pedido 4' })).toBeInTheDocument()
    await act(async () => { await vi.advanceTimersByTimeAsync(INTERVALO_CONECTADO_MS) })
    await waitFor(() => expect(cargas.n).toBe(2))
    expect(filaDe('bat-x')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('img', { name: 'Stock 2, Pedido 4' })).toBeInTheDocument()
  })
  it('un sondeo que solo cambia OTRO componente no vuelve a pedir la cantidad en camino del seleccionado', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let enCamino = 0
    server.use(http.get('*/api/compras/cantidad-en-camino/:id', () => { enCamino += 1; return HttpResponse.json({ value: 4 }) }))
    montar()
    await screen.findByText('bat-x')
    await userEvent.click(screen.getByText('bat-x'))
    expect(await screen.findByRole('img', { name: 'Stock 2, Pedido 4' })).toBeInTheDocument()
    expect(enCamino).toBe(1)
    server.use(http.get('*/api/componentes/gestionados', () => { cargas.n += 1; return HttpResponse.json(componentes.map((c) => (c.idCom === 3 ? { ...c, stock: 9 } : c))) }))
    await act(async () => { await vi.advanceTimersByTimeAsync(INTERVALO_CONECTADO_MS) })
    await waitFor(() => expect(cargas.n).toBe(2))
    expect(await screen.findByText('9')).toBeInTheDocument()
    expect(enCamino).toBe(1)
  })
  it('el TECNICO no pide la cantidad en camino: la barra Pedido usa el «En Camino» de la fila (0.9.16)', async () => {
    let pedida = false
    // Si se pidiera, el gráfico diría 9: así se ve que el 4 es el de la fila (bat-x, enCamino 4).
    server.use(http.get('*/api/compras/cantidad-en-camino/:id', () => { pedida = true; return HttpResponse.json({ value: 9 }) }))
    montar(SESION_TEC)
    await screen.findByText('bat-x')
    await userEvent.click(screen.getByText('bat-x'))
    expect(await screen.findByRole('img', { name: 'Stock 2, Pedido 4' })).toBeInTheDocument()
    expect(pedida).toBe(false)
  })
  it('el TECNICO ve «En Camino» como número, sin enlace a Pedidos (0.9.16)', async () => {
    montar(SESION_TEC)
    await screen.findByText('bat-x')
    expect(within(filaDe('bat-x')).getByText('4')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '4' })).not.toBeInTheDocument()
  })
  it('si falla la cantidad en camino, el gráfico por SKU conserva el anterior (título incluido) y avisa', async () => {
    montar()
    await screen.findByText('bat-x')
    await userEvent.click(screen.getByText('bat-x'))
    expect(await screen.findByRole('img', { name: 'Stock 2, Pedido 4' })).toBeInTheDocument()
    server.use(http.get('*/api/compras/cantidad-en-camino/:id', () => new HttpResponse(null, { status: 404 })))
    await userEvent.click(within(screen.getByRole('table')).getByText('cam-x'))
    expect(await screen.findByText('Recurso no encontrado.')).toBeInTheDocument()
    // El aviso es un diálogo modal: Radix marca aria-hidden el resto, de ahí hidden: true.
    expect(screen.getByRole('img', { name: 'Stock 2, Pedido 4', hidden: true })).toBeInTheDocument()
    // Radix pone aria-hidden en el propio <h2> y su nombre accesible queda vacío: se busca por texto en el título del gráfico.
    expect(screen.getByText('bat-x', { selector: 'h2' })).toBeInTheDocument()
  })
  it('"En Camino" > 0 navega a Pedidos con los tres estados y el buscador', async () => {
    const { router } = renderConRouter(
      [
        { path: '/stock', element: <StockPage /> },
        { path: '/stock/pedidos', element: <p data-testid="pedidos">Pedidos</p> },
      ],
      { sesion: SESION_SUPER, ruta: '/stock' },
    )
    await screen.findByText('bat-x')
    await userEvent.click(screen.getByRole('button', { name: '4' }))
    expect(await screen.findByTestId('pedidos')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/stock/pedidos')
    // URLSearchParams codifica la coma como %2C y el espacio como +.
    expect(router.state.location.search).toBe('?estados=pendiente%2Cen+camino%2Cparcial&buscar=bat-x')
  })
  it('"Pedir" del menú abre "Nuevo pedido" en el sitio con ese componente, sin navegar (4b, P1)', async () => {
    const { router } = renderConRouter(
      [
        { path: '/stock', element: <StockPage /> },
        { path: '/stock/pedidos', element: <p data-testid="pedidos">Pedidos</p> },
      ],
      { sesion: SESION_SUPER, ruta: '/stock' },
    )
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Pedir' }))
    expect(formularioPedido.get()).toEqual({ tipo: 'compra', precarga: { modo: 'componentes', idsCom: [1] } })
    expect(router.state.location.pathname).toBe('/stock')
    expect(router.state.location.search).toBe('')
    expect(screen.queryByTestId('pedidos')).not.toBeInTheDocument()
  })
  it('menú del supertécnico: cuatro ítems sin "Ajustar mínimo", con separadores; "Activar" en una desactivada', async () => {
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual(['Pedir', 'Editar stock', 'Desactivar', 'Solicitar pieza'])
    expect(screen.getAllByRole('separator')).toHaveLength(2)
    await userEvent.keyboard('{Escape}')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('mc-x') })
    expect(screen.getByRole('menuitem', { name: 'Activar' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
  })
  // 1.4.0: el ADMIN incluye LOGISTICA y ve lo mismo que el supertécnico (antes, solo lectura).
  // Suma de roles: lo de LOGISTICA (Pedir, Editar stock, Desactivar) y lo suyo (Ajustar mínimo); sin TECNICO no solicita.
  it('ADMIN ve lo de logística y "Ajustar mínimo"', async () => {
    montar(SESION_ADMIN)
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual(['Pedir', 'Editar stock', 'Desactivar', 'Ajustar mínimo'])
  })
  it('TECNICO solo ve "Solicitar pieza"', async () => {
    montar(SESION_TEC)
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual(['Solicitar pieza'])
  })
  it('la fila de un grupo compartido usa el nombre del grupo en el subtítulo de Editar stock y en el título del gráfico', async () => {
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.click(screen.getByText('lcd-x / lcd-y'))
    expect(await screen.findByText('lcd-x / lcd-y', { selector: 'h2' })).toBeInTheDocument()
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Editar stock' }))
    expect(within(screen.getByRole('dialog', { name: 'Editar stock' })).getByText(/^Componente: lcd-x \/ lcd-y/)).toBeInTheDocument()
  })
  it('la fila de un grupo compartido usa el nombre del grupo en el subtítulo de Ajustar mínimo', async () => {
    montar(SESION_ADMIN)
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Ajustar mínimo' }))
    expect(within(screen.getByRole('dialog', { name: 'Ajustar mínimo' })).getByText(/^Componente: lcd-x \/ lcd-y/)).toBeInTheDocument()
  })
  it('"Editar stock" manda el PUT, recarga, y un 409 cierra el diálogo con el aviso y recarga', async () => {
    let cuerpo: unknown = null
    let estado = 200
    server.use(http.put('*/api/componentes/1', async ({ request }) => { cuerpo = await request.json(); return estado === 200 ? new HttpResponse(null, { status: 200 }) : HttpResponse.json({ message: 'Dato modificado por otro usuario' }, { status: 409 }) }))
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Editar stock' }))
    const campo = within(screen.getByRole('dialog', { name: 'Editar stock' })).getByLabelText('Nueva cantidad')
    await userEvent.clear(campo)
    await userEvent.type(campo, '8{Enter}')
    await waitFor(() => expect(cuerpo).toEqual({ tipo: 'lcd-x', stock: 8, stockMinimo: 2, updatedAt: '2026-09-01T10:00:00' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(cargas.n).toBe(2))
    estado = 409
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Editar stock' }))
    await userEvent.type(within(screen.getByRole('dialog')).getByLabelText('Nueva cantidad'), '{Enter}')
    expect(await screen.findByText('El componente fue modificado mientras editabas. Recarga los datos.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Editar stock' })).not.toBeInTheDocument()
    await waitFor(() => expect(cargas.n).toBe(3))
  })
  it('un error que no es 409 ni 422 en Editar stock deja el diálogo abierto y avisa', async () => {
    server.use(http.put('*/api/componentes/1', () => HttpResponse.json({ message: 'Recurso no encontrado.' }, { status: 404 })))
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Editar stock' }))
    await userEvent.type(within(screen.getByRole('dialog', { name: 'Editar stock' })).getByLabelText('Nueva cantidad'), '{Enter}')
    expect(await screen.findByText('Recurso no encontrado.')).toBeInTheDocument()
    // El aviso es un diálogo modal: Radix marca aria-hidden el resto (patrón de :124), y con el título vía
    // aria-labelledby oculto el nombre accesible del rol "dialog" se computa vacío; se busca por el título en vez.
    expect(screen.getByText('Editar stock', { selector: 'h2' })).toBeInTheDocument()
    expect(within(screen.getByText('Editar stock', { selector: 'h2' }).closest('[role="dialog"]')!).getByLabelText('Nueva cantidad')).toBeInTheDocument()
  })
  it('un 422 del servidor se muestra inline en Editar stock (supertécnico)', async () => {
    server.use(
      http.put('*/api/componentes/1', () => HttpResponse.json({ message: 'Cantidad no válida (debe ser ≥ 0).' }, { status: 422 })),
    )
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Editar stock' }))
    const editar = screen.getByRole('dialog', { name: 'Editar stock' })
    await userEvent.type(within(editar).getByLabelText('Nueva cantidad'), '{Enter}')
    expect(await within(editar).findByRole('alert')).toHaveTextContent('Cantidad no válida (debe ser ≥ 0).')
    expect(screen.getByRole('dialog', { name: 'Editar stock' })).toBeInTheDocument()
    expect(screen.getAllByText('Cantidad no válida (debe ser ≥ 0).')).toHaveLength(1)
  })
  it('un 422 del servidor se muestra inline en Ajustar mínimo (admin)', async () => {
    server.use(
      http.patch('*/api/componentes/1/stock-minimo', () => HttpResponse.json({ message: 'Valor no válido (debe ser ≥ 0).' }, { status: 422 })),
    )
    montar(SESION_ADMIN)
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Ajustar mínimo' }))
    const minimo = screen.getByRole('dialog', { name: 'Ajustar mínimo' })
    await userEvent.type(within(minimo).getByLabelText('Nuevo stock mínimo:'), '{Enter}')
    expect(await within(minimo).findByRole('alert')).toHaveTextContent('Valor no válido (debe ser ≥ 0).')
    expect(screen.getByRole('dialog', { name: 'Ajustar mínimo' })).toBeInTheDocument()
    expect(screen.getAllByText('Valor no válido (debe ser ≥ 0).')).toHaveLength(1)
  })
  it('"Ajustar mínimo" (ADMIN) hace el PATCH', async () => {
    const llamadas: string[] = []
    server.use(
      http.patch('*/api/componentes/1/stock-minimo', async ({ request }) => { llamadas.push(`min ${JSON.stringify(await request.json())}`); return new HttpResponse(null, { status: 200 }) }),
    )
    montar(SESION_ADMIN)
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Ajustar mínimo' }))
    const campo = within(screen.getByRole('dialog', { name: 'Ajustar mínimo' })).getByLabelText('Nuevo stock mínimo:')
    await userEvent.clear(campo)
    await userEvent.type(campo, '7{Enter}')
    await waitFor(() => expect(llamadas).toContain('min {"stockMinimo":7}'))
  })
  it('"Desactivar" sin confirmación; "Solicitar pieza" hace el POST sin recargar', async () => {
    const llamadas: string[] = []
    server.use(
      http.patch('*/api/componentes/1/activo', async ({ request }) => { llamadas.push(`act ${JSON.stringify(await request.json())}`); return new HttpResponse(null, { status: 200 }) }),
      http.post('*/api/solicitudes-stock', async ({ request }) => { llamadas.push(`sol ${JSON.stringify(await request.json())}`); return new HttpResponse(null, { status: 201 }) }),
    )
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    const cargasAntesDeDesactivar = cargas.n
    await userEvent.click(screen.getByRole('menuitem', { name: 'Desactivar' }))
    await waitFor(() => expect(llamadas).toContain('act {"activo":false}'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    // La invalidación del PATCH recarga en diferido: se espera a esa recarga antes de tomar la referencia.
    await waitFor(() => expect(cargas.n).toBeGreaterThan(cargasAntesDeDesactivar))
    const antes = cargas.n
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Solicitar pieza' }))
    await elegirModelo('lcd-y')
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Solicitar pieza' })).getByRole('button', { name: 'Solicitar' }))
    await waitFor(() => expect(llamadas).toContain('sol {"idCom":5,"descripcion":null}'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(cargas.n).toBe(antes)
  }, 15_000)
  it('con un diálogo abierto el sondeo se congela', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Editar stock' }))
    await act(async () => { await vi.advanceTimersByTimeAsync(INTERVALO_CONECTADO_MS * 2) })
    expect(cargas.n).toBe(1)
  })
  it('los filtros sobreviven a salir y volver a la vista (store)', async () => {
    const { unmount } = montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.type(screen.getByPlaceholderText('Buscar componente…'), 'bat')
    unmount()
    montar()
    expect(await screen.findByPlaceholderText('Buscar componente…')).toHaveValue('bat')
  })
  it('Descargar CSV exporta la lista filtrada con el nombre y las cabeceras del JavaFX', async () => {
    const descargar = vi.spyOn(csv, 'descargarCsv').mockResolvedValue(undefined)
    // <AppLayout/> monta la campana y el SubNav: sus peticiones van con handlers propios (no se importan los de taller,
    // regla de módulos). Si onUnhandledRequest:'error' señala otra, se añade aquí. No se pisa el de `gestionados`.
    server.use(
      http.get('*/api/solicitudes/count', () => HttpResponse.json({ value: 0 })),
      http.get('*/api/solicitudes-stock/count', () => HttpResponse.json({ value: 0 })),
      http.get('*/api/solicitudes', () => HttpResponse.json([])),
      http.get('*/api/solicitudes-stock', () => HttpResponse.json([])),
    )
    renderConProviders(<StockPage />, { sesion: SESION_SUPER, ruta: '/stock', layout: <AppLayout /> })
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.type(screen.getByPlaceholderText('Buscar componente…'), 'bat')
    await userEvent.click(screen.getByRole('button', { name: /Hola,/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Descargar CSV' }))
    const [nombre, cabeceras, filas] = descargar.mock.calls[0]
    expect(nombre).toBe('stock_actual')
    expect(cabeceras).toEqual(['Tipo', 'Stock', 'Stock mínimo', 'Estado', 'En camino', 'Pendiente', 'Fecha registro', 'Consumo/día', 'Pedir 60 d', 'Modo'])
    // fechaRegistro 10:00 UTC → 12:00 en Madrid (formatear, como el CSV del JavaFX).
    expect(filas).toEqual([['bat-x', '2', '3', 'Bajo', '4', '0', '01/09/2026 12:00', '0,31', '16', '—']])
    descargar.mockRestore()
  })
  // La vuelta atrás si el PATCH falla la cubre api.test.tsx (Task 3): aquí el diálogo global de error dejaría la
  // tabla aria-hidden y el test dependería del orden de las recargas.
  it('el interruptor Auto / Manual manda el PATCH con la marca nueva', async () => {
    const cuerpos: unknown[] = []
    server.use(http.patch('*/api/componentes/2/auto-pedido', async ({ request }) => {
      cuerpos.push(await request.json())
      return new HttpResponse(null, { status: 200 })
    }))
    montar()
    const casilla = await screen.findByRole('switch', { name: 'Pedido automático bat-x' })
    await userEvent.click(casilla)
    await waitFor(() => expect(cuerpos).toEqual([{ autoPedido: true }]))
    // Marcar la casilla no selecciona la fila (el click no sube a la fila): aquí la tabla sí tiene selección real.
    const fila = casilla.closest('tr')
    expect(fila).not.toBeNull()
    expect(fila).toHaveAttribute('aria-selected', 'false')
    expect(fila).not.toHaveAttribute('data-state', 'selected')
  })
  it('el TECNICO no ve la columna «Modo» ni Auto / Manual en el filtro', async () => {
    montar(SESION_TEC)
    await screen.findByText('lcd-x / lcd-y')
    expect(screen.queryByRole('columnheader', { name: 'Modo' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Estado' }))
    expect(screen.queryByRole('checkbox', { name: 'Auto' })).not.toBeInTheDocument()
    const menu = screen.getByRole('checkbox', { name: 'OK' }).closest('[role="dialog"]') as HTMLElement
    expect(within(menu).queryByRole('separator')).not.toBeInTheDocument()
  })
  it('filtro Auto / Manual bajo una línea en el desplegable de Estado; Limpiar filtros lo quita', async () => {
    server.use(http.get('*/api/componentes/gestionados', () => HttpResponse.json(componentes.map((c) => ({ ...c, autoPedido: c.idCom === 2 })))))
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.click(screen.getByRole('button', { name: 'Estado' }))
    const menu = screen.getByRole('checkbox', { name: 'OK' }).closest('[role="dialog"]') as HTMLElement
    expect(within(menu).getByRole('separator').nextElementSibling).toHaveTextContent('Auto')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Auto' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.getByText('bat-x')).toBeInTheDocument()
    expect(screen.queryByText('lcd-x / lcd-y')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(screen.getByText('lcd-x / lcd-y')).toBeInTheDocument()
  })
  it('Descargar CSV del TECNICO exporta solo las cabeceras base, sin previsión', async () => {
    const descargar = vi.spyOn(csv, 'descargarCsv').mockResolvedValue(undefined)
    server.use(
      http.get('*/api/solicitudes/count', () => HttpResponse.json({ value: 0 })),
      http.get('*/api/solicitudes-stock/count', () => HttpResponse.json({ value: 0 })),
      http.get('*/api/solicitudes', () => HttpResponse.json([])),
      http.get('*/api/solicitudes-stock', () => HttpResponse.json([])),
    )
    renderConProviders(<StockPage />, { sesion: SESION_TEC, ruta: '/stock', layout: <AppLayout /> })
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.click(screen.getByRole('button', { name: /Hola,/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Descargar CSV' }))
    const [, cabeceras, filas] = descargar.mock.calls[0]
    expect(cabeceras).toEqual(CABECERAS_CSV_STOCK)
    expect(cabeceras).not.toContain('Consumo/día')
    expect(filas.length).toBeGreaterThan(0)
    for (const fila of filas) expect(fila).toHaveLength(CABECERAS_CSV_STOCK.length)
    descargar.mockRestore()
  })
  it('las columnas de previsión las ven SUPERTECNICO y ADMIN, no el TECNICO', async () => {
    for (const [sesion, ve] of [[SESION_SUPER, true], [SESION_ADMIN, true], [SESION_TEC, false]] as const) {
      const { unmount } = montar(sesion)
      await screen.findByText('lcd-x / lcd-y')
      expect(screen.queryByRole('columnheader', { name: 'Pedir 60 d' }) !== null).toBe(ve)
      unmount()
    }
  })
  it('"Limpiar filtros" desmarca las casillas y vacía el buscador sin tocar la selección', async () => {
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.type(screen.getByPlaceholderText('Buscar componente…'), 'bat')
    await userEvent.click(screen.getByRole('button', { name: 'Estado' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Bajo' }))
    await userEvent.keyboard('{Escape}')
    await userEvent.click(within(screen.getByRole('table')).getByText('bat-x'))
    expect(filaDe('bat-x')).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(screen.getByPlaceholderText('Buscar componente…')).toHaveValue('')
    await userEvent.click(screen.getByRole('button', { name: 'Estado' }))
    for (const casilla of screen.getAllByRole('checkbox')) expect(casilla).not.toBeChecked()
    await userEvent.keyboard('{Escape}')
    expect(within(screen.getByRole('table')).getByText('lcd-x / lcd-y')).toBeInTheDocument()
    expect(filaDe('bat-x')).toHaveAttribute('aria-selected', 'true')
  })
  it('"Ajustar mínimo": tras el PATCH se cierra el diálogo y se recarga la lista de componentes', async () => {
    let patch = false
    server.use(http.patch('*/api/componentes/1/stock-minimo', () => { patch = true; return new HttpResponse(null, { status: 200 }) }))
    montar(SESION_ADMIN)
    await screen.findByText('lcd-x / lcd-y')
    const antes = cargas.n
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Ajustar mínimo' }))
    const campo = within(screen.getByRole('dialog', { name: 'Ajustar mínimo' })).getByLabelText('Nuevo stock mínimo:')
    await userEvent.clear(campo)
    await userEvent.type(campo, '7{Enter}')
    await waitFor(() => expect(patch).toBe(true))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(cargas.n).toBeGreaterThan(antes))
  })
  it('el refresco de 60 s solo recarga la pestaña visible: componentes sí, proveedores no', async () => {
    const proveedores = { n: 0 }
    server.use(http.get('*/api/proveedores', () => { proveedores.n += 1; return HttpResponse.json([]) }))
    vi.useFakeTimers({ shouldAdvanceTime: true })
    montar()
    await screen.findByText('lcd-x / lcd-y')
    expect(cargas.n).toBe(1)
    await act(async () => { await vi.advanceTimersByTimeAsync(INTERVALO_CONECTADO_MS) })
    await waitFor(() => expect(cargas.n).toBe(2))
    expect(proveedores.n).toBe(0)
  })
  it('un error de "Solicitar pieza" (403) deja el diálogo abierto y avisa con el mensaje mapeado', async () => {
    server.use(http.post('*/api/solicitudes-stock', () => HttpResponse.json({ message: 'Prohibido' }, { status: 403 })))
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Solicitar pieza' }))
    await elegirModelo('lcd-x')
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Solicitar pieza' })).getByRole('button', { name: 'Solicitar' }))
    expect(await screen.findByText('No tienes permisos para realizar esta acción.')).toBeInTheDocument()
    // El aviso es modal: el diálogo de fondo queda aria-hidden, se localiza por su título (patrón de "Editar stock").
    const titulo = screen.getByText('Solicitar pieza', { selector: 'h2' })
    expect(within(titulo.closest('[role="dialog"]')!).getByRole('button', { name: 'Solicitar', hidden: true })).toBeInTheDocument()
  })
  it('"Solicitar pieza" lleva Idempotency-Key: reintentar el mismo cuerpo repite la clave; cambiar la descripción la cambia', async () => {
    const claves: (string | null)[] = []
    server.use(http.post('*/api/solicitudes-stock', ({ request }) => {
      claves.push(request.headers.get('Idempotency-Key'))
      return claves.length < 3 ? HttpResponse.json({ message: 'Prohibido' }, { status: 403 }) : new HttpResponse(null, { status: 201 })
    }))
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Solicitar pieza' }))
    await elegirModelo('lcd-x')
    const solicitar = async () => {
      const titulo = screen.getByText('Solicitar pieza', { selector: 'h2' })
      await userEvent.click(within(titulo.closest('[role="dialog"]')!).getByRole('button', { name: 'Solicitar', hidden: true }))
    }
    const cerrarAviso = async () => {
      await screen.findByText('No tienes permisos para realizar esta acción.')
      await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }))
    }
    await solicitar()
    await cerrarAviso()
    await solicitar()
    await cerrarAviso()
    await userEvent.type(screen.getByLabelText('Descripción (opcional)'), 'urgente')
    await solicitar()
    await waitFor(() => expect(claves).toHaveLength(3))
    expect(claves[0]).toMatch(/^[0-9a-f-]{36}$/)
    expect(claves[1]).toBe(claves[0])
    expect(claves[2]).not.toBe(claves[0])
  })
  it('?componente=<id> al llegar desde Pedidos: desmarca OK, Bajo y Sin stock, vacía el buscador, selecciona y desplaza hasta la fila y limpia la URL', async () => {
    filtrosStock.set({ estados: new Set<EstadoStock>(['OK', 'Bajo']), modos: new Set(), buscador: 'lcd' })
    const { router } = renderConRouter([{ path: '/stock', element: <StockPage /> }], { sesion: SESION_SUPER, ruta: '/stock?componente=2' })
    await waitFor(() => expect(router.state.location.search).toBe(''))
    expect(router.state.location.pathname).toBe('/stock')
    expect(filtrosStock.get().estados.size).toBe(0)
    expect(screen.getByPlaceholderText('Buscar componente…')).toHaveValue('')
    expect(seleccionStock.get()).toBe('2')
    await waitFor(() => expect(filaDe('bat-x')).toHaveAttribute('aria-selected', 'true'))
    // La petición de desplazamiento encontró la fila: DataTable desplaza y enfoca su contenedor (DataTable.test.tsx,
    // "cada petición de desplazamiento…"), calco de select(i) + scrollTo(i) de navegarAComponente.
    await waitFor(() => expect(screen.getByRole('table').parentElement).toHaveFocus())
    // La selección alimenta el gráfico por SKU como un clic.
    expect(await screen.findByRole('img', { name: 'Stock 2, Pedido 4' })).toBeInTheDocument()
  })
  it('?componente=<id de un slave> selecciona y desplaza hasta la fila de su grupo', async () => {
    const { router } = renderConRouter([{ path: '/stock', element: <StockPage /> }], { sesion: SESION_SUPER, ruta: '/stock?componente=5' })
    await waitFor(() => expect(router.state.location.search).toBe(''))
    expect(seleccionStock.get()).toBe('1')
    await waitFor(() => expect(filaDe('lcd-x')).toHaveAttribute('aria-selected', 'true'))
    await waitFor(() => expect(screen.getByRole('table').parentElement).toHaveFocus())
  })
  it('?componente= conserva "Desactivado" marcado (calco) y selecciona una fila desactivada', async () => {
    filtrosStock.set({ estados: new Set<EstadoStock>(['Bajo', 'Desactivado']), modos: new Set(), buscador: 'zzz' })
    const { router } = renderConRouter([{ path: '/stock', element: <StockPage /> }], { sesion: SESION_SUPER, ruta: '/stock?componente=4' })
    await waitFor(() => expect(router.state.location.search).toBe(''))
    expect([...filtrosStock.get().estados]).toEqual(['Desactivado'])
    expect(filtrosStock.get().buscador).toBe('')
    await waitFor(() => expect(filaDe('mc-x')).toHaveAttribute('aria-selected', 'true'))
    expect(screen.queryByText('bat-x')).not.toBeInTheDocument()
  })
  it('?componente= de un componente activo con solo "Desactivado" marcado: aplica los filtros y limpia la URL, pero no selecciona ni pide desplazamiento (T19 #12)', async () => {
    seleccionStock.set(null)
    filtrosStock.set({ estados: new Set<EstadoStock>(['Desactivado']), modos: new Set(), buscador: 'zzz' })
    // id 2 = bat-x, activo: con solo "Desactivado" marcado no está en la lista visible (solo lo está mc-x).
    const { router } = renderConRouter([{ path: '/stock', element: <StockPage /> }], { sesion: SESION_SUPER, ruta: '/stock?componente=2' })
    await screen.findByText('mc-x')
    await waitFor(() => expect(router.state.location.search).toBe(''))
    expect(router.state.location.pathname).toBe('/stock')
    expect([...filtrosStock.get().estados]).toEqual(['Desactivado'])
    expect(filtrosStock.get().buscador).toBe('')
    // No se selecciona una fila que no se ve, ni se pide scroll: el store de selección queda como estaba.
    expect(seleccionStock.get()).toBeNull()
    expect(screen.queryByText('bat-x')).not.toBeInTheDocument()
    expect(screen.getByText('Selecciona un componente')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /^Stock/ })).not.toBeInTheDocument()
  })
  it('?componente= de un componente que no está en la lista aplica los filtros y limpia la URL sin tocar la selección; un id no numérico solo limpia la URL', async () => {
    seleccionStock.set('1')
    filtrosStock.set({ estados: new Set<EstadoStock>(['OK']), modos: new Set(), buscador: 'lcd' })
    const primero = renderConRouter([{ path: '/stock', element: <StockPage /> }], { sesion: SESION_SUPER, ruta: '/stock?componente=99' })
    await waitFor(() => expect(primero.router.state.location.search).toBe(''))
    expect(filtrosStock.get().estados.size).toBe(0)
    expect(filtrosStock.get().buscador).toBe('')
    expect(seleccionStock.get()).toBe('1')
    primero.unmount()

    filtrosStock.set({ estados: new Set<EstadoStock>(['OK']), modos: new Set(), buscador: 'lcd' })
    const segundo = renderConRouter([{ path: '/stock', element: <StockPage /> }], { sesion: SESION_SUPER, ruta: '/stock?componente=abc' })
    await waitFor(() => expect(segundo.router.state.location.search).toBe(''))
    expect([...filtrosStock.get().estados]).toEqual(['OK'])
    expect(filtrosStock.get().buscador).toBe('lcd')
  })
  it('con el formulario de pedido abierto el sondeo se congela; al cerrarlo se reanuda', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    montar()
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.pointer({ keys: '[MouseRight]', target: filaDe('lcd-x') })
    await userEvent.click(screen.getByRole('menuitem', { name: 'Pedir' }))
    expect(formularioPedido.get()).not.toBeNull()
    // El menú ya se cerró: lo único abierto es el formulario (que en la app pinta el host del shell).
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    await act(async () => { await vi.advanceTimersByTimeAsync(INTERVALO_CONECTADO_MS * 2) })
    expect(cargas.n).toBe(1)
    act(() => cerrarFormularioPedido())
    await act(async () => { await vi.advanceTimersByTimeAsync(INTERVALO_CONECTADO_MS) })
    await waitFor(() => expect(cargas.n).toBeGreaterThan(1))
  })
})

describe('StockPage: tabla fluida', () => {
  it('la tabla ocupa todo el ancho sin columna de relleno (ajuste fluido)', async () => {
    const { container } = montar()
    await screen.findByText('lcd-x / lcd-y')
    expect(container.querySelector('[data-relleno]')).toBeNull()
    expect(screen.getByRole('table')).toHaveClass('w-full')
  })
  it('"Parámetros de previsión" solo lo ve el ADMIN', async () => {
    for (const [sesion, ve] of [[SESION_ADMIN, true], [SESION_SUPER, false], [SESION_TEC, false]] as const) {
      const { unmount } = montar(sesion)
      await screen.findByText('lcd-x / lcd-y')
      expect(screen.queryByRole('button', { name: 'Parámetros de previsión' }) !== null).toBe(ve)
      unmount()
    }
  })
  it('el botón abre el diálogo con los pesos y congela el sondeo mientras está abierto; al cerrarlo se reanuda', async () => {
    server.use(http.get('*/api/parametros/prevision', () => HttpResponse.json({ peso1: 50, peso2: 30, peso3: 20 })))
    vi.useFakeTimers({ shouldAdvanceTime: true })
    montar(SESION_ADMIN)
    await screen.findByText('lcd-x / lcd-y')
    await userEvent.click(screen.getByRole('button', { name: 'Parámetros de previsión' }))
    const dialogo = await screen.findByRole('dialog', { name: 'Parámetros de previsión' })
    const antes = cargas.n
    await act(async () => { await vi.advanceTimersByTimeAsync(INTERVALO_CONECTADO_MS * 2) })
    expect(cargas.n).toBe(antes)
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await act(async () => { await vi.advanceTimersByTimeAsync(INTERVALO_CONECTADO_MS) })
    await waitFor(() => expect(cargas.n).toBeGreaterThan(antes))
  })
})

describe('StockPage: aviso «Sin actualizar» en el pie (spec 2026-12-17)', () => {
  it('si falla el refresco de su lista, la etiqueta del pie pasa a ámbar con la hora de la última carga buena', async () => {
    const { queryClient } = montar()
    const etiqueta = await screen.findByRole('button', { name: /^Actualizado \d\d:\d\d$/ })
    const hora = etiqueta.textContent!.slice(-5)
    server.use(http.get('*/api/componentes/gestionados', () => HttpResponse.text('boom', { status: 503 })))
    // Lo que harían el sondeo, el foco o un aviso en directo.
    await queryClient.refetchQueries()
    expect(await screen.findByRole('button', { name: `Sin actualizar desde ${hora} · pulsa para reintentar` })).toBeInTheDocument()
  })
})
