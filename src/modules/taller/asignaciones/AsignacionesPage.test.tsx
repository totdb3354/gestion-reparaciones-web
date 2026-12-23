import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { focusManager } from '@tanstack/react-query'
import { HttpResponse, http } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Outlet } from 'react-router'
// eslint-disable-next-line no-restricted-imports -- el badge del lateral vive en el SubNav del AppLayout real; ver su uso más abajo.
import { AppLayout } from '@/app/shell/AppLayout'
import { server } from '@/test/server'
import * as csv from '@/shared/lib/csv'
import type { CargaTecnicosRespuesta } from '@/shared/api/client'
import { avisosTaller } from '@/shared/api/avisosEnDirecto'
import { INTERVALO_CONECTADO_MS } from '@/shared/api/refresco'
import { cerrarPanelCarga } from '@/shared/lib/panelCarga'
import { TEXTO_COPIAR_CELDA } from '@/shared/ui/MenuCopiarCelda'
import { renderConProviders, renderConRouter, SESION_SUPER } from '@/test/render'
import { handlersNotificaciones } from '../notificaciones/test/handlers'
import { filaCarga, resumen, tecnico } from '../test/fabrica'
import { AsignacionesPage } from './AsignacionesPage'
import { PanelCarga } from './panel/PanelCarga'

// Una fila por categoría, en el orden en que las devuelve el servidor (reparación, glass, pulido) y con los tres
// rangos del orden de prioridad repartidos a contrapelo: la urgente llega la segunda y la de cliente la tercera.
const reparacion = resumen({ idRep: 'A20260916_1', imei: '000000000000001', cliente: null })
const glass = resumen({ idRep: 'AG20260916_2', imei: '000000000000002', cliente: null, urgente: true })
const pulido = resumen({ idRep: 'AP20260916_3', imei: '000000000000003', cliente: 'CLIENTE A' })

beforeEach(() => {
  server.use(
    http.get('*/api/reparaciones/asignaciones', () => HttpResponse.json([reparacion])),
    http.get('*/api/glass/asignaciones', () => HttpResponse.json([glass])),
    http.get('*/api/pulidos/asignaciones', () => HttpResponse.json([pulido])),
    http.get('*/api/tecnicos/activos', () => HttpResponse.json([tecnico({ idTec: 4, nombre: 'Técnico A' })])),
    // El editor de cliente del menú contextual (Task 12) carga el catálogo de clientes activos con la vista.
    http.get('*/api/clientes/activos', () => HttpResponse.json([{ idCli: 1, nombre: 'CLIENTE A', activo: true, updatedAt: '2026-09-01T00:00:00' }])),
  )
})

afterEach(() => {
  vi.useRealTimers()
  // El foco de ventana es estado GLOBAL de TanStack: sin esto el test que lo fuerza dejaría a los demás con la
  // ventana marcada como enfocada a mano en vez de con el detector real del navegador.
  focusManager.setFocused(undefined)
})

const abrir = () => renderConProviders(<AsignacionesPage />, { sesion: SESION_SUPER, ruta: '/reparaciones/asignaciones' })

/** Cuenta las cargas de la lista: el sondeo pide las tres categorías a la vez, así que con contar una basta. */
function contarCargas() {
  const cargas = { n: 0 }
  server.use(
    http.get('*/api/reparaciones/asignaciones', () => {
      cargas.n += 1
      return HttpResponse.json([reparacion])
    }),
  )
  return cargas
}

const avanzar = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })

/** Clic derecho sobre la primera fila: monta MenuAsignacion, que es lo que avisa de que hay un menú abierto. */
async function abrirMenuContextual() {
  const fila = screen.getAllByRole('row').find((f) => within(f).queryByText('A20260916_1'))!
  fireEvent.contextMenu(within(fila).getByText('A20260916_1'))
  await screen.findAllByRole('menuitem')
}

describe('AsignacionesPage', () => {
  it('muestra el título y el contador filtrado', async () => {
    abrir()
    expect(await screen.findByRole('heading', { name: 'Asignaciones pendientes' })).toBeInTheDocument()
    // findByText: el título es estático y sale en el primer render, antes de que resuelvan los GET de los que
    // depende el contador (mismo motivo que en PendientesPage.test.tsx).
    expect(await screen.findByText('3 asignaciones')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Asignar' })).toBeEnabled()
    expect(await screen.findByText(/^Actualizado /)).toBeInTheDocument()
  })

  it('pinta las tres categorías en la misma tabla', async () => {
    abrir()
    expect(await screen.findByText('A20260916_1')).toBeInTheDocument()
    expect(screen.getByText('AG20260916_2')).toBeInTheDocument()
    expect(screen.getByText('AP20260916_3')).toBeInTheDocument()
  })

  it('las urgentes salen primero', async () => {
    abrir()
    await screen.findByText('A20260916_1')
    const ids = screen.getAllByRole('row').slice(1).map((f) => within(f).getAllByRole('cell')[0].textContent)
    expect(ids).toEqual(['AG20260916_2', 'AP20260916_3', 'A20260916_1'])
  })

  it('la tabla no se puede ordenar por columna', async () => {
    abrir()
    await screen.findByText('A20260916_1')
    const cabeceras = screen.getAllByRole('columnheader')
    expect(cabeceras).toHaveLength(11)
    for (const c of cabeceras) expect(within(c).queryByRole('button')).not.toBeInTheDocument()
  })

  it('el contador y la tabla usan la lista filtrada, y un IMEI incompleto no filtra', async () => {
    abrir()
    await screen.findByText('A20260916_1')
    const campo = screen.getByRole('textbox', { name: 'Filtrar por IMEI' })
    // Tecleando a medias la tabla no se toca: el filtro solo cuenta con los IMEIs de 15 dígitos.
    await userEvent.type(campo, '00000')
    expect(screen.getByText('3 asignaciones')).toBeInTheDocument()
    await userEvent.type(campo, '0000000001')
    expect(await screen.findByText('1 asignación')).toBeInTheDocument()
    expect(screen.getByText('A20260916_1')).toBeInTheDocument()
    expect(screen.queryByText('AG20260916_2')).not.toBeInTheDocument()
  })

  describe('seguir la fila tras cambiar el tipo (1.7.0)', () => {
    /** La reparación pasa a AG20260916_4 al cambiar el tipo; sin layout en jsdom, cada fila mide 44 px bajo una cabecera de 40. */
    function servidorConCambio() {
      let cambiada = false
      server.use(
        http.get('*/api/reparaciones/asignaciones', () => HttpResponse.json(cambiada ? [] : [reparacion])),
        http.get('*/api/glass/asignaciones', () =>
          HttpResponse.json(cambiada ? [glass, resumen({ ...reparacion, idRep: 'AG20260916_4' })] : [glass])),
        http.patch('*/api/reparaciones/asignaciones/:idRep/tipo', () => {
          cambiada = true
          return HttpResponse.json({ idRep: 'AG20260916_4' })
        }),
      )
      const esFila = (el: HTMLElement) => el.tagName === 'TR' && el.dataset.index !== undefined
      vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) {
        return esFila(this) ? 40 + Number(this.dataset.index) * 44 : 0
      })
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
        return this.tagName === 'THEAD' ? 40 : esFila(this) ? 44 : 0
      })
    }
    afterEach(() => { vi.restoreAllMocks() })

    it('tras pasar una reparación a glass, la fila con el ID nuevo queda seleccionada y la tabla se desplaza hasta ella', async () => {
      servidorConCambio()
      abrir()
      await userEvent.click(await screen.findByRole('combobox', { name: 'Tipo de A20260916_1' }))
      await userEvent.click(within(screen.getByRole('listbox')).getByRole('button', { name: 'Glass' }))
      const fila = await screen.findByRole('row', { name: /AG20260916_4/ })
      await waitFor(() => expect(fila).toHaveAttribute('aria-selected', 'true'))
      // Orden de la tabla sin tocar: urgente (AG_2), con cliente (AP_3), resto; AG_4 es la tercera (índice 2): 40 + 2·44 − 40 de cabecera.
      const contenedor = screen.getByRole('table').parentElement!
      await waitFor(() => expect(contenedor.scrollTop).toBe(2 * 44))
    })

    it('un clic en otra fila no desplaza, y el sondeo tras el cambio tampoco vuelve a desplazar', async () => {
      servidorConCambio()
      abrir()
      await userEvent.click(await screen.findByRole('combobox', { name: 'Tipo de A20260916_1' }))
      await userEvent.click(within(screen.getByRole('listbox')).getByRole('button', { name: 'Glass' }))
      await screen.findByRole('row', { name: /AG20260916_4/ })
      const contenedor = screen.getByRole('table').parentElement!
      await waitFor(() => expect(contenedor.scrollTop).toBe(2 * 44))
      contenedor.scrollTop = 7
      await userEvent.click(screen.getByText('AG20260916_2'))
      expect(contenedor.scrollTop).toBe(7)
    })
  })

  it('el clic derecho selecciona la fila y abre su menú contextual', async () => {
    abrir()
    await screen.findByText('A20260916_1')
    const fila = screen.getAllByRole('row').find((f) => within(f).queryByText('A20260916_1'))!
    fireEvent.contextMenu(within(fila).getByText('A20260916_1'))
    // El menú se abre sobre la fila pulsada y, como en el JavaFX, la deja seleccionada: así la acción no cae en otra.
    const items = (await screen.findAllByRole('menuitem')).map((i) => i.textContent)
    expect(items).toEqual([TEXTO_COPIAR_CELDA, 'Editar comentario', 'Editar cliente', 'Marcar urgente', 'Marcar chasis', 'Pantalla rota en glass', 'Pantalla rota al abrir'])
    expect(fila).toHaveAttribute('aria-selected', 'true')
  })

  it('el "N asignados" del IMEI sale del conteo de la lista completa, no de la filtrada', async () => {
    // Calco del JavaFX: `conteoTecnicosPorImei = contarTecnicosPorImei(asignaciones)` se calcula en cargar(), sobre
    // lo descargado y antes de filtrar. Aquí el mismo IMEI lo tienen dos técnicos en dos categorías distintas, así
    // que filtrar por Tipo deja una sola fila a la vista y el contador debe seguir diciendo 2.
    const IMEI = '000000000000009'
    server.use(
      http.get('*/api/reparaciones/asignaciones', () => HttpResponse.json([resumen({ idRep: 'A20260916_4', imei: IMEI, idTec: 4 })])),
      http.get('*/api/glass/asignaciones', () => HttpResponse.json([])),
      http.get('*/api/pulidos/asignaciones', () => HttpResponse.json([resumen({ idRep: 'AP20260916_5', imei: IMEI, idTec: 6 })])),
    )
    abrir()
    await screen.findByText('A20260916_4')
    expect(screen.getAllByText('2 asignados')).toHaveLength(2)

    await userEvent.click(screen.getByRole('button', { name: 'Tipo' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Pulido' }))
    await userEvent.keyboard('{Escape}')
    expect(await screen.findByText('1 asignación')).toBeInTheDocument()
    expect(screen.queryByText('A20260916_4')).not.toBeInTheDocument()
    expect(screen.getAllByText('2 asignados')).toHaveLength(1)
  })

  it('Limpiar filtros devuelve todas las filas', async () => {
    abrir()
    await screen.findByText('A20260916_1')
    await userEvent.type(screen.getByRole('textbox', { name: 'Filtrar por IMEI' }), '000000000000001')
    await screen.findByText('1 asignación')
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(await screen.findByText('3 asignaciones')).toBeInTheDocument()
  })
})

/**
 * D4 de punta a punta, que es lo único que demuestra que la congelación sirve: los tests del contador solo dicen
 * que el número sube y baja. Aquí se cuentan las peticiones reales del sondeo con el reloj falso, con la vista
 * entera montada y abriendo lo que abre el usuario.
 *
 * `shouldAdvanceTime`: el reloj falso corre también con el tiempo real, o las promesas de msw (y las esperas de
 * Testing Library) se quedarían colgadas dentro de un reloj parado.
 */
describe('AsignacionesPage · filtro Cliente tras una recarga (calco de poblarFiltroCliente)', () => {
  it('con el filtro a medias, un cliente que llega en una recarga entra marcado y sus filas se ven', async () => {
    const nuevo = resumen({ idRep: 'AP20260916_4', imei: '000000000000004', cliente: 'CLIENTE B' })
    const { queryClient } = abrir()
    await screen.findByText('AP20260916_3')
    // Filtro a medias: se desmarca "CLIENTE A" y quedan solo las filas sin cliente.
    await userEvent.click(screen.getByRole('button', { name: 'Todos' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'CLIENTE A' }))
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByText('AP20260916_3')).not.toBeInTheDocument())
    server.use(http.get('*/api/pulidos/asignaciones', () => HttpResponse.json([pulido, nuevo])))
    await act(() => queryClient.refetchQueries())
    expect(await screen.findByText('AP20260916_4')).toBeInTheDocument()
    // El desmarcado a mano sigue desmarcado.
    expect(screen.queryByText('AP20260916_3')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '2 clientes' }))
    expect(screen.getByRole('checkbox', { name: 'CLIENTE B' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'CLIENTE A' })).not.toBeChecked()
  })
})

describe('AsignacionesPage · el sondeo se congela mientras hay algo abierto (D4)', () => {
  it('el menú contextual congela el sondeo, y cerrarlo lo reanuda', async () => {
    const cargas = contarCargas()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    abrir()
    await screen.findByText('A20260916_1')
    expect(cargas.n).toBe(1)

    // Punto de partida: sin nada abierto el sondeo recarga solo a los 60 s.
    await avanzar(INTERVALO_CONECTADO_MS)
    await waitFor(() => expect(cargas.n).toBe(2))

    await abrirMenuContextual()
    // Dos intervalos enteros con el menú abierto: ni una recarga. Sin esto la fila se movería bajo el cursor y el
    // ítem del menú caería sobre otra.
    await avanzar(INTERVALO_CONECTADO_MS * 2)
    expect(cargas.n).toBe(2)

    // Cerrar el menú lo DESMONTA (Radix solo monta el contenido abierto), así que quien libera el contador es la
    // limpieza del efecto: es la mitigación de la spec §17 ("el contador se libera también al desmontar").
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('menuitem')).not.toBeInTheDocument())
    await avanzar(INTERVALO_CONECTADO_MS)
    await waitFor(() => expect(cargas.n).toBe(3))
  })

  it('un aviso del canal con el menú abierto no recarga; al cerrarlo, sí y una sola vez', async () => {
    const cargas = contarCargas()
    abrir()
    await screen.findByText('A20260916_1')
    expect(cargas.n).toBe(1)

    // Sin nada abierto, un aviso recarga al momento.
    act(() => avisosTaller.set((n) => n + 1))
    await waitFor(() => expect(cargas.n).toBe(2))

    await abrirMenuContextual()
    act(() => avisosTaller.set((n) => n + 1))
    act(() => avisosTaller.set((n) => n + 1))
    await new Promise((r) => setTimeout(r, 30))
    expect(cargas.n).toBe(2)

    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('menuitem')).not.toBeInTheDocument())
    await waitFor(() => expect(cargas.n).toBe(3))
    await new Promise((r) => setTimeout(r, 30))
    expect(cargas.n).toBe(3)
  })

  it('un desplegable de filtro congela el sondeo, y cerrarlo lo reanuda', async () => {
    const cargas = contarCargas()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    abrir()
    await screen.findByText('A20260916_1')
    expect(cargas.n).toBe(1)

    await usuario.click(screen.getByRole('button', { name: 'Tipo' }))
    await avanzar(INTERVALO_CONECTADO_MS * 2)
    expect(cargas.n).toBe(1)

    await usuario.keyboard('{Escape}')
    await avanzar(INTERVALO_CONECTADO_MS)
    await waitFor(() => expect(cargas.n).toBe(2))
  })

  // 0.9.20: la carga ya no es una ventana sino el panel flotante, que se queda abierto todo el día. Si congelara el sondeo,
  // la tabla no se refrescaría nunca.
  it('«Carga técnicos» abre el panel de carga y el sondeo sigue', async () => {
    const cargas = contarCargas()
    cerrarPanelCarga()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderConProviders(
      <>
        <AsignacionesPage />
        <PanelCarga />
      </>,
      { sesion: SESION_SUPER, ruta: '/reparaciones/asignaciones' },
    )
    await screen.findByText('A20260916_1')
    expect(cargas.n).toBe(1)
    await usuario.click(screen.getByRole('button', { name: 'Carga técnicos' }))
    expect(await screen.findByRole('region', { name: 'Carga de técnicos' })).toBeInTheDocument()
    await avanzar(INTERVALO_CONECTADO_MS)
    await waitFor(() => expect(cargas.n).toBe(2))
  })

  it('el botón Asignar abre el modal y congela el refresco', async () => {
    // Los mismos handlers que el test del modal: técnicos, carga y catálogo de clientes.
    server.use(
      http.get('*/api/reparaciones/carga-tecnicos', () => HttpResponse.json({ pedidos: [], total: [] })),
      http.get('*/api/clientes', () => HttpResponse.json([])),
    )
    const cargas = contarCargas()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const usuario = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    abrir()
    await screen.findByText('A20260916_1')
    expect(cargas.n).toBe(1)

    await usuario.click(screen.getByRole('button', { name: 'Asignar' }))
    expect(await screen.findByRole('heading', { name: 'Asignar trabajos' })).toBeInTheDocument()
    await avanzar(INTERVALO_CONECTADO_MS * 2)
    expect(cargas.n).toBe(1)

    // Sin entradas, Escape lo cierra sin preguntar; al desmontarse libera el sondeo.
    await usuario.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Asignar trabajos' })).not.toBeInTheDocument())
    await avanzar(INTERVALO_CONECTADO_MS)
    await waitFor(() => expect(cargas.n).toBe(2))
  })

  /**
   * La otra puerta de entrada de una recarga de fondo, aparte del intervalo: el foco de ventana. El QueryClient de
   * la app trae `refetchOnWindowFocus: true` y `staleTime: 0` (política global de shared/api/queryClient, que no se
   * toca), así que congelar solo el intervalo dejaba a un alt-tab recargando y reordenando la tabla con el menú
   * abierto. El reloj solo avanza 100 ms en cada tramo: muy por debajo del intervalo, así que lo único que puede
   * disparar una carga aquí es el foco.
   */
  it('volver a la ventana no recarga con algo abierto, y sí al cerrarlo', async () => {
    const cargas = contarCargas()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    abrir()
    await screen.findByText('A20260916_1')
    expect(cargas.n).toBe(1)

    await abrirMenuContextual()
    act(() => { focusManager.setFocused(false) })
    act(() => { focusManager.setFocused(true) })
    await avanzar(100)
    expect(cargas.n).toBe(1)

    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('menuitem')).not.toBeInTheDocument())
    act(() => { focusManager.setFocused(false) })
    act(() => { focusManager.setFocused(true) })
    await avanzar(100)
    await waitFor(() => expect(cargas.n).toBe(2))
  })
})

/**
 * Paridad asig-lista: el TableView del JavaFX (CONSTRAINED_RESIZE_POLICY_FLEX_LAST_COLUMN) estira las columnas hasta
 * el borde y el Id se lee entero. La tabla va en el ajuste 'estirar' de DataTable, como el Historial; la papelera lleva
 * tope, así que DataTable mide el contenedor y pinta en px. jsdom no mide: ResizeObserver controlable desde el test.
 */
describe('AsignacionesPage · la tabla ocupa todo el ancho (paridad asig-lista)', () => {
  const observadores: { cb: ResizeObserverCallback; observados: Element[] }[] = []
  class ResizeObserverFalso {
    private readonly o: { cb: ResizeObserverCallback; observados: Element[] }
    constructor(cb: ResizeObserverCallback) {
      this.o = { cb, observados: [] }
      observadores.push(this.o)
    }
    observe(el: Element) { this.o.observados.push(el) }
    unobserve() {}
    disconnect() {}
  }
  function medirContenedor(ancho: number) {
    act(() => {
      for (const o of observadores) o.cb(o.observados.map((target) => ({ target, contentRect: { width: ancho } }) as unknown as ResizeObserverEntry), {} as ResizeObserver)
    })
  }
  beforeEach(() => {
    observadores.length = 0
    vi.stubGlobal('ResizeObserver', ResizeObserverFalso)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sin medida (antes del primer layout) la tabla va a w-full con los anchos en porcentaje', async () => {
    abrir()
    await screen.findByText('A20260916_1')
    expect(screen.getByRole('table')).toHaveClass('w-full')
    const anchos = Array.from(document.querySelectorAll('col')).map((c) => c.style.width)
    expect(anchos.every((a) => a.endsWith('%'))).toBe(true)
  })

  it('medida, llena el contenedor: el Id no baja de 120 px, la papelera se queda en 45 y Modelo es la más ancha', async () => {
    abrir()
    await screen.findByText('A20260916_1')
    // Contenedor de la captura (1920 px de pantalla menos lateral y márgenes). Suma de pesos 1305 → u ≈ 1,257.
    medirContenedor(1640)
    const px = Array.from(document.querySelectorAll('col')).map((c) => parseFloat(c.style.width))
    const [id, , , , modelo, , , cliente, , , papelera] = px
    expect(id).toBeGreaterThanOrEqual(120)
    expect(papelera).toBe(45)
    expect(modelo).toBe(Math.max(...px)) // 0.9.21: Modelo 200 (descripción completa) > Cliente 140 > Comentario 120
    expect(cliente).toBeGreaterThan(px[2]) // más que Técnico
    // Todo el ancho menos lo que la papelera no crece (45·(u−1) ≈ 11,6 px en blanco, como el hueco del JavaFX).
    expect(px.reduce((a, b) => a + b, 0)).toBeGreaterThan(1625)
  })
})

/**
 * El badge del lateral (total de asignaciones, calco de lblBadgeAsignaciones) lee la MISMA consulta que la vista: con
 * la vista abierta no añade peticiones, y como no sondea por su cuenta sobre su propio enlace, no rompe el congelado.
 */
describe('AsignacionesPage · con el lateral montado (badge de Asignaciones)', () => {
  beforeEach(() => {
    // AppLayout con supertécnico monta la campana de la barra y el badge de Pendientes del lateral.
    server.use(...handlersNotificaciones())
    server.use(http.get('*/api/reparaciones/pendientes/contadores', () => HttpResponse.json({ reparaciones: 0, glass: 0, pulidos: 0 })))
  })

  const abrirConLateral = () => renderConProviders(<AsignacionesPage />, { sesion: SESION_SUPER, ruta: '/reparaciones/asignaciones', layout: <AppLayout /> })

  it('el badge muestra el total sin filtros y comparte la carga de la vista (una sola petición por lista)', async () => {
    const cargas = contarCargas()
    const usuario = userEvent.setup()
    abrirConLateral()
    await screen.findByText('A20260916_1')
    const enlace = screen.getByRole('link', { name: /Asignaciones/ })
    expect(await within(enlace).findByText('3')).toBeInTheDocument()
    expect(cargas.n).toBe(1)
    // Filtrar cambia el contador de la cabecera, no el badge (spec §9).
    await usuario.type(screen.getByPlaceholderText('Filtrar por IMEI'), '000000000000003')
    await waitFor(() => expect(screen.queryByText('A20260916_1')).not.toBeInTheDocument())
    expect(within(enlace).getByText('3')).toBeInTheDocument()
  })

  it('con el menú contextual abierto el sondeo sigue congelado aunque el lateral esté montado', async () => {
    const cargas = contarCargas()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    abrirConLateral()
    await screen.findByText('A20260916_1')
    await within(screen.getByRole('link', { name: /Asignaciones/ })).findByText('3')
    expect(cargas.n).toBe(1)
    await abrirMenuContextual()
    await avanzar(INTERVALO_CONECTADO_MS * 2)
    expect(cargas.n).toBe(1)
  })
})

/**
 * "Descargar CSV" vive en el menú de usuario del AppLayout real (TopBar), como en PendientesPage.test.tsx: la vista solo
 * registra el exportador. Se filtra por IMEI para comprobar que exporta las filas VISIBLES, no la lista completa.
 */
describe('AsignacionesPage · CSV (spec SP6 §6.5)', () => {
  beforeEach(() => {
    // AppLayout con supertécnico monta la campana de la barra y el badge de Pendientes del lateral.
    server.use(...handlersNotificaciones())
    server.use(http.get('*/api/reparaciones/pendientes/contadores', () => HttpResponse.json({ reparaciones: 0, glass: 0, pulidos: 0 })))
  })

  it('"Descargar CSV" exporta reparaciones_pendientes con las 16 columnas y solo las filas visibles', async () => {
    const descargar = vi.spyOn(csv, 'descargarCsv').mockResolvedValue(undefined)
    const usuario = userEvent.setup()
    renderConProviders(<AsignacionesPage />, { sesion: SESION_SUPER, ruta: '/reparaciones/asignaciones', layout: <AppLayout /> })
    await screen.findByText('A20260916_1')
    await usuario.type(screen.getByPlaceholderText('Filtrar por IMEI'), '000000000000003')
    await waitFor(() => expect(screen.queryByText('A20260916_1')).not.toBeInTheDocument())
    await usuario.click(screen.getByRole('button', { name: /Hola,/ }))
    await usuario.click(await screen.findByRole('menuitem', { name: 'Descargar CSV' }))
    expect(descargar).toHaveBeenCalledTimes(1)
    const [base, cabeceras, filas] = descargar.mock.calls[0]
    expect(base).toBe('reparaciones_pendientes')
    expect(cabeceras).toEqual([
      'ID', 'Tipo', 'Técnico', 'IMEI', 'Modelo', 'Capacidad', 'Color', 'Fecha asignación', 'Comentario', 'Cliente', 'Asignado por',
      'Urgente', 'Chasis', 'Por cerrar', 'Entregado', 'En espera de pieza',
    ])
    // La fila de pulido del beforeEach de arriba: resumen() con idRep AP…, IMEI …003 y cliente "CLIENTE A".
    expect(filas).toEqual([
      ['AP20260916_3', 'Pulido', 'Técnico A', '="000000000000003"', 'iPhone 14', '', '', '16/09/2026 09:02', '', 'CLIENTE A', 'Técnico F', 'No', 'No', 'No', '', 'No'],
    ])
    descargar.mockRestore()
  })
})

describe('AsignacionesPage · pulsar un técnico en el panel de carga (0.9.20)', () => {
  const CARGA: CargaTecnicosRespuesta = {
    pedidos: [filaCarga({ idTec: 1, nombre: 'Técnico A', pctPendiente: 30 }), filaCarga({ idTec: 2, nombre: 'Técnico B', pctPendiente: 60 })],
    total: [filaCarga({ idTec: 1, nombre: 'Técnico A', pctPendiente: 30 }), filaCarga({ idTec: 2, nombre: 'Técnico B', pctPendiente: 60 })],
  }

  beforeEach(() => {
    server.use(
      http.get('*/api/reparaciones/asignaciones', () => HttpResponse.json([resumen({ idRep: 'A20260916_1', imei: '000000000000001', idTec: 2 })])),
      http.get('*/api/glass/asignaciones', () => HttpResponse.json([resumen({ idRep: 'AG20260916_2', imei: '000000000000002', idTec: 1 })])),
      http.get('*/api/pulidos/asignaciones', () => HttpResponse.json([])),
      http.get('*/api/tecnicos/activos', () => HttpResponse.json([tecnico({ idTec: 1, nombre: 'Técnico A' }), tecnico({ idTec: 2, nombre: 'Técnico B' })])),
      http.get('*/api/reparaciones/carga-tecnicos', () => HttpResponse.json(CARGA)),
    )
  })

  const filaDelPanel = async (nombre: string) => {
    const region = await screen.findByRole('region', { name: 'Carga de técnicos' })
    const lista = await within(region).findByRole('list', { name: 'Carga por técnico' })
    return within(lista).getByText(nombre).closest('button')!
  }

  it('con la vista abierta: la tabla queda filtrada por ese técnico en solitario y el panel sigue', async () => {
    renderConProviders(
      <>
        <AsignacionesPage />
        <PanelCarga />
      </>,
      { sesion: SESION_SUPER, ruta: '/reparaciones/asignaciones' },
    )
    expect(await screen.findByText('AG20260916_2')).toBeInTheDocument()
    // Otro filtro ya puesto (prefijo de IMEI que deja pasar la fila de A20260916_1): el relevo de técnico no debe quitarlo.
    await userEvent.type(screen.getByRole('textbox', { name: 'Filtrar por IMEI' }), '00000000000000')
    await userEvent.click(await filaDelPanel('Técnico B'))
    expect(await screen.findByText('1 asignación')).toBeInTheDocument()
    expect(screen.getByText('A20260916_1')).toBeInTheDocument()
    expect(screen.queryByText('AG20260916_2')).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Filtrar por IMEI' })).toHaveValue('00000000000000')
    // El filtro «Técnico» se rotula con el nombre cuando hay uno solo marcado.
    expect(screen.getByRole('button', { name: 'Técnico B' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Carga de técnicos' })).toBeInTheDocument()
  })

  it('desde otra pantalla: lleva a Asignaciones con ese filtro y el panel sigue', async () => {
    function Marco() {
      return (
        <>
          <Outlet />
          <PanelCarga />
        </>
      )
    }
    renderConRouter(
      [
        {
          element: <Marco />,
          children: [
            { path: '/stock', element: <p>STOCK</p> },
            { path: '/reparaciones/asignaciones', element: <AsignacionesPage /> },
          ],
        },
      ],
      { sesion: SESION_SUPER, ruta: '/stock' },
    )
    expect(await screen.findByText('STOCK')).toBeInTheDocument()
    await userEvent.click(await filaDelPanel('Técnico B'))
    expect(await screen.findByText('A20260916_1')).toBeInTheDocument()
    expect(await screen.findByText('1 asignación')).toBeInTheDocument()
    expect(screen.queryByText('AG20260916_2')).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Carga de técnicos' })).toBeInTheDocument()
  })
})

describe('AsignacionesPage: aviso «Sin actualizar» en el pie (spec 2026-12-17)', () => {
  it('si falla el refresco de su lista, la etiqueta del pie pasa a ámbar con la hora de la última carga buena', async () => {
    const { queryClient } = abrir()
    const etiqueta = await screen.findByRole('button', { name: /^Actualizado \d\d:\d\d$/ })
    const hora = etiqueta.textContent!.slice(-5)
    server.use(http.get('*/api/glass/asignaciones', () => HttpResponse.text('boom', { status: 503 })))
    // Lo que harían el sondeo, el foco o un aviso en directo.
    await queryClient.refetchQueries()
    expect(await screen.findByRole('button', { name: `Sin actualizar desde ${hora} · pulsa para reintentar` })).toBeInTheDocument()
  })
})
